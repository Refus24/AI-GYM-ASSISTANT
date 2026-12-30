"""Backend settings, read from the environment and server/.env.

APP_ENV=production turns on the strict settings (see deploy/README.md).
"""

import os
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent


def load_env():
    """Read server/.env (or .env at the project root). Keys stay out of the code."""
    # app/.env holds the Clerk key that the app and the server share
    for path in (
        SERVER_DIR / ".env",
        SERVER_DIR.parent / ".env",
        SERVER_DIR.parent / "app" / ".env",
    ):
        if path.exists():
            for line in path.read_text(encoding="utf-8").splitlines():
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    key, value = line.split("=", 1)
                    os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_env()

PRODUCTION = os.environ.get("APP_ENV", "development").lower() == "production"
PORT = int(os.environ.get("PORT", "8000"))
# 0.0.0.0: reachable from the network (a phone on the same Wi-Fi, a container). 127.0.0.1: this computer only.
HOST = os.environ.get("HOST", "0.0.0.0")
DB_PATH = os.environ.get("GYM_DB") or str(SERVER_DIR / "gym.db")
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")

# Websites (other than the server's own) that may call the API, comma separated.
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()]
# In development also: this computer and private Wi-Fi addresses (Expo dev server, phones).
DEV_ORIGIN_REGEX = (
    r"http://(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}"
    r"|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?"
)
# Proxies whose X-Forwarded-For header is believed (the rate limits count per visitor address).
FORWARDED_ALLOW_IPS = os.environ.get("FORWARDED_ALLOW_IPS", "127.0.0.1")

# People with the owner page, comma separated. Counts only for a login whose email Clerk has confirmed.
OWNER_EMAILS = {
    email.strip().lower()
    for email in os.environ.get("OWNER_EMAILS", "").split(",")
    if email.strip()
}
# Where the Android app file (.apk) can be downloaded, e.g. the link that Expo gives after a build.
ANDROID_APP_URL = os.environ.get("ANDROID_APP_URL", "").strip()
# Shown on the privacy and terms pages, so people know whom to ask.
CONTACT_EMAIL = os.environ.get("CONTACT_EMAIL", "").strip()

# The person responsible for the data (GDPR calls this the controller), shown on the privacy page.
CONTROLLER_NAME = os.environ.get("CONTROLLER_NAME", "").strip()
# Where the server stands and who runs it, e.g. "Frankfurt, Germany, at the American company Render".
SERVER_LOCATION = os.environ.get("SERVER_LOCATION", "").strip()

# Raise this when the consent text changes in meaning: everybody is then asked again.
CONSENT_VERSION = 1
TOKEN_DAYS = 30
MIN_PASSWORD = 8
MAX_PASSWORD = 128
MAX_BODY_BYTES = 1_000_000
