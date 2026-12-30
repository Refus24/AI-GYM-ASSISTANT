"""One command to set up and run the project, on Windows, macOS and Linux.

python run.py setup      create .venv, install Python packages and the app's npm packages
python run.py open       the easy way: build the app if needed, start it, open the browser (START.bat)
python run.py            for changing the code: backend + app that reloads after every save
python run.py backend    start only the backend   (http://localhost:8000/api/health)
python run.py app        start only the app       (http://localhost:8081)
python run.py share      put the whole app on a public https link (free tunnel, needs this PC on)
python run.py phone      start the app for Expo Go on a phone (same Wi-Fi or hotspot)
python run.py phone --tunnel   same, through a tunnel when the phone cannot see the PC
python run.py build      build the web app; then `python run.py backend` serves app + API on :8000
python run.py package    build the single-file desktop app (dist/AI-Gym-Assistant[.exe])
python run.py test       run the Python tests (pytest) and the app tests (Jest)
python run.py lint       ruff + mypy for Python, ESLint + Prettier for the app
python run.py train      rebuild the real-data examples and retrain the model
python run.py show       show the data, the labels, the model and how it answers
python run.py foods      import real food values from USDA FoodData Central (data/catalogue/usda_foods.csv)
python run.py catalogue  regenerate app/src/data/catalogue.js and usdaFoods.js from data/catalogue/*.csv
"""

import os
import shutil
import subprocess
import sys
import time
import venv
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VENV = ROOT / ".venv"
PY = VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
APP = ROOT / "app"
NPM = "npm.cmd" if os.name == "nt" else "npm"
NPX = "npx.cmd" if os.name == "nt" else "npx"


def sh(cmd, cwd=ROOT, **kw):
    print("$", " ".join(map(str, cmd)), flush=True)
    return subprocess.run(list(map(str, cmd)), cwd=cwd, check=True, **kw)


def setup():
    if not PY.exists():
        print("Creating .venv ...")
        venv.create(VENV, with_pip=True)
    sh([PY, "-m", "pip", "install", "--quiet", "--upgrade", "pip"])
    sh([PY, "-m", "pip", "install", "--quiet", "-r", ROOT / "requirements-dev.txt"])
    if shutil.which(NPM) is None:
        sys.exit(
            "Node.js is missing: install the LTS version from https://nodejs.org, then run: python run.py setup"
        )
    sh([NPM, "install", "--no-audit", "--no-fund"], cwd=APP)
    print("\nSetup done. Start everything with: npm start  (or: python run.py)")


def ensure_ready():
    if not PY.exists():
        setup()


def free_port(port):
    """Stop an old copy of the backend or the app that still holds the port."""
    if os.name == "nt":
        out = subprocess.run(["netstat", "-ano"], capture_output=True, text=True).stdout
        for line in out.splitlines():
            parts = line.split()
            if len(parts) >= 5 and parts[1].endswith(f":{port}") and parts[3] == "LISTENING":
                subprocess.run(["taskkill", "/PID", parts[4], "/F"], capture_output=True)
    elif shutil.which("lsof"):
        pids = subprocess.run(
            ["lsof", "-ti", f"tcp:{port}"], capture_output=True, text=True
        ).stdout.split()
        for pid in pids:
            subprocess.run(["kill", pid])


def backend(wait=True):
    free_port(8000)
    proc = subprocess.Popen([str(PY), "-m", "server.api"], cwd=ROOT)
    return proc.wait() if wait else proc


def web_build_stale():
    """True when the web app was never built, or something in it changed since."""
    page = APP / "dist" / "index.html"
    # a build that failed halfway leaves a page without the app's code
    if not page.exists() or "/_expo/" not in page.read_text(encoding="utf-8"):
        return True
    built = page.stat().st_mtime
    files = [APP / name for name in ("App.js", "app.json", "package.json", ".env")]
    for folder in ("src", "public", "assets"):
        files += (APP / folder).rglob("*")
    return any(f.is_file() and f.stat().st_mtime > built for f in files)


def build_web():
    if node_modules_stale():
        sh([NPM, "install", "--no-audit", "--no-fund"], cwd=APP)
    sh([NPX, "expo", "export", "--platform", "web"], cwd=APP)


def open_app():
    """One light program serves the app and the AI. Only this computer can reach it."""
    if web_build_stale():
        print("Building the app (about a minute, only after a change) ...", flush=True)
        build_web()
    free_port(8000)
    env = dict(os.environ, HOST="127.0.0.1")
    server = subprocess.Popen([str(PY), "-m", "server.api"], cwd=ROOT, env=env)
    time.sleep(4)
    if server.poll() is not None:
        sys.exit("The server stopped. The reason is in the lines above.")
    webbrowser.open("http://localhost:8000")
    print(
        "\nThe app is open at http://localhost:8000   Close this window to stop it.\n", flush=True
    )
    try:
        server.wait()
    except KeyboardInterrupt:
        server.terminate()


def node_modules_stale():
    """True when app/node_modules is missing or does not match package-lock.json (e.g. after an Expo upgrade)."""
    import json

    installed = APP / "node_modules" / ".package-lock.json"
    if not installed.exists():
        return True
    want = json.loads((APP / "package-lock.json").read_text(encoding="utf-8"))["packages"]
    have = json.loads(installed.read_text(encoding="utf-8"))["packages"]
    return any(
        have.get(k, {}).get("version") != want.get(k, {}).get("version")
        for k in (
            "node_modules/expo",
            "node_modules/react-native",
            "node_modules/react",
            "node_modules/@clerk/expo",
            "node_modules/expo-image-picker",
        )
    )


