"""
AI Gym Assistant - backend (Python, standard library + scikit-learn).

What it does
  POST /api/register  {email, password, name}   create account, returns a token
  POST /api/login     {email, password}         returns a token
  GET  /api/state                               load the saved app data of this user   (Bearer token)
  PUT  /api/state     {...}                     save the app data of this user         (Bearer token)
  POST /api/recommend {...}                     next-weight advice for one exercise
  GET  /api/foods?q=beans                       search the food table
  GET  /api/exercises                           exercise catalogue
  GET  /api/health                              status of the server and the model

Recommendation = 3 layers
  1. rule baseline (double progression)          always available (also the offline fallback in the app)
  2. AI coach: random forest trained on REAL workout logs of 7 lifters (ml/real_data/).
     The app sends this user's own history for the exercise; coach_features.py turns it into
     the same 21 numbers the model was trained on (reps vs usual, sessions at this weight, ...).
  3. Groq LLM, guarded                           optional, only rewrites the explanation sentence.
     The weight and the action always come from code (steps are limited), never from the LLM.

Run:  python server.py        (default http://0.0.0.0:8000)
Data is stored in gym.db (SQLite) next to this file. Passwords are stored as PBKDF2 hashes.
Training data: real public workout logs (see ml/real_data/SOURCES.md). Food values are approximate.
"""
import csv
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import sys
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

HERE = os.path.dirname(os.path.abspath(__file__))

# If someone starts server.py with a Python that lacks the AI libraries (for example by
# double-clicking it or pressing Run in VS Code), restart it with the project's own Python
# in backend/.venv, so the real-data AI coach always loads.
try:
    import joblib  # noqa: F401
    import sklearn  # noqa: F401
except Exception:
    _venv = os.path.join(HERE, ".venv", "Scripts" if os.name == "nt" else "bin", "python.exe" if os.name == "nt" else "python")
    if os.path.exists(_venv) and os.path.abspath(sys.executable).lower() != os.path.abspath(_venv).lower() and not os.environ.get("GYM_NO_REEXEC"):
        import subprocess
        os.environ["GYM_NO_REEXEC"] = "1"
        print("This Python has no scikit-learn/joblib; restarting with", _venv)
        sys.exit(subprocess.call([_venv, os.path.abspath(__file__)] + sys.argv[1:]))
DB_PATH = os.environ.get("GYM_DB") or os.path.join(HERE, "gym.db")
PORT = int(os.environ.get("PORT", "8000"))
MAX_STEP_KG = 5.0          # guard: advice never moves more than this in one step


def load_env():
    """Tiny .env reader (no extra package). Keys never go in the code."""
    for path in (os.path.join(HERE, ".env"), os.path.join(HERE, "..", ".env")):
        if os.path.exists(path):
            for line in open(path, encoding="utf-8"):
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


load_env()

# ------------------------------------------------------------------ data tables
def read_csv(name):
    for base in (os.path.join(HERE, "data"), os.path.join(HERE, "..", "data")):
        p = os.path.join(base, name)
        if os.path.exists(p):
            return list(csv.DictReader(open(p, encoding="utf-8")))
    return []


EXERCISES = read_csv("exercise_catalogue.csv")
FOODS = read_csv("foods.csv")
EX_BY_NAME = {e["exercise"]: e for e in EXERCISES}

# ------------------------------------------------------------------ model
# The coach model is trained on REAL workout logs of 7 lifters (Kaggle + GitHub exports) by
# ml/real_data/train_real_coach.py. Features come from coach_features.py, the SAME file the
# training uses, so the app's history is turned into numbers exactly like the training data.
sys.path.insert(0, HERE)
from coach_features import CATEGORICAL, NUMERIC, features as coach_features  # noqa: E402

MODEL = None
MODEL_INFO = "not loaded"
MODEL_PATH = os.path.join(HERE, "model", "coach_model_real.joblib")
EXAMPLES_PATH = os.path.join(HERE, "..", "ml", "real_data", "output", "real_examples.csv")


