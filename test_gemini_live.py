"""No API keys/network billing: exercise routing, Live events and real WS frames."""
from contextlib import contextmanager
import json
import os
from pathlib import Path
import socket
import sys
import tempfile
import threading
import time
import types
import unittest
from unittest.mock import Mock, patch

from wsproto import ConnectionType, WSConnection
from wsproto.events import AcceptConnection, BytesMessage, CloseConnection, Ping, Pong, Request, TextMessage

sys.modules['config_local'] = types.ModuleType('config_local')
temp_db = tempfile.TemporaryDirectory()
os.environ.update(SOCKETIO_ASYNC_MODE='threading', DATABASE_URL='',
                  SQLITE_PATH=str(Path(temp_db.name) / 'live.db'))
import gemini_live as live
import app_tecent as app

BASE = 'https://generativelanguage.googleapis.com/v1beta/openai'
MODEL = 'gemini-3.8-live-extended-thinking'
MESSAGES = [{'role': 'system', 'content': '用中文回答'}, {'role': 'user', 'content': '你好'}]


def server(text='', **extra):
    value = dict(extra)
    if text:
        value['outputTranscription'] = {'text': text}
    return {'serverContent': value}


@contextmanager
def fake_connection(packets, captured):
    values = iter(packets)
    connection = Mock()
    connection.receive.side_effect = lambda deadline, cancelled: next(values)
    connection.send_json.side_effect = captured.append
    try:
        yield connection
    finally:
        captured.append('closed')


