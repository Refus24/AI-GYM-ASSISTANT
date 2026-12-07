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

Recommendation = 3 layers, same as the project plan
  1. rule baseline (double progression)          always available
  2. decision tree trained by train_model.py     used when the .joblib model is found
  3. Groq LLM, guarded                           optional, only writes the explanation sentence.
     The weight and the action always come from code (steps are limited), never from the LLM.

Run:  python server.py        (default http://0.0.0.0:8000)
Data is stored in gym.db (SQLite) next to this file. Passwords are stored as PBKDF2 hashes.
All training data is SYNTHETIC; food values are approximate.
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
MODEL = None
MODEL_INFO = "not loaded"
NUMERIC = ["age", "body_kg", "weight_kg", "weight_to_body_ratio", "rep_min", "rep_max",
           "min_reps", "avg_reps", "rir", "sessions_at_weight", "week_in_block"]
CATEGORICAL = ["sex", "level", "goal", "role", "equipment"]


def load_model():
    global MODEL, MODEL_INFO
    candidates = [
        os.path.join(HERE, "model", "gym_next_action_model.joblib"),
        os.path.join(HERE, "..", "..", "AI_Gym_Assistant_Live_Proof", "training_output", "gym_next_action_model.joblib"),
        os.path.join(os.path.expanduser("~"), "Desktop", "AI_Gym_Assistant_Live_Proof", "training_output", "gym_next_action_model.joblib"),
    ]
    try:
        import joblib  # noqa
    except Exception as e:  # scikit-learn not installed
        MODEL_INFO = f"joblib/scikit-learn missing ({e}); using rule baseline only"
        return
    for p in candidates:
        if os.path.exists(p):
            try:
                import joblib
                MODEL = joblib.load(p)
                MODEL_INFO = f"decision tree loaded from {os.path.normpath(p)}"
                return
            except Exception as e:
                MODEL_INFO = f"model found but could not load ({e}); using rule baseline only"
    MODEL_INFO = "no .joblib model found; run train_model.py first. Using rule baseline only"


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


# Rep ranges that exist in the training data (generate_data.py rep_range()).
TRAIN_RANGES = [(4, 6), (8, 12), (10, 15)]


def map_to_training_range(reps, rep_min, rep_max):
    """The model only saw the rep ranges in TRAIN_RANGES. The app can use others (for example 6-8).
    Keep each set's position inside the range and move it to the closest training range,
    so the tree is not asked about inputs it never saw. Returns (reps, lo, hi, note)."""
    if (rep_min, rep_max) in TRAIN_RANGES or rep_max <= rep_min:
        return reps, rep_min, rep_max, None
    lo, hi = min(TRAIN_RANGES, key=lambda r: abs(r[0] - rep_min) + abs(r[1] - rep_max))
    scale = (hi - lo) / (rep_max - rep_min)
    mapped = [max(0, min(hi + 3, round(lo + (r - rep_min) * scale))) for r in reps]
    return mapped, lo, hi, f"rep range {rep_min}-{rep_max} mapped to {lo}-{hi} for the model"


def recommend(body):
    ex = body.get("exercise", "")
    cat = EX_BY_NAME.get(ex, {})
    step = float(cat.get("weight_step_kg") or body.get("step") or 2.5)
    weight = float(body.get("weight_kg") or 0)
    reps = [int(x) for x in body.get("reps", [])]
    rep_min = int(body.get("rep_min") or 8)
    rep_max = int(body.get("rep_max") or 12)
    prof = body.get("profile", {})
    action_rule, why_rule = rule_action(reps, rep_min, rep_max)
    out = {"exercise": ex, "rule": {"action": action_rule, "reason": why_rule}, "tree": None}
    action = action_rule
    if MODEL is not None and reps:
        try:
            import pandas as pd
            m_reps, m_min, m_max, note = map_to_training_range(reps, rep_min, rep_max)
            row = {
                "age": float(prof.get("age") or 30), "body_kg": float(prof.get("body_kg") or 75),
                "weight_kg": weight, "weight_to_body_ratio": weight / max(1.0, float(prof.get("body_kg") or 75)),
                "rep_min": m_min, "rep_max": m_max, "min_reps": min(m_reps), "avg_reps": sum(m_reps) / len(m_reps),
                "rir": float(body.get("rir") if body.get("rir") is not None else 2),
                "sessions_at_weight": float(body.get("sessions_at_weight") or 1),
                "week_in_block": float(body.get("week_in_block") or 1),
                "sex": "F" if str(prof.get("sex", "M")).lower().startswith("f") else "M",
                "level": str(prof.get("level", "intermediate")).lower(),
                "goal": {"build muscle": "muscle", "lose fat": "fat_loss", "stay fit": "strength"}.get(str(prof.get("goal", "")).lower(), str(prof.get("goal") or "muscle")),
                "role": cat.get("role", "compound"), "equipment": cat.get("equipment", "barbell"),
            }
            X = pd.DataFrame([row])[NUMERIC + CATEGORICAL]
            proba = MODEL.predict_proba(X)[0]
            classes = list(MODEL.classes_)
            best = classes[int(proba.argmax())]
            out["tree"] = {"action": best, "confidence": round(float(proba.max()), 3),
                           "probabilities": {c: round(float(p), 3) for c, p in zip(classes, proba)},
                           "input_note": note}
            action = best
        except Exception as e:
            out["tree"] = {"error": str(e)}
    # guard: weight moves by one equipment step at most, never below the minimum
    new_w = weight
    if action == "increase":
        new_w = weight + step
    elif action == "decrease":
        new_w = weight - step
    new_w = max(float(cat.get("min_weight_kg") or 0), min(weight + MAX_STEP_KG, max(weight - MAX_STEP_KG, new_w)))
    out.update(action=action, suggested_weight=round(new_w, 1), step=step,
               source="decision tree" if (out["tree"] and "action" in out["tree"]) else "rule baseline")
    if out["tree"] and "action" in out["tree"]:
        t = out["tree"]
        out["reason"] = f"Decision tree: {t['action']} ({int(t['confidence'] * 100)}% sure). Rule baseline: {action_rule}. {why_rule}"
    else:
        out["reason"] = why_rule
    out["llm"] = explain_with_groq(ex, weight, reps, action, new_w, why_rule)
    return out


def explain_with_groq(ex, weight, reps, action, new_w, why):
    """Optional. The LLM only phrases the advice; it cannot change the action or the weight."""
    key = os.environ.get("GROQ_API_KEY", "").strip()
    if not key:
        return None
    prompt = (f"Gym assistant. Exercise: {ex}. Last weight {weight} kg, reps per set {reps}. "
              f"The system decided: {action}, next weight {new_w} kg ({why}). "
              "Write ONE short, friendly sentence (max 25 words) explaining this to the lifter. Do not change the decision or the numbers.")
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


# ------------------------------------------------------------------ http
class Handler(BaseHTTPRequestHandler):
    server_version = "GymAI/1.0"

    def log_message(self, fmt, *args):
        sys.stderr.write("%s  %s\n" % (time.strftime("%H:%M:%S"), fmt % args))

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
                return self._send(200, recommend(body))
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
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
