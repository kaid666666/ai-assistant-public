import os
import base64
import tempfile


tmp = tempfile.TemporaryDirectory()
os.environ.setdefault("SOCKETIO_ASYNC_MODE", "threading")
os.environ["SQLITE_PATH"] = os.path.join(tmp.name, "admin_users.db")
os.environ["ADMIN_USERNAMES"] = "admin"
os.environ["ADMIN_API_ENCRYPTION_KEY"] = "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8="

import app_tecent


def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def demo():
    app_tecent.storage.SQLITE_PATH = os.environ["SQLITE_PATH"]
    app_tecent.storage.DATABASE_URL = ""
    app_tecent.storage.init_db()
    app_tecent.STORAGE_READY = True
    client = app_tecent.app.test_client()

    class FakeRetryableImageError:
        status_code = 502

        def json(self):
            return {"retryable": True, "retry_after": 60, "ray_id": "test-ray"}

    retry_text = app_tecent.image_generation_error_text(FakeRetryableImageError())
    assert "约 60 秒后点击重新生成" in retry_text
    assert "无需新建会话" in retry_text
    assert "test-ray" in retry_text

    assert client.get("/api/admin/users").status_code == 401
    assert client.post("/api/auth/register", json={"username": "short-pin", "pin": "1234"}).status_code == 400
    admin = client.post("/api/auth/register", json={"username": "admin", "pin": "123456"}).get_json()
    alice = client.post("/api/auth/register", json={"username": "alice", "pin": "567890"}).get_json()
    assert admin["user"]["is_admin"] is True
    assert alice["user"]["is_admin"] is False
    assert app_tecent.storage.user_by_username("admin")["is_admin"]
    assert not app_tecent.is_admin_user({"username": "admin", "is_admin": 0})
    assert client.delete(
        "/api/auth/account", json={"pin": "123456"}, headers=auth_header(admin["token"])
    ).status_code == 400
    assert client.get("/api/admin/users", headers=auth_header(alice["token"])).status_code == 403
    assert client.get("/api/admin/api-configs", headers=auth_header(alice["token"])).status_code == 403

    created_config = client.post("/api/admin/api-configs", json={
        "name": "联网备用接口",
        "base_url": "https://8.8.8.8/v1/chat/completions",
        "api_key": "test-admin-key",
    }, headers=auth_header(admin["token"]))
    assert created_config.status_code == 200, created_config.get_data(as_text=True)
    config = created_config.get_json()["config"]
    config_id = config["id"]
    assert config["base_url"] == "https://8.8.8.8/v1"
    assert config["api_key_hint"] == "••••-key"
    assert "api_key" not in config
    with app_tecent.storage.connect() as conn:
        stored_key = conn.execute(
            "SELECT api_key FROM admin_api_configs WHERE id = ?", (config_id,)
        ).fetchone()[0]
    assert stored_key.startswith(app_tecent.storage.API_KEY_ENCRYPTION_PREFIX)
    assert "test-admin-key" not in stored_key
    assert app_tecent.storage.decrypt_api_key(stored_key) == "test-admin-key"
    prefixed_plaintext = "fernet:v1:not-an-encrypted-token"
    assert app_tecent.storage.decrypt_api_key(
        app_tecent.storage.encrypt_api_key(prefixed_plaintext)
    ) == prefixed_plaintext
    original_encryption_key = app_tecent.storage.ADMIN_API_ENCRYPTION_KEY
    try:
        app_tecent.storage.ADMIN_API_ENCRYPTION_KEY = ""
        try:
            app_tecent.storage.decrypt_api_key(stored_key)
        except RuntimeError as error:
            assert "未设置 ADMIN_API_ENCRYPTION_KEY" in str(error)
        else:
            raise AssertionError("encrypted API Key was accepted without the encryption key")
        app_tecent.storage.ADMIN_API_ENCRYPTION_KEY = "Hh4dHBsaGRgXFhUUExIREA8ODQwLCgkIBwYFBAMCAQA="
        try:
            app_tecent.storage.decrypt_api_key(stored_key)
        except RuntimeError as error:
            assert "解密失败" in str(error)
        else:
            raise AssertionError("encrypted API Key was accepted with the wrong encryption key")
    finally:
        app_tecent.storage.ADMIN_API_ENCRYPTION_KEY = original_encryption_key

    with app_tecent.storage.connect() as conn:
        conn.execute("""
            INSERT INTO admin_api_configs
                (id, name, base_url, api_key, models, web_search_model, x_search_model)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (
            "legacy-config", "旧接口", "https://8.8.4.4/v1", "legacy-plain-key",
            '["legacy-web", "grok-4.3"]', "legacy-web", "grok-4.3",
        ))
    assert app_tecent.storage.init_db() is None
    with app_tecent.storage.connect() as conn:
        migrated_key = conn.execute(
            "SELECT api_key FROM admin_api_configs WHERE id = ?", ("legacy-config",)
        ).fetchone()[0]
    assert migrated_key.startswith(app_tecent.storage.API_KEY_ENCRYPTION_PREFIX)
    assert "legacy-plain-key" not in migrated_key
    assert app_tecent.storage.api_config("legacy-config")["api_key"] == "legacy-plain-key"
    assert [item["selected_model"] for item in app_tecent.storage.list_search_models(config_id="legacy-config")] == ["legacy-web", "grok-4.3"]
    assert app_tecent.storage.delete_api_config("legacy-config") is True

    original_get = app_tecent.requests.get
    try:
        class FakeModelsResponse:
            def raise_for_status(self):
                return None

            def json(self):
                return {"data": [{"id": "search-model-a"}, {"id": "search-model-b"}, {"id": "grok-4.3"}, {"id": "grok-4.5"}]}

        app_tecent.requests.get = lambda *args, **kwargs: FakeModelsResponse()
        refreshed = client.post(
            f"/api/admin/api-configs/{config_id}/models/refresh",
            headers=auth_header(admin["token"]),
        )
    finally:
        app_tecent.requests.get = original_get
    assert refreshed.status_code == 200, refreshed.get_data(as_text=True)
    assert refreshed.get_json()["models"] == ["search-model-a", "search-model-b", "grok-4.3", "grok-4.5"]
    assert client.post(
        f"/api/admin/api-configs/{config_id}/web-search-model",
        json={"model": "missing-model"},
        headers=auth_header(admin["token"]),
    ).status_code == 400
    selected = client.post(
        f"/api/admin/api-configs/{config_id}/web-search-model",
        json={"model": "search-model-b"},
        headers=auth_header(admin["token"]),
    )
    assert selected.status_code == 200
    assert app_tecent.current_web_search_model() == "search-model-b"
    assert client.post(
        f"/api/admin/api-configs/{config_id}/web-search-model",
        json={"model": "search-model-a", "enabled": True},
        headers=auth_header(admin["token"]),
    ).status_code == 200
    assert [item["model"] for item in app_tecent.public_search_model_options("web")] == ["search-model-b", "search-model-a"]
    managed = app_tecent.managed_web_search_config()
    assert managed["base_url"] == "https://8.8.8.8/v1" and managed["api_key"] == "test-admin-key"
    assert client.post(
        f"/api/admin/api-configs/{config_id}/x-search-model",
        json={"model": "search-model-a"},
        headers=auth_header(admin["token"]),
    ).status_code == 400
    assert client.post(
        f"/api/admin/api-configs/{config_id}/x-search-model",
        json={"model": "grok-4.3"},
        headers=auth_header(admin["token"]),
    ).status_code == 200
    assert app_tecent.current_x_search_model() == "grok-4.3"
    x_selected = client.post(
        f"/api/admin/api-configs/{config_id}/x-search-model",
        json={"model": "grok-4.5"},
        headers=auth_header(admin["token"]),
    )
    assert x_selected.status_code == 200
    assert app_tecent.current_x_search_model() == "grok-4.3"
    x_options = app_tecent.public_search_model_options("x")
    assert [item["model"] for item in x_options] == ["grok-4.3", "grok-4.5"]
    assert app_tecent.managed_x_search_config()["api_key"] == "test-admin-key"
    assert client.post(
        f"/api/admin/api-configs/{config_id}/image-model",
        json={"model": "missing-model"},
        headers=auth_header(admin["token"]),
    ).status_code == 400
    image_selected = client.post(
        f"/api/admin/api-configs/{config_id}/image-model",
        json={"model": "search-model-a"},
        headers=auth_header(admin["token"]),
    )
    assert image_selected.status_code == 200
    assert app_tecent.current_image_model() == "search-model-a"
    image_config = app_tecent.managed_image_config()
    assert image_config["base_url"] == "https://8.8.8.8/v1" and image_config["api_key"] == "test-admin-key"
    batch_selected = client.post(
        f"/api/admin/api-configs/{config_id}/model-selections",
        json={
            "chat_models": ["search-model-a", "grok-4.5"],
            "web_models": ["search-model-b", "search-model-a"],
            "x_models": ["grok-4.3", "grok-4.5"],
            "image_models": ["search-model-a", "search-model-b"],
        },
        headers=auth_header(admin["token"]),
    )
    assert batch_selected.status_code == 200, batch_selected.get_data(as_text=True)
    assert [item["model"] for item in batch_selected.get_json()["config"]["chat_models"]] == ["search-model-a", "grok-4.5"]
    assert [item["model"] for item in batch_selected.get_json()["config"]["image_models"]] == ["search-model-a", "search-model-b"]
    chat_profiles = app_tecent.public_chat_api_profiles()
    assert chat_profiles == [{
        "id": config_id,
        "name": "联网备用接口",
        "models": [
            {"id": batch_selected.get_json()["config"]["chat_models"][0]["id"], "model": "search-model-a", "reasoning_efforts": None},
            {"id": batch_selected.get_json()["config"]["chat_models"][1]["id"], "model": "grok-4.5", "reasoning_efforts": None},
        ],
    }]
    chat_model_id = chat_profiles[0]["models"][0]["id"]
    homepage = client.get("/").get_data(as_text=True)
    assert "chat_api_profiles" in homepage and chat_model_id in homepage
    assert "test-admin-key" not in homepage
    captured_chat = {}
    original_stream = app_tecent.openai_stream_events
    try:
        def fake_chat_stream(messages, model, base_url, api_key, native_search_tool, reasoning_effort=None):
            captured_chat.update({"model": model, "base_url": base_url, "api_key": api_key})
            yield {"type": "content", "content": "后台对话成功"}
        app_tecent.openai_stream_events = fake_chat_stream
        unauthenticated_client = app_tecent.socketio.test_client(app_tecent.app)
        unauthenticated_client.emit("message", {
            "message": "未登录调用", "api_type": "openai", "chat_model_id": chat_model_id,
            "chat_id": "unauth-managed-chat", "response_id": "unauth-managed-response",
        })
        unauthenticated_events = unauthenticated_client.get_received()
        unauthenticated_client.disconnect()
        assert not captured_chat
        assert any("请先登录" in str(event) for event in unauthenticated_events)
        managed_client = app_tecent.socketio.test_client(app_tecent.app)
        managed_client.emit("message", {
            "message": "普通对话",
            "api_type": "openai",
            "model": "伪造模型",
            "chat_model_id": chat_model_id,
            "chat_id": "managed-chat",
            "response_id": "managed-chat-response",
            "auth_token": admin["token"],
        })
        managed_events = managed_client.get_received()
        managed_client.disconnect()
    finally:
        app_tecent.openai_stream_events = original_stream
    assert captured_chat == {
        "model": "search-model-a", "base_url": "https://8.8.8.8/v1", "api_key": "test-admin-key"
    }
    assert any(event["name"] == "response_done" for event in managed_events)
    image_options = app_tecent.public_search_model_options("image")
    assert [item["model"] for item in image_options] == ["search-model-a", "search-model-b"]

    captured_image = {}
    original_post = app_tecent.requests.post
    tiny_png = base64.b64encode(b"\x89PNG\r\n\x1a\nimage-test").decode("ascii")
    try:
        class FakeImageResponse:
            status_code = 200

            def json(self):
                return {"data": [
                    {"b64_json": tiny_png, "revised_prompt": "精炼后的画图描述"}
                    for _ in range(4)
                ]}

        def fake_image_post(url, **kwargs):
            captured_image.update({"url": url, **kwargs})
            return FakeImageResponse()

        app_tecent.requests.post = fake_image_post
        image_client = app_tecent.socketio.test_client(app_tecent.app)
        image_client.emit("managed_image", {
            "prompt": "画一只猫",
            "aspect_ratio": "16:9",
            "resolution": "2k",
            "n": 4,
            "image_model_id": next(item["id"] for item in image_options if item["model"] == "search-model-b"),
            "chat_id": "admin-image-chat",
            "response_id": "admin-image-response",
            "auth_token": admin["token"],
        })
        image_events = image_client.get_received()
        image_client.disconnect()
    finally:
        app_tecent.requests.post = original_post
    assert captured_image["url"] == "https://8.8.8.8/v1/images/generations"
    assert captured_image["json"] == {
        "model": "search-model-b", "prompt": "画一只猫", "n": 4,
        "aspect_ratio": "16:9", "resolution": "2k",
        "response_format": "b64_json", "stream": False,
    }
    assert any(event["name"] == "image_generating" for event in image_events)
    image_responses = [event for event in image_events if event["name"] == "image_response"]
    assert len(image_responses) == 4
    assert [event["args"][0]["index"] for event in image_responses] == [0, 1, 2, 3]
    assert all(event["args"][0]["total"] == 4 for event in image_responses)
    image_event = image_responses[0]
    assert image_event["args"][0]["image"].startswith("data:image/png;base64,")
    assert image_event["args"][0]["prompt"] == "精炼后的画图描述"
    assert any(event["name"] == "response_done" for event in image_events)

    captured_search = {}
    original_stream = app_tecent.openai_stream_events
    try:
        def fake_stream(messages, model, base_url, api_key, native_web_search, reasoning_effort=None):
            captured_search.update({"model": model, "base_url": base_url, "api_key": api_key, "messages": messages})
            yield {"type": "content", "content": "联网结果"}
        app_tecent.openai_stream_events = fake_stream
        search_client = app_tecent.socketio.test_client(app_tecent.app)
        search_client.emit("message", {
            "message": "搜索最新消息",
            "api_type": "openai",
            "model": "client-model",
            "openai_base_url": "https://1.1.1.1/v1",
            "openai_api_key": "test-client-key",
            "web_search": True,
            "chat_id": "admin-search-chat",
            "response_id": "admin-search-response",
            "auth_token": admin["token"],
        })
        search_events = search_client.get_received()
        search_client.disconnect()
    finally:
        app_tecent.openai_stream_events = original_stream
    assert any(event["name"] == "response_done" for event in search_events)
    assert captured_search["model"] == "search-model-b"
    assert captured_search["base_url"] == "https://8.8.8.8/v1"
    assert captured_search["api_key"] == "test-admin-key"
    assert "实时联网搜索" in captured_search["messages"][0]["content"]

    captured_auto_search = {}
    original_stream = app_tecent.openai_stream_events
    try:
        def fake_auto_search_stream(messages, model, base_url, api_key, native_web_search, reasoning_effort=None):
            call = {
                "model": model, "base_url": base_url, "api_key": api_key,
                "messages": messages, "tool": native_web_search,
            }
            captured_auto_search.setdefault("calls", []).append(call)
            yield {"type": "content", "content": "自动搜索结果" if model == "search-model-b" else "原模型继续回答"}
        app_tecent.openai_stream_events = fake_auto_search_stream
        app_tecent.storage.upsert_chat(admin["user"]["id"], "automatic-search-chat")
        app_tecent.storage.append_message(admin["user"]["id"], "automatic-search-chat", "user", "先前问题")
        app_tecent.storage.append_message(admin["user"]["id"], "automatic-search-chat", "assistant", "先前回答")
        auto_search_client = app_tecent.socketio.test_client(app_tecent.app)
        auto_search_client.emit("message", {
            "message": "搜XAI的图像模型",
            "api_type": "openai",
            "model": "client-model",
            "openai_base_url": "https://1.1.1.1/v1",
            "openai_api_key": "test-client-key",
            "chat_id": "automatic-search-chat",
            "response_id": "automatic-search-response",
            "auth_token": admin["token"],
        })
        auto_search_events = auto_search_client.get_received()
        auto_search_client.emit("message", {
            "message": "继续解释",
            "api_type": "openai",
            "model": "client-model",
            "openai_base_url": "https://1.1.1.1/v1",
            "openai_api_key": "test-client-key",
            "chat_id": "automatic-search-chat",
            "response_id": "automatic-search-followup",
            "auth_token": admin["token"],
        })
        followup_events = auto_search_client.get_received()
        for index, prompt in enumerate((
            "图像查询和二分搜索有什么区别？",
            "帮我查一下这段代码",
            "【引用内容】联网搜索 XAI【引用结束】\n解释这句话",
            '请分析附件\n<attachment name="test.txt">联网搜索 XAI</attachment>',
        )):
            auto_search_client.emit("message", {
                "message": prompt,
                "api_type": "openai",
                "model": "client-model",
                "openai_base_url": "https://1.1.1.1/v1",
                "openai_api_key": "test-client-key",
                "chat_id": f"no-auto-search-{index}",
                "response_id": f"no-auto-search-response-{index}",
                "auth_token": admin["token"],
            })
            plain_events = auto_search_client.get_received()
            assert any(event["name"] == "response_done" for event in plain_events)
            assert not any(event["name"] == "search_status" for event in plain_events), prompt
            assert captured_auto_search["calls"][-1]["model"] == "client-model", prompt
            assert not captured_auto_search["calls"][-1]["tool"], prompt
        auto_search_client.disconnect()
    finally:
        app_tecent.openai_stream_events = original_stream
    auto_status = next(event for event in auto_search_events if event["name"] == "search_status")["args"][0]
    assert auto_status["temporary_model"] is True
    assert auto_status["search_model"] == "search-model-b"
    assert auto_status["original_model"] == "client-model"
    assert "原对话模型「client-model」保持不变" in auto_status["message"]
    search_call, followup_call = captured_auto_search["calls"][:2]
    assert search_call["model"] == "search-model-b"
    assert search_call["base_url"] == "https://8.8.8.8/v1"
    assert search_call["api_key"] == "test-admin-key"
    assert "实时联网搜索" in search_call["messages"][0]["content"]
    assert any(message.get("content") == "先前回答" for message in search_call["messages"])
    assert followup_call["model"] == "client-model"
    assert followup_call["base_url"] == "https://1.1.1.1/v1"
    assert followup_call["api_key"] == "test-client-key"
    assert any(message.get("content") == "自动搜索结果" for message in followup_call["messages"])
    assert any(event["name"] == "response_done" for event in auto_search_events)
    assert any(event["name"] == "response_done" for event in followup_events)
    assert not any(event["name"] == "search_status" for event in followup_events)

    captured_x_search = {}
    original_stream = app_tecent.openai_stream_events
    try:
        def fake_x_stream(messages, model, base_url, api_key, native_search_tool, reasoning_effort=None):
            captured_x_search.update({
                "model": model, "base_url": base_url, "api_key": api_key,
                "messages": messages, "tool": native_search_tool,
            })
            yield {"type": "content", "content": "X 搜索结果"}
        app_tecent.openai_stream_events = fake_x_stream
        x_client = app_tecent.socketio.test_client(app_tecent.app)
        x_client.emit("message", {
            "message": "搜索 X 上的最新讨论",
            "api_type": "openai",
            "model": "client-model",
            "search_mode": "x",
            "search_model_id": next(item["id"] for item in x_options if item["model"] == "grok-4.5"),
            "chat_id": "admin-x-search-chat",
            "response_id": "admin-x-search-response",
            "auth_token": admin["token"],
        })
        x_events = x_client.get_received()
        x_client.disconnect()
    finally:
        app_tecent.openai_stream_events = original_stream
    assert any(event["name"] == "response_done" for event in x_events)
    assert captured_x_search["model"] == "grok-4.5"
    assert captured_x_search["tool"] == "x_search"
    assert "请使用 X 搜索" in captured_x_search["messages"][0]["content"]

    updated_config = client.patch(f"/api/admin/api-configs/{config_id}", json={
        "name": "联网主接口",
        "base_url": "https://8.8.8.8/v1",
        "api_key": "",
    }, headers=auth_header(admin["token"]))
    assert updated_config.status_code == 200
    assert updated_config.get_json()["config"]["web_search_model"] == "search-model-b"
    assert updated_config.get_json()["config"]["x_search_model"] == "grok-4.3"
    assert [item["model"] for item in updated_config.get_json()["config"]["x_search_models"]] == ["grok-4.3", "grok-4.5"]
    second_config = client.post("/api/admin/api-configs", json={
        "name": "备用接口", "base_url": "https://9.9.9.9/v1", "api_key": "test-second-key",
    }, headers=auth_header(admin["token"])).get_json()["config"]
    reordered = client.post("/api/admin/api-configs/reorder", json={
        "config_ids": [second_config["id"], config_id],
    }, headers=auth_header(admin["token"]))
    assert reordered.status_code == 200
    assert [item["id"] for item in reordered.get_json()["configs"]] == [second_config["id"], config_id]
    assert client.delete(
        f"/api/admin/api-configs/{second_config['id']}", headers=auth_header(admin["token"])
    ).status_code == 200

    app_tecent.storage.upsert_chat(alice["user"]["id"], "alice-chat", "测试对话")
    app_tecent.storage.append_message(alice["user"]["id"], "alice-chat", "user", "你好")
    alice_second = client.post("/api/auth/login", json={"username": "alice", "pin": "567890"}).get_json()

    listing = client.get("/api/admin/users", headers=auth_header(admin["token"]))
    assert listing.status_code == 200
    users = {user["username"]: user for user in listing.get_json()["users"]}
    assert users["alice"]["chat_count"] == 1
    assert users["alice"]["message_count"] == 1
    assert users["alice"]["session_count"] == 2
    assert users["admin"]["is_admin"] is True

    registration_off = client.patch(
        "/api/admin/settings/registration",
        json={"enabled": False},
        headers=auth_header(admin["token"]),
    )
    assert registration_off.status_code == 200
    assert client.post("/api/auth/register", json={"username": "blocked-new", "pin": "123456"}).status_code == 403
    assert client.get("/api/admin/users", headers=auth_header(admin["token"])).get_json()["registration_enabled"] is False
    assert client.patch(
        "/api/admin/settings/registration",
        json={"enabled": True},
        headers=auth_header(admin["token"]),
    ).status_code == 200

    app_tecent.storage.record_user_usage(alice["user"]["id"], "chat", {
        "prompt_tokens": 10,
        "completion_tokens": 5,
        "cached_tokens": 2,
        "reasoning_tokens": 1,
        "total_tokens": 15,
    })
    app_tecent.storage.record_user_usage(alice["user"]["id"], "search")
    usage_user = next(
        user for user in client.get("/api/admin/users", headers=auth_header(admin["token"])).get_json()["users"]
        if user["username"] == "alice"
    )
    assert usage_user["request_count"] == 2
    assert usage_user["usage_chat_count"] == 1
    assert usage_user["search_count"] == 1
    assert usage_user["total_tokens"] == 15
    app_tecent.storage.record_user_usage(alice["user"]["id"], "chat", {"total_tokens": 3_000_000_000})
    large_usage_user = next(user for user in app_tecent.storage.list_users() if user["username"] == "alice")
    assert large_usage_user["total_tokens"] == 3_000_000_015

    banned = client.patch(
        f"/api/admin/users/{alice['user']['id']}/ban",
        json={"banned": True},
        headers=auth_header(admin["token"]),
    )
    assert banned.status_code == 200
    assert client.get("/api/auth/me", headers=auth_header(alice["token"])).status_code == 401
    assert client.post("/api/auth/login", json={"username": "alice", "pin": "567890"}).status_code == 403
    assert client.patch(
        f"/api/admin/users/{admin['user']['id']}/ban",
        json={"banned": True},
        headers=auth_header(admin["token"]),
    ).status_code == 400
    assert client.patch(
        f"/api/admin/users/{alice['user']['id']}/ban",
        json={"banned": False},
        headers=auth_header(admin["token"]),
    ).status_code == 200
    alice_second = client.post("/api/auth/login", json={"username": "alice", "pin": "567890"}).get_json()

    revoke = client.post(
        f"/api/admin/users/{alice['user']['id']}/sessions/revoke",
        headers=auth_header(admin["token"]),
    )
    assert revoke.status_code == 200
    assert client.get("/api/auth/me", headers=auth_header(alice["token"])).status_code == 401
    assert client.get("/api/auth/me", headers=auth_header(alice_second["token"])).status_code == 401

    alice_third = client.post("/api/auth/login", json={"username": "alice", "pin": "567890"}).get_json()
    deleted = client.delete(
        f"/api/admin/users/{alice['user']['id']}",
        headers=auth_header(admin["token"]),
    )
    assert deleted.status_code == 200
    assert app_tecent.storage.user_by_username("alice") is None
    assert client.get("/api/auth/me", headers=auth_header(alice_third["token"])).status_code == 401
    with app_tecent.storage.connect() as conn:
        assert conn.execute("SELECT COUNT(*) FROM chats WHERE user_id = ?", (alice["user"]["id"],)).fetchone()[0] == 0
        assert conn.execute("SELECT COUNT(*) FROM messages WHERE chat_id = ?", ("alice-chat",)).fetchone()[0] == 0

    protected_revoke = client.post(
        f"/api/admin/users/{admin['user']['id']}/sessions/revoke",
        headers=auth_header(admin["token"]),
    )
    protected_delete = client.delete(
        f"/api/admin/users/{admin['user']['id']}",
        headers=auth_header(admin["token"]),
    )
    assert protected_revoke.status_code == 400
    assert protected_delete.status_code == 400
    api_listing = client.get("/api/admin/api-configs", headers=auth_header(admin["token"]))
    assert "test-admin-key" not in api_listing.get_data(as_text=True)
    assert client.delete(f"/api/admin/api-configs/{config_id}", headers=auth_header(admin["token"])).status_code == 200
    assert app_tecent.current_web_search_model() == app_tecent.WEB_SEARCH_MODEL
    assert app_tecent.current_x_search_model() == ""
    assert app_tecent.current_image_model() == ""


if __name__ == "__main__":
    demo()
    print("admin user management checks ok")
