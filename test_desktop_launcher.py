from pathlib import Path

import desktop_app


def demo():
    source = Path("desktop_app.py").read_text(encoding="utf-8")
    app_source = Path("app_tecent.py").read_text(encoding="utf-8")
    build_script = Path("build_desktop.ps1").read_text(encoding="utf-8")
    assert 1 <= desktop_app.free_local_port() <= 65535
    assert 'webview.create_window(APP_TITLE, url' in source
    assert 'webview.start(gui="edgechromium"' in source
    assert 'os.environ.setdefault("APP_DATA_DIR", str(data_dir))' in source
    assert 'os.environ.setdefault("SQLITE_PATH", str(data_dir / "chat_history.db"))' in source
    assert 'state_file("available_servers.txt")' in app_source
    assert 'AVAILABLE_MODELS_FILE = state_file("available_models.json")' in app_source
    assert "--collect-all webview" in build_script
    assert "--hidden-import engineio.async_drivers.threading" in build_script
    assert "Join-Path $projectRoot 'templates'" in build_script
    print("desktop launcher checks ok")


if __name__ == "__main__":
    demo()
