import json
import tempfile
from pathlib import Path

import app_tecent


def demo():
    original_file = app_tecent.AVAILABLE_MODELS_FILE
    original_servers = list(app_tecent.available_servers)
    original_models = dict(app_tecent.server_models)
    original_available_models = dict(app_tecent.available_model_cache)
    original_runtime_cache = dict(app_tecent.server_model_cache)

    try:
        first = "localhost:11434"
        second = "127.0.0.1:11435"
        app_tecent.available_servers = [first, second]
        app_tecent.server_models = {
            first: ["fallback-model"],
            second: ["second-model"],
        }
        app_tecent.server_model_cache.clear()
        app_tecent.server_model_cache[first] = ["runtime-model"]
        app_tecent.available_model_cache = {first: ["verified-model"]}

        assert app_tecent.known_ollama_models_snapshot() == {
            first: ["runtime-model"],
            second: ["second-model"],
        }
        assert app_tecent.available_ollama_models_snapshot() == {
            first: ["verified-model"]
        }
        response = app_tecent.app.test_client().get("/")
        assert response.status_code == 200
        assert b'"available_models"' in response.data

        with tempfile.TemporaryDirectory() as temporary_directory:
            cache_file = Path(temporary_directory) / "available_models.json"
            app_tecent.AVAILABLE_MODELS_FILE = str(cache_file)
            assert app_tecent.save_available_models({
                first: ["verified-model", "verified-model"],
                "unknown.example:11434": ["blocked-model"],
            })
            assert json.loads(cache_file.read_text(encoding="utf-8")) == {
                first: ["verified-model"]
            }
            assert not app_tecent.save_available_models({})
            assert app_tecent.available_model_cache == {first: ["verified-model"]}

        source = Path("static/app.js").read_text(encoding="utf-8")
        assert "appBootstrap.available_models" in source
        assert "return allowedModelMap(sharedAvailableModels);" in source
        assert "本次刷新未发现新结果，继续使用上次可用模型" in source
    finally:
        app_tecent.AVAILABLE_MODELS_FILE = original_file
        app_tecent.available_servers = original_servers
        app_tecent.server_models = original_models
        app_tecent.available_model_cache = original_available_models
        app_tecent.server_model_cache.clear()
        app_tecent.server_model_cache.update(original_runtime_cache)

    print("ollama shared cache checks ok")


if __name__ == "__main__":
    demo()
