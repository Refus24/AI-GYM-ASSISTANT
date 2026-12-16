"""AI Gym Assistant backend entry point.

Run from the project root:  python -m server.api
Then open http://localhost:8000/api/health
"""

import uvicorn

from server.api import inference, settings
from server.api.app import app
from server.api.console import lan_ip
from server.coach import catalogue


def main():
    print(f"AI Gym Assistant backend on http://localhost:{settings.PORT}")
    print("Mode  :", "production" if settings.PRODUCTION else "development")
    print("Model :", inference.MODEL_INFO)
    print(
        "Groq  :",
        "key found"
        if settings.GROQ_API_KEY
        else "no key (optional, put GROQ_API_KEY in server/.env)",
    )
    print("Data  :", len(catalogue.exercises()), "exercises,", len(catalogue.foods()), "foods")
    ip = None if settings.PRODUCTION else lan_ip()
    if ip:
        print(
            f"Phone : the app finds this backend at http://{ip}:{settings.PORT} (same Wi-Fi or hotspot)"
        )
        print("Every AI decision is printed below as it happens.")
    print(flush=True)
    uvicorn.run(
        app,
        host=settings.HOST,
        port=settings.PORT,
        forwarded_allow_ips=settings.FORWARDED_ALLOW_IPS,
        server_header=False,
        limit_concurrency=200,
        timeout_keep_alive=5,
    )


if __name__ == "__main__":
    main()
