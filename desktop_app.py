"""Windows desktop launcher for the existing Flask + Socket.IO application."""

from __future__ import annotations

import os
import secrets
import socket
import sys
import threading
import time
from pathlib import Path
from urllib.request import urlopen


APP_TITLE = "AI Assistant"


def bundled_dir() -> Path:
    return Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))


def local_data_dir() -> Path:
    base = Path(os.getenv("LOCALAPPDATA") or Path.home() / "AppData" / "Local")
    path = base / APP_TITLE
    path.mkdir(parents=True, exist_ok=True)
    return path


def stable_secret(data_dir: Path) -> str:
    path = data_dir / "flask_secret_key.txt"
    if path.exists():
        return path.read_text(encoding="utf-8").strip()
    secret = secrets.token_urlsafe(48)
    path.write_text(secret, encoding="utf-8")
    return secret


def configure_desktop_environment() -> Path:
    data_dir = local_data_dir()
    os.environ.setdefault("APP_DATA_DIR", str(data_dir))
    os.environ.setdefault("SQLITE_PATH", str(data_dir / "chat_history.db"))
    os.environ.setdefault("FLASK_SECRET_KEY", stable_secret(data_dir))
    os.environ.setdefault("SOCKETIO_ASYNC_MODE", "threading")
    os.environ.setdefault("FLASK_DEBUG", "0")
    return data_dir


def free_local_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.bind(("127.0.0.1", 0))
        return int(listener.getsockname()[1])


def wait_for_server(url: str, timeout: float = 12) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            with urlopen(f"{url}/healthz", timeout=1) as response:
                if response.status == 200:
                    return
        except OSError:
            time.sleep(0.15)
    raise RuntimeError("本地服务启动超时，请关闭程序后重试。")


def show_error(message: str) -> None:
    try:
        import ctypes

        ctypes.windll.user32.MessageBoxW(None, message, APP_TITLE, 0x10)
    except Exception:
        pass


def main() -> None:
    data_dir = configure_desktop_environment()
    os.chdir(bundled_dir())

    import webview
    from app_tecent import app, socketio

    port = free_local_port()
    url = f"http://127.0.0.1:{port}"
    server_thread = threading.Thread(
        target=socketio.run,
        kwargs={
            "app": app,
            "host": "127.0.0.1",
            "port": port,
            "debug": False,
            "use_reloader": False,
            "allow_unsafe_werkzeug": True,
        },
        name="ai-assistant-local-server",
        daemon=True,
    )
    server_thread.start()
    wait_for_server(url)
    webview.create_window(APP_TITLE, url, width=1440, height=920, min_size=(900, 620))
    webview.start(gui="edgechromium", private_mode=False, storage_path=str(data_dir / "webview"))


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        show_error(f"启动失败：{error}")
        raise
