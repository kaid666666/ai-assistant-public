"""Offline native Interactions/Agent regressions; no real key or cloud task."""
import copy
import json
import os
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest.mock import Mock, patch

sys.modules['config_local'] = types.ModuleType('config_local')
temp = tempfile.TemporaryDirectory()
os.environ.update(SOCKETIO_ASYNC_MODE='threading', DATABASE_URL='', SQLITE_PATH=str(Path(temp.name)/'agent.db'))
import google_agents as agent
import app_tecent as app

BASE = 'https://generativelanguage.googleapis.com/v1beta/openai'
MODEL = 'models/' + agent.AGENT
INPUT = [{'role':'user','content':'你好'}, {'role':'assistant','content':'上轮回答'},
         {'role':'user','content':'继续'}]


class Response:
    def __init__(self, packets=(), status=200, payload=None):
        self.ok = 200 <= status < 300
        self.status_code = status
        self.packets = packets
        self.payload = payload or {}
        self.closed = False
    def iter_lines(self, **kwargs):
        for packet in self.packets:
            yield 'data: ' + json.dumps(packet,ensure_ascii=False)
            yield ''
    def json(self): return self.payload
    def iter_content(self, **kwargs): yield json.dumps(self.payload).encode('utf-8')
    def close(self): self.closed=True


def packets(status='completed'):
    return [
        {'event_type':'interaction.created','interaction':{'id':'task-own-123','environment_id':'env-own-123'}},
        {'event_type':'step.start','index':0,'step':{'type':'google_search_call','id':'search1'}},
        {'event_type':'step.stop','index':0},
        {'event_type':'step.start','index':1,'step':{'type':'google_search_result','call_id':'search1'}},
        {'event_type':'step.delta','index':1,'delta':{'type':'google_search_result','is_error':False}},
        {'event_type':'step.stop','index':1,'usage':{'total_tokens':10,'total_input_tokens':4,'total_output_tokens':2}},
        {'event_type':'step.start','index':2,'step':{'type':'thought','signature':'never-show-signature'}},
        {'event_type':'step.delta','index':2,'delta':{'type':'thought_signature','signature':'never-show-signature'}},
        {'event_type':'step.start','index':3,'step':{'type':'model_output'}},
        {'event_type':'step.delta','index':3,'delta':{'type':'text','text':'实际答案'}},
        {'event_type':'step.stop','index':3},
        {'event_type':'interaction.completed','interaction':{'id':'task-own-123','status':status,
            'usage':{'total_tokens':79,'total_input_tokens':7,'total_output_tokens':23,
                     'total_thought_tokens':49,'total_cached_tokens':2}}},
    ]


