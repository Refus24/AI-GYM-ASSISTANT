"""Desktop entry point: runs the backend, which also serves the app, and opens the browser.

Built into a single Windows .exe by .github/workflows/release.yml (PyInstaller, see
tools/desktop/ai-gym-assistant.spec). Data is kept in the user's own folder, not next to the .exe.
"""

import os
import socket
import sys
import threading
import webbrowser
from pathlib import Path


def data_dir():
    base = os.environ.get("APPDATA") or os.path.join(Path.home(), ".local", "share")
    path = Path(base) / "AI Gym Assistant"
    path.mkdir(parents=True, exist_ok=True)
    return path


def free_port(preferred=8000):
    for port in (preferred, 0):
        with socket.socket() as s:
            try:
                s.bind(("127.0.0.1", port))
                return s.getsockname()[1]
            except OSError:
                continue


def main():
    os.environ.setdefault("GYM_DB", str(data_dir() / "gym.db"))
    os.environ["PORT"] = str(free_port())
    os.environ.setdefault("HOST", "127.0.0.1")  # nobody else on the network can reach it
    root = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent.parent))
    sys.path.insert(0, str(root))

    from server.api import __main__ as server
    from server.api import settings  # imported after the environment is set

    url = f"http://localhost:{settings.PORT}"
    threading.Timer(1.5, lambda: webbrowser.open(url)).start()
    print(f"AI Gym Assistant is running at {url}  (close this window to stop it)")
    server.main()


if __name__ == "__main__":
    main()
