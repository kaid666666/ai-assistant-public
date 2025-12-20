from __future__ import annotations

import json
import os
import sqlite3
import uuid
from contextlib import contextmanager

from cryptography.fernet import Fernet, InvalidToken

from config import ADMIN_API_ENCRYPTION_KEY


DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
SQLITE_PATH = os.getenv("SQLITE_PATH", "chat_history.db").strip() or "chat_history.db"
API_KEY_ENCRYPTION_PREFIX = "fernet:v1:"


def new_id() -> str:
    return str(uuid.uuid4())


def is_postgres() -> bool:
    return DATABASE_URL.startswith(("postgres://", "postgresql://"))


def _pg_url() -> str:
    if DATABASE_URL.startswith("postgres://"):
        return "postgresql://" + DATABASE_URL[len("postgres://"):]
    return DATABASE_URL


@contextmanager
def connect():
    if is_postgres():
        import psycopg
        from psycopg.rows import dict_row

        conn = psycopg.connect(_pg_url(), row_factory=dict_row)
        try:
            yield conn
            conn.commit()
        finally:
            conn.close()
    else:
        conn = sqlite3.connect(SQLITE_PATH)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        finally:
            conn.close()


def q(sql: str) -> str:
    return sql.replace("?", "%s") if is_postgres() else sql


def rows(cur) -> list[dict]:
    return [dict(row) for row in cur.fetchall()]


def api_key_cipher() -> Fernet | None:
    key = ADMIN_API_ENCRYPTION_KEY.strip()
    if not key:
        return None
    try:
        return Fernet(key.encode("ascii"))
    except (TypeError, ValueError, UnicodeError) as exc:
        raise RuntimeError("ADMIN_API_ENCRYPTION_KEY 不是有效的 Fernet 密钥") from exc


def encrypt_api_key(api_key: str) -> str:
    api_key = str(api_key or "")
    if not api_key:
        return api_key
    cipher = api_key_cipher()
    if not cipher:
        return api_key
    token = cipher.encrypt(api_key.encode("utf-8")).decode("ascii")
    return API_KEY_ENCRYPTION_PREFIX + token


def decrypt_api_key(stored_key: str) -> str:
    stored_key = str(stored_key or "")
    if not stored_key.startswith(API_KEY_ENCRYPTION_PREFIX):
        return stored_key
    cipher = api_key_cipher()
    if not cipher:
        raise RuntimeError("数据库中的 API Key 已加密，但未设置 ADMIN_API_ENCRYPTION_KEY")
    try:
        return cipher.decrypt(stored_key[len(API_KEY_ENCRYPTION_PREFIX):].encode("ascii")).decode("utf-8")
    except (InvalidToken, UnicodeError, ValueError) as exc:
        raise RuntimeError("管理员 API Key 解密失败，请检查 ADMIN_API_ENCRYPTION_KEY") from exc


def decrypted_api_config(row) -> dict | None:
    if not row:
        return None
    config = dict(row)
    config["api_key"] = decrypt_api_key(config.get("api_key"))
    return config


def migrate_admin_api_keys(conn) -> int:
    records = rows(conn.execute("SELECT id, api_key FROM admin_api_configs"))
    cipher = api_key_cipher()
    if not cipher:
        for record in records:
            if str(record.get("api_key") or "").startswith(API_KEY_ENCRYPTION_PREFIX):
                raise RuntimeError("数据库中的 API Key 已加密，但未设置 ADMIN_API_ENCRYPTION_KEY")
        return 0
    migrated = 0
    for record in records:
        stored_key = str(record.get("api_key") or "")
        if stored_key.startswith(API_KEY_ENCRYPTION_PREFIX):
            decrypt_api_key(stored_key)  # 启动时尽早发现密钥丢失或误改
            continue
        conn.execute(q("UPDATE admin_api_configs SET api_key = ? WHERE id = ?"), (
            encrypt_api_key(stored_key), record["id"]
        ))
        migrated += 1
    return migrated


