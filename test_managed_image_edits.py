"""Image generation/edit regressions; upstream calls are always mocked."""

import base64
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

temp_db = tempfile.TemporaryDirectory()
os.environ["SOCKETIO_ASYNC_MODE"] = "threading"
os.environ["DATABASE_URL"] = ""
os.environ["SQLITE_PATH"] = str(Path(temp_db.name) / "image-tests.db")

import app_tecent as app

PNG = b"\x89PNG\r\n\x1a\nimage-test"
IMAGE = "data:image/png;base64," + base64.b64encode(PNG).decode("ascii")
CONFIG = {"base_url": "https://8.8.8.8/v1", "api_key": "offline-test", "image_model": "gpt-image-2.5-sunburst"}


class Response:
    status_code = 200

    def json(self):
        return {"data": [{"b64_json": IMAGE.split(",", 1)[1]}]}


class ManagedImageTests(unittest.TestCase):
    def test_text_only_retains_json_generations(self):
        with patch.object(app.requests, "post", return_value=Response()) as post:
            images, _, model = app.generate_managed_images("画猫", config=CONFIG)
        args, kwargs = post.call_args
        self.assertEqual(args[0], CONFIG["base_url"] + "/images/generations")
        self.assertEqual(kwargs["json"]["prompt"], "画猫")
        self.assertNotIn("files", kwargs)
        self.assertEqual((images, model), ([IMAGE], CONFIG["image_model"]))

    def test_one_and_multiple_input_images_route_edits(self):
        for count in (1, 2):
            with patch.object(app.requests, "post", return_value=Response()) as post:
                images, _, _ = app.generate_managed_images("改背景", config=CONFIG, input_images=[IMAGE] * count)
            args, kwargs = post.call_args
            self.assertEqual(args[0], CONFIG["base_url"] + "/images/edits")
            self.assertEqual(kwargs["data"]["prompt"], "改背景")
            self.assertEqual(kwargs["data"]["stream"], "false")
            self.assertNotIn("json", kwargs)
            self.assertNotIn("Content-Type", kwargs["headers"])
            self.assertFalse(kwargs["allow_redirects"])
            self.assertEqual(len(kwargs["files"]), count)
            self.assertEqual(kwargs["files"][0], ("image" if count == 1 else "image[]", ("input-1.png", PNG, "image/png")))
            self.assertNotIn("messages", kwargs["data"])
            self.assertEqual(images, [IMAGE])

    def test_invalid_image_rejected_without_upstream_request(self):
        for image in ("https://example.com/a.png", "data:image/png;base64,aQ=="):
            with patch.object(app.requests, "post") as post:
                with self.assertRaises(ValueError):
                    app.generate_managed_images("改背景", config=CONFIG, input_images=[image])
                post.assert_not_called()

    def test_full_endpoint_base_normalizes(self):
        self.assertEqual(app.openai_image_url(CONFIG["base_url"] + "/images/edits"),
                         CONFIG["base_url"] + "/images/generations")

    def run_handler(self, data, user=None):
        events = []
        with app.app.test_request_context():
            app.request.sid = "offline-image-socket"
            with patch.object(app, "storage_user_from_token", return_value=user), \
                    patch.object(app, "register_active_response"), \
                    patch.object(app, "finish_response"), \
                    patch.object(app, "managed_image_config", return_value=CONFIG), \
                    patch.object(app, "record_usage"), \
                    patch.object(app, "response_cancelled", return_value=False), \
                    patch.object(app, "emit_chat_event", side_effect=lambda sid, rid, name, body: events.append((name, body))), \
                    patch.object(app.requests, "post", return_value=Response()) as post:
                app.handle_managed_image(data)
        return events, post

    def test_socket_images_reach_edits_and_complete(self):
        events, post = self.run_handler({"prompt": "换背景", "images": [IMAGE], "response_id": "test-edit"}, {"id": 1})
        self.assertEqual(post.call_args.args[0], CONFIG["base_url"] + "/images/edits")
        self.assertIn("image_response", [name for name, _ in events])
        self.assertNotIn("error", [name for name, _ in events])

    def test_socket_auth_and_document_guards(self):
        for data, user in (({"prompt": "改图", "images": [IMAGE]}, None),
                           ({"prompt": "改图", "images": [IMAGE], "files": [{"name": "x.py"}]}, {"id": 1})):
            events, post = self.run_handler(data, user)
            post.assert_not_called()
            self.assertIn("error", [name for name, _ in events])


if __name__ == "__main__":
    try:
        unittest.main()
    finally:
        temp_db.cleanup()
