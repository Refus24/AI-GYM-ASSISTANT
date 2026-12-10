"""Backend settings, read from the environment and backend/.env."""

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent


def load_env():
    """Read backend/.env (or .env at the project root). Keys stay out of the code."""
    for path in (BACKEND_DIR / ".env", BACKEND_DIR.parent / ".env"):
        if path.exists():
            for line in path.read_text(encoding="utf-8").splitlines():
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    key, value = line.split("=", 1)
                    os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_env()

PORT = int(os.environ.get("PORT", "8000"))
DB_PATH = os.environ.get("GYM_DB") or str(BACKEND_DIR / "gym.db")
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")
MAX_BODY_BYTES = 5_000_000
