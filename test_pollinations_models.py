import os
import tempfile

os.environ.setdefault("SOCKETIO_ASYNC_MODE", "threading")
tmp = tempfile.TemporaryDirectory()
os.environ["SQLITE_PATH"] = os.path.join(tmp.name, "pollinations.db")

import app_tecent

from app_tecent import normalize_pollinations_catalog


def names(catalog):
    return [model["name"] for model in normalize_pollinations_catalog(catalog)]


def demo():
    assert names([" openai ", "", {"name": "mistral"}, {"model": "flux"}, {"name": "openai"}]) == ["openai", "mistral", "flux"]
    assert names({"flux": {"description": "Flux"}, "sdxl": "Stable Diffusion XL", "error": "bad"}) == ["flux", "sdxl"]
    assert names({"models": [{"name": "openai"}, {"model": " mistral "}, ""]}) == ["openai", "mistral"]
    assert names({"error": "upstream failed", "message": "nope"}) == []

    class FakeResponse:
        def __init__(self, payload):
            self.payload = payload

        def raise_for_status(self):
            pass

        def json(self):
            return self.payload

    def fake_get(url, **_kwargs):
        if "text.pollinations.ai" in url:
            return FakeResponse({"error": "upstream failed"})
        return FakeResponse({"models": [" flux ", {"model": "sdxl"}, "flux"]})

    original_get = app_tecent.requests.get
    http_client = app_tecent.app.test_client()
    account = http_client.post(
        "/api/auth/register",
        json={"username": "pollinations-test", "pin": "123456"},
    ).get_json()
    client = app_tecent.socketio.test_client(app_tecent.app)
    try:
        app_tecent.requests.get = fake_get
        client.emit("get_pollinations_models", {"auth_token": account["token"]})
        events = [event for event in client.get_received() if event["name"] == "pollinations_models"]
    finally:
        app_tecent.requests.get = original_get
        client.disconnect()

    data = events[-1]["args"][0]
    assert data["api_success"] is False
    assert names(data["text_models"])[0] == "openai"
    assert names(data["image_models"]) == ["flux", "sdxl"]

    fake_catalog = {"data": [
        {"id": "text-current", "category": "text", "output_modalities": ["text"]},
        {"id": "image-current", "category": "image", "output_modalities": ["image"]},
    ]}
    original_get = app_tecent.requests.get
    app_tecent.requests.get = lambda *args, **kwargs: FakeResponse(fake_catalog)
    try:
        text_models, image_models = app_tecent.pollinations_generation_catalog()
    finally:
        app_tecent.requests.get = original_get
    assert names(text_models) == ["text-current"]
    assert names(image_models) == ["image-current"]


if __name__ == "__main__":
    demo()
    print("pollinations model checks ok")