class AgentTests(unittest.TestCase):
    def setUp(self):
        getter=patch.object(agent.requests,'get',return_value=Response(payload={}))
        self.getter=getter.start();self.addCleanup(getter.stop)

    def test_scoped_native_agent_payload(self):
        self.assertTrue(agent.is_google_agent(BASE,MODEL))
        self.assertTrue(agent.is_google_agent(BASE+'/v1',agent.AGENT))
        for url in ('https://other.example/v1', BASE.replace('.com/', '.com:8443/'), BASE.replace('https:', 'http:')):
            self.assertFalse(agent.is_google_agent(url,MODEL))
        before=copy.deepcopy(INPUT)
        body=agent.agent_payload(INPUT)
        self.assertEqual(INPUT,before)
        self.assertEqual(body['agent'],agent.AGENT)
        for key in ('model','generation_config','system_instruction','previous_interaction_id'):
            self.assertNotIn(key,body)
        self.assertEqual(body['environment'],'remote', "Provider rejects missing environment with HTTP 400")
        self.assertEqual([s['type'] for s in body['input']],['user_input','model_output','user_input'])
        self.assertEqual(body['agent_config']['max_total_tokens'],'50000')
        self.assertEqual([t['type'] for t in body['tools']],['code_execution','google_search','url_context'])

    def test_images_are_inline_not_remote_fetches(self):
        image={'type':'image_url','image_url':{'url':'data:image/png;base64,aGk='}}
        body=agent.agent_payload([{'role':'user','content':[{'type':'text','text':'图'},image]}])
        self.assertEqual(body['input'][0]['content'][1],{'type':'image','mime_type':'image/png','data':'aGk='})
        image['image_url']['url']='http://127.0.0.1/private'
        with self.assertRaises(ValueError):agent.agent_payload([{'role':'user','content':[image]}])
        with self.assertRaises(ValueError):agent.agent_payload([{'role':'system','content':'x'}])

    def test_streaming_tools_text_usage_cleanup(self):
        response=Response(packets());deleted=Response();registered=[]
        with patch.object(agent.requests,'post',return_value=response) as post, \
             patch.object(agent.requests,'delete',return_value=deleted) as delete:
            events=list(agent.agent_stream_events(INPUT,'test-private-key',register_cancel=registered.append))
        post.assert_called_once()
        self.assertEqual(post.call_args.args[0],agent.ENDPOINT)
        self.assertEqual(post.call_args.kwargs['headers']['x-goog-api-key'],'test-private-key')
        self.assertEqual(post.call_args.kwargs['json']['environment'],'remote')
        self.assertFalse(post.call_args.kwargs['allow_redirects'])
        self.assertEqual(''.join(e.get('content','') for e in events),'实际答案')
        self.assertEqual([e['tool']['status'] for e in events if e['type']=='tool'],['in_progress','completed'])
        usage=[e['usage'] for e in events if e['type']=='usage'][-1]
        self.assertEqual((usage['total_tokens'],usage['reasoning_tokens'],usage['cached_tokens']),(79,49,2))
        self.assertNotIn('never-show-signature',str(events))
        self.assertNotIn('test-private-key',str(events))
        self.assertTrue(callable(registered[0]));self.assertIsNone(registered[-1])
        self.assertTrue(response.closed and deleted.closed)
        self.assertEqual([c.args[0] for c in delete.call_args_list],
                         [agent.ENV_ENDPOINT+'/env-own-123',agent.ENDPOINT+'/task-own-123'])

    def test_budget_incomplete_keeps_partial_answer(self):
        with patch.object(agent.requests,'post',return_value=Response(packets('incomplete'))), \
             patch.object(agent.requests,'delete',return_value=Response()):
            events=list(agent.agent_stream_events(INPUT,'key'))
        self.assertIn('本次任务预算',''.join(e.get('content','') for e in events))

    def test_disconnect_cancels_own_task_and_no_create_retry(self):
        stream=Response(packets()[:2]);cancel=Response(payload={'status':'cancelled'})
        with patch.object(agent.requests,'post',side_effect=[stream,cancel]) as post, \
             patch.object(agent.requests,'delete',return_value=Response()) as delete, \
             self.assertRaisesRegex(RuntimeError,'完成事件前中断'):
            list(agent.agent_stream_events(INPUT,'key'))
        self.assertEqual(post.call_count,2)
        self.assertTrue(post.call_args.args[0].endswith('/task-own-123/cancel'))
        self.assertEqual(delete.call_count,2)

    def test_cancel_before_id_is_deferred_and_idempotent(self):
        run=agent.AgentRun('key')
        with patch.object(agent.requests,'post',return_value=Response(payload={'status':'cancelled'})) as post, \
             patch.object(agent.requests,'delete',return_value=Response()) as delete:
            self.assertTrue(run.cancel());post.assert_not_called()
            run.created('my-task');run.observe_environment('env-my');run.cancel();run.cleanup()
        post.assert_called_once();self.assertEqual(delete.call_count,2)

    def test_no_id_reuse_path_injection_or_unconfirmed_delete(self):
        notes=[];run=agent.AgentRun('key',notes.append)
        with self.assertRaises(RuntimeError):run.created('../other-task')
        run.created('my-task')
        with patch.object(agent.requests,'post',return_value=Response(status=403)) as post, \
             patch.object(agent.requests,'delete') as delete:
            self.assertFalse(run.cancel());run.cleanup()
        post.assert_called_once();delete.assert_not_called()
        self.assertTrue(any('取消未确认' in n for n in notes))

    def test_environment_discovered_before_deleting_record(self):
        run=agent.AgentRun('key');run.created('my-task');run.terminal=True
        self.getter.return_value=Response(payload={'id':'my-task','environment_id':'env-my'})
        with patch.object(agent.requests,'delete',return_value=Response()) as delete:
            run.cleanup()
        self.getter.assert_called_once()
        self.assertEqual([c.args[0] for c in delete.call_args_list],
                         [agent.ENV_ENDPOINT+'/env-my',agent.ENDPOINT+'/my-task'])

    def test_environment_id_can_arrive_in_final_event(self):
        stream=packets();stream[0]['interaction'].pop('environment_id')
        stream[-1]['interaction']['environment_id']='env-late'
        with patch.object(agent.requests,'post',return_value=Response(stream)), \
             patch.object(agent.requests,'delete',return_value=Response()) as delete:
            list(agent.agent_stream_events(INPUT,'key'))
        self.getter.assert_not_called()
        self.assertEqual(delete.call_args_list[0].args[0],agent.ENV_ENDPOINT+'/env-late')

    def test_google_file_tool_is_displayed_not_executed_locally(self):
        stream=[packets()[0],
                {'event_type':'step.start','index':0,'step':{'type':'function_call','name':'read_file','id':'f'}},
                {'event_type':'step.start','index':1,'step':{'type':'function_result','call_id':'f','result':'private-cloud-file'}},
                packets()[-1]]
        with patch.object(agent.requests,'post',return_value=Response(stream)),patch.object(agent.requests,'delete',return_value=Response()):
            events=list(agent.agent_stream_events(INPUT,'key'))
        tools=[e['tool'] for e in events if e['type']=='tool']
        self.assertEqual([t['status'] for t in tools],['in_progress','completed'])
        self.assertIn('read_file',tools[0]['name'])
        self.assertNotIn('private-cloud-file',str(events))

    def test_unknown_or_foreign_environment_keeps_record_for_owner(self):
        for payload in ({}, {'id':'foreign-task','environment_id':'foreign-env'}, {'id':'my-task','environment_id':'../unsafe'}):
            notes=[];run=agent.AgentRun('key',notes.append);run.created('my-task');run.terminal=True
            self.getter.return_value=Response(payload=payload)
            with patch.object(agent.requests,'delete') as delete:
                run.cleanup();delete.assert_not_called()
            self.assertTrue(any('未删除云端任务记录' in n for n in notes))

    def test_failed_environment_recycle_does_not_delete_linked_task(self):
        notes=[];run=agent.AgentRun('key',notes.append);run.created('my-task');run.observe_environment('env-my');run.terminal=True
        with patch.object(agent.requests,'delete',return_value=Response(status=500)) as delete:
            run.cleanup()
        delete.assert_called_once_with(agent.ENV_ENDPOINT+'/env-my',
            headers=dict(run.headers,Accept='application/json'),timeout=(5,5),allow_redirects=False)
        self.assertTrue(any('回收未确认' in n for n in notes))

    def test_google_error_redaction_and_no_retries(self):
        with patch.object(agent.requests,'post',return_value=Response(status=400,payload={'error':{'message':'bad key=secret'}})) as post, \
             patch.object(agent.requests,'delete') as delete,self.assertRaises(RuntimeError) as error:
            list(agent.agent_stream_events(INPUT,'secret'))
        self.assertNotIn('secret',str(error.exception));post.assert_called_once();delete.assert_not_called()

    def test_sse_multiline_and_missing_terminal(self):
        response=Mock()
        response.iter_lines.return_value=['event: step.delta','data: {"index":0,','data: "delta":{"type":"text","text":"你好"}}','']
        self.assertEqual(list(agent.sse_packets(response))[0]['event_type'],'step.delta')
        response.iter_lines.return_value=['data: [DONE]','']
        self.assertEqual(list(agent.sse_packets(response)),[])

    def test_unauthorized_cannot_cancel_someone_elses_agent(self):
        app.storage.DATABASE_URL='';app.storage.SQLITE_PATH=os.environ['SQLITE_PATH'];app.storage.init_db();app.STORAGE_READY=True
        http=app.app.test_client()
        owner=http.post('/api/auth/register',json={'username':'agent-owner','pin':'123456'}).get_json()
        other=http.post('/api/auth/register',json={'username':'agent-other','pin':'123456'}).get_json()
        owner_client=app.socketio.test_client(app.app);other_client=app.socketio.test_client(app.app)
        callback=Mock(return_value=True)
        config={'id':'google','chat_model':MODEL,'base_url':BASE,'api_key':'test-private-key'}
        def stream(messages,key,cancelled,register_cancel,notify):
            register_cancel(callback)
            other_client.emit('stop_response',{'response_id':'owner-agent','auth_token':other['token']})
            callback.assert_not_called()
            owner_client.emit('stop_response',{'response_id':'owner-agent','auth_token':owner['token']})
            callback.assert_called_once()
            yield {'type':'usage','usage':{'prompt_tokens':1,'completion_tokens':2,'total_tokens':3}}
        try:
            with patch.object(app,'managed_chat_config',return_value=config), \
                 patch.object(app,'agent_stream_events',side_effect=stream), \
                 patch.object(app.socketio,'start_background_task',side_effect=lambda f:f()), \
                 patch.object(app,'managed_web_search_config',side_effect=AssertionError('Agent must not auto-switch')):
                owner_client.emit('message',{'message':'联网搜索资料','api_type':'openai','chat_model_id':'agent-choice',
                    'chat_id':'owner-agent-chat','response_id':'owner-agent','auth_token':owner['token']})
            self.assertIsNone(app.active_response_snapshot('owner-agent').get('upstream_cancel'))
        finally:
            owner_client.disconnect();other_client.disconnect()

    def test_agent_is_not_used_for_compression_or_grok_params(self):
        with patch.object(app,'agent_stream_events') as stream:
            with self.assertRaises(ValueError):list(app.openai_stream_events(INPUT,MODEL,BASE,'key',reasoning_effort='high'))
            with self.assertRaises(ValueError):list(app.openai_stream_events(INPUT,MODEL,BASE,'key',native_search_tool='web_search'))
            with self.assertRaises(ValueError):app.compact_stored_context('user','chat','openai',MODEL,base_url=BASE)
            stream.assert_not_called()

    def test_agent_cannot_be_started_as_hidden_search_handoff(self):
        app.storage.DATABASE_URL='';app.storage.SQLITE_PATH=os.environ['SQLITE_PATH'];app.storage.init_db();app.STORAGE_READY=True
        account=app.app.test_client().post('/api/auth/register',json={'username':'no-hidden-agent','pin':'123456'}).get_json()
        client=app.socketio.test_client(app.app)
        config={'web_search_model':MODEL,'base_url':BASE,'api_key':'test-private-key'}
        try:
            with patch.object(app,'managed_web_search_config',return_value=config),patch.object(app,'agent_stream_events') as stream:
                client.emit('message',{'message':'搜一下最新资料','api_type':'openai','model':'ordinary-model',
                    'chat_id':'no-hidden-chat','response_id':'no-hidden-agent','auth_token':account['token']})
                stream.assert_not_called()
                self.assertTrue(any('费用确认' in str(e) for e in client.get_received()))
        finally:client.disconnect()

    def test_known_usage_is_recorded_on_agent_failure(self):
        app.storage.DATABASE_URL='';app.storage.SQLITE_PATH=os.environ['SQLITE_PATH'];app.storage.init_db();app.STORAGE_READY=True
        http=app.app.test_client()
        account=http.post('/api/auth/register',json={'username':'agent-failure','pin':'123456'}).get_json()
        config={'id':'google','chat_model':MODEL,'base_url':BASE,'api_key':'test-private-key'}
        def stream(*args,**kwargs):
            yield {'type':'usage','usage':{'prompt_tokens':10,'completion_tokens':4,'total_tokens':14}}
            raise RuntimeError('Agent simulated failure')
        client=app.socketio.test_client(app.app)
        try:
            with patch.object(app,'managed_chat_config',return_value=config),patch.object(app,'agent_stream_events',side_effect=stream), \
                 patch.object(app,'record_usage') as record:
                client.emit('message',{'message':'测试','api_type':'openai','chat_model_id':'agent-choice',
                    'chat_id':'failed-agent-chat','response_id':'failed-agent','auth_token':account['token']})
                self.assertTrue(any(e['name']=='error' for e in client.get_received()))
                record.assert_called_once()
                self.assertEqual(record.call_args.args[2]['total_tokens'],14)
        finally:client.disconnect()


if __name__=='__main__':unittest.main()
