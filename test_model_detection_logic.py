import os
import threading
import time as pytime

os.environ.setdefault("SOCKETIO_ASYNC_MODE", "threading")

import app_tecent


def demo():
    original_load = app_tecent.load_available_servers
    original_models = app_tecent.server_models
    original_cache = app_tecent.server_model_cache.copy()
    original_check = app_tecent.check_model_availability
    original_fetch = app_tecent.fetch_ollama_models
    original_save_servers = app_tecent.save_available_servers
    original_save_models = app_tecent.save_available_models
    seen = []
    saved_servers = []
    saved_models = []
    active = 0
    max_active = 0
    lock = threading.Lock()
    models = [f"model-{index}" for index in range(8)]
    client = app_tecent.socketio.test_client(app_tecent.app)
    try:
        app_tecent.load_available_servers = lambda: ["localhost:11434"]
        app_tecent.server_models = {"localhost:11434": models}
        app_tecent.server_model_cache.clear()
        app_tecent.save_available_servers = lambda servers: saved_servers.extend(servers) or True
        app_tecent.save_available_models = lambda model_map: saved_models.append(model_map) or True
        app_tecent.fetch_ollama_models = lambda server: ["catalog-model"]
        assert app_tecent.check_server("localhost:11434") == "localhost:11434"
        assert app_tecent.server_model_cache["localhost:11434"] == ["catalog-model"]
        app_tecent.server_model_cache.clear()

        def fake_check(server, model):
            nonlocal active, max_active
            with lock:
                active += 1
                max_active = max(max_active, active)
            pytime.sleep(0.02)
            with lock:
                active -= 1
                seen.append((server, model))
            return True

        app_tecent.check_model_availability = fake_check
        client.emit("check_model_availability")
        received = client.get_received()
        progress_events = [event for event in received if event["name"] == "model_availability_progress"]
        events = [event for event in received if event["name"] == "model_availability_result"]
    finally:
        client.disconnect()
        app_tecent.load_available_servers = original_load
        app_tecent.server_models = original_models
        app_tecent.server_model_cache.clear()
        app_tecent.server_model_cache.update(original_cache)
        app_tecent.check_model_availability = original_check
        app_tecent.fetch_ollama_models = original_fetch
        app_tecent.save_available_servers = original_save_servers
        app_tecent.save_available_models = original_save_models

    assert sorted(seen) == sorted(("localhost:11434", model) for model in models)
    assert 1 < max_active <= 6
    assert progress_events
    assert all(event["args"][0]["message"].startswith("正在检测模型可用性（") for event in progress_events)
    assert all(" 在 " not in event["args"][0]["message"] for event in progress_events)
    assert sorted(events[-1]["args"][0]["available_models"]["localhost:11434"]) == models
    assert saved_servers == ["localhost:11434"]
    assert saved_models and sorted(saved_models[-1]["localhost:11434"]) == sorted(models)

    html = open("templates/index.html", encoding="utf-8").read()
    app_js = open("static/app.js", encoding="utf-8").read()
    source = html + "\n" + app_js
    css = open("static/minimalist.css", encoding="utf-8").read()
    app_source = open("app_tecent.py", encoding="utf-8").read()
    assert 'class="server-check-btn"' not in source
    assert 'class="model-check-btn"' not in source
    assert 'class="model-availability-check-btn"' not in source
    assert 'onclick="checkServers()"' not in source
    assert "function autoLoadOllamaModels()" in source
    assert "autoLoadOllamaModels();" in source
    assert "ollamaAutoStep = 'models';" in source
    assert "socket.emit('check_models');" in source
    assert "ollamaAutoStep = 'availability';" in source
    assert "socket.emit('check_model_availability');" in source
    assert "option.textContent = server;" in source
    assert 'title="{% if models %}可用模型:' in source
    assert "`${server} (模型:" not in source
    assert "text-overflow: ellipsis;" in css
    assert "white-space: nowrap;" in css
    assert "ThreadPoolExecutor(max_workers=6)" in app_source
    assert "models = fetch_ollama_models(normalized_server)" in app_source
    assert "已显示缓存模型，正在后台刷新" in source
    assert "已显示已知模型，正在后台检测最新可用性" in source
    assert "function clearAvailableModelsCache()" in source
    assert "function hasAvailableModelsData() {\n            return Object.keys(getAvailableModelsData()).length > 0;\n        }" in source
    assert "clearAvailableModelsCache();\n\n            // 发送模型检测请求" in source
    assert "window.serverModelsData = modelsData;\n            updateServerSelectWithModels();" in source


if __name__ == "__main__":
    demo()
    print("model detection checks ok")