class LiveTests(unittest.TestCase):
    def collect(self, packets, model=MODEL, effort='high'):
        sent = []
        with patch.object(live, '_connect', side_effect=lambda *args: fake_connection(packets, sent)):
            result = list(live.live_stream_events(MESSAGES, model, 'test-key', effort))
        self.assertEqual(sent[-1], 'closed')
        return result, sent

    def test_restricted_routing(self):
        self.assertTrue(live.is_google_live(BASE, MODEL))
        self.assertTrue(live.is_google_live(BASE + '/v1', 'models/' + MODEL))
        for url in ('http://generativelanguage.googleapis.com/v1beta/openai', BASE.replace('googleapis.com','googleapis.com.evil.test'),
                    BASE.replace('.com/', '.com:8443/'), 'https://example.com/v1', BASE.replace('https://','https://user:pass@')):
            self.assertFalse(live.is_google_live(url, MODEL), url)
        self.assertFalse(live.is_google_live(BASE, 'gemini-3.8-flash'))

    def test_setup_history_and_image_conversion(self):
        image = {'type': 'image_url', 'image_url': {'url': 'data:image/png;base64,aGk='}}
        messages = MESSAGES + [{'role': 'assistant', 'content': '你好！'},
                               {'role': 'user', 'content': [{'type': 'text', 'text': '分析'}, image]}]
        setup, content = live.live_request(messages, MODEL, 'high')
        self.assertEqual(setup['setup']['model'], 'models/' + MODEL)
        self.assertEqual(setup['setup']['generationConfig']['thinkingConfig'], {'thinkingLevel': 'HIGH'})
        self.assertEqual(setup['setup']['generationConfig']['responseModalities'], ['AUDIO'])
        self.assertIn('outputAudioTranscription', setup['setup'])
        self.assertEqual(setup['setup']['systemInstruction']['parts'][0]['text'], '用中文回答')
        self.assertEqual([t['role'] for t in content['clientContent']['turns']], ['user','model','user'])
        self.assertEqual(content['clientContent']['turns'][-1]['parts'][1]['inlineData']['mimeType'], 'image/png')
        self.assertNotIn('reasoning_effort', json.dumps(setup))
        automatic, _ = live.live_request(MESSAGES, MODEL)
        self.assertEqual(automatic['setup']['generationConfig']['thinkingConfig'], {'thinkingLevel': 'LOW'})
        plain, _ = live.live_request(MESSAGES, 'gemini-3.8-live')
        self.assertNotIn('thinkingConfig', plain['setup']['generationConfig'])
        for role, content in [('user', [dict(image, image_url={'url': 'https://127.0.0.1/secret'})]), ('tool','hello')]:
            with self.assertRaises(ValueError):
                live.live_request([{'role': role, 'content': content}], MODEL)
        with self.assertRaises(ValueError):
            live.live_request(MESSAGES, 'gemini-3.8-live', 'high')

    def test_wait_for_idle_not_first_turn_complete(self):
        events, sent = self.collect([
            {'setupComplete': {}}, server('正在分析。', turnComplete=True, interactionStatus='IN_PROGRESS'),
            {'usageMetadata': {'promptTokenCount':12,'responseTokenCount':8,'totalTokenCount':20}},
            server('最终答案。', turnComplete=True, interaction_status='IDLE'),
            {'serverContent': {'outputTranscription': {'text': '不应该读取'}}},
        ])
        self.assertEqual(''.join(e.get('content','') for e in events), '正在分析。最终答案。')
        self.assertEqual(events[-1]['usage']['total_tokens'],20)
        self.assertEqual(len(sent),3)  # setup, one complete history, closed

    def test_audio_is_not_retained_and_transcript_not_duplicated(self):
        events, _ = self.collect([
            {'setupComplete':{}},
            server(modelTurn={'parts':[{'inlineData':{'mimeType':'audio/pcm','data':'audio-marker'}},
                                       {'text':'不重复的后备正文'},{'text':'思考摘要','thought':True}]}),
            server('文字答案', interactionStatus='IDLE'),
        ])
        self.assertEqual(events,[{'type':'reasoning','content':'思考摘要'},{'type':'content','content':'文字答案'}])
        self.assertNotIn('audio-marker',str(events))

    def test_plain_live_finishes_on_turn_complete(self):
        events,_=self.collect([{'setupComplete':{}},server('完成',turnComplete=True)],'gemini-3.8-live','')
        self.assertEqual(events[0]['content'],'完成')

    def test_no_transcript_is_an_error(self):
        with self.assertRaisesRegex(RuntimeError,'未返回文字转录'):
            self.collect([{'setupComplete':{}},server(interactionStatus='IDLE')])

    def test_failure_does_not_retry_or_disclose_key(self):
        with self.assertRaises(RuntimeError) as error:
            self.collect([{'error':{'message':'bad test-key'}}])
        self.assertNotIn('test-key',str(error.exception))
        self.assertIn('已隐藏',str(error.exception))
        for packet in (server(interrupted=True), {'goAway':{}}, {'toolCall':{'functionCalls':[{'name':'do_it'}]}}):
            if 'goAway' in packet:
                packet['goAway']={'timeLeft':'1s'}
            with self.assertRaises(RuntimeError):
                self.collect([{'setupComplete':{}},packet])

    def test_cancel_while_waiting_closes_connection(self):
        sent=[]
        @contextmanager
        def connection(*args):
            conn=Mock()
            conn.receive.side_effect=live._Cancelled()
            try: yield conn
            finally: sent.append('closed')
        with patch.object(live,'_connect',connection):
            self.assertEqual(list(live.live_stream_events(MESSAGES,MODEL,'key')),[])
        self.assertEqual(sent,['closed'])

    def test_real_websocket_frames_handshake_ping_fragmentation(self):
        client,peer=socket.socketpair()
        client.settimeout(.3);peer.settimeout(3)
        recorded=[];errors=[]
        def serve():
            ws=WSConnection(ConnectionType.SERVER)
            parts=[]
            try:
                while True:
                    data=peer.recv(65536)
                    if not data: break
                    ws.receive_data(data)
                    for event in ws.events():
                        if isinstance(event,Request):
                            recorded.append(event.target)
                            peer.sendall(ws.send(AcceptConnection()))
                        elif isinstance(event,TextMessage):
                            parts.append(event.data)
                            if not event.message_finished: continue
                            packet=json.loads(''.join(parts));parts=[];recorded.append(packet)
                            if 'setup' in packet:
                                if packet['setup']['generationConfig'].get('thinkingConfig',{}).get('thinkingLevel') not in {'LOW','MEDIUM','HIGH'}:
                                    peer.sendall(ws.send(CloseConnection(code=1007,reason='Thinking level must be specified for this model.')))
                                    return
                                peer.sendall(ws.send(Ping(payload=b'ok')))
                                peer.sendall(ws.send(BytesMessage(data=b'{"setupComplete":{}}')))
                            elif 'clientContent' in packet:
                                data=json.dumps(server('真实分片',interactionStatus='IDLE')).encode()
                                peer.sendall(ws.send(BytesMessage(data=data[:7],message_finished=False)))
                                peer.sendall(ws.send(BytesMessage(data=data[7:])))
                        elif isinstance(event,Pong): recorded.append('pong')
                        elif isinstance(event,CloseConnection): return
            except BaseException as exc: errors.append(exc)
            finally:peer.close()
        thread=threading.Thread(target=serve)
        thread.start()
        ctx=Mock();ctx.wrap_socket.return_value=client
        try:
            with patch.object(live.socket,'create_connection',return_value=client), \
                 patch.object(live.ssl,'create_default_context',return_value=ctx):
                result=list(live.live_stream_events(MESSAGES,MODEL,'local-only-key'))
            self.assertEqual(result,[{'type':'content','content':'真实分片'}])
            self.assertIn('BidiGenerateContent?key=local-only-key',recorded[0])
            self.assertIn('pong',recorded)
            setup = next(item['setup'] for item in recorded if isinstance(item,dict) and 'setup' in item)
            self.assertEqual(setup['generationConfig']['thinkingConfig']['thinkingLevel'],'LOW')
            ctx.wrap_socket.assert_called_once_with(client,server_hostname=live.HOST)
        finally:
            client.close();thread.join(4)
        self.assertFalse(thread.is_alive())
        self.assertEqual(errors,[])

    def test_socket_limits_timeout_and_eof(self):
        conn=live._LiveSocket(Mock())
        with self.assertRaises(TimeoutError):conn.receive(time.monotonic()-1,lambda:False)
        with self.assertRaises(live._Cancelled):conn.receive(time.monotonic()+10,lambda:True)
        conn.sock.recv.return_value=b''
        with self.assertRaisesRegex(RuntimeError,'提前断开'):conn.receive(time.monotonic()+1,lambda:False)
        with patch.object(live,'MAX_REQUEST_BYTES',2),self.assertRaises(ValueError):conn.send_json({'x':'large'})

    def test_fragment_limit_and_handshake_rejection(self):
        conn=live._LiveSocket(Mock())
        conn.pending=iter([BytesMessage(data=b'x'*4,message_finished=False)])
        with patch.object(live,'MAX_MESSAGE_BYTES',3),self.assertRaisesRegex(ValueError,'响应包过大'):
            conn.receive(time.monotonic()+1,lambda:False)
        from wsproto.events import RejectConnection
        conn.pending=iter([RejectConnection(status_code=403)])
        with self.assertRaisesRegex(RuntimeError,'HTTP 403'):
            conn.receive(time.monotonic()+1,lambda:False)

    def test_tls_failure_closes_raw_socket(self):
        raw=Mock()
        context=Mock();context.wrap_socket.side_effect=OSError('do not expose internal network details')
        with patch.object(live.socket,'create_connection',return_value=raw), \
             patch.object(live.ssl,'create_default_context',return_value=context), \
             self.assertRaisesRegex(RuntimeError,'网络连接失败'):
            list(live.live_stream_events(MESSAGES,MODEL,'test-private-key'))
        raw.close.assert_called_once()

    def test_close_1007_keeps_safe_reason_and_request_phase(self):
        secret = 'private-test-key'
        conn = live._LiveSocket(Mock(), secret)
        conn.send_event = Mock()
        conn.send_json({'setup': {'model': 'models/' + MODEL}})
        conn.pending = iter([CloseConnection(code=1007, reason='Unknown name thinkingConfig; key=' + secret)])
        with self.assertRaises(RuntimeError) as error:
            conn.receive(time.monotonic() + 1, lambda: False)
        text = str(error.exception)
        self.assertIn('1007', text)
        self.assertIn('尚未提交提问', text)
        self.assertIn('Unknown name thinkingConfig', text)
        self.assertNotIn(secret, text)
        conn.send_json({'clientContent': {'turns': []}})
        conn.pending = iter([CloseConnection(code=1007, reason='Request contains an invalid argument.')])
        with self.assertRaisesRegex(RuntimeError, '已提交提问及历史.*Request contains an invalid argument'):
            conn.receive(time.monotonic() + 1, lambda: False)

    def test_close_diagnostics_redact_before_truncation(self):
        secret = 'private/key+one'
        reason = ('Unknown model; https://example.com/private?key=other-secret '
                  'access_token=unknown-token ' + live.quote(secret, safe='') + ' ' + secret + '\n' + 'x' * 1000)
        text = live.safe_live_error(reason, secret)
        for sensitive in (secret, live.quote(secret, safe=''), 'example.com', 'other-secret', 'unknown-token', '\n'):
            self.assertNotIn(sensitive, text)
        self.assertLessEqual(len(text), 600)
        self.assertIn('Unknown model', text)
        for reason in ('Authorization: Bearer test-other-key', '"api_key": "test-other-key"',
                       'key=test-other-key', 'Bearer test-other-key'):
            self.assertNotIn('test-other-key', live.safe_live_error(reason))
        conn = live._LiveSocket(Mock())
        conn.pending = iter([CloseConnection(code=1007)])
        with self.assertRaisesRegex(RuntimeError, '上游未提供详细原因'):
            conn.receive(time.monotonic() + 1, lambda: False)

    def test_router_never_posts_live_to_chat_completions(self):
        with patch.object(app,'live_stream_events',return_value=iter([{'type':'content','content':'ok'}])) as stream, \
             patch.object(app.requests,'post') as post:
            self.assertEqual(list(app.openai_stream_events(MESSAGES,MODEL,BASE+'/v1','key',reasoning_effort='high'))[0]['content'],'ok')
            stream.assert_called_once_with(MESSAGES,MODEL,'key','high',None)
            post.assert_not_called()
        self.assertEqual(app.google_reasoning_efforts(BASE,'gemini-3.8-live'),[])

    def test_socketio_auth_history_persistence_and_loading(self):
        app.storage.DATABASE_URL='';app.storage.SQLITE_PATH=os.environ['SQLITE_PATH'];app.storage.init_db()
        app.STORAGE_READY=True
        http=app.app.test_client()
        account=http.post('/api/auth/register',json={'username':'live-test','pin':'123456'}).get_json()
        config={'id':'google','chat_model':MODEL,'base_url':BASE,'api_key':'test-private-key'}
        captured=[]
        def stream(messages,model,key,effort,cancelled):
            captured.append(messages)
            self.assertIsNotNone(cancelled)
            yield {'type':'content','content':'Live 回答'}
            yield {'type':'usage','usage':{'prompt_tokens':11,'completion_tokens':8,'total_tokens':19}}
        client=app.socketio.test_client(app.app)
        try:
            with patch.object(app,'managed_chat_config',return_value=config),patch.object(app,'live_stream_events',side_effect=stream):
                client.emit('message',{'message':'第一问','api_type':'openai','chat_model_id':'live-choice',
                                      'chat_id':'live-chat','response_id':'r1'})
                self.assertEqual(captured,[])
                client.get_received()
                for i in (1,2):
                    client.emit('message',{'message':f'第{i}问','api_type':'openai','chat_model_id':'live-choice',
                        'chat_id':'live-chat','response_id':f'r{i}','auth_token':account['token']})
                    events=client.get_received()
                    self.assertTrue(any(e['name']=='live_status' for e in events),events)
                    self.assertTrue(any(e['name']=='response_done' for e in events),events)
                    self.assertNotIn('test-private-key',str(events))
            self.assertTrue(any(m.get('content')=='Live 回答' for m in captured[1]))
            history=http.get('/api/chats/live-chat',headers={'Authorization':'Bearer '+account['token']}).get_json()
            self.assertEqual(len(history['messages']),4)
        finally:client.disconnect()


if __name__=='__main__':
    unittest.main()