def load_model():
    """Load the real-data coach. If the saved file cannot be read (for example another
    scikit-learn version), retrain the same model from real_examples.csv (a few seconds)."""
    global MODEL, MODEL_INFO
    try:
        import joblib
    except Exception as e:
        MODEL_INFO = f"joblib/scikit-learn missing ({e}); using rule baseline only"
        return
    if os.path.exists(MODEL_PATH):
        try:
            MODEL = joblib.load(MODEL_PATH)
            MODEL_INFO = f"real-data coach (random forest, 7 real lifters) loaded from {os.path.normpath(MODEL_PATH)}"
            return
        except Exception as e:
            MODEL_INFO = f"could not load {MODEL_PATH} ({e}); "
    if os.path.exists(EXAMPLES_PATH):
        try:
            import pandas as pd
            from sklearn.compose import ColumnTransformer
            from sklearn.ensemble import RandomForestClassifier
            from sklearn.pipeline import Pipeline
            from sklearn.preprocessing import OneHotEncoder
            df = pd.read_csv(EXAMPLES_PATH)
            pre = ColumnTransformer([("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL)], remainder="passthrough")
            MODEL = Pipeline([("pre", pre), ("model", RandomForestClassifier(
                n_estimators=200, max_depth=10, min_samples_leaf=10, class_weight="balanced", random_state=42, n_jobs=-1))])
            MODEL.fit(df[NUMERIC + CATEGORICAL], df.next_action)
            MODEL_INFO = (MODEL_INFO if MODEL_INFO != "not loaded" else "") + f"retrained the coach from {len(df)} real examples at start-up"
            return
        except Exception as e:
            MODEL_INFO += f"retrain failed ({e}); "
    MODEL = None
    MODEL_INFO = (MODEL_INFO if MODEL_INFO != "not loaded" else "") + "no coach model; using rule baseline only"


load_model()

# ------------------------------------------------------------------ database
def db():
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    return con


def init_db():
    with db() as con:
        con.execute("CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, salt TEXT, pw TEXT, created REAL)")
        con.execute("CREATE TABLE IF NOT EXISTS tokens(token TEXT PRIMARY KEY, user_id INTEGER, created REAL)")
        con.execute("CREATE TABLE IF NOT EXISTS state(user_id INTEGER PRIMARY KEY, data TEXT, updated REAL)")


def hash_pw(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 120_000).hex()


def make_token(con, uid):
    t = secrets.token_hex(24)
    con.execute("INSERT INTO tokens VALUES(?,?,?)", (t, uid, time.time()))
    return t


def user_from_token(handler):
    h = handler.headers.get("Authorization", "")
    if not h.startswith("Bearer "):
        return None
    with db() as con:
        r = con.execute("SELECT u.* FROM tokens t JOIN users u ON u.id=t.user_id WHERE t.token=?", (h[7:],)).fetchone()
    return r


# ------------------------------------------------------------------ recommendation
def rule_action(reps, rep_min, rep_max):
    """Double progression: every set at the top of the range -> increase; a set below the bottom -> decrease."""
    if not reps:
        return "hold", "No sets logged yet."
    if min(reps) >= rep_max:
        return "increase", f"Every set reached {rep_max} reps."
    if min(reps) < rep_min:
        return "decrease", f"A set fell below {rep_min} reps."
    return "hold", f"Keep the weight until every set reaches {rep_max} reps."


def clean_history(raw, limit=40):
    """History sent by the app for ONE exercise: [{day, weight, reps:[...], sets_total}], oldest first.
    Bad rows are skipped, so a broken entry can never crash the advice."""
    out = []
    for h in (raw or [])[-limit:]:
        try:
            w = float(h.get("weight"))
            reps = [int(r) for r in h.get("reps", []) if 0 < int(r) <= 50]
            if w <= 0 or not reps:
                continue
            out.append({"day": float(h.get("day", len(out) * 3)), "weight": w, "reps": reps,
                        "sets_total": int(h.get("sets_total") or len(reps))})
        except (TypeError, ValueError, AttributeError):
            continue
    out.sort(key=lambda x: x["day"])
    return out


def _kg(x):
    return f"{x:g}"


def coach_reason(ex, sessions, action, conf, new_w):
    """Coach-style explanation that quotes the lifter's OWN history (what the model looked at)."""
    cur, prev = sessions[-1], sessions[:-1]
    r = round(sum(cur["reps"]) / len(cur["reps"]))
    parts = []
    if not prev:
        parts.append(f"First {ex} session I can see: {_kg(cur['weight'])} kg x {r}.")
    else:
        last = prev[-1]
        lr = round(sum(last["reps"]) / len(last["reps"]))
        k = 1
        for s_ in reversed(prev):
            if abs(s_["weight"] - cur["weight"]) < 0.25:
                k += 1
            else:
                break
        trail = " > ".join(f"{_kg(s_['weight'])}x{round(sum(s_['reps']) / len(s_['reps']))}" for s_ in sessions[-4:])
        parts.append(f"Your last {min(4, len(sessions))} sessions: {trail}.")
        if abs(last["weight"] - cur["weight"]) < 0.25:
            if r > lr:
                parts.append(f"Same weight, {r - lr} rep{'s' if r - lr > 1 else ''} more than last time.")
            elif r < lr:
                parts.append(f"Same weight, {lr - r} rep{'s' if lr - r > 1 else ''} fewer than last time.")
            else:
                parts.append(f"Same reps as last time ({k} sessions at {_kg(cur['weight'])} kg).")
        elif cur["weight"] > last["weight"]:
            parts.append(f"You moved up from {_kg(last['weight'])} kg.")
        else:
            parts.append(f"You came down from {_kg(last['weight'])} kg.")
    verb = {"increase": f"add weight: {_kg(new_w)} kg next time", "hold": f"stay at {_kg(cur['weight'])} kg and own it",
            "decrease": f"back off to {_kg(new_w)} kg and rebuild"}[action]
    parts.append(f"Coach says {verb}" + (f" ({int(round(conf * 100))}% sure)." if conf else "."))
    return " ".join(parts)


def recommend(body):
    ex = str(body.get("exercise", ""))
    cat = EX_BY_NAME.get(ex, {})
    step = float(cat.get("weight_step_kg") or body.get("step") or 2.5)
    weight = float(body.get("weight_kg") or 0)
    reps = [int(x) for x in body.get("reps", [])]
    rep_min = int(body.get("rep_min") or 8)
    rep_max = int(body.get("rep_max") or 12)
    sets_planned = int(body.get("sets_planned") or len(reps) or 1)
    action_rule, why_rule = rule_action(reps, rep_min, rep_max)
    out = {"exercise": ex, "rule": {"action": action_rule, "reason": why_rule}, "tree": None, "coach": None}
    action, reason = action_rule, why_rule
    history = clean_history(body.get("history"))
    out["history_used"] = len(history)
    if MODEL is not None and reps and weight > 0:
        try:
            import pandas as pd
            sessions = history + [{"day": float(body.get("day") if body.get("day") is not None else (history[-1]["day"] + 3 if history else 0)),
                                   "weight": weight, "reps": reps, "sets_total": max(sets_planned, len(reps))}]
            f = coach_features(sessions, ex)
            X = pd.DataFrame([f])[NUMERIC + CATEGORICAL]
            proba = MODEL.predict_proba(X)[0]
            classes = list(MODEL.classes_)
            best = classes[int(proba.argmax())]
            conf = float(proba.max())
            guard = None
            # Coaching guards (plain code on top of the model, always checked):
            #  G1 never add weight after a missed set or a set below the rep range
            #  G2 never cut weight after a session where every set was done in range and reps were not below your usual
            #  G3 if the model is unsure (top probability under 40%), keep the weight
            all_done = len(reps) >= sets_planned and min(reps) >= rep_min
            if best == "increase" and not all_done:
                best, guard = "hold", "a set was missed or fell below the rep range, so no weight is added (G1)"
            elif best == "decrease" and all_done and f["reps_vs_usual"] >= 0:
                best, guard = "hold", "every set was done at your usual reps, so the weight is not cut (G2)"
            elif conf < 0.40 and best != "hold":
                best, guard = "hold", f"the model was unsure ({int(round(conf * 100))}%), so the weight stays (G3)"
            out["coach"] = {"action": best, "confidence": round(conf, 3),
                            "probabilities": {c: round(float(p), 3) for c, p in zip(classes, proba)},
                            "sessions_read": len(sessions), "guard": guard,
                            "inputs": {k: (round(v, 3) if isinstance(v, float) else v) for k, v in f.items()}}
            out["tree"] = out["coach"]  # old key kept so older app builds still work
            action = best
        except Exception as e:
            out["coach"] = {"error": str(e)}
    # guard: weight moves by one equipment step at most, never below the minimum
    new_w = weight
    if action == "increase":
        new_w = weight + step
    elif action == "decrease":
        new_w = weight - step
    new_w = max(float(cat.get("min_weight_kg") or 0), min(weight + MAX_STEP_KG, max(weight - MAX_STEP_KG, new_w)))
    used_model = bool(out["coach"] and "action" in out["coach"])
    out.update(action=action, suggested_weight=round(new_w, 1), step=step,
               source="AI coach (real data)" if used_model else "rule baseline")
    if used_model:
        reason = coach_reason(ex, sessions, action, None if out["coach"]["guard"] else out["coach"]["confidence"], round(new_w, 1))
        if out["coach"]["guard"]:
            reason += f" (Safety rule: {out['coach']['guard']}.)"
    out["reason"] = reason
    out["llm"] = explain_with_groq(ex, weight, reps, action, new_w, reason)
    return out


def explain_with_groq(ex, weight, reps, action, new_w, why):
    """Optional. The LLM only phrases the advice; it cannot change the action or the weight."""
    key = os.environ.get("GROQ_API_KEY", "").strip()
    if not key:
        return None
    prompt = (f"Gym assistant. Exercise: {ex}. Last weight {weight} kg, reps per set {reps}. "
              f"The system decided: {action}, next weight {new_w} kg ({why}). "
              "Write ONE short sentence (max 30 words) like a gym coach, using the history in the reason. Do not change the decision or the numbers.")
    req = urllib.request.Request(
        "https://api.groq.com/openai/v1/chat/completions",
        data=json.dumps({"model": os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile"),
                         "messages": [{"role": "user", "content": prompt}], "max_tokens": 80, "temperature": 0.3}).encode(),
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=8) as r:
            text = json.loads(r.read())["choices"][0]["message"]["content"].strip()
        return text[:240]
    except Exception as e:
        return None


def print_decision(body, out):
    """Prints what the AI did for one request, so it can be shown live in the backend window."""
    try:
        c = out.get("coach") or {}
        bar = "-" * 72
        lines = [bar, f"{time.strftime('%H:%M:%S')}  AI COACH  |  {out.get('exercise')}  |  today {body.get('weight_kg')} kg x {body.get('reps')}"]
        lines.append(f"  history sent by the app : {out.get('history_used', 0)} past sessions of this exercise")
        f = c.get("inputs") or {}
        if f:
            lines.append(f"  features (21 numbers)   : reps vs usual {f.get('reps_vs_usual')}, sessions at this weight {f.get('sessions_at_weight')}, "
                         f"last change {round(100 * (f.get('last_change_pct') or 0), 1)}%, e1RM vs recent {f.get('e1rm_vs_recent')}")
        if c.get("probabilities"):
            p = c["probabilities"]
            lines.append(f"  random forest says      : increase {p.get('increase', 0):.0%}  hold {p.get('hold', 0):.0%}  decrease {p.get('decrease', 0):.0%}")
        if c.get("guard"):
            lines.append(f"  safety guard            : {c['guard']}")
        lines.append(f"  ANSWER                  : {str(out.get('action')).upper()} -> {out.get('suggested_weight')} kg   (source: {out.get('source')})")
        lines.append(f"  reason shown in the app : {out.get('reason')}")
        lines.append(bar)
        print("\n".join(lines), flush=True)
    except Exception:
        pass


def lan_ip():
    try:
        import socket
        s_ = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s_.connect(("8.8.8.8", 80))
        ip = s_.getsockname()[0]
        s_.close()
        return ip
    except Exception:
        return None


# ------------------------------------------------------------------ http
class Handler(BaseHTTPRequestHandler):
    server_version = "GymAI/1.0"

    def log_message(self, fmt, *args):
        line = fmt % args
        if "/api/health" in line or "/api/state" in line:  # the app polls these; keep the window readable
            return
        sys.stderr.write("%s  %s\n" % (time.strftime("%H:%M:%S"), line))

    def _send(self, code, obj):
        data = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS")
        self.end_headers()
        self.wfile.write(data)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > 5_000_000:
            raise ValueError("body too large")
        return json.loads(self.rfile.read(n) or b"{}")

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Access-Control-Max-Age", "600")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        try:
            if u.path == "/api/health":
                return self._send(200, {"ok": True, "model": MODEL_INFO, "groq": bool(os.environ.get("GROQ_API_KEY")),
                                        "foods": len(FOODS), "exercises": len(EXERCISES)})
            if u.path == "/api/foods":
                term = (q.get("q", [""])[0]).lower()
                hits = [f for f in FOODS if term in f["food"].lower() or term in f["category"].lower()][:int(q.get("limit", ["40"])[0])]
                return self._send(200, hits)
            if u.path == "/api/exercises":
                return self._send(200, EXERCISES)
            if u.path == "/api/state":
                user = user_from_token(self)
                if not user:
                    return self._send(401, {"error": "login required"})
                with db() as con:
                    r = con.execute("SELECT data, updated FROM state WHERE user_id=?", (user["id"],)).fetchone()
                return self._send(200, {"state": json.loads(r["data"]) if r else None, "updated": r["updated"] if r else None,
                                        "user": {"email": user["email"], "name": user["name"]}})
            return self._send(404, {"error": "not found"})
        except ValueError as e:  # bad query value, e.g. limit=abc
            return self._send(400, {"error": "Invalid input: " + str(e)})
        except Exception as e:
            return self._send(500, {"error": str(e)})

    def do_PUT(self):
        try:
            if urlparse(self.path).path == "/api/state":
                user = user_from_token(self)
                if not user:
                    return self._send(401, {"error": "login required"})
                body = self._body()
                with db() as con:
                    con.execute("INSERT INTO state VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, updated=excluded.updated",
                                (user["id"], json.dumps(body), time.time()))
                return self._send(200, {"ok": True})
            return self._send(404, {"error": "not found"})
        except Exception as e:
            return self._send(500, {"error": str(e)})

    def do_POST(self):
        path = urlparse(self.path).path
        try:
            body = self._body()
            if path == "/api/register":
                email = str(body.get("email", "")).strip().lower()
                pw = str(body.get("password", ""))
                if "@" not in email or len(email) < 5:
                    return self._send(400, {"error": "Enter a valid email."})
                if len(pw) < 6:
                    return self._send(400, {"error": "Password needs at least 6 characters."})
                salt = secrets.token_hex(16)
                with db() as con:
                    try:
                        cur = con.execute("INSERT INTO users(email,name,salt,pw,created) VALUES(?,?,?,?,?)",
                                          (email, str(body.get("name", ""))[:40], salt, hash_pw(pw, salt), time.time()))
                    except sqlite3.IntegrityError:
                        return self._send(409, {"error": "This email already has an account. Log in instead."})
                    token = make_token(con, cur.lastrowid)
                return self._send(200, {"token": token, "name": body.get("name", ""), "email": email})
            if path == "/api/login":
                email = str(body.get("email", "")).strip().lower()
                with db() as con:
                    u = con.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
                    if not u or not hmac.compare_digest(u["pw"], hash_pw(str(body.get("password", "")), u["salt"])):
                        return self._send(401, {"error": "Wrong email or password."})
                    token = make_token(con, u["id"])
                return self._send(200, {"token": token, "name": u["name"], "email": email})
            if path == "/api/recommend":
                out = recommend(body)
                print_decision(body, out)
                return self._send(200, out)
            return self._send(404, {"error": "not found"})
        except (ValueError, TypeError, KeyError) as e:  # bad client input (broken JSON, text instead of numbers)
            return self._send(400, {"error": "Invalid input: " + str(e)})
        except Exception as e:
            return self._send(500, {"error": str(e)})


if __name__ == "__main__":
    init_db()
    print(f"AI Gym Assistant backend on http://0.0.0.0:{PORT}")
    print("Model :", MODEL_INFO)
    print("Groq  :", "key found" if os.environ.get("GROQ_API_KEY") else "no key (optional, put GROQ_API_KEY in backend/.env)")
    print("Data  :", len(EXERCISES), "exercises,", len(FOODS), "foods")
    ip = lan_ip()
    if ip:
        print(f"Phone : the app finds this backend at http://{ip}:8000 (phone and PC on the same Wi-Fi or hotspot)")
    print("Every AI decision is printed below as it happens.")
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
