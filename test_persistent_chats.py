import json
import os
import tempfile


tmp = tempfile.TemporaryDirectory()
os.environ.setdefault("SOCKETIO_ASYNC_MODE", "threading")
os.environ["SQLITE_PATH"] = os.path.join(tmp.name, "chat_history.db")

import app_tecent


def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def demo():
    # Guard the Flask fix: key-only session access must vary cached responses by Cookie.
    from flask import Flask, session

    session_app = Flask("session-cache-regression")
    session_app.config["SECRET_KEY"] = "session-cache-test-key"

    @session_app.get("/")
    def session_keys():
        return {"logged_in": "user_id" in session}

    assert "Cookie" in session_app.test_client().get("/").vary

    app_tecent.storage.SQLITE_PATH = os.environ["SQLITE_PATH"]
    app_tecent.storage.DATABASE_URL = ""
    app_tecent.storage.init_db()
    app_tecent.STORAGE_READY = True

    client = app_tecent.app.test_client()
    home = client.get("/")
    assert home.headers["X-Content-Type-Options"] == "nosniff"
    assert home.headers["X-Frame-Options"] == "SAMEORIGIN"
    assert home.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    assert home.headers["Permissions-Policy"] == "camera=(), microphone=(), geolocation=()"
    assert "immutable" in client.get("/static/app.js?v=test").headers["Cache-Control"]
    assert client.get("/static/favicon.ico").headers["Cache-Control"] == "public, max-age=3600"
    health = client.get("/healthz")
    assert health.status_code == 200 and health.get_json()["ok"] is True
    assert health.headers["Cache-Control"] == "no-store"
    original_heartbeat_token = app_tecent.DB_HEARTBEAT_TOKEN
    original_is_postgres = app_tecent.storage.is_postgres
    original_set_setting = app_tecent.storage.set_setting
    heartbeat_writes = []
    try:
        app_tecent.DB_HEARTBEAT_TOKEN = ""
        assert client.post("/internal/db-heartbeat").status_code == 503
        app_tecent.DB_HEARTBEAT_TOKEN = "test-heartbeat-secret"
        assert client.post("/internal/db-heartbeat", headers={"Authorization": "Bearer wrong"}).status_code == 401
        assert client.post("/internal/db-heartbeat", headers={"Authorization": "Bearer test-heartbeat-secret"}).status_code == 503
        app_tecent.storage.is_postgres = lambda: True
        app_tecent.storage.set_setting = lambda key, value: heartbeat_writes.append((key, value))
        app_tecent.STORAGE_READY = False
        heartbeat = client.post("/internal/db-heartbeat", headers={"Authorization": "Bearer test-heartbeat-secret"})
        assert heartbeat.status_code == 200 and heartbeat.get_json() == {"ok": True, "storage": "postgresql"}
        assert heartbeat.headers["Cache-Control"] == "no-store"
        assert heartbeat_writes and heartbeat_writes[0][0] == "database_heartbeat"
        assert heartbeat_writes[0][1].isdigit() and app_tecent.STORAGE_READY is True
    finally:
        app_tecent.DB_HEARTBEAT_TOKEN = original_heartbeat_token
        app_tecent.storage.is_postgres = original_is_postgres
        app_tecent.storage.set_setting = original_set_setting
    for _ in range(app_tecent.LOGIN_ATTEMPT_LIMIT):
        failed = client.post("/api/auth/login", json={"username": "brute", "pin": "wrong"})
        assert failed.status_code == 401
    limited = client.post("/api/auth/login", json={"username": "brute", "pin": "wrong"})
    assert limited.status_code == 429
    app_tecent.clear_login_failures(("127.0.0.1", "brute"))

    register = client.post("/api/auth/register", json={"username": "alice", "pin": "123456"})
    assert register.status_code == 200, register.get_data(as_text=True)
    alice = register.get_json()
    alice_token = alice["token"]

    create = client.post("/api/chats", json={"id": "chat-a", "title": "新对话"}, headers=auth_header(alice_token))
    assert create.status_code == 200

    recovery_client = app_tecent.socketio.test_client(app_tecent.app)
    assert app_tecent.register_active_response("recover-live", "old-socket", alice["user"]["id"], "chat-a")
    app_tecent.remember_active_response_event("recover-live", "response", {
        "content": "已经生成的部分",
        "reasoning_content": "恢复思路",
    })
    recovery_client.emit("resume_response", {
        "response_id": "recover-live",
        "chat_id": "chat-a",
        "auth_token": alice_token,
    })
    recovered_events = recovery_client.get_received()
    assert any(event["name"] == "response_resumed" for event in recovered_events)
    snapshot = next(event["args"][0] for event in recovered_events if event["name"] == "response")
    assert snapshot["snapshot"] is True
    assert snapshot["content"] == "已经生成的部分"
    assert snapshot["reasoning_content"] == "恢复思路"
    app_tecent.emit_chat_event("old-socket", "recover-live", "response", {"content": "继续"})
    continued = recovery_client.get_received()
    assert any(event["name"] == "response" and event["args"][0].get("content") == "继续" for event in continued)
    app_tecent.finish_response("old-socket", "recover-live")
    assert any(event["name"] == "response_done" for event in recovery_client.get_received())
    recovery_client.disconnect()

    called = {}
    original_post = app_tecent.requests.post
    original_key = app_tecent.OPENAI_API_KEY
    try:
        class FakeStreamResponse:
            ok = True
            status_code = 200
            text = ""
            content = b""
            encoding = None

            def iter_lines(self, decode_unicode=False):
                yield 'data: {"choices":[{"delta":{"reasoning_content":"why "}}]}'
                yield 'data: {"choices":[{"delta":{"reasoning_content":"because"}}]}'
                yield 'data: {"choices":[{"delta":{"content":"stored reply"}}]}'
                yield "data: [DONE]"

        def fake_post(url, **kwargs):
            called["messages"] = kwargs["json"]["messages"]
            return FakeStreamResponse()

        app_tecent.requests.post = fake_post
        app_tecent.OPENAI_API_KEY = "test-key"
        socket_client = app_tecent.socketio.test_client(app_tecent.app)
        socket_client.emit("message", {
            "message": "hello",
            "display_message": "hello",
            "api_type": "openai",
            "model": "m",
            "chat_id": "chat-a",
            "response_id": "r1",
            "auth_token": alice_token,
        })
        events = socket_client.get_received()
        socket_client.disconnect()
    finally:
        app_tecent.requests.post = original_post
        app_tecent.OPENAI_API_KEY = original_key

    assert any(event["name"] == "response_done" for event in events)
    response_events = [event for event in events if event["name"] == "response"]
    reasoning_text = "".join(event["args"][0].get("reasoning_content", "") for event in response_events)
    answer_text = "".join(event["args"][0].get("content", "") for event in response_events)
    assert reasoning_text == "why because"
    assert answer_text == "stored reply"
    assert called["messages"][-1] == {"role": "user", "content": "hello"}

    listed = client.get("/api/chats", headers=auth_header(alice_token)).get_json()["chats"]
    assert listed[0]["id"] == "chat-a"
    assert listed[0]["messages"] == []
    assert listed[0]["message_count"] == 2
    assert client.post("/api/chats", json={"id": "chat-order-old", "title": "较早使用"}, headers=auth_header(alice_token)).status_code == 200
    assert client.post("/api/chats", json={"id": "chat-order-new", "title": "较近使用"}, headers=auth_header(alice_token)).status_code == 200
    with app_tecent.storage.connect() as conn:
        conn.execute("UPDATE chats SET updated_at = ? WHERE id = ?", ("2000-01-01 00:00:00", "chat-order-old"))
        conn.execute("UPDATE chats SET updated_at = ? WHERE id = ?", ("2001-01-01 00:00:00", "chat-order-new"))
    ordered_ids = [chat["id"] for chat in client.get("/api/chats", headers=auth_header(alice_token)).get_json()["chats"] if chat["id"].startswith("chat-order-")]
    assert ordered_ids == ["chat-order-new", "chat-order-old"]
    assert client.post("/api/chats/chat-order-old/touch", headers=auth_header(alice_token)).status_code == 200
    ordered_ids = [chat["id"] for chat in client.get("/api/chats", headers=auth_header(alice_token)).get_json()["chats"] if chat["id"].startswith("chat-order-")]
    assert ordered_ids == ["chat-order-old", "chat-order-new"]
    for chat_id in ("chat-group-parent", "chat-group-child", "chat-group-grandchild", "chat-group-other"):
        assert client.post("/api/chats", json={"id": chat_id, "title": chat_id}, headers=auth_header(alice_token)).status_code == 200
    with app_tecent.storage.connect() as conn:
        conn.execute("UPDATE chats SET updated_at = ? WHERE id = ?", ("2000-01-01 00:00:00", "chat-group-parent"))
        conn.execute("UPDATE chats SET parent_chat_id = ?, updated_at = ? WHERE id = ?", ("chat-group-parent", "2001-01-01 00:00:00", "chat-group-child"))
        conn.execute("UPDATE chats SET parent_chat_id = ?, updated_at = ? WHERE id = ?", ("chat-group-child", "2004-01-01 00:00:00", "chat-group-grandchild"))
        conn.execute("UPDATE chats SET updated_at = ? WHERE id = ?", ("2003-01-01 00:00:00", "chat-group-other"))
    grouped_ids = [chat["id"] for chat in client.get("/api/chats", headers=auth_header(alice_token)).get_json()["chats"] if chat["id"].startswith("chat-group-")]
    assert grouped_ids == ["chat-group-parent", "chat-group-child", "chat-group-grandchild", "chat-group-other"]
    for chat_id in grouped_ids:
        assert client.delete(f"/api/chats/{chat_id}", headers=auth_header(alice_token)).status_code == 200
    assert client.delete("/api/chats/chat-order-old", headers=auth_header(alice_token)).status_code == 200
    assert client.delete("/api/chats/chat-order-new", headers=auth_header(alice_token)).status_code == 200
    page = client.get("/api/chats/chat-a", headers=auth_header(alice_token)).get_json()
    stored_assistant = app_tecent.assistant_display_text("why because", "stored reply")
    assert [(m["role"], m["content"], m["type"]) for m in page["messages"]] == [
        ("user", "hello", "text"),
        ("assistant", stored_assistant, "text"),
    ]
    context = app_tecent.stored_chat_history(alice["user"]["id"], "chat-a", "openai")
    assert context[-1] == {"role": "assistant", "content": "stored reply"}

    assert client.post("/api/chats", json={"id": "chat-short-compact", "title": "短上下文"}, headers=auth_header(alice_token)).status_code == 200
    assert client.post("/api/chats/chat-short-compact/messages", json={"messages": [
        {"role": "user", "content": "很短的问题", "type": "text"},
        {"role": "assistant", "content": "很短的回答", "type": "text"},
    ]}, headers=auth_header(alice_token)).status_code == 200
    original_generate_summary = app_tecent.generate_context_summary
    summary_calls = []
    app_tecent.generate_context_summary = lambda *args, **kwargs: summary_calls.append(args) or "不应生成"
    short_compact_client = app_tecent.socketio.test_client(app_tecent.app)
    try:
        short_compact_client.emit("compact_context", {
            "chat_id": "chat-short-compact",
            "api_type": "openai",
            "model": "summary-model",
            "openai_base_url": "https://custom.example/v1",
            "openai_api_key": "test-custom-key",
            "auth_token": alice_token,
        })
        short_events = [event["args"][0] for event in short_compact_client.get_received() if event["name"] == "context_compaction"]
    finally:
        short_compact_client.disconnect()
        app_tecent.generate_context_summary = original_generate_summary
    assert [event["status"] for event in short_events] == ["start", "skipped"]
    assert short_events[-1]["reason"] == "当前上下文较短，暂时无需压缩"
    assert not summary_calls
    short_page = client.get("/api/chats/chat-short-compact", headers=auth_header(alice_token)).get_json()
    assert not any(message["type"] == "context_summary" for message in short_page["messages"])

    assert client.post("/api/chats", json={"id": "chat-compact", "title": "压缩测试"}, headers=auth_header(alice_token)).status_code == 200
    assert client.post("/api/chats/chat-compact/messages", json={"messages": [
        {"role": "user", "content": "压缩前问题" * 800, "type": "text"},
        {"role": "assistant", "content": "压缩前回答" * 800, "type": "text"},
    ]}, headers=auth_header(alice_token)).status_code == 200
    original_generate_summary = app_tecent.generate_context_summary
    app_tecent.generate_context_summary = lambda *args, **kwargs: "保留目标与未完成事项"
    compact_client = app_tecent.socketio.test_client(app_tecent.app)
    try:
        compact_client.emit("compact_context", {
            "chat_id": "chat-compact",
            "api_type": "openai",
            "model": "summary-model",
            "openai_base_url": "https://custom.example/v1",
            "openai_api_key": "test-custom-key",
            "auth_token": alice_token,
        })
        compact_events = [event for event in compact_client.get_received() if event["name"] == "context_compaction"]
    finally:
        compact_client.disconnect()
        app_tecent.generate_context_summary = original_generate_summary
    assert [event["args"][0]["status"] for event in compact_events] == ["start", "complete"]
    compact_result = compact_events[-1]["args"][0]
    assert compact_result["marker"]["type"] == "context_summary"
    assert compact_result["round"] == 1
    assert compact_result["after_tokens"] < compact_result["before_tokens"]
    assert client.post("/api/chats/chat-compact/messages", json={"messages": [
        {"role": "user", "content": "压缩后问题", "type": "text"},
        {"role": "assistant", "content": "压缩后回答", "type": "text"},
    ]}, headers=auth_header(alice_token)).status_code == 200
    compact_context = app_tecent.stored_chat_history(alice["user"]["id"], "chat-compact", "openai")
    assert not any("压缩前问题" in message.get("content", "") for message in compact_context)
    assert any("保留目标与未完成事项" in message.get("content", "") for message in compact_context)
    assert compact_context[-2:] == [
        {"role": "user", "content": "压缩后问题"},
        {"role": "assistant", "content": "压缩后回答"},
    ]
    compact_page = client.get("/api/chats/chat-compact", headers=auth_header(alice_token)).get_json()
    assert any(message["type"] == "context_summary" for message in compact_page["messages"])

    assert client.post("/api/chats", json={"id": "chat-no-gain", "title": "无效摘要测试"}, headers=auth_header(alice_token)).status_code == 200
    assert client.post("/api/chats/chat-no-gain/messages", json={"messages": [
        {"role": "user", "content": "原始问题" * 1000, "type": "text"},
        {"role": "assistant", "content": "原始回答" * 1000, "type": "text"},
    ]}, headers=auth_header(alice_token)).status_code == 200
    original_generate_summary = app_tecent.generate_context_summary
    app_tecent.generate_context_summary = lambda *args, **kwargs: "冗长摘要" * 6000
    try:
        no_gain = app_tecent.compact_stored_context(
            alice["user"]["id"], "chat-no-gain", "openai", "summary-model",
            base_url="https://custom.example/v1", api_key="test-custom-key",
        )
    finally:
        app_tecent.generate_context_summary = original_generate_summary
    assert no_gain["skipped"] is True
    assert no_gain["reason"] == "摘要没有缩小上下文，已保留原上下文"
    assert no_gain["after_tokens"] == no_gain["before_tokens"]
    no_gain_page = client.get("/api/chats/chat-no-gain", headers=auth_header(alice_token)).get_json()
    assert not any(message["type"] == "context_summary" for message in no_gain_page["messages"])

    assert client.post("/api/chats", json={"id": "chat-auto-compact", "title": "自动压缩测试"}, headers=auth_header(alice_token)).status_code == 200
    assert client.post("/api/chats/chat-auto-compact/messages", json={"messages": [
        {"role": "user", "content": "旧问题" * 1000, "type": "text"},
        {"role": "assistant", "content": "旧回答" * 1000, "type": "text"},
    ]}, headers=auth_header(alice_token)).status_code == 200
    original_threshold = app_tecent.CONTEXT_COMPRESSION_TRIGGER_TOKENS
    original_generate_summary = app_tecent.generate_context_summary
    original_stream_events = app_tecent.openai_stream_events
    captured_auto = {}
    try:
        app_tecent.CONTEXT_COMPRESSION_TRIGGER_TOKENS = 1
        app_tecent.generate_context_summary = lambda *args, **kwargs: "自动压缩摘要"
        def fake_auto_stream(messages, *args, **kwargs):
            captured_auto["messages"] = messages
            yield {"type": "content", "content": "自动压缩后回复"}
        app_tecent.openai_stream_events = fake_auto_stream
        auto_client = app_tecent.socketio.test_client(app_tecent.app)
        auto_client.emit("message", {
            "message": "新问题",
            "api_type": "openai",
            "model": "auto-model",
            "openai_base_url": "https://custom.example/v1",
            "openai_api_key": "test-custom-key",
            "chat_id": "chat-auto-compact",
            "response_id": "auto-compact-response",
            "auth_token": alice_token,
        })
        auto_events = auto_client.get_received()
        auto_client.disconnect()
    finally:
        app_tecent.CONTEXT_COMPRESSION_TRIGGER_TOKENS = original_threshold
        app_tecent.generate_context_summary = original_generate_summary
        app_tecent.openai_stream_events = original_stream_events
    auto_compaction_events = [event["args"][0] for event in auto_events if event["name"] == "context_compaction"]
    assert [event["status"] for event in auto_compaction_events] == ["start", "complete"]
    assert auto_compaction_events[-1]["before_user"] is True
    assert any("自动压缩摘要" in message.get("content", "") for message in captured_auto["messages"])
    assert not any(message.get("content") == "旧问题" for message in captured_auto["messages"])
    assert captured_auto["messages"][-1] == {"role": "user", "content": "新问题"}
    auto_page = client.get("/api/chats/chat-auto-compact", headers=auth_header(alice_token)).get_json()["messages"]
    assert [message["type"] for message in auto_page] == ["text", "text", "context_summary", "text", "text"]
    auto_marker = next(message for message in auto_page if message["type"] == "context_summary")
    archive = client.post(
        f"/api/chats/chat-auto-compact/compressions/{auto_marker['id']}/archive",
        headers=auth_header(alice_token),
    )
    assert archive.status_code == 200, archive.get_data(as_text=True)
    archive_result = archive.get_json()
    archived_auto_id = archive_result["chat"]["id"]
    assert archive_result["moved"] == 2
    assert archive_result["chat"]["parent_chat_id"] == "chat-auto-compact"
    assert json.loads(archive_result["marker"]["content"])["archive_chat_id"] == archived_auto_id
    archived_page = client.get(f"/api/chats/{archived_auto_id}", headers=auth_header(alice_token)).get_json()["messages"]
    assert [message["content"] for message in archived_page] == ["旧问题" * 1000, "旧回答" * 1000]
    auto_page = client.get("/api/chats/chat-auto-compact", headers=auth_header(alice_token)).get_json()["messages"]
    assert [message["type"] for message in auto_page] == ["context_summary", "text", "text"]
    assert client.post(f"/api/chats/{archived_auto_id}/touch", headers=auth_header(alice_token)).status_code == 200
    grouped_ids = [chat["id"] for chat in client.get("/api/chats", headers=auth_header(alice_token)).get_json()["chats"]]
    assert grouped_ids[grouped_ids.index("chat-auto-compact") + 1] == archived_auto_id
    repeated_archive = client.post(
        f"/api/chats/chat-auto-compact/compressions/{auto_marker['id']}/archive",
        headers=auth_header(alice_token),
    )
    assert repeated_archive.status_code == 200
    assert repeated_archive.get_json()["chat"]["id"] == archived_auto_id

    assert client.post("/api/chats", json={"id": "chat-post-compact", "title": "回复后压缩测试"}, headers=auth_header(alice_token)).status_code == 200
    assert client.post("/api/chats/chat-post-compact/messages", json={"messages": [
        {"role": "user", "content": "已有问题" * 1000, "type": "text"},
        {"role": "assistant", "content": "已有回答" * 1000, "type": "text"},
    ]}, headers=auth_header(alice_token)).status_code == 200
    original_threshold = app_tecent.CONTEXT_COMPRESSION_TRIGGER_TOKENS
    original_generate_summary = app_tecent.generate_context_summary
    original_stream_events = app_tecent.openai_stream_events
    try:
        app_tecent.CONTEXT_COMPRESSION_TRIGGER_TOKENS = 1_000_000
        app_tecent.generate_context_summary = lambda *args, **kwargs: "回复完成后的压缩摘要"
        def fake_measured_stream(messages, *args, **kwargs):
            yield {"type": "content", "content": "把上下文推过阈值的回复"}
            yield {"type": "usage", "usage": {
                "prompt_tokens": 999_900, "completion_tokens": 101, "total_tokens": 1_000_001,
            }}
        app_tecent.openai_stream_events = fake_measured_stream
        post_client = app_tecent.socketio.test_client(app_tecent.app)
        post_client.emit("message", {
            "message": "继续",
            "api_type": "openai",
            "model": "measured-model",
            "openai_base_url": "https://custom.example/v1",
            "openai_api_key": "test-custom-key",
            "chat_id": "chat-post-compact",
            "response_id": "post-compact-response",
            "auth_token": alice_token,
        })
        post_events = post_client.get_received()
        post_client.disconnect()
    finally:
        app_tecent.CONTEXT_COMPRESSION_TRIGGER_TOKENS = original_threshold
        app_tecent.generate_context_summary = original_generate_summary
        app_tecent.openai_stream_events = original_stream_events
    measured_context_events = [event["args"][0] for event in post_events if event["name"] == "context_usage"]
    assert measured_context_events[-1]["estimated_tokens"] == 1_000_001
    assert measured_context_events[-1]["is_estimate"] is False
    post_compaction_events = [event["args"][0] for event in post_events if event["name"] == "context_compaction"]
    assert [event["status"] for event in post_compaction_events] == ["start", "complete"]
    assert post_compaction_events[-1]["after_response"] is True
    assert post_compaction_events[-1]["before_user"] is False
    post_page = client.get("/api/chats/chat-post-compact", headers=auth_header(alice_token)).get_json()["messages"]
    assert post_page[-1]["type"] == "context_summary"

    add_more = client.post("/api/chats/chat-a/messages", json={"messages": [
        {"role": "user", "content": "keep user", "type": "text"},
        {"role": "assistant", "content": "keep assistant", "type": "text"},
    ]}, headers=auth_header(alice_token))
    assert add_more.status_code == 200
    delete_messages = client.delete("/api/chats/chat-a/messages", json={"indexes": [0, 1]}, headers=auth_header(alice_token))
    assert delete_messages.status_code == 200
    assert delete_messages.get_json()["deleted"] == 2
    listed = client.get("/api/chats", headers=auth_header(alice_token)).get_json()["chats"]
    assert listed[0]["messages"] == []
    page = client.get("/api/chats/chat-a", headers=auth_header(alice_token)).get_json()
    assert [(m["role"], m["content"], m["type"]) for m in page["messages"]] == [
        ("user", "keep user", "text"),
        ("assistant", "keep assistant", "text"),
    ]
    context = app_tecent.stored_chat_history(alice["user"]["id"], "chat-a", "openai")
    assert {"role": "user", "content": "hello"} not in context
    assert context[-2:] == [
        {"role": "user", "content": "keep user"},
        {"role": "assistant", "content": "keep assistant"},
    ]

    add_transfer = client.post("/api/chats/chat-a/messages", json={"messages": [
        {"role": "user", "content": "move user", "type": "text"},
        {"role": "assistant", "content": "move assistant", "type": "text"},
    ]}, headers=auth_header(alice_token))
    assert add_transfer.status_code == 200
    move = client.post(
        "/api/chats/chat-a/messages/move",
        json={"indexes": [0, 3], "title": "转移测试"},
        headers=auth_header(alice_token),
    )
    assert move.status_code == 200, move.get_data(as_text=True)
    moved_chat = move.get_json()["chat"]
    assert moved_chat["title"] == "转移测试"
    assert [(m["role"], m["content"], m["type"]) for m in moved_chat["messages"]] == [
        ("user", "keep user", "text"),
        ("assistant", "move assistant", "text"),
    ]
    listed = client.get("/api/chats", headers=auth_header(alice_token)).get_json()["chats"]
    original_chat = next(chat for chat in listed if chat["id"] == "chat-a")
    persisted_moved_chat = next(chat for chat in listed if chat["id"] == moved_chat["id"])
    assert original_chat["messages"] == []
    assert persisted_moved_chat["messages"] == []
    original_page = client.get("/api/chats/chat-a", headers=auth_header(alice_token)).get_json()
    moved_page = client.get(f"/api/chats/{moved_chat['id']}", headers=auth_header(alice_token)).get_json()
    assert [(m["role"], m["content"], m["type"]) for m in original_page["messages"]] == [
        ("assistant", "keep assistant", "text"),
        ("user", "move user", "text"),
    ]
    assert [(m["role"], m["content"], m["type"]) for m in moved_page["messages"]] == [
        ("user", "keep user", "text"),
        ("assistant", "move assistant", "text"),
    ]
    context = app_tecent.stored_chat_history(alice["user"]["id"], "chat-a", "openai")
    assert {"role": "user", "content": "keep user"} not in context
    assert {"role": "assistant", "content": "move assistant"} not in context
    moved_context = app_tecent.stored_chat_history(alice["user"]["id"], moved_chat["id"], "ollama")
    assert moved_context == [
        {"role": "user", "content": "keep user"},
        {"role": "assistant", "content": "move assistant"},
    ]

    bulk = client.post("/api/chats/chat-a/messages", json={"messages": [
        {"role": "user", "content": f"bulk {index}", "type": "text"} for index in range(85)
    ]}, headers=auth_header(alice_token))
    assert bulk.status_code == 200
    unlimited_context = app_tecent.stored_chat_history(alice["user"]["id"], "chat-a", "ollama")
    assert [message["content"] for message in unlimited_context if message["content"].startswith("bulk ")] == [
        f"bulk {index}" for index in range(85)
    ]
    recent_page = client.get("/api/chats/chat-a?limit=50", headers=auth_header(alice_token)).get_json()
    assert len(recent_page["messages"]) == 50
    assert recent_page["has_more"] is True
    assert recent_page["older_count"] > 0
    assert recent_page["messages"][-1]["content"] == "bulk 84"
    older_page = client.get(
        f"/api/chats/chat-a?limit=50&before={recent_page['messages'][0]['position']}",
        headers=auth_header(alice_token),
    ).get_json()
    assert older_page["messages"][0]["content"] == "keep assistant"
    delete_by_id = client.delete(
        "/api/chats/chat-a/messages",
        json={"message_ids": [recent_page["messages"][-1]["id"]]},
        headers=auth_header(alice_token),
    )
    assert delete_by_id.status_code == 200
    assert delete_by_id.get_json()["deleted"] == 1

    image = "data:image/png;base64,aGVsbG8="
    vision = app_tecent.vision_display_content("看图", [image])
    source_text = "function y = square_value(x)\ny = x.^2;\nend"
    rich = app_tecent.rich_display_content("检查 MATLAB", [], [{"name": "square_value.m", "text": source_text, "size": 48}])
    image_chat = client.post("/api/chats", json={"id": "chat-img", "title": "图片与附件"}, headers=auth_header(alice_token))
    assert image_chat.status_code == 200
    add_images = client.post("/api/chats/chat-img/messages", json={"messages": [
        {"role": "user", "content": vision, "type": "vision"},
        {"role": "assistant", "content": image, "type": "image"},
        {"role": "user", "content": rich, "type": "rich"},
    ]}, headers=auth_header(alice_token))
    assert add_images.status_code == 200
    listed_text = client.get("/api/chats", headers=auth_header(alice_token)).get_data(as_text=True)
    assert image not in listed_text
    image_page_response = client.get("/api/chats/chat-img", headers=auth_header(alice_token))
    image_page_text = image_page_response.get_data(as_text=True)
    image_page = image_page_response.get_json()
    assert image not in image_page_text
    assert image_page["messages"][0]["images_omitted"] is True
    assert image_page["messages"][0]["image_count"] == 1
    assert image not in image_page["messages"][0]["content"]
    assert image_page["messages"][1]["images_omitted"] is True
    assert image_page["messages"][1]["content"] == ""
    rich_message = image_page["messages"][2]
    assert rich_message["files_omitted"] is True
    assert rich_message["file_count"] == 1
    assert source_text not in rich_message["content"]
    assert "square_value.m" in rich_message["content"]
    stored_files = client.get(
        f"/api/chats/chat-img/messages/{rich_message['id']}/files",
        headers=auth_header(alice_token),
    ).get_json()
    assert stored_files["files"][0]["text"] == source_text
    user_images = client.get(
        f"/api/chats/chat-img/messages/{image_page['messages'][0]['id']}/images",
        headers=auth_header(alice_token),
    ).get_json()
    assert user_images["images"] == [image]
    full_image_page = client.get("/api/chats/chat-img?include_images=1", headers=auth_header(alice_token)).get_data(as_text=True)
    assert image in full_image_page
    assert source_text not in full_image_page

    bob = client.post("/api/auth/register", json={"username": "bob", "pin": "123456"}).get_json()
    assert client.get("/api/chats", headers=auth_header(bob["token"])).get_json()["chats"] == []

    logout_user = client.post("/api/auth/register", json={"username": "logout-me", "pin": "123456"}).get_json()
    logout_token = logout_user["token"]
    assert client.post("/api/auth/logout", headers=auth_header(logout_token)).status_code == 200
    assert client.get("/api/auth/me", headers=auth_header(logout_token)).status_code == 401

    removable = client.post("/api/auth/register", json={"username": "remove-me", "pin": "567890"}).get_json()
    removable_token = removable["token"]
    assert client.post("/api/chats", json={"id": "remove-chat", "title": "待删除"}, headers=auth_header(removable_token)).status_code == 200
    wrong_delete = client.delete("/api/auth/account", json={"pin": "0000"}, headers=auth_header(removable_token))
    assert wrong_delete.status_code == 403
    account_delete = client.delete("/api/auth/account", json={"pin": "567890"}, headers=auth_header(removable_token))
    assert account_delete.status_code == 200
    assert client.get("/api/auth/me", headers=auth_header(removable_token)).status_code == 401
    assert app_tecent.storage.user_by_username("remove-me") is None

    delete = client.delete("/api/chats/chat-a", headers=auth_header(alice_token))
    assert delete.status_code == 200
    delete_moved = client.delete(f"/api/chats/{moved_chat['id']}", headers=auth_header(alice_token))
    assert delete_moved.status_code == 200
    delete_images = client.delete("/api/chats/chat-img", headers=auth_header(alice_token))
    assert delete_images.status_code == 200
    assert client.delete("/api/chats/chat-short-compact", headers=auth_header(alice_token)).status_code == 200
    assert client.delete("/api/chats/chat-compact", headers=auth_header(alice_token)).status_code == 200
    assert client.delete("/api/chats/chat-no-gain", headers=auth_header(alice_token)).status_code == 200
    assert client.delete("/api/chats/chat-auto-compact", headers=auth_header(alice_token)).status_code == 200
    assert client.delete(f"/api/chats/{archived_auto_id}", headers=auth_header(alice_token)).status_code == 200
    assert client.delete("/api/chats/chat-post-compact", headers=auth_header(alice_token)).status_code == 200
    assert client.get("/api/chats", headers=auth_header(alice_token)).get_json()["chats"] == []
    with app_tecent.storage.connect() as conn:
        assert conn.execute(app_tecent.storage.q("SELECT COUNT(*) FROM chats WHERE user_id = ?"), (alice["user"]["id"],)).fetchone()[0] == 0
        assert conn.execute(app_tecent.storage.q("SELECT COUNT(*) FROM messages WHERE chat_id IN (?, ?, ?)"), ("chat-a", moved_chat["id"], "chat-img")).fetchone()[0] == 0


if __name__ == "__main__":
    demo()
    print("persistent chat checks ok")
