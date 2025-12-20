"""Isolated search regression: no real user database or API credentials are loaded."""
import json
import os
from pathlib import Path
import sys
import tempfile
import types


def demo():
    with tempfile.TemporaryDirectory(prefix="chat-search-test-") as temp:
        os.environ.update(SQLITE_PATH=str(Path(temp) / "test.sqlite3"), DATABASE_URL="",
                          APP_DATA_DIR=temp, SOCKETIO_ASYNC_MODE="threading",
                          FLASK_SECRET_KEY="search-test-only", ADMIN_API_ENCRYPTION_KEY="",
                          ADMIN_USERNAMES="", ALLOW_REGISTRATION="1")
        sys.modules["config_local"] = types.ModuleType("config_local")
        import app_tecent as server
        store = server.storage
        client = server.app.test_client()
        users = []
        for name in ("search-alice", "search-bob"):
            data = client.post("/api/auth/register", json={"username": name, "pin": "123456"}).get_json()
            users.append((data["user"]["id"], {"Authorization": "Bearer " + data["token"]}))
        uid, headers = users[0]
        other, other_headers = users[1]

        def chat(cid, title, owner=uid):
            with store.connect() as c:
                c.execute(store.q("INSERT INTO chats(id,user_id,title) VALUES(?,?,?)"), (cid, owner, title))

        chat("old", "很早以前的讨论")
        store.append_message(uid, "old", "user", "我们一起学习")
        for index in range(65):
            store.append_message(uid, "old", "assistant", "普通消息" + str(index))
        chat("title", "我们与搜索")
        chat("secret", "我们不能泄露", other)
        store.append_message(other, "secret", "assistant", "我们私密内容")
        chat("gone", "我们已删除")
        with store.connect() as c:
            c.execute("UPDATE chats SET deleted=1 WHERE id='gone'")
        chat("rich", "图片问题")
        store.append_message(uid, "rich", "user", json.dumps({"text": "我们分析图片", "images": ["data:image/png;base64,SECRET_IMAGE"], "files": [{"text": "SECRET_FILE"}]}, ensure_ascii=False), "rich")
        chat("literal", "特殊字符")
        store.append_message(uid, "literal", "assistant", "100%_! <script>alert(1)</script> MiXeD")
        chat("large", "很长的回答")
        store.append_message(uid, "large", "assistant", "前文" * 4000 + "我们位于正文后部" + "后文" * 4000)
        chat("image", "只有图片")
        store.append_message(uid, "image", "assistant", "data:image/png;base64,SECRET_IMAGE", "image")
        assert client.get('/api/chats/search?q=我们').status_code == 401
        result = client.get('/api/chats/search?q=我们', headers=headers)
        assert result.status_code == 200 and result.headers['Cache-Control'] == 'no-store'
        hits = result.get_json()['chats']
        assert {r['id'] for r in hits} == {'old', 'title', 'rich', 'large'}
        assert all(len(r['snippet']) <= 180 and set(r) == {'id', 'title', 'snippet', 'updated_at'} for r in hits)
        assert 'SECRET_IMAGE' not in result.get_data(as_text=True)
        assert '我们' in next(r['snippet'] for r in hits if r['id'] == 'large')
        assert len(client.get('/api/chats/search?q=我们', headers=other_headers).get_json()['chats']) == 1
        for term in ['%', '_', '!', 'MiXeD', '<script>']:
            assert [r['id'] for r in client.get('/api/chats/search', query_string={'q': term}, headers=headers).get_json()['chats']] == ['literal']
        for term in ['', '   ', 'SECRET_IMAGE', 'SECRET_FILE', "' OR 1=1 --"]:
            assert client.get('/api/chats/search', query_string={'q': term}, headers=headers).get_json()['chats'] == []
        assert client.get('/api/chats/search', query_string={'q': 'a' * 101}, headers=headers).status_code == 400
        first = client.get('/api/chats/search?q=我们&limit=2', headers=headers).get_json()
        second = client.get('/api/chats/search?q=我们&limit=2&offset=2', headers=headers).get_json()
        assert first['has_more'] and not second['has_more']
        assert len({r['id'] for r in first['chats'] + second['chats']}) == 4
        with store.connect() as c:
            c.execute(store.q('UPDATE users SET banned=1 WHERE id=?'), (uid,))
        assert client.get('/api/chats/search?q=我们', headers=headers).status_code == 403
        print('chat search isolation, old history, Unicode, literal escaping, paging and payload checks passed')


if __name__ == '__main__':
    demo()
