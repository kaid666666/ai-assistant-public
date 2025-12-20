"""
Central configuration for the app.

Do not hardcode secrets in this repository. Prefer environment variables or an
untracked `config_local.py` file (see `config_local.py.example`).
"""

from __future__ import annotations

import os


# OpenAI-compatible API configuration
OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
OPENAI_BASE_URL: str = os.getenv("OPENAI_BASE_URL", "https://api.example.com/v1")
OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-5.5")

# Flask session/security
FLASK_SECRET_KEY: str = os.getenv("FLASK_SECRET_KEY", "")
ADMIN_USERNAMES: str = os.getenv("ADMIN_USERNAMES", "")
ADMIN_API_ENCRYPTION_KEY: str = os.getenv("ADMIN_API_ENCRYPTION_KEY", "")
DB_HEARTBEAT_TOKEN: str = os.getenv("DB_HEARTBEAT_TOKEN", "")
ALLOW_REGISTRATION: bool = os.getenv("ALLOW_REGISTRATION", "1").strip().lower() not in {"0", "false", "no", "off"}

# Pollinations (optional)
POLLINATIONS_TOKEN: str = os.getenv("POLLINATIONS_TOKEN", "")

# Persistent chat storage. Use Aiven/Render/etc. PostgreSQL DATABASE_URL in production.
# If empty, the app falls back to local SQLite via SQLITE_PATH.
DATABASE_URL: str = os.getenv("DATABASE_URL", "")
SQLITE_PATH: str = os.getenv("SQLITE_PATH", "chat_history.db")


# Optional local overrides (kept out of git)
try:
    from config_local import *  # type: ignore
except ImportError:
    pass
