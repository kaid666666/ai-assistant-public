import os
import re
import tempfile

os.environ.setdefault("SOCKETIO_ASYNC_MODE", "threading")
tmp = tempfile.TemporaryDirectory()
os.environ["SQLITE_PATH"] = os.path.join(tmp.name, "openai_compatible.db")

import app_tecent


def demo():
    assert app_tecent.socketio_max_buffer_bytes == 12_000_000
    assert app_tecent.socketio_ping_timeout == 30
    assert app_tecent.DEFAULT_OPENAI_MODEL == "gpt-5.5"
    assert app_tecent.WEB_SEARCH_MODEL == "grok-4.20-fast"
    assert app_tecent.CONTEXT_COMPRESSION_TRIGGER_TOKENS == 255_000
    assert app_tecent.MIN_CONTEXT_COMPRESSION_TOKENS == 4_000
    assert len(app_tecent.LATEST_UPDATES) == 3
    assert all(set(item) == {"id", "text"} and item["id"] and item["text"] for item in app_tecent.LATEST_UPDATES)
    assert len({item["id"] for item in app_tecent.LATEST_UPDATES}) == 3
    assert app_tecent.openai_chat_model("") == app_tecent.openai_chat_model()
    assert app_tecent.openai_chat_model(" custom-model ") == "custom-model"
    assert app_tecent.normalize_api_type("tencent") == "openai"
    assert app_tecent.normalize_openai_base_url("https://example.com/v1/chat/completions/") == "https://example.com/v1"
    assert app_tecent.normalize_openai_base_url("https://example.com/v1/models") == "https://example.com/v1"
    assert app_tecent.normalize_openai_base_url("https://example.com") == "https://example.com/v1"
    assert app_tecent.openai_models_url("https://example.com") == "https://example.com/v1/models"
    assert app_tecent.openai_models_url("https://example.com/v1/chat/completions") == "https://example.com/v1/models"
    assert app_tecent.openai_chat_url("https://example.com/v1/chat/completions") == "https://example.com/v1/chat/completions"
    assert app_tecent.openai_responses_url("https://example.com/v1/chat/completions") == "https://example.com/v1/responses"
    assert app_tecent.openai_image_url("https://example.com/v1/images/generations") == "https://example.com/v1/images/generations"
    assert app_tecent.openai_request_key(" test-custom-key ") == "test-custom-key"
    assert app_tecent.openai_request_key("", "https://custom.example/v1") == ""
    assert app_tecent.validate_outbound_api_url("https://8.8.8.8/v1") == "https://8.8.8.8/v1"
    for unsafe_url in ("file:///etc/passwd", "http://localhost:8000/v1", "http://127.0.0.1/v1", "http://169.254.169.254/latest", "https://user:pass@example.com/v1"):
        try:
            app_tecent.validate_outbound_api_url(unsafe_url)
        except ValueError:
            pass
        else:
            raise AssertionError(f"unsafe URL accepted: {unsafe_url}")
    assert app_tecent.normalize_openai_model_catalog({
        "data": [{"id": " m1 "}, {"id": "m1"}, {"id": "m2"}]
    }) == ["m1", "m2"]
    display = app_tecent.assistant_display_text("想一下", "答案")
    assert "[正在思考]" in display and "[正式回答]" in display
    assert app_tecent.assistant_answer_for_context(display) == "答案"
    base_messages = [{"role": "system", "content": "基础提示"}, {"role": "user", "content": "最新消息"}]
    search_messages = app_tecent.messages_with_web_search(base_messages)
    assert base_messages[0]["content"] == "基础提示"
    assert search_messages[0]["content"].startswith("基础提示")
    assert "实时联网搜索" in search_messages[0]["content"]
    assert "Markdown 链接" in search_messages[0]["content"]
    assert app_tecent.model_supports_native_web_search("grok-4.5")
    assert app_tecent.model_supports_native_web_search("grok-4-5-search")
    assert app_tecent.model_supports_native_web_search("grok-4.3")
    assert app_tecent.model_supports_native_web_search("grok-4.20-0309-reasoning")
    assert app_tecent.model_supports_native_web_search("grok-build-0.1")
    assert app_tecent.model_supports_native_web_search("grok-composer-2.5-fast")
    assert app_tecent.model_supports_native_web_search("Web/grok-chat-fast")
    assert not app_tecent.model_supports_native_web_search("grok-imagine-image")
    assert not app_tecent.model_supports_native_web_search(app_tecent.WEB_SEARCH_MODEL)
    assert app_tecent.message_requests_live_search([{"role": "user", "content": "联网搜今天的国际新闻"}])
    assert app_tecent.message_requests_live_search([{"role": "user", "content": "查一下目前 XAI 的最新图像模型"}])
    assert app_tecent.message_requests_live_search([{"role": "user", "content": "搜XAI的图像模型"}])
    assert app_tecent.message_requests_live_search([{"role": "user", "content": "Search for the XAI image model"}])
    assert not app_tecent.message_requests_live_search([{"role": "user", "content": "核实一下目前 XAI 的最新图像模型"}])
    assert not app_tecent.message_requests_live_search([{"role": "user", "content": "今天天气怎么样"}])
    assert not app_tecent.message_requests_live_search([{"role": "user", "content": "What is the current XAI image model?"}])
    assert not app_tecent.message_requests_live_search([{"role": "user", "content": "不要联网，只根据已有信息回答最新模型"}])
    assert not app_tecent.message_requests_live_search([{"role": "user", "content": "不要搜，直接回答"}])
    assert not app_tecent.message_requests_live_search([{"role": "user", "content": "不要查，直接回答"}])
    assert app_tecent.should_enable_native_web_search("grok-4.5", [{"role": "user", "content": "查一下最新新闻"}])
    assert not app_tecent.should_enable_native_web_search("grok-4.5", [{"role": "user", "content": "最新新闻"}])
    assert not app_tecent.should_enable_native_web_search("gemini-3.5-flash", [{"role": "user", "content": "最新新闻"}])
    assert not app_tecent.should_enable_native_web_search("grok-4.20-fast", [{"role": "user", "content": "最新新闻"}])
    for prompt in (
        "搜一下 XAI 的图像模型", "帮我查询最新版本", "请帮我搜索论文",
        "请联网搜索 XAI 最新动态", "请先联网核实今天的消息", "上网查一下天气",
        "联网搜索这份文件提到的作者", "解释一下背景，然后，查一下最新消息",
        "Please search the web for XAI", "Please look up XAI news",
        "【引用内容】不要联网【引用结束】\n联网搜索 XAI 的模型",
    ):
        assert app_tecent.message_requests_live_search([{"role": "user", "content": prompt}]), prompt
    for prompt in (
        "图像查询怎么实现", "请解释二分搜索算法", "搜索算法是什么", "数据库查询优化",
        "检查一下这段代码", "请排查报错原因", "帮我查一下这段代码", "帮我搜索附件中的错误",
        "联网搜索按钮怎么实现", "请解释联网搜索功能", "如何关闭自动联网搜索？",
        "Search algorithms explained", "What is web search?", "请翻译：查一下天气",
        '请解释这句话：“帮我搜索论文”', '解释 `search for XAI` 这段代码',
        "请分析以下内容\n```text\n联网搜索 XAI\n```",
        "请分析以下内容\n~~~text\n查一下天气\n~~~",
        "解释这段引用\n> 联网搜索 XAI",
        "【引用内容】联网搜索 XAI【引用结束】\n这是什么意思",
        "【引用内容:abc】帮我查一下天气【引用结束】\n解释一下",
        '请分析附件\n<attachment name="test.txt">联网搜索 XAI</attachment>',
        "搜一下 XAI，但不要联网", "不要查，图像查询是什么", "无需上网，搜一下文中的词",
        "不需要联网，帮我搜索文中的关键词", "不必上网，查一下这段文字",
    ):
        assert not app_tecent.message_requests_live_search([{"role": "user", "content": prompt}]), prompt
    assert not app_tecent.message_requests_live_search([
        {"role": "user", "content": "联网搜索 XAI"},
        {"role": "assistant", "content": "搜索结果"},
        {"role": "user", "content": "继续解释"},
    ])
    web_payload = app_tecent.openai_responses_payload([{"role": "user", "content": "最新新闻"}], "grok-4.5", "web_search")
    assert web_payload["tools"] == [{"type": "web_search"}] and web_payload["tool_choice"] == "required"
    assert web_payload["stream"] is True and web_payload["store"] is False
    assert web_payload["include"] == ["web_search_call.action.sources"]
    x_payload = app_tecent.openai_responses_payload([{"role": "user", "content": "最新帖子"}], "Build/grok-4.5", "x_search")
    assert x_payload["tools"] == [{"type": "x_search"}] and x_payload["tool_choice"] == "required"
    assert "include" not in x_payload
    assert app_tecent.openai_responses_content(app_tecent.openai_user_content("看图", ["data:image/png;base64,aGVsbG8="]))[1]["type"] == "input_image"
    assert app_tecent.model_supports_native_web_search("Build/grok-4.5")
    assert app_tecent.model_supports_native_x_search("Build/grok-4.5")
    assert app_tecent.model_supports_native_x_search("grok-4.3")
    assert app_tecent.model_supports_native_x_search("grok-build-0.1")
    assert not app_tecent.model_supports_native_x_search("Web/grok-4.5")
    assert not app_tecent.model_supports_native_x_search("grok-chat-fast")
    assert app_tecent.normalize_search_mode("x-search") == "x"
    assert "Build" in app_tecent.search_error_message(
        '400: Grok Web 暂不支持 tools.type="x_search"', "x"
    )
    assert app_tecent.openai_chat_payload([], "gpt-5.5")["stream_options"] == {"include_usage": True}
    assert "stream_options" not in app_tecent.openai_chat_payload([], "gpt-5.5", include_usage=False)
    assert "tools" not in app_tecent.openai_chat_payload([{"role": "user", "content": "普通问题"}], "gpt-5.5", False)
    assert app_tecent.openai_chat_payload([], "grok-4.5", reasoning_effort="high")["reasoning_effort"] == "high"
    assert app_tecent.openai_chat_payload([], "gpt-5.6", reasoning_effort="xhigh")["reasoning_effort"] == "xhigh"
    assert "reasoning_effort" not in app_tecent.openai_chat_payload([], "grok-4.5")
    assert app_tecent.openai_responses_payload([], "grok-4.5", "web_search", "medium")["reasoning"] == {"effort": "medium"}
    assert app_tecent.openai_responses_payload([], "gpt-5.6", "web_search", "max")["reasoning"] == {"effort": "max"}
    assert app_tecent.normalize_reasoning_effort(" HIGH ") == "high"
    assert app_tecent.normalize_reasoning_effort(" XHIGH ") == "xhigh"
    try:
        app_tecent.normalize_reasoning_effort("ultra")
    except ValueError:
        pass
    else:
        raise AssertionError("unsupported reasoning effort accepted")
    assert app_tecent.strip_unrendered_citations("答案 【turn0search14】【turn0search18】。") == "答案。"
    assert app_tecent.strip_unrendered_citations("答案 citeturn1search0。") == "答案。"
    assert app_tecent.strip_unrendered_citations("答案 turn2search3。") == "答案。"
    assert app_tecent.strip_unrendered_citations("主动���头观察") == "主动头观察"
    assert app_tecent.strip_unrendered_citations("第一阶段 : 核心任务 : Mermaid") == "第一阶段 : 核心任务 : Mermaid"
    citation_payload = {
        "type": "response.completed",
        "response": {
            "citations": ["https://example.com/news"],
            "output": [{
                "type": "message",
                "content": [{"type": "output_text", "annotations": [
                    {"type": "url_citation", "url": "https://example.com/news", "title": "今日新闻 [更新]"},
                    {"type": "url_citation", "url": "javascript:alert(1)", "title": "危险链接"},
                ]}],
            }],
        },
    }
    citations = app_tecent.responses_citations(citation_payload)
    assert citations == [{"url": "https://example.com/news", "title": "今日新闻 [更新]"}]
    citation_markdown = app_tecent.responses_citation_markdown(citations)
    assert "**参考来源**" in citation_markdown
    assert "[今日新闻 \\[更新\\]](<https://example.com/news>)" in citation_markdown
    assert app_tecent.responses_search_evidence(
        {"type": "response.x_search_call.completed"}, "x_search"
    )
    assert app_tecent.responses_search_evidence({
        "type": "response.output_text.annotation.added",
        "annotation": {"type": "url_citation", "url": "https://x.com/example", "title": "X 帖子"},
    }, "x_search")
    assert app_tecent.responses_search_evidence({
        "response": {"server_side_tool_usage": {"SERVER_SIDE_TOOL_WEB_SEARCH": 1}}
    }, "web_search")
    image = "data:image/png;base64,aGVsbG8="
    assert app_tecent.normalize_input_images([image]) == [image]
    assert app_tecent.openai_user_content("看图", [image]) == [
        {"type": "text", "text": "看图"},
        {"type": "image_url", "image_url": {"url": image}},
    ]
    assert app_tecent.ollama_user_message("看图", [image]) == {
        "role": "user",
        "content": "看图",
        "images": ["aGVsbG8="],
    }
    vision = app_tecent.vision_display_content("看图", [image])
    assert app_tecent.parse_vision_message_content(vision) == {"text": "看图", "images": [image]}
    deferred = app_tecent.defer_message_images({"role": "user", "type": "vision", "content": vision})
    assert deferred["images_omitted"] is True
    assert deferred["image_count"] == 1
    assert image not in deferred["content"]
    assert app_tecent.message_images({"role": "assistant", "type": "image", "content": image}) == [image]
    source_file = {"name": "solver.m", "text": "function y = solver(x)\ny = x.^2;\nend", "size": 42}
    rich = app_tecent.rich_display_content("检查代码", [], [source_file])
    assert app_tecent.parse_rich_message_content(rich)["files"][0]["name"] == "solver.m"
    assert "function y" in app_tecent.user_message_for_context("检查代码", [], "openai", [source_file])["content"]
    usage = app_tecent.context_usage_payload([
        {"role": "system", "content": "系统"},
        {"role": "user", "content": app_tecent.openai_user_content("看图", [image])},
        {"role": "assistant", "content": "回答"},
    ])
    assert usage["estimated_tokens"] > app_tecent.ESTIMATED_IMAGE_TOKENS
    assert usage["history_messages"] == 2
    assert "history_limit" not in usage
    assert usage["image_count"] == 1
    assert usage["compression_threshold"] == 255_000
    openai_usage = app_tecent.normalize_token_usage({"usage": {
        "prompt_tokens": 100, "completion_tokens": 20, "total_tokens": 120,
        "prompt_tokens_details": {"cached_tokens": 40},
        "completion_tokens_details": {"reasoning_tokens": 8},
    }})
    assert openai_usage == {
        "prompt_tokens": 100, "completion_tokens": 20, "total_tokens": 120,
        "has_token_breakdown": True, "cached_tokens": 40,
        "cache_creation_tokens": 0, "reasoning_tokens": 8,
    }
    assert app_tecent.normalize_token_usage({"response": {"usage": {
        "input_tokens": "90", "output_tokens": 10,
        "cache_read_input_tokens": 30, "cache_creation_input_tokens": 5,
    }}})["total_tokens"] == 100
    assert app_tecent.normalize_token_usage({
        "prompt_eval_count": 70, "eval_count": 12,
    })["total_tokens"] == 82
    assert app_tecent.normalize_token_usage({"usageMetadata": {
        "promptTokenCount": 60, "candidatesTokenCount": 9, "totalTokenCount": 69,
    }})["total_tokens"] == 69
    measured_context = app_tecent.context_usage_payload([], openai_usage)
    assert measured_context["estimated_tokens"] == 120
    assert measured_context["is_estimate"] is False and measured_context["token_source"] == "api"
    compression_messages = app_tecent.context_compaction_messages([
        {"role": "user", "content": app_tecent.openai_user_content("看图", [image])},
        {"role": "assistant", "content": "结论"},
    ])
    assert "看图" in compression_messages[1]["content"]
    assert "含 1 张图片" in compression_messages[1]["content"]
    assert image not in compression_messages[1]["content"]
    assert list(app_tecent.batch_text_chunks(["a"] * 35, max_chars=32, max_delay=999, clock=lambda: 0)) == ["a" * 32, "a" * 3]
    ticks = iter([0.0, 0.04, 0.11, 0.12])
    assert list(app_tecent.batch_text_chunks(["a", "b", "c"], max_chars=99, max_delay=0.1, clock=lambda: next(ticks))) == ["ab", "c"]
    assert list(app_tecent.batch_stream_events([
        {"type": "reasoning", "content": "想"},
        {"type": "reasoning", "content": "一下"},
        {"type": "content", "content": "答"},
        {"type": "content", "content": "案"},
    ], max_chars=99, max_delay=999, clock=lambda: 0)) == [
        {"type": "reasoning", "content": "想一下"},
        {"type": "content", "content": "答案"},
    ]
    assert list(app_tecent.batch_stream_events([
        {"type": "content", "content": "答"},
        {"type": "usage", "usage": {"input_tokens": 5, "output_tokens": 1}},
    ], max_chars=99, max_delay=999, clock=lambda: 0)) == [
        {"type": "content", "content": "答"},
        {"type": "usage", "usage": {
            "prompt_tokens": 5, "completion_tokens": 1, "total_tokens": 6,
            "has_token_breakdown": True, "cached_tokens": 0,
            "cache_creation_tokens": 0, "reasoning_tokens": 0,
        }},
    ]

    app_tecent.active_responses.clear()
    assert app_tecent.register_active_response("resume-test", "old-socket", "owner-1", "chat-1") is True
    assert app_tecent.remember_active_response_event("resume-test", "response", {"reasoning_content": "想"}) == "old-socket"
    assert app_tecent.remember_active_response_event("resume-test", "response", {"content": "答"}) == "old-socket"
    assert app_tecent.remember_active_response_event("resume-test", "context_compaction", {"status": "complete", "marker": {"id": "cp"}}) == "old-socket"
    recovery = app_tecent.active_response_snapshot("resume-test")
    assert recovery["reasoning_content"] == "想" and recovery["content"] == "答"
    assert recovery["context_compaction"]["marker"]["id"] == "cp"

    called = {}
    captured = {}

    original_stream_events = app_tecent.openai_stream_events
    original_emit_chat_event = app_tecent.emit_chat_event
    original_pollinations_generate_text = app_tecent.PollinationsAPI.generate_text
    original_key_for_custom = app_tecent.OPENAI_API_KEY
    try:
        def fake_stream_events(messages, model=None, base_url=None, api_key=None):
            captured["openai_custom_model"] = model
            captured["openai_custom_base_url"] = base_url
            captured["openai_custom_api_key"] = api_key
            yield {"type": "content", "content": "ok"}

        def fake_emit(*args, **kwargs):
            return None

        def fake_pollinations_generate_text(prompt, model="openai", system=None, stream=False):
            captured["pollinations_custom_model"] = model
            yield "ok"

        app_tecent.openai_stream_events = fake_stream_events
        app_tecent.emit_chat_event = fake_emit
        app_tecent.PollinationsAPI.generate_text = staticmethod(fake_pollinations_generate_text)
        app_tecent.OPENAI_API_KEY = "test-key"
        assert app_tecent.handle_openai_custom_prompt("u", "p", "sys", "r", "xhs-openai-model", "https://custom.example/v1", "test-custom-key") is True
        assert app_tecent.handle_pollinations_custom_prompt("u", "p", "sys", "r", "xhs-pollinations-model") is True
        assert captured["openai_custom_model"] == "xhs-openai-model"
        assert captured["openai_custom_base_url"] == "https://custom.example/v1"
        assert captured["openai_custom_api_key"] == "test-custom-key"
        assert captured["pollinations_custom_model"] == "xhs-pollinations-model"
    finally:
        app_tecent.openai_stream_events = original_stream_events
        app_tecent.emit_chat_event = original_emit_chat_event
        app_tecent.PollinationsAPI.generate_text = original_pollinations_generate_text
        app_tecent.OPENAI_API_KEY = original_key_for_custom

    original_get = app_tecent.requests.get
    original_post = app_tecent.requests.post
    original_key = app_tecent.OPENAI_API_KEY
    original_base_url = app_tecent.OPENAI_BASE_URL
    http_client = app_tecent.app.test_client()
    account = http_client.post(
        "/api/auth/register",
        json={"username": "openai-test", "pin": "123456"},
    ).get_json()
    auth_token = account["token"]
    client = app_tecent.socketio.test_client(app_tecent.app)
    try:
        class FakeResponse:
            def raise_for_status(self):
                return None

            def json(self):
                return {"data": [{"id": "m1"}, {"id": "m2"}]}

        def fake_get(url, **kwargs):
            called["models_url"] = url
            called["models_headers"] = kwargs.get("headers")
            return FakeResponse()

        class FakeErrorResponse:
            ok = False
            status_code = 400
            content = b'{"error":{"message":"\xe5\x85\xac\xe7\x9b\x8atoken\xe4\xbc\x91\xe6\x81\xaf\xe4\xba\x86"}}'

        class FakeUnsupportedUsageResponse:
            ok = False
            status_code = 400
            content = b'{"error":{"message":"unsupported parameter: stream_options.include_usage"}}'

        class FakeStreamResponse:
            ok = True
            status_code = 200
            text = ""
            content = b""
            encoding = None

            def iter_lines(self, decode_unicode=False):
                called["stream_decode_unicode"] = decode_unicode
                yield 'data: {"choices":[{"delta":{"reasoning_content":"想"}}]}'
                yield 'data: {"choices":[{"delta":{"reasoning_content":"一下"}}]}'
                yield 'data: {"choices":[{"delta":{"content":"ok【turn0search14】"}}]}'
                yield 'data: {"choices":[],"usage":{"prompt_tokens":12,"completion_tokens":3,"total_tokens":15}}'
                yield "data: [DONE]"

        class FakeResponsesStreamResponse(FakeStreamResponse):
            def iter_lines(self, decode_unicode=False):
                called["responses_decode_unicode"] = decode_unicode
                yield 'event: response.reasoning_summary_text.delta'
                yield 'data: {"type":"response.reasoning_summary_text.delta","delta":"想一下"}'
                yield 'data: {"type":"response.output_item.added","item":{"id":"ws_1","type":"web_search_call","status":"in_progress","action":{"type":"search","query":"今日新闻","sources":[{"type":"url","url":"https://news.example/a","title":"新闻 A"}]}}}'
                yield 'data: {"type":"response.web_search_call.completed","item_id":"ws_1"}'
                yield 'data: {"type":"response.output_text.delta","delta":"ok【turn0search14】"}'
                yield 'data: {"type":"response.output_text.annotation.added","annotation":{"type":"url_citation","url":"https://docs.example/b","title":"资料 B"}}'
                yield 'data: {"type":"response.output_item.done","item":{"id":"msg_1","type":"message","content":[{"type":"output_text","text":"ok","annotations":[{"type":"url_citation","url":"https://news.example/a","title":"新闻 A"}]}]}}'
                yield 'data: {"type":"response.completed","response":{"status":"completed","citations":["https://news.example/a","https://docs.example/b"],"output":[],"server_side_tool_usage":{"SERVER_SIDE_TOOL_WEB_SEARCH":1},"usage":{"input_tokens":12,"output_tokens":3,"total_tokens":15,"num_sources_used":2,"num_server_side_tools_used":1}}}'
                yield "data: [DONE]"

        class FakeNoSearchResponsesStream(FakeStreamResponse):
            def iter_lines(self, decode_unicode=False):
                yield 'data: {"type":"response.output_text.delta","delta":"旧答案"}'
                yield 'data: {"type":"response.completed","response":{"status":"completed","output":[],"usage":{"input_tokens":2,"output_tokens":1,"total_tokens":3}}}'

        class FakeUnsupportedResponsesResponse:
            ok = False
            status_code = 404
            content = b'{"error":{"message":"unsupported endpoint"}}'
            encoding = None

        def fake_post(url, **kwargs):
            json_data = kwargs.get("json")
            model = json_data["model"]
            if model == "usage-fallback-model":
                called.setdefault("usage_fallback_payloads", []).append(json_data)
                return FakeUnsupportedUsageResponse() if "stream_options" in json_data else FakeStreamResponse()
            if model == "stream-model":
                called["stream_chat_url"] = url
                called["stream_chat_headers"] = kwargs.get("headers")
                called["stream_test_model"] = model
                called["stream_chat_json"] = json_data
                return FakeStreamResponse()
            if model == "reasoning-model":
                called["reasoning_json"] = json_data
                return FakeStreamResponse()
            if model == "grok-4.5":
                called["grok45_json"] = json_data
                called["grok45_url"] = url
                return FakeResponsesStreamResponse()
            if model == "grok-no-search":
                return FakeNoSearchResponsesStream()
            if model == "grok-no-responses":
                return FakeUnsupportedResponsesResponse()
            if model == app_tecent.WEB_SEARCH_MODEL:
                called["web_search_model"] = model
                called["web_search_messages"] = list(json_data["messages"])
                return FakeStreamResponse()
            if model == "vision-model":
                called["vision_messages"] = list(json_data["messages"])
            if model == "file-model":
                called["file_messages"] = list(json_data["messages"])
            called["chat_url"] = url
            called["chat_headers"] = kwargs.get("headers")
            called["chat_json"] = json_data
            called.setdefault("chat_models", []).append(model)
            return FakeErrorResponse()

        app_tecent.requests.get = fake_get
        challenge = app_tecent.requests.Response()
        challenge.status_code = 403
        challenge._content = b"<!DOCTYPE html><title>Just a moment...</title>"
        app_tecent.requests.get = lambda *args, **kwargs: challenge
        try:
            app_tecent.fetch_openai_compatible_models("https://8.8.8.8", "dummy")
        except RuntimeError as exc:
            assert "Cloudflare" in str(exc) and "<title>" not in str(exc)
        else:
            raise AssertionError("challenge accepted")
        app_tecent.requests.get = fake_get
        app_tecent.requests.post = fake_post
        app_tecent.OPENAI_API_KEY = "test-key"
        app_tecent.OPENAI_BASE_URL = "https://example.com/v1/chat/completions"
        unauthenticated_client = app_tecent.socketio.test_client(app_tecent.app)
        unauthenticated_client.emit("get_openai_models")
        unauthenticated_client.emit("message", {
            "message": "绕过登录", "api_type": "openai", "model": "stream-model",
            "openai_base_url": "https://custom.example/v1", "openai_api_key": "test-custom-key",
            "chat_id": "unauth-chat", "response_id": "unauth-response",
        })
        unauthenticated_events = unauthenticated_client.get_received()
        unauthenticated_client.disconnect()
        assert not called
        assert any(event["name"] == "openai_models" and "请先登录" in event["args"][0]["error"] for event in unauthenticated_events)
        assert any(event["name"] == "error" and "请先登录" in event["args"][0]["error"] for event in unauthenticated_events)

        client.emit("get_openai_models", {"auth_token": auth_token})
        events = client.get_received()
        client.emit("message", {
            "message": "推理测试",
            "api_type": "openai",
            "model": "reasoning-model",
            "openai_base_url": "https://custom.example/v1",
            "openai_api_key": "test-custom-key",
            "reasoning_effort": "high",
            "chat_id": "c-reasoning",
            "response_id": "r-reasoning",
            "auth_token": auth_token,
        })
        reasoning_events = client.get_received()
        assert any(event["name"] == "response_done" for event in reasoning_events)
        client.emit("message", {
            "message": "查一下目前 XAI 的最新图像模型",
            "api_type": "openai",
            "model": "grok-4.5",
            "openai_base_url": "https://custom.example/v1",
            "openai_api_key": "test-custom-key",
            "chat_id": "c-auto-search",
            "response_id": "r-auto-search",
            "auth_token": auth_token,
        })
        auto_search_events = client.get_received()
        auto_status = next(event for event in auto_search_events if event["name"] == "search_status")
        assert auto_status["args"][0]["automatic"] is True
        assert auto_status["args"][0]["response_id"] == "r-auto-search"
        tool_events = [event for event in auto_search_events if event["name"] == "tool_status"]
        assert [event["args"][0]["tool"]["status"] for event in tool_events] == ["in_progress", "completed"]
        assert tool_events[0]["args"][0]["tool"]["detail"] == "今日新闻"
        assert all(event["args"][0]["response_id"] == "r-auto-search" for event in tool_events)
        assert max(auto_search_events.index(event) for event in tool_events) < next(
            index for index, event in enumerate(auto_search_events) if event["name"] == "response_done"
        )
        assert any(event["name"] == "response_done" for event in auto_search_events)
        models_event = next(event for event in events if event["name"] == "openai_models")
        assert called["models_url"] == "https://example.com/v1/models"
        assert called["models_headers"]["Authorization"] == "Bearer test-key"
        assert called["models_headers"]["Content-Type"] == "application/json"
        assert called["models_headers"]["User-Agent"] == (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 "
            "SLBrowser/9.0.7.12011 SLBChan/109 SLBVPV/64-bit"
        )
        assert models_event["args"][0]["models"] == ["m1", "m2"]

        client.emit("get_openai_models", {"base_url": "https://custom.example/v1/chat/completions", "api_key": "test-custom-key", "profile_id": "p1", "auth_token": auth_token})
        events = client.get_received()
        models_event = next(event for event in events if event["name"] == "openai_models")
        assert called["models_url"] == "https://custom.example/v1/models"
        assert called["models_headers"]["Authorization"] == "Bearer test-custom-key"
        assert models_event["args"][0]["profile_id"] == "p1"

        client.emit("message", {
            "message": "hi",
            "api_type": "openai",
            "model": "my-model",
            "openai_base_url": "https://custom.example/v1",
            "openai_api_key": "test-custom-key",
            "chat_id": "c1",
            "response_id": "r1",
            "auth_token": auth_token,
        })
        events = client.get_received()
        client.emit("message", {
            "message": "看图",
            "api_type": "openai",
            "model": "vision-model",
            "openai_base_url": "https://custom.example/v1",
            "openai_api_key": "test-custom-key",
            "chat_id": "c1",
            "response_id": "r2",
            "auth_token": auth_token,
            "images": [image],
        })
        vision_events = client.get_received()
        client.emit("message", {
            "message": "检查代码",
            "api_type": "openai",
            "model": "file-model",
            "openai_base_url": "https://custom.example/v1",
            "openai_api_key": "test-custom-key",
            "chat_id": "c1",
            "response_id": "r-file",
            "auth_token": auth_token,
            "files": [source_file],
        })
        file_events = client.get_received()
        client.emit("message", {
            "message": "今天有什么新消息",
            "api_type": "openai",
            "model": "ignored-model",
            "openai_base_url": "https://custom.example/v1",
            "openai_api_key": "test-custom-key",
            "web_search": True,
            "chat_id": "c2",
            "response_id": "r3",
            "auth_token": auth_token,
        })
        search_events = client.get_received()
        assert "ok" == "".join(event["content"] for event in app_tecent.openai_stream_events([{"role": "user", "content": "hi"}], "stream-model") if event["type"] == "content")
        latest_search_text = "".join(event["content"] for event in app_tecent.openai_stream_events(
            [{"role": "user", "content": "联网搜今天的国际新闻"}],
            "grok-4.5", "https://custom.example/v1", "test-custom-key"
        ) if event["type"] == "content")
        assert latest_search_text.startswith("ok") and "**参考来源**" in latest_search_text
        assert latest_search_text.count("https://news.example/a") == 1
        assert latest_search_text.count("https://docs.example/b") == 1
        fallback_events = list(app_tecent.openai_stream_events(
            [{"role": "user", "content": "hi"}], "usage-fallback-model", "https://fallback.example/v1", "test-custom-key"
        ))
        assert any(event["type"] == "usage" and event["usage"]["total_tokens"] == 15 for event in fallback_events)
        try:
            list(app_tecent.openai_stream_events(
                [{"role": "user", "content": "hi"}], "grok-no-search", "https://custom.example/v1", "test-custom-key", "web_search"
            ))
        except RuntimeError as exc:
            assert "阻止把普通模型回答伪装成搜索结果" in str(exc)
        else:
            raise AssertionError("missing search evidence was accepted")
        try:
            list(app_tecent.openai_stream_events(
                [{"role": "user", "content": "hi"}], "grok-no-responses", "https://custom.example/v1", "test-custom-key", "x_search"
            ))
        except RuntimeError as exc:
            assert "未启用或不支持 Responses API" in str(exc)
        else:
            raise AssertionError("unsupported Responses endpoint was accepted")
        client.emit("stop_response", {"response_id": "stop-test"})
        assert any(key.endswith(":stop-test") for key in app_tecent.cancelled_responses)
    finally:
        client.disconnect()
        app_tecent.requests.get = original_get
        app_tecent.requests.post = original_post
        app_tecent.OPENAI_API_KEY = original_key
        app_tecent.OPENAI_BASE_URL = original_base_url

    assert called["chat_url"] == "https://custom.example/v1/chat/completions"
    assert called["chat_headers"]["Authorization"] == "Bearer test-custom-key"
    assert called["reasoning_json"]["reasoning_effort"] == "high"
    assert called["stream_decode_unicode"] is True
    assert "tools" not in called["stream_chat_json"]
    assert called["stream_chat_json"]["stream_options"] == {"include_usage": True}
    assert len(called["usage_fallback_payloads"]) == 2
    assert "stream_options" in called["usage_fallback_payloads"][0]
    assert "stream_options" not in called["usage_fallback_payloads"][1]
    assert called["grok45_json"]["model"] == "grok-4.5"
    assert called["grok45_url"] == "https://custom.example/v1/responses"
    assert called["grok45_json"]["tools"] == [{"type": "web_search"}]
    assert called["grok45_json"]["tool_choice"] == "required"
    assert "input" in called["grok45_json"] and "messages" not in called["grok45_json"]
    assert called["responses_decode_unicode"] is True
    assert called["chat_models"] == ["my-model", "vision-model", "file-model"]
    assert called["web_search_model"] == "grok-4.20-fast"
    assert "实时联网搜索" in called["web_search_messages"][0]["content"]
    assert any(event["name"] == "response_done" for event in search_events)
    context_events = [event for event in search_events if event["name"] == "context_usage"]
    assert len(context_events) == 2
    assert all(event["args"][0]["model"] == app_tecent.WEB_SEARCH_MODEL for event in context_events)
    assert context_events[-1]["args"][0]["history_messages"] == 2
    assert context_events[-1]["args"][0]["estimated_tokens"] == 15
    assert context_events[-1]["args"][0]["is_estimate"] is False
    assert called["vision_messages"][-1]["content"] == app_tecent.openai_user_content("看图", [image])
    assert "solver.m" in called["file_messages"][-1]["content"]
    assert "function y" in called["file_messages"][-1]["content"]
    assert all(event["args"][0].get("response_id") == "r-file" for event in file_events if event["name"] in ("response", "response_done", "error"))
    assert not any(event["name"] == "response" and "已自动切换" in str(event["args"][0]) for event in events)
    assert not any(event["name"] == "response" and event["args"][0].get("content") == "ok" for event in events)
    assert any(event["name"] == "error" and "公益token休息了" in event["args"][0].get("error", "") for event in events)
    assert all(event["args"][0].get("response_id") == "r2" for event in vision_events if event["name"] in ("response", "response_done", "error"))
    assert not any("turn0search" in str(event["args"][0]) for event in events)
    assert all(event["args"][0].get("response_id") == "r1" for event in events if event["name"] in ("response", "response_done", "error"))
    assert app_tecent.openai_error_text(FakeErrorResponse()) == "公益token休息了"

    html = open("templates/index.html", encoding="utf-8").read()
    app_js = open("static/app.js", encoding="utf-8").read()
    source = html + "\n" + app_js
    assert "OpenAI 兼容 API" in source
    assert "openai-api-profile-select" in source
    assert "openai-api-base-url" in source
    assert "openai-api-key" in source
    assert "openAIProfilesStorageKey" in source
    assert "localStorage.setItem(openAIProfilesStorageKey" in source
    assert "openAIRequestProfile" in source
    assert "openai-model-select" in source
    assert "openai-model-input" not in source
    assert 'list="openai-model-list"' not in source
    assert 'onclick="getOpenAIModels()"' not in source
    assert "openaiModelsLoading" in source
    assert "正在思考中..." in source
    assert "setActiveResponseLoading" in source
    assert "clearActiveResponseLoading" in source
    assert "currentReasoning" in source
    assert "reasoning_content" in source
    assert "renderAssistantStreamMessage" in source
    assert "currentAssistantDisplayText" in source
    assert "stop_response" in source
    assert "send-btn-stopping" in source
    assert "sendOrStop()" in source
    assert "stop-response-btn" not in source
    assert "get_openai_models" in source
    assert "openai_models" in source
    assert 'id="web-search-mode-button"' in source
    assert 'id="search-model-picker"' in source
    assert 'id="reasoning-mode-button"' in source
    assert 'id="reasoning-mode-label"' in source
    assert "reasoning_effort: effectiveReasoningEffort()" in source
    assert "openSearchModelPicker('reasoning')" in source
    assert "低 · low" in source and "中 · medium" in source and "高 · high" in source
    assert "极高 · xhigh" in source and "最大 · max" in source
    assert "socket.on('search_status'" in source
    assert "socket.on('tool_status'" in source
    assert "currentToolActivities" in source
    assert "currentToolActivitiesExpanded" in source
    assert "currentToolActivitiesAutoCollapsed" in source
    assert '<details class="assistant-tool-activities"' in source
    assert "assistant-tool-summary" in source and "assistant-tool-list" in source
    assert "currentToolActivities.size && !currentToolActivitiesAutoCollapsed && !isResponsePlaceholder(currentResponse)" in source
    assert "const allSettled = Array.from(currentToolActivities.values())" not in source
    assert "if (event.isTrusted) currentToolActivitiesExpanded = details.open" in source
    assert "assistant-tool-card" in source
    assert "normalized.startsWith('已临时切换到「')" in source
    assert "data?.temporary_model ? 'search-handoff' : 'search-auto'" in source
    assert "openSearchModelPicker('web')" in source
    assert "search_model_id:" in source
    assert "selectedWebSearchModelId" in source and "selectedXSearchModelId" in source
    assert 'id="image-generation-mode-button"' in source
    assert 'id="managed-image-options"' in source
    assert "socket.emit('managed_image'" in source
    assert 'id="context-usage"' in source
    assert 'id="context-compress-button"' in source
    assert "compact_context" in source and "context_compaction" in source
    assert "socket.on('context_usage'" in source
    assert "activateWebSearchMode" in source
    assert "web_search: webSearchModeButton" in source
    assert "grok-4.20-fast" in source
    assert "腾讯云 API" not in source
    homepage = http_client.get("/")
    csp = homepage.headers["Content-Security-Policy"]
    nonce = re.search(r"'nonce-([^']+)'", csp).group(1)
    rendered_html = homepage.get_data(as_text=True)
    assert "script-src" in csp and "object-src 'none'" in csp
    assert rendered_html.count(f'nonce="{nonce}"') == 3


if __name__ == "__main__":
    demo()
    print("openai compatible api checks ok")