def init_db() -> None:
    with connect() as conn:
        cur = conn.cursor()
        for sql in (
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                username TEXT UNIQUE NOT NULL,
                pin_hash TEXT NOT NULL,
                session_token TEXT UNIQUE NOT NULL,
                banned INTEGER DEFAULT 0,
                is_admin INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS chats (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                title TEXT NOT NULL,
                deleted INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS messages (
                id TEXT PRIMARY KEY,
                chat_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                type TEXT DEFAULT 'text',
                position INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """,
            "CREATE INDEX IF NOT EXISTS idx_chats_user ON chats(user_id, deleted, updated_at)",
            "CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id, created_at)",
            """
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """,
            "CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)",
            """
            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS user_usage (
                user_id TEXT PRIMARY KEY,
                request_count BIGINT DEFAULT 0,
                chat_count BIGINT DEFAULT 0,
                search_count BIGINT DEFAULT 0,
                image_count BIGINT DEFAULT 0,
                compression_count BIGINT DEFAULT 0,
                input_tokens BIGINT DEFAULT 0,
                output_tokens BIGINT DEFAULT 0,
                cached_tokens BIGINT DEFAULT 0,
                reasoning_tokens BIGINT DEFAULT 0,
                total_tokens BIGINT DEFAULT 0,
                last_used_at TIMESTAMP
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS admin_api_configs (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                base_url TEXT NOT NULL,
                api_key TEXT NOT NULL,
                models TEXT DEFAULT '[]',
                web_search_model TEXT,
                x_search_model TEXT,
                image_model TEXT,
                sort_order INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS admin_search_models (
                id TEXT PRIMARY KEY,
                config_id TEXT NOT NULL,
                search_type TEXT NOT NULL,
                model TEXT NOT NULL,
                position INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(config_id, search_type, model)
            )
            """,
            "CREATE INDEX IF NOT EXISTS idx_admin_search_models_type ON admin_search_models(search_type, position)",
        ):
            cur.execute(sql)
        if is_postgres():
            cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS banned INTEGER DEFAULT 0")
            cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin INTEGER DEFAULT 0")
            cur.execute("ALTER TABLE messages ADD COLUMN IF NOT EXISTS position INTEGER DEFAULT 0")
            cur.execute("ALTER TABLE chats ADD COLUMN IF NOT EXISTS parent_chat_id TEXT")
            cur.execute("ALTER TABLE admin_api_configs ADD COLUMN IF NOT EXISTS image_model TEXT")
            cur.execute("ALTER TABLE admin_api_configs ADD COLUMN IF NOT EXISTS x_search_model TEXT")
            cur.execute("ALTER TABLE admin_api_configs ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0")
            usage_columns = (
                "request_count", "chat_count", "search_count", "image_count", "compression_count",
                "input_tokens", "output_tokens", "cached_tokens", "reasoning_tokens", "total_tokens",
            )
            existing_usage_types = {
                item["column_name"]: item["data_type"]
                for item in rows(cur.execute(
                    "SELECT column_name, data_type FROM information_schema.columns "
                    "WHERE table_schema = current_schema() AND table_name = 'user_usage'"
                ))
            }
            for column in usage_columns:
                if existing_usage_types.get(column) != "bigint":
                    cur.execute(f"ALTER TABLE user_usage ALTER COLUMN {column} TYPE BIGINT USING {column}::BIGINT")
        else:
            try:
                cur.execute("ALTER TABLE users ADD COLUMN banned INTEGER DEFAULT 0")
            except Exception:
                pass
            try:
                cur.execute("ALTER TABLE users ADD COLUMN is_admin INTEGER DEFAULT 0")
            except Exception:
                pass
            try:
                cur.execute("ALTER TABLE messages ADD COLUMN position INTEGER DEFAULT 0")
            except Exception:
                pass
            try:
                cur.execute("ALTER TABLE chats ADD COLUMN parent_chat_id TEXT")
            except Exception:
                pass
            try:
                cur.execute("ALTER TABLE admin_api_configs ADD COLUMN image_model TEXT")
            except Exception:
                pass
            try:
                cur.execute("ALTER TABLE admin_api_configs ADD COLUMN x_search_model TEXT")
            except Exception:
                pass
            try:
                cur.execute("ALTER TABLE admin_api_configs ADD COLUMN sort_order INTEGER DEFAULT 0")
            except Exception:
                pass
        config_rows = rows(cur.execute(
            "SELECT id, sort_order FROM admin_api_configs ORDER BY updated_at DESC, created_at DESC, id"
        ))
        if len(config_rows) > 1 and all(int(item.get("sort_order") or 0) == 0 for item in config_rows):
            for position, item in enumerate(config_rows):
                cur.execute(q("UPDATE admin_api_configs SET sort_order = ? WHERE id = ?"), (position, item["id"]))
        for search_type, legacy_column in (
            ("web", "web_search_model"),
            ("x", "x_search_model"),
            ("image", "image_model"),
        ):
            legacy_rows = rows(cur.execute(
                f"SELECT id, {legacy_column} AS model FROM admin_api_configs "
                f"WHERE {legacy_column} IS NOT NULL AND {legacy_column} <> '' ORDER BY sort_order, created_at"
            ))
            for item in legacy_rows:
                exists = cur.execute(q(
                    "SELECT 1 FROM admin_search_models WHERE config_id = ? AND search_type = ? AND model = ?"
                ), (item["id"], search_type, item["model"])).fetchone()
                if exists:
                    continue
                position_row = cur.execute(q(
                    "SELECT COALESCE(MAX(position), -1) + 1 AS next_position "
                    "FROM admin_search_models WHERE search_type = ?"
                ), (search_type,)).fetchone()
                next_position = position_row["next_position"] if isinstance(position_row, dict) else position_row[0]
                cur.execute(q("""
                    INSERT INTO admin_search_models (id, config_id, search_type, model, position)
                    VALUES (?, ?, ?, ?, ?)
                """), (new_id(), item["id"], search_type, item["model"], next_position))
        migrate_admin_api_keys(conn)
        # 迁移：把老库 users.session_token 灌入 sessions 表（幂等），使旧账号平滑升级到多端会话
        if is_postgres():
            cur.execute("INSERT INTO sessions (token, user_id) SELECT session_token, id FROM users ON CONFLICT (token) DO NOTHING")
        else:
            cur.execute("INSERT OR IGNORE INTO sessions (token, user_id) SELECT session_token, id FROM users")


def user_by_username(username: str) -> dict | None:
    with connect() as conn:
        cur = conn.execute(q("SELECT * FROM users WHERE username = ?"), (username,))
        row = cur.fetchone()
        return dict(row) if row else None


def api_config(config_id: str) -> dict | None:
    with connect() as conn:
        row = conn.execute(q("SELECT * FROM admin_api_configs WHERE id = ?"), (config_id,)).fetchone()
    return decrypted_api_config(row)


def list_api_configs() -> list[dict]:
    with connect() as conn:
        configs = rows(conn.execute("SELECT * FROM admin_api_configs ORDER BY sort_order, created_at, id"))
    return [decrypted_api_config(config) for config in configs]


def save_api_config(name: str, base_url: str, api_key: str, config_id: str | None = None) -> dict:
    config_id = config_id or new_id()
    with connect() as conn:
        existing = conn.execute(q("SELECT * FROM admin_api_configs WHERE id = ?"), (config_id,)).fetchone()
        if existing:
            existing = decrypted_api_config(existing)
            resolved_key = api_key or existing["api_key"]
            connection_changed = base_url != existing["base_url"] or (api_key and api_key != existing["api_key"])
            conn.execute(q("""
                UPDATE admin_api_configs
                SET name = ?, base_url = ?, api_key = ?,
                    models = ?, web_search_model = ?, x_search_model = ?, image_model = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
            """), (
                name, base_url, encrypt_api_key(resolved_key),
                "[]" if connection_changed else existing.get("models") or "[]",
                None if connection_changed else existing.get("web_search_model"),
                None if connection_changed else existing.get("x_search_model"),
                None if connection_changed else existing.get("image_model"),
                config_id,
            ))
        else:
            order_row = conn.execute("SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order FROM admin_api_configs").fetchone()
            sort_order = order_row["next_order"] if isinstance(order_row, dict) else order_row[0]
            conn.execute(q("""
                INSERT INTO admin_api_configs (id, name, base_url, api_key, sort_order)
                VALUES (?, ?, ?, ?, ?)
            """), (config_id, name, base_url, encrypt_api_key(api_key), sort_order))
        if existing and connection_changed:
            conn.execute(q("DELETE FROM admin_search_models WHERE config_id = ?"), (config_id,))
    return api_config(config_id)


def set_api_config_models(config_id: str, models: list[str]) -> dict | None:
    models = list(dict.fromkeys(model for model in models if isinstance(model, str) and model))
    with connect() as conn:
        current = conn.execute(q("SELECT web_search_model, x_search_model, image_model FROM admin_api_configs WHERE id = ?"), (config_id,)).fetchone()
        if not current:
            return None
        web_model = (current["web_search_model"] if isinstance(current, dict) else current[0]) or None
        x_model = (current["x_search_model"] if isinstance(current, dict) else current[1]) or None
        image_model = (current["image_model"] if isinstance(current, dict) else current[2]) or None
        if web_model not in models:
            web_model = None
        if x_model not in models:
            x_model = None
        if image_model not in models:
            image_model = None
        placeholders = ",".join("?" for _ in models)
        if models:
            conn.execute(q(
                f"DELETE FROM admin_search_models WHERE config_id = ? AND model NOT IN ({placeholders})"
            ), (config_id, *models))
        else:
            conn.execute(q("DELETE FROM admin_search_models WHERE config_id = ?"), (config_id,))
        conn.execute(q("""
            UPDATE admin_api_configs
            SET models = ?, web_search_model = ?, x_search_model = ?, image_model = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        """), (json.dumps(models, ensure_ascii=False), web_model, x_model, image_model, config_id))
    return api_config(config_id)


def _set_search_model(config_id: str, search_type: str, model: str, enabled: bool = True) -> dict | None:
    if search_type not in {"web", "x", "image"}:
        return None
    with connect() as conn:
        row = conn.execute(q("SELECT models FROM admin_api_configs WHERE id = ?"), (config_id,)).fetchone()
        if not row:
            return None
        try:
            models = json.loads(row["models"] if isinstance(row, dict) else row[0])
        except (TypeError, json.JSONDecodeError):
            models = []
        if model not in models:
            return None
        existing = conn.execute(q("""
            SELECT id FROM admin_search_models
            WHERE config_id = ? AND search_type = ? AND model = ?
        """), (config_id, search_type, model)).fetchone()
        if enabled and not existing:
            position_row = conn.execute(q("""
                SELECT COALESCE(MAX(position), -1) + 1 AS next_position
                FROM admin_search_models WHERE search_type = ?
            """), (search_type,)).fetchone()
            position = position_row["next_position"] if isinstance(position_row, dict) else position_row[0]
            conn.execute(q("""
                INSERT INTO admin_search_models (id, config_id, search_type, model, position)
                VALUES (?, ?, ?, ?, ?)
            """), (new_id(), config_id, search_type, model, position))
        elif not enabled and existing:
            conn.execute(q("DELETE FROM admin_search_models WHERE id = ?"), (
                existing["id"] if isinstance(existing, dict) else existing[0],
            ))
        first = conn.execute(q("""
            SELECT model FROM admin_search_models
            WHERE config_id = ? AND search_type = ? ORDER BY position LIMIT 1
        """), (config_id, search_type)).fetchone()
        first_model = (first["model"] if isinstance(first, dict) else first[0]) if first else None
        legacy_column = {
            "web": "web_search_model",
            "x": "x_search_model",
            "image": "image_model",
        }[search_type]
        conn.execute(q(
            f"UPDATE admin_api_configs SET {legacy_column} = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
        ), (first_model, config_id))
    return api_config(config_id)


def select_web_search_model(config_id: str, model: str, enabled: bool = True) -> dict | None:
    return _set_search_model(config_id, "web", model, enabled)


def select_x_search_model(config_id: str, model: str, enabled: bool = True) -> dict | None:
    return _set_search_model(config_id, "x", model, enabled)


def select_image_model(config_id: str, model: str, enabled: bool = True) -> dict | None:
    return _set_search_model(config_id, "image", model, enabled)


def set_model_selections(config_id: str, selections: dict[str, list[str]]) -> dict | None:
    """Apply one API card's model roles in one transaction, preserving existing global order."""
    if set(selections) != {"chat", "web", "x", "image"}:
        return None
    with connect() as conn:
        row = conn.execute(q("SELECT models FROM admin_api_configs WHERE id = ?"), (config_id,)).fetchone()
        if not row:
            return None
        try:
            catalog = json.loads(row["models"] if isinstance(row, dict) else row[0])
        except (TypeError, json.JSONDecodeError):
            catalog = []
        catalog = set(catalog if isinstance(catalog, list) else [])
        normalized = {
            search_type: list(dict.fromkeys(model for model in models if isinstance(model, str) and model))
            for search_type, models in selections.items()
        }
        if any(model not in catalog for models in normalized.values() for model in models):
            return None
        for search_type, models in normalized.items():
            existing = rows(conn.execute(q("""
                SELECT id, model, position FROM admin_search_models
                WHERE config_id = ? AND search_type = ? ORDER BY position
            """), (config_id, search_type)))
            desired = set(models)
            for item in existing:
                if item["model"] not in desired:
                    conn.execute(q("DELETE FROM admin_search_models WHERE id = ?"), (item["id"],))
            existing_models = {item["model"] for item in existing}
            next_row = conn.execute(q("""
                SELECT COALESCE(MAX(position), -1) + 1 AS next_position
                FROM admin_search_models WHERE search_type = ?
            """), (search_type,)).fetchone()
            position = next_row["next_position"] if isinstance(next_row, dict) else next_row[0]
            for model in models:
                if model in existing_models:
                    continue
                conn.execute(q("""
                    INSERT INTO admin_search_models (id, config_id, search_type, model, position)
                    VALUES (?, ?, ?, ?, ?)
                """), (new_id(), config_id, search_type, model, position))
                position += 1
            legacy_column = {
                "web": "web_search_model",
                "x": "x_search_model",
                "image": "image_model",
            }.get(search_type)
            if legacy_column:
                first = conn.execute(q("""
                    SELECT model FROM admin_search_models
                    WHERE config_id = ? AND search_type = ? ORDER BY position LIMIT 1
                """), (config_id, search_type)).fetchone()
                first_model = (first["model"] if isinstance(first, dict) else first[0]) if first else None
                conn.execute(q(f"UPDATE admin_api_configs SET {legacy_column} = ? WHERE id = ?"), (first_model, config_id))
        conn.execute(q("UPDATE admin_api_configs SET updated_at = CURRENT_TIMESTAMP WHERE id = ?"), (config_id,))
    return api_config(config_id)


def list_search_models(search_type: str | None = None, config_id: str | None = None) -> list[dict]:
    clauses = []
    params = []
    if search_type:
        clauses.append("s.search_type = ?")
        params.append(search_type)
    if config_id:
        clauses.append("s.config_id = ?")
        params.append(config_id)
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with connect() as conn:
        selected = rows(conn.execute(q(f"""
            SELECT s.id AS search_model_id, s.search_type, s.model AS selected_model,
                   s.position, c.*
            FROM admin_search_models s
            JOIN admin_api_configs c ON c.id = s.config_id
            {where}
            ORDER BY s.search_type, s.position, c.sort_order, c.created_at
        """), tuple(params)))
    result = []
    for item in selected:
        item = decrypted_api_config(item)
        model_key = {
            "chat": "chat_model",
            "web": "web_search_model",
            "x": "x_search_model",
            "image": "image_model",
        }.get(item["search_type"])
        if model_key:
            item[model_key] = item["selected_model"]
        result.append(item)
    return result


def search_model_config(search_type: str, search_model_id: str | None = None) -> dict | None:
    configs = list_search_models(search_type)
    if search_model_id:
        return next((item for item in configs if item["search_model_id"] == search_model_id), None)
    return configs[0] if configs else None


def active_web_search_config(search_model_id: str | None = None) -> dict | None:
    return search_model_config("web", search_model_id)


def active_x_search_config(search_model_id: str | None = None) -> dict | None:
    return search_model_config("x", search_model_id)


def reorder_api_configs(config_ids: list[str]) -> bool:
    with connect() as conn:
        current = rows(conn.execute("SELECT id FROM admin_api_configs"))
        current_ids = {item["id"] for item in current}
        if len(config_ids) != len(current_ids) or set(config_ids) != current_ids:
            return False
        for position, config_id in enumerate(config_ids):
            conn.execute(q("UPDATE admin_api_configs SET sort_order = ? WHERE id = ?"), (position, config_id))
    return True


def active_image_config(image_model_id: str | None = None) -> dict | None:
    return search_model_config("image", image_model_id)


def delete_api_config(config_id: str) -> bool:
    with connect() as conn:
        conn.execute(q("DELETE FROM admin_search_models WHERE config_id = ?"), (config_id,))
        cur = conn.execute(q("DELETE FROM admin_api_configs WHERE id = ?"), (config_id,))
        return bool(cur.rowcount)


def user_by_id(user_id: str) -> dict | None:
    with connect() as conn:
        row = conn.execute(q("SELECT * FROM users WHERE id = ?"), (user_id,)).fetchone()
        return dict(row) if row else None


def user_by_token(token: str) -> dict | None:
    if not token:
        return None
    with connect() as conn:
        cur = conn.execute(
            q("SELECT u.* FROM users u JOIN sessions s ON s.user_id = u.id WHERE s.token = ?"),
            (token,),
        )
        row = cur.fetchone()
        return dict(row) if row else None


def get_setting(key: str, default: str = "") -> str:
    with connect() as conn:
        row = conn.execute(q("SELECT value FROM app_settings WHERE key = ?"), (key,)).fetchone()
    if not row:
        return default
    return str(row["value"] if isinstance(row, dict) else row[0])


def set_setting(key: str, value: str) -> None:
    with connect() as conn:
        existing = conn.execute(q("SELECT 1 FROM app_settings WHERE key = ?"), (key,)).fetchone()
        if existing:
            conn.execute(
                q("UPDATE app_settings SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ?"),
                (str(value), key),
            )
        else:
            conn.execute(q("INSERT INTO app_settings (key, value) VALUES (?, ?)"), (key, str(value)))


def create_user(username: str, pin_hash: str, token: str, is_admin: bool = False) -> dict:
    user = {
        "id": new_id(), "username": username, "pin_hash": pin_hash,
        "session_token": token, "is_admin": bool(is_admin),
    }
    with connect() as conn:
        conn.execute(
            q("INSERT INTO users (id, username, pin_hash, session_token, is_admin) VALUES (?, ?, ?, ?, ?)"),
            (user["id"], username, pin_hash, token, 1 if is_admin else 0),
        )
        conn.execute(
            q("INSERT INTO sessions (token, user_id) VALUES (?, ?)"),
            (token, user["id"]),
        )
    return user


def promote_admin_usernames(usernames) -> None:
    normalized = {str(username).strip().casefold() for username in usernames if str(username).strip()}
    if not normalized:
        return
    with connect() as conn:
        for username in normalized:
            conn.execute(q("UPDATE users SET is_admin = 1 WHERE LOWER(username) = ?"), (username,))


def set_user_token(user_id: str, token: str) -> None:
    with connect() as conn:
        conn.execute(q("UPDATE users SET session_token = ? WHERE id = ?"), (token, user_id))


def add_session(user_id: str, token: str) -> None:
    with connect() as conn:
        conn.execute(q("INSERT INTO sessions (token, user_id) VALUES (?, ?)"), (token, user_id))


def remove_session(token: str) -> None:
    if not token:
        return
    with connect() as conn:
        conn.execute(q("DELETE FROM sessions WHERE token = ?"), (token,))


def revoke_user_sessions(user_id: str) -> None:
    with connect() as conn:
        conn.execute(q("DELETE FROM sessions WHERE user_id = ?"), (user_id,))


def set_user_banned(user_id: str, banned: bool) -> bool:
    with connect() as conn:
        cur = conn.execute(q("UPDATE users SET banned = ? WHERE id = ?"), (1 if banned else 0, user_id))
        if banned and cur.rowcount:
            conn.execute(q("DELETE FROM sessions WHERE user_id = ?"), (user_id,))
        return bool(cur.rowcount)


def record_user_usage(user_id: str, kind: str, usage: dict | None = None) -> None:
    if not user_id or kind not in {"chat", "search", "image", "compression"}:
        return
    usage = usage if isinstance(usage, dict) else {}
    values = {
        "input_tokens": max(0, int(usage.get("prompt_tokens") or 0)),
        "output_tokens": max(0, int(usage.get("completion_tokens") or 0)),
        "cached_tokens": max(0, int(usage.get("cached_tokens") or 0)),
        "reasoning_tokens": max(0, int(usage.get("reasoning_tokens") or 0)),
        "total_tokens": max(0, int(usage.get("total_tokens") or 0)),
    }
    count_column = f"{kind}_count"
    with connect() as conn:
        existing = conn.execute(q("SELECT 1 FROM user_usage WHERE user_id = ?"), (user_id,)).fetchone()
        if not existing:
            conn.execute(q("INSERT INTO user_usage (user_id) VALUES (?)"), (user_id,))
        conn.execute(q(f"""
            UPDATE user_usage SET
                request_count = request_count + 1,
                {count_column} = {count_column} + 1,
                input_tokens = input_tokens + ?,
                output_tokens = output_tokens + ?,
                cached_tokens = cached_tokens + ?,
                reasoning_tokens = reasoning_tokens + ?,
                total_tokens = total_tokens + ?,
                last_used_at = CURRENT_TIMESTAMP
            WHERE user_id = ?
        """), (
            values["input_tokens"], values["output_tokens"], values["cached_tokens"],
            values["reasoning_tokens"], values["total_tokens"], user_id,
        ))


def list_users() -> list[dict]:
    with connect() as conn:
        result = rows(conn.execute("""
            SELECT u.id, u.username, u.banned, u.is_admin, u.created_at,
                   (SELECT COUNT(*) FROM chats c WHERE c.user_id = u.id AND c.deleted = 0) AS chat_count,
                   (SELECT COUNT(*) FROM messages m JOIN chats c ON c.id = m.chat_id WHERE c.user_id = u.id) AS message_count,
                   (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id) AS session_count,
                   COALESCE(x.request_count, 0) AS request_count,
                   COALESCE(x.chat_count, 0) AS usage_chat_count,
                   COALESCE(x.search_count, 0) AS search_count,
                   COALESCE(x.image_count, 0) AS image_count,
                   COALESCE(x.compression_count, 0) AS compression_count,
                   COALESCE(x.input_tokens, 0) AS input_tokens,
                   COALESCE(x.output_tokens, 0) AS output_tokens,
                   COALESCE(x.cached_tokens, 0) AS cached_tokens,
                   COALESCE(x.reasoning_tokens, 0) AS reasoning_tokens,
                   COALESCE(x.total_tokens, 0) AS total_tokens,
                   x.last_used_at
            FROM users u
            LEFT JOIN user_usage x ON x.user_id = u.id
            ORDER BY u.created_at DESC, u.username
        """))
    for user in result:
        user["created_at"] = str(user.get("created_at", ""))
        user["banned"] = bool(user.get("banned"))
        user["is_admin"] = bool(user.get("is_admin"))
        user["last_used_at"] = str(user.get("last_used_at") or "")
        for key in (
            "chat_count", "message_count", "session_count", "request_count", "usage_chat_count",
            "search_count", "image_count", "compression_count", "input_tokens", "output_tokens",
            "cached_tokens", "reasoning_tokens", "total_tokens",
        ):
            user[key] = int(user.get(key) or 0)
    return result


def delete_user(user_id: str) -> None:
    with connect() as conn:
        conn.execute(
            q("DELETE FROM messages WHERE chat_id IN (SELECT id FROM chats WHERE user_id = ?)"),
            (user_id,),
        )
        conn.execute(q("DELETE FROM chats WHERE user_id = ?"), (user_id,))
        conn.execute(q("DELETE FROM sessions WHERE user_id = ?"), (user_id,))
        conn.execute(q("DELETE FROM user_usage WHERE user_id = ?"), (user_id,))
        conn.execute(q("DELETE FROM users WHERE id = ?"), (user_id,))


def upsert_chat(user_id: str, chat_id: str, title: str | None = None) -> None:
    chat_id = (chat_id or new_id())[:64]
    normalized_title = (title or "新对话")[:80]
    with connect() as conn:
        cur = conn.execute(q("SELECT id FROM chats WHERE id = ? AND user_id = ?"), (chat_id, user_id))
        if cur.fetchone():
            if title is None:
                conn.execute(
                    q("UPDATE chats SET deleted = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?"),
                    (chat_id, user_id),
                )
            else:
                conn.execute(
                    q("UPDATE chats SET title = ?, deleted = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?"),
                    (normalized_title, chat_id, user_id),
                )
        else:
            conn.execute(
                q("INSERT INTO chats (id, user_id, title) VALUES (?, ?, ?)"),
                (chat_id, user_id, normalized_title),
            )


def rename_chat(user_id: str, chat_id: str, title: str) -> None:
    with connect() as conn:
        conn.execute(
            q("UPDATE chats SET title = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?"),
            ((title or "新对话")[:80], chat_id, user_id),
        )


def touch_chat(user_id: str, chat_id: str) -> bool:
    with connect() as conn:
        cur = conn.execute(
            q("UPDATE chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ? AND deleted = 0"),
            (chat_id, user_id),
        )
        conn.execute(q("""
            UPDATE chats SET updated_at = CURRENT_TIMESTAMP
            WHERE id = (SELECT parent_chat_id FROM chats WHERE id = ? AND user_id = ?)
              AND user_id = ? AND deleted = 0
        """), (chat_id, user_id, user_id))
        return bool(cur.rowcount)


def delete_chat(user_id: str, chat_id: str) -> None:
    with connect() as conn:
        cur = conn.execute(q("SELECT id FROM chats WHERE id = ? AND user_id = ?"), (chat_id, user_id))
        if not cur.fetchone():
            return
        conn.execute(q("DELETE FROM messages WHERE chat_id = ?"), (chat_id,))
        conn.execute(q("DELETE FROM chats WHERE id = ? AND user_id = ?"), (chat_id, user_id))


def append_message(user_id: str, chat_id: str, role: str, content: str, type_: str = "text") -> dict | None:
    if role not in {"user", "assistant"}:
        return None
    content = content if isinstance(content, str) else str(content)
    if not content:
        return None
    upsert_chat(user_id, chat_id)
    with connect() as conn:
        cur = conn.execute(q("SELECT id FROM chats WHERE id = ? AND user_id = ? AND deleted = 0"), (chat_id, user_id))
        if not cur.fetchone():
            return None
        cur = conn.execute(q("SELECT COALESCE(MAX(position), 0) + 1 AS next_position FROM messages WHERE chat_id = ?"), (chat_id,))
        row = cur.fetchone()
        position = (row[0] if not isinstance(row, dict) else row.get("next_position", 1)) or 1
        message_id = new_id()
        conn.execute(
            q("INSERT INTO messages (id, chat_id, role, content, type, position) VALUES (?, ?, ?, ?, ?, ?)"),
            (message_id, chat_id, role, content, type_ or "text", position),
        )
        conn.execute(
            q("UPDATE chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?"),
            (chat_id, user_id),
        )
    return {
        "id": message_id,
        "role": role,
        "content": content,
        "type": type_ or "text",
        "position": int(position),
    }


def truncate_messages_from_index(user_id: str, chat_id: str, index: int) -> None:
    if index < 0:
        return
    with connect() as conn:
        cur = conn.execute(q("SELECT id FROM chats WHERE id = ? AND user_id = ?"), (chat_id, user_id))
        if not cur.fetchone():
            return
        cur = conn.execute(q("SELECT id FROM messages WHERE chat_id = ? ORDER BY position, created_at, id"), (chat_id,))
        ids = [row["id"] if isinstance(row, dict) else row[0] for row in cur.fetchall()][index:]
        if not ids:
            return
        placeholders = ",".join("?" for _ in ids)
        conn.execute(q(f"DELETE FROM messages WHERE id IN ({placeholders})"), tuple(ids))
        conn.execute(q("UPDATE chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ?"), (chat_id,))


def delete_messages_by_ids(user_id: str, chat_id: str, ids: list[str]) -> int:
    ids = [item for item in dict.fromkeys(ids) if isinstance(item, str) and item]
    if not ids:
        return 0
    with connect() as conn:
        cur = conn.execute(q("SELECT id FROM chats WHERE id = ? AND user_id = ? AND deleted = 0"), (chat_id, user_id))
        if not cur.fetchone():
            return 0
        placeholders = ",".join("?" for _ in ids)
        cur = conn.execute(q(f"DELETE FROM messages WHERE chat_id = ? AND id IN ({placeholders})"), (chat_id, *ids))
        conn.execute(q("UPDATE chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?"), (chat_id, user_id))
        return cur.rowcount if cur.rowcount is not None else 0


def delete_messages_by_indexes(user_id: str, chat_id: str, indexes: list[int]) -> int:
    indexes = sorted({i for i in indexes if isinstance(i, int) and i >= 0})
    if not indexes:
        return 0
    with connect() as conn:
        cur = conn.execute(q("SELECT id FROM chats WHERE id = ? AND user_id = ? AND deleted = 0"), (chat_id, user_id))
        if not cur.fetchone():
            return 0
        cur = conn.execute(q("SELECT id FROM messages WHERE chat_id = ? ORDER BY position, created_at, id"), (chat_id,))
        all_ids = [row["id"] if isinstance(row, dict) else row[0] for row in cur.fetchall()]
        ids = [all_ids[i] for i in indexes if i < len(all_ids)]
        if not ids:
            return 0
        placeholders = ",".join("?" for _ in ids)
        conn.execute(q(f"DELETE FROM messages WHERE id IN ({placeholders})"), tuple(ids))
        conn.execute(q("UPDATE chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?"), (chat_id, user_id))
        return len(ids)


def move_messages_to_new_chat(user_id: str, chat_id: str, indexes: list[int] | None, title: str = "转移的消息", ids: list[str] | None = None) -> dict | None:
    indexes = sorted({i for i in (indexes or []) if isinstance(i, int) and i >= 0})
    ids = [item for item in dict.fromkeys(ids or []) if isinstance(item, str) and item]
    if not indexes and not ids:
        return None
    new_chat_id = new_id()
    normalized_title = (title or "转移的消息")[:80]
    with connect() as conn:
        cur = conn.execute(q("SELECT id FROM chats WHERE id = ? AND user_id = ? AND deleted = 0"), (chat_id, user_id))
        if not cur.fetchone():
            return None
        cur = conn.execute(
            q("SELECT id, role, content, type FROM messages WHERE chat_id = ? ORDER BY position, created_at, id"),
            (chat_id,),
        )
        all_messages = rows(cur)
        if ids:
            wanted = set(ids)
            picked = [message for message in all_messages if message["id"] in wanted]
        else:
            picked = [all_messages[i] for i in indexes if i < len(all_messages)]
        if not picked:
            return None

        conn.execute(
            q("INSERT INTO chats (id, user_id, title) VALUES (?, ?, ?)"),
            (new_chat_id, user_id, normalized_title),
        )
        moved_messages = []
        for position, message in enumerate(picked, 1):
            message_id = new_id()
            conn.execute(
                q("INSERT INTO messages (id, chat_id, role, content, type, position) VALUES (?, ?, ?, ?, ?, ?)"),
                (message_id, new_chat_id, message["role"], message["content"], message.get("type") or "text", position),
            )
            moved_messages.append({
                "id": message_id,
                "role": message["role"],
                "content": message["content"],
                "type": message.get("type") or "text",
                "position": position,
            })

        ids = [message["id"] for message in picked]
        placeholders = ",".join("?" for _ in ids)
        conn.execute(q(f"DELETE FROM messages WHERE id IN ({placeholders})"), tuple(ids))
        conn.execute(q("UPDATE chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?"), (chat_id, user_id))
        conn.execute(q("UPDATE chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?"), (new_chat_id, user_id))

    return {
        "id": new_chat_id,
        "title": normalized_title,
        "messages": moved_messages,
    }


def archive_messages_before_summary(user_id: str, chat_id: str, marker_id: str) -> dict | None:
    """Move everything before a compression checkpoint into a child history chat."""
    with connect() as conn:
        source = conn.execute(q("""
            SELECT id, title FROM chats
            WHERE id = ? AND user_id = ? AND deleted = 0
        """), (chat_id, user_id)).fetchone()
        marker = conn.execute(q("""
            SELECT id, role, content, type, position FROM messages
            WHERE id = ? AND chat_id = ? AND type = 'context_summary'
        """), (marker_id, chat_id)).fetchone()
        if not source or not marker:
            return None
        source, marker = dict(source), dict(marker)
        try:
            payload = json.loads(marker["content"])
        except (TypeError, json.JSONDecodeError):
            payload = {}
        if not isinstance(payload, dict):
            payload = {}

        existing_id = payload.get("archive_chat_id")
        if isinstance(existing_id, str) and existing_id:
            existing = conn.execute(q("""
                SELECT id, title, parent_chat_id FROM chats
                WHERE id = ? AND user_id = ? AND deleted = 0
            """), (existing_id, user_id)).fetchone()
            if existing:
                existing = dict(existing)
                existing["messages"] = []
                try:
                    existing["message_count"] = max(0, int(payload.get("archive_message_count") or 0))
                except (TypeError, ValueError):
                    existing["message_count"] = 0
                marker["content"] = json.dumps(payload, ensure_ascii=False)
                return {"chat": existing, "marker": marker, "moved": existing["message_count"]}

        messages = rows(conn.execute(q("""
            SELECT id, role, content, type, position FROM messages
            WHERE chat_id = ? AND position < ?
            ORDER BY position, created_at, id
        """), (chat_id, marker["position"])))
        if not messages:
            return None

        archive_id = new_id()
        try:
            round_number = max(0, int(payload.get("round") or 0))
        except (TypeError, ValueError):
            round_number = 0
        suffix = f" · 压缩前 {round_number} 轮" if round_number else " · 压缩前记录"
        archive_title = source["title"][:80 - len(suffix)] + suffix
        conn.execute(q("""
            INSERT INTO chats (id, user_id, title, parent_chat_id)
            VALUES (?, ?, ?, ?)
        """), (archive_id, user_id, archive_title, chat_id))
        conn.execute(q("""
            UPDATE messages SET chat_id = ?
            WHERE chat_id = ? AND position < ?
        """), (archive_id, chat_id, marker["position"]))

        payload.update({
            "archive_chat_id": archive_id,
            "archive_title": archive_title,
            "archive_message_count": len(messages),
        })
        marker["content"] = json.dumps(payload, ensure_ascii=False)
        conn.execute(q("UPDATE messages SET content = ? WHERE id = ?"), (marker["content"], marker_id))
        conn.execute(q("UPDATE chats SET updated_at = CURRENT_TIMESTAMP WHERE id IN (?, ?) AND user_id = ?"), (chat_id, archive_id, user_id))

    return {
        "chat": {
            "id": archive_id,
            "title": archive_title,
            "parent_chat_id": chat_id,
            "messages": [],
            "message_count": len(messages),
        },
        "marker": marker,
        "moved": len(messages),
    }


def chat_message(user_id: str, chat_id: str, message_id: str) -> dict | None:
    with connect() as conn:
        cur = conn.execute(
            q("""
                SELECT m.id, m.role, m.content, m.type, m.position
                FROM messages m
                JOIN chats c ON c.id = m.chat_id
                WHERE c.user_id = ? AND c.id = ? AND c.deleted = 0 AND m.id = ?
            """),
            (user_id, chat_id, message_id),
        )
        row = cur.fetchone()
    return dict(row) if row else None


def chat_messages(user_id: str, chat_id: str, limit: int | None = None, before_position: int | None = None) -> list[dict]:
    sql = """
        SELECT m.id, m.role, m.content, m.type, m.position
        FROM messages m
        JOIN chats c ON c.id = m.chat_id
        WHERE c.user_id = ? AND c.id = ? AND c.deleted = 0
    """
    params: list = [user_id, chat_id]
    if isinstance(before_position, int) and before_position > 0:
        sql += " AND m.position < ?"
        params.append(before_position)
    sql += " ORDER BY m.position DESC, m.created_at DESC, m.id DESC"
    if isinstance(limit, int) and limit > 0:
        sql += " LIMIT ?"
        params.append(limit)
    with connect() as conn:
        cur = conn.execute(q(sql), tuple(params))
        result = rows(cur)
    return list(reversed(result))


def chat_context_messages(user_id: str, chat_id: str) -> list[dict]:
    """Latest compression checkpoint plus every message that followed it."""
    with connect() as conn:
        checkpoint = conn.execute(q("""
            SELECT m.id, m.role, m.content, m.type, m.position
            FROM messages m
            JOIN chats c ON c.id = m.chat_id
            WHERE c.user_id = ? AND c.id = ? AND c.deleted = 0 AND m.type = 'context_summary'
            ORDER BY m.position DESC, m.created_at DESC, m.id DESC
            LIMIT 1
        """), (user_id, chat_id)).fetchone()
        if not checkpoint:
            cur = conn.execute(q("""
                SELECT m.id, m.role, m.content, m.type, m.position
                FROM messages m
                JOIN chats c ON c.id = m.chat_id
                WHERE c.user_id = ? AND c.id = ? AND c.deleted = 0
                ORDER BY m.position ASC, m.created_at ASC, m.id ASC
            """), (user_id, chat_id))
            return rows(cur)

        checkpoint = dict(checkpoint)
        cur = conn.execute(q("""
            SELECT m.id, m.role, m.content, m.type, m.position
            FROM messages m
            JOIN chats c ON c.id = m.chat_id
            WHERE c.user_id = ? AND c.id = ? AND c.deleted = 0
              AND m.position > ? AND m.type <> 'context_summary'
            ORDER BY m.position ASC, m.created_at ASC, m.id ASC
        """), (user_id, chat_id, checkpoint["position"]))
        return [checkpoint] + rows(cur)


def count_user_messages(user_id: str, chat_id: str) -> int:
    with connect() as conn:
        row = conn.execute(q("""
            SELECT COUNT(*) AS count
            FROM messages m
            JOIN chats c ON c.id = m.chat_id
            WHERE c.user_id = ? AND c.id = ? AND c.deleted = 0 AND m.role = 'user'
        """), (user_id, chat_id)).fetchone()
    return int((row["count"] if isinstance(row, dict) else row[0]) if row else 0)


def count_messages(user_id: str, chat_id: str, before_position: int | None = None) -> int:
    sql = """
        SELECT COUNT(*) AS count
        FROM messages m
        JOIN chats c ON c.id = m.chat_id
        WHERE c.user_id = ? AND c.id = ? AND c.deleted = 0
    """
    params: list = [user_id, chat_id]
    if isinstance(before_position, int) and before_position > 0:
        sql += " AND m.position < ?"
        params.append(before_position)
    with connect() as conn:
        row = conn.execute(q(sql), tuple(params)).fetchone()
    if not row:
        return 0
    return int(row["count"] if isinstance(row, dict) else row[0])


def chat_message_page(user_id: str, chat_id: str, limit: int = 50, before_position: int | None = None) -> dict:
    limit = max(1, min(int(limit or 50), 100))
    messages = chat_messages(user_id, chat_id, limit, before_position)
    first_position = messages[0]["position"] if messages else before_position
    older_count = count_messages(user_id, chat_id, first_position) if first_position else 0
    return {
        "messages": messages,
        "message_count": count_messages(user_id, chat_id),
        "older_count": older_count,
        "has_more": older_count > 0,
    }


def search_chats(user_id: str, keyword: str, limit: int = 30, offset: int = 0) -> dict:
    """Search owned conversations in the database, never return attachment payloads."""
    keyword = str(keyword or "").strip()[:100]
    limit = max(1, min(int(limit), 50))
    offset = max(0, min(int(offset), 10000))
    if not keyword:
        return {"chats": [], "has_more": False}
    pattern = "%" + keyword.lower().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%"
    if is_postgres():
        rich_text = "CASE WHEN m.content IS JSON OBJECT THEN m.content::json->>'text' ELSE m.content END"
        position = "strpos(lower(search_text), ?)"
        start = f"greatest(1, {position} - 45)"
    else:
        rich_text = "CASE WHEN json_valid(m.content) THEN json_extract(m.content, '$.text') ELSE m.content END"
        position = "instr(lower(search_text), ?)"
        start = f"max(1, {position} - 45)"
    # Only message text is searchable: images/base64 and file bodies are not results.
    text_expr = f"CASE WHEN m.type IN ('rich', 'vision') THEN coalesce({rich_text}, '') ELSE m.content END"
    query = f"""
        SELECT id, title, updated_at, snippet FROM (
            SELECT c.id, c.title, c.updated_at,
                (SELECT substr(search_text, {start}, 180)
                 FROM (SELECT m.position, m.id, {text_expr} AS search_text
                       FROM messages m WHERE m.chat_id = c.id
                       AND m.type NOT IN ('image', 'context_summary')) AS searchable
                 WHERE lower(search_text) LIKE ? ESCAPE '!'
                 ORDER BY position, id LIMIT 1) AS snippet
            FROM chats c WHERE c.user_id = ? AND c.deleted = 0
        ) AS matches
        WHERE lower(title) LIKE ? ESCAPE '!' OR snippet IS NOT NULL
        ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?
    """
    with connect() as conn:
        found = rows(conn.execute(q(query), (keyword.lower(), pattern, user_id, pattern, limit + 1, offset)))
    return {
        "chats": [{"id": r["id"], "title": r["title"][:200],
                   "updated_at": str(r["updated_at"]),
                   "snippet": r["snippet"] or "标题匹配"} for r in found[:limit]],
        "has_more": len(found) > limit,
    }


def list_chats(user_id: str) -> list[dict]:
    with connect() as conn:
        chat_rows = rows(conn.execute(
            q("SELECT id, title, parent_chat_id, created_at, updated_at FROM chats WHERE user_id = ? AND deleted = 0 ORDER BY updated_at DESC, created_at DESC"),
            (user_id,),
        ))
        for chat in chat_rows:
            chat["created_at"] = str(chat.get("created_at", ""))
            chat["updated_at"] = str(chat.get("updated_at", ""))
            row = conn.execute(q("SELECT COUNT(*) AS count FROM messages WHERE chat_id = ?"), (chat["id"],)).fetchone()
            chat["message_count"] = int(row["count"] if isinstance(row, dict) else row[0])
            chat["messages"] = []
    by_id = {chat["id"]: chat for chat in chat_rows}
    positions = {chat["id"]: index for index, chat in enumerate(chat_rows)}
    children = {}
    for chat in chat_rows:
        parent_id = chat.get("parent_chat_id")
        if parent_id in by_id and parent_id != chat["id"]:
            children.setdefault(parent_id, []).append(chat)
    group_positions = {}

    def group_position(chat):
        if chat["id"] in group_positions:
            return group_positions[chat["id"]]
        position = positions[chat["id"]]
        group_positions[chat["id"]] = position
        position = min((group_position(child) for child in children.get(chat["id"], ())), default=position)
        group_positions[chat["id"]] = position
        return position

    children = {parent_id: sorted(group, key=group_position) for parent_id, group in children.items()}
    ordered, visited = [], set()

    def append_group(chat):
        if chat["id"] in visited:
            return
        visited.add(chat["id"])
        ordered.append(chat)
        for child in children.get(chat["id"], ()):
            append_group(child)

    roots = [chat for chat in chat_rows if chat.get("parent_chat_id") not in by_id]
    for chat in sorted(roots, key=group_position):
        append_group(chat)
    for chat in chat_rows:
        append_group(chat)
    return ordered
