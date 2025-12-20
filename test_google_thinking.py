"""Offline Google channel metadata and actual outgoing request regressions."""
import os
import sys
import tempfile
import types
import unittest
import copy
from unittest.mock import Mock, patch

sys.modules['config_local'] = types.ModuleType('config_local')
temp_db = tempfile.TemporaryDirectory()
os.environ.update(SOCKETIO_ASYNC_MODE='threading', DATABASE_URL='',
                  SQLITE_PATH=os.path.join(temp_db.name, 'google.db'))
import app_tecent as app

BASE = 'https://generativelanguage.googleapis.com/v1beta/openai'


class GoogleThinkingTests(unittest.TestCase):
    def test_urls(self):
        for base in (BASE, BASE + '/', BASE + '/v1', BASE + '/v1/chat/completions'):
            self.assertEqual(app.openai_chat_url(base), BASE + '/chat/completions')
            self.assertEqual(app.openai_models_url(base), BASE + '/models')
        self.assertEqual(app.normalize_openai_base_url('https://example.com/openai/v1'),
                         'https://example.com/openai/v1')

    def test_model_levels(self):
        for model in ('gemini-2.5-pro', 'gemini-2.5-flash', 'models/gemini-3-flash-preview', 'gemini-3.1-pro-preview'):
            self.assertEqual(app.google_reasoning_efforts(BASE, model), ['low', 'medium', 'high'])
        self.assertEqual(app.google_reasoning_efforts(BASE, 'gemini-3-pro-preview'), ['low', 'high'])
        for model in ('gemini-2.0-flash', 'gemini-2.5-flash-image', 'gemini-embedding-001', 'gemma-3'):
            self.assertEqual(app.google_reasoning_efforts(BASE, model), [])
        self.assertIsNone(app.google_reasoning_efforts('https://example.com/v1', 'gemini-3-pro-preview'))

    def test_public_metadata_has_no_credentials(self):
        config = dict(id='google', search_model_id='choice', name='Google', chat_model='gemini-2.5-pro',
                      base_url=BASE, api_key='offline-secret', sort_order=0, position=0)
        with patch.object(app, 'managed_search_configs', return_value=[config]):
            profiles = app.public_chat_api_profiles()
        self.assertEqual(profiles[0]['models'][0]['reasoning_efforts'], ['low', 'medium', 'high'])
        self.assertNotIn('api_key', str(profiles))
        self.assertNotIn(BASE, str(profiles))

    def test_outgoing_effort_and_default(self):
        response = Mock(ok=True)
        response.iter_lines.return_value = ['data: [DONE]']
        for effort in ('', 'low', 'medium', 'high'):
            with patch.object(app, 'validate_outbound_api_url', side_effect=lambda value: value), \
                 patch.object(app.requests, 'post', return_value=response) as post:
                list(app.openai_stream_events([{'role': 'user', 'content': '你好'}],
                     'gemini-2.5-flash', BASE + '/v1', 'offline-key', reasoning_effort=effort))
            self.assertEqual(post.call_args.args[0], BASE + '/chat/completions')
            body = post.call_args.kwargs['json']
            self.assertEqual(body['model'], 'gemini-2.5-flash')
            self.assertEqual(body.get('reasoning_effort', ''), effort)
            self.assertNotIn('thinking_config', body)
            if not effort:
                self.assertNotIn('reasoning_effort', body)

    def test_reject_invalid_before_upstream(self):
        for model, effort in [('gemini-3-pro-preview', 'medium'), ('gemini-2.5-pro', 'max')]:
            with patch.object(app.requests, 'post') as post, self.assertRaises(ValueError):
                list(app.openai_stream_events([], model, BASE, 'offline-key', reasoning_effort=effort))
            post.assert_not_called()

    def test_preview_without_developer_instruction_preserves_history_and_images(self):
        model = 'models/antigravity-preview-09-2026'
        image = {'type': 'image_url', 'image_url': {'url': 'data:image/png;base64,aGk='}}
        messages = [{'role':'system','content':'请用中文回答'},
                    {'role':'developer','content':[{'type':'text','text':'保持简洁'}]},
                    {'role':'user','content':[{'type':'text','text':'看图片'},image]},
                    {'role':'assistant','content':'之前的回复'},
                    {'role':'system','content':'压缩后的历史摘要'},
                    {'role':'user','content':'继续这个问题'}]
        original = copy.deepcopy(messages)
        prepared = app.google_chat_messages(messages, model, BASE)
        self.assertEqual(messages, original)
        self.assertEqual([m['role'] for m in prepared], ['user','assistant','user'])
        first = prepared[0]['content']
        self.assertIn('请用中文回答', str(first))
        self.assertIn('保持简洁', str(first))
        self.assertIn(image, first)
        self.assertEqual(prepared[1]['content'], '之前的回复')
        self.assertIn('压缩后的历史摘要', prepared[2]['content'])
        self.assertTrue(prepared[2]['content'].endswith('继续这个问题'))

    def test_preview_adaptation_is_model_and_provider_scoped(self):
        messages = [{'role':'system','content':'规则'}, {'role':'user','content':'你好'}]
        for base, model in [('https://example.com/v1','antigravity-preview-09-2026'),
                            (BASE,'gemini-3.8-flash'),(BASE,'antigravity-preview-future')]:
            self.assertIs(app.google_chat_messages(messages, model, base),messages)

    def test_preview_outgoing_request_does_not_use_instruction_roles_or_retry(self):
        messages = [{'role':'system','content':'回答规则'}, {'role':'user','content':'你好'}]
        def google_response(url, **kwargs):
            body = kwargs['json']
            self.assertEqual(url, 'https://generativelanguage.googleapis.com/v1beta/interactions')
            self.assertNotIn('model',body)
            self.assertEqual(body['agent'],'antigravity-preview-09-2026')
            self.assertEqual(body['environment'],'remote')
            self.assertIn('回答规则',str(body['input']))
            response = Mock(ok=True)
            response.iter_lines.return_value = [
                'data: {"event_type":"interaction.created","interaction":{"id":"test-id","environment_id":"env-test"}}','',
                'data: {"event_type":"step.start","index":0,"step":{"type":"model_output"}}','',
                'data: {"event_type":"step.delta","index":0,"delta":{"type":"text","text":"ok"}}','',
                'data: {"event_type":"interaction.completed","interaction":{"status":"completed"}}','',
            ]
            return response
        with patch.object(app,'validate_outbound_api_url',side_effect=lambda x:x), \
             patch.object(app.requests,'post',side_effect=google_response) as post, \
             patch.object(app.requests,'delete',return_value=Mock(ok=True)):
            events = list(app.openai_stream_events(messages,'models/antigravity-preview-09-2026',BASE,'offline-key'))
        self.assertEqual(''.join(e.get('content','') for e in events),'ok')
        self.assertEqual(post.call_count,1)
        self.assertEqual(messages[0]['role'],'system')


if __name__ == '__main__':
    unittest.main()
