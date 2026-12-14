"""AI Gym Assistant backend entry point.

Run from the project root:  python -m backend.server      (or: python backend/server.py)
Then open http://localhost:8000/api/health
"""

import sys
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend import db, inference, settings  # noqa: E402
from backend.console import lan_ip  # noqa: E402
from backend.http_server import Handler  # noqa: E402
from gymcoach import catalogue  # noqa: E402


def main():
    db.init_db()
    print(f"AI Gym Assistant backend on http://localhost:{settings.PORT}")
    print("Model :", inference.MODEL_INFO)
    print(
        "Groq  :",
        "key found"
        if settings.GROQ_API_KEY
        else "no key (optional, put GROQ_API_KEY in backend/.env)",
    )
    print("Data  :", len(catalogue.exercises()), "exercises,", len(catalogue.foods()), "foods")
    ip = lan_ip()
    if ip:
        print(
            f"Phone : the app finds this backend at http://{ip}:{settings.PORT} (same Wi-Fi or hotspot)"
        )
    print("Every AI decision is printed below as it happens.", flush=True)
    ThreadingHTTPServer(("0.0.0.0", settings.PORT), Handler).serve_forever()


if __name__ == "__main__":
    main()