def app(mode="web", wait=True):
    if node_modules_stale():
        sh([NPM, "install", "--no-audit", "--no-fund"], cwd=APP)
    free_port(8081 if mode == "web" else 8090)
    args = {
        "web": [NPX, "expo", "start", "--web"],
        "phone": [NPX, "expo", "start", "--lan", "--port", "8090"],
        "tunnel": [NPX, "expo", "start", "--tunnel", "--port", "8090"],
    }[mode]
    proc = subprocess.Popen(args, cwd=APP)
    return proc.wait() if wait else proc


def phone():
    """Backend + Expo for a phone. The QR code appears in this terminal (open it wide enough)."""
    back = backend(wait=False)
    time.sleep(3)
    mode = "tunnel" if "--tunnel" in sys.argv else "phone"
    ip = _lan_ip()
    print(
        f"\nPhone: install Expo Go, join the SAME Wi-Fi as this PC ({ip}), scan the QR code below.\n"
        f"If scanning fails, type exp://{ip}:8090 in Expo Go. Allow Python and Node in the Windows Firewall.\n"
        "University Wi-Fi often blocks phone-to-PC traffic: then use a phone hotspot for the PC.\n",
        flush=True,
    )
    try:
        app(mode=mode)
    finally:
        back.terminate()


def share():
    """Serve app + API from this PC and open a free public https link (via localhost.run, over ssh)."""
    if not shutil.which("ssh"):
        sys.exit(
            "ssh is missing (Windows 10/11: Settings > Apps > Optional features > OpenSSH Client)."
        )
    if web_build_stale():
        build_web()
    free_port(8000)
    env = dict(os.environ, APP_ENV="production", FORWARDED_ALLOW_IPS="*")
    env["GYM_DB"] = str(ROOT / "server" / "demo.db")  # separate from your own development data
    back = subprocess.Popen([str(PY), "-m", "server.api"], cwd=ROOT, env=env)
    time.sleep(4)
    tunnel = subprocess.Popen(
        [
            "ssh",
            "-T",
            "-o",
            "StrictHostKeyChecking=accept-new",
            "-o",
            "ServerAliveInterval=20",
            "-R",
            "80:127.0.0.1:8000",
            "nokey@localhost.run",
        ],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    print(
        "\nOpening the public link... (Ctrl+C stops it; the link changes every time)\n", flush=True
    )
    try:
        for line in tunnel.stdout:
            if "tunneled with tls termination" in line:
                url = line.split(",")[-1].strip()
                print(
                    f"\n  PUBLIC LINK: {url}\n  Give this to the professor. Keep this PC on and awake.\n",
                    flush=True,
                )
    except KeyboardInterrupt:
        pass
    finally:
        for proc in (tunnel, back):
            proc.terminate()


def _lan_ip():
    import socket

    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))
            return s.getsockname()[0]
    except OSError:
        return "your-PC-address"


def start_all():
    back = backend(wait=False)
    time.sleep(3)
    front = app(wait=False)
    time.sleep(8)
    webbrowser.open("http://localhost:8081")
    print(
        "\nApp: http://localhost:8081   (backend: http://localhost:8000/api/health)   Ctrl+C stops both\n",
        flush=True,
    )
    try:
        front.wait()
    except KeyboardInterrupt:
        pass
    finally:
        for p in (front, back):
            p.terminate()


def catalogue_js():
    sys.path.insert(0, str(ROOT))
    from server.coach.catalogue import app_catalogue_js, app_usda_foods_js

    (APP / "src" / "data" / "catalogue.js").write_text(app_catalogue_js(), encoding="utf-8")
    (APP / "src" / "data" / "usdaFoods.js").write_text(app_usda_foods_js(), encoding="utf-8")
    print("Wrote app/src/data/catalogue.js and app/src/data/usdaFoods.js")


COMMANDS = {
    "setup": setup,
    "open": open_app,
    "start": start_all,
    "backend": backend,
    "app": app,
    "phone": phone,
    "share": share,
    "build": build_web,
    "package": lambda: (
        sh([NPX, "expo", "export", "--platform", "web"], cwd=APP),
        sh([PY, "-m", "pip", "install", "--quiet", "pyinstaller==6.22.3"]),
        sh([PY, "-m", "PyInstaller", "tools/desktop/ai-gym-assistant.spec", "--noconfirm"]),
    ),
    "test": lambda: (sh([PY, "-m", "pytest"]), sh([NPM, "test", "--", "--ci"], cwd=APP)),
    "lint": lambda: (
        sh([PY, "-m", "ruff", "check", "."]),
        sh([PY, "-m", "ruff", "format", "--check", "."]),
        sh([PY, "-m", "mypy"]),
        sh([NPM, "run", "lint"], cwd=APP),
    ),
    "train": lambda: sh([PY, "server/training/pipeline.py", "--dataset", "real"]),
    "show": lambda: sh([PY, "-m", "server.training.show_the_ai"]),
    "catalogue": catalogue_js,
    "foods": lambda: sh([PY, "server/training/import_usda_foods.py", *sys.argv[2:]]),
}


if __name__ == "__main__":
    name = sys.argv[1] if len(sys.argv) > 1 else "start"
    if name not in COMMANDS:
        sys.exit(__doc__)
    if name not in ("setup", "catalogue", "foods"):
        ensure_ready()
    COMMANDS[name]()
