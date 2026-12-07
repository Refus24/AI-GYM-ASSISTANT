"""
AI Gym Assistant - test runner.
Starts the backend on port 8765 with a temporary database, sends test requests, compares EXPECTED with ACTUAL,
and writes test_log.csv (open it in Excel). Run:  python run_tests.py
"""
import csv, json, os, subprocess, sys, tempfile, time, urllib.request, urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
BACKEND = os.path.join(HERE, "..", "backend")
PORT = 8765
BASE = f"http://127.0.0.1:{PORT}"

def call(method, path, body=None, token=None, raw=None):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    req = urllib.request.Request(BASE + path, data=data, method=method, headers={"Content-Type": "application/json"})
    if token:
        req.add_header("Authorization", "Bearer " + token)
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, json.loads(r.read() or b"{}"), time.time() - t0
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}"), time.time() - t0
        except Exception:
            return e.code, {}, time.time() - t0

PROFILE = {"sex": "male", "age": 22, "body_kg": 72, "level": "intermediate", "goal": "muscle"}
def rec(**kw):
    b = {"exercise": "Barbell Bench Press", "weight_kg": 60, "reps": [8, 8, 8], "rep_min": 6, "rep_max": 8,
         "rir": 2, "sessions_at_weight": 1, "week_in_block": 2, "profile": PROFILE}
    b.update(kw)
    return b

results = []
def check(tid, group, name, expected, actual, ok):
    results.append({"id": tid, "group": group, "test": name, "expected": expected, "actual": actual, "result": "PASS" if ok else "FAIL"})
    print(f"{tid:5} {'PASS' if ok else 'FAIL'}  {name}  | expected: {expected} | actual: {actual}")

def main():
    tmp = tempfile.mkdtemp()
    env = dict(os.environ, GYM_PORT=str(PORT), PORT=str(PORT), GYM_DB=os.path.join(tmp, "test.db"), GROQ_API_KEY="")
    srv = subprocess.Popen([sys.executable, "server.py", str(PORT)], cwd=BACKEND, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(40):
        try:
            call("GET", "/api/health"); break
        except Exception:
            time.sleep(0.25)
    try:
        s, h, _ = call("GET", "/api/health")
        check("T01", "System", "Health check answers", "200, ok=true, 177 foods, 49 exercises", f"{s}, ok={h.get('ok')}, {h.get('foods')} foods, {h.get('exercises')} exercises",
              s == 200 and h.get("ok") and h.get("foods") == 177 and h.get("exercises") == 49)
        check("T02", "System", "Decision-tree model is loaded", "model path loaded (not 'missing')", "decision tree loaded" if "missing" not in str(h.get("model")).lower() else "model missing (rule baseline only)", "missing" not in str(h.get("model")).lower())

        # ---- baseline rule (rule field), normal / boundary cases
        s, r, dt = call("POST", "/api/recommend", rec())
        check("T03", "Normal", "Bench 60 kg, 8/8/8 at top of range 6-8 -> rule says increase", "rule=increase", r.get("rule", {}).get("action"), r.get("rule", {}).get("action") == "increase")
        s, r, _ = call("POST", "/api/recommend", rec(reps=[8, 7, 6]))
        check("T04", "Normal", "Bench 8/7/6 (one set below top) -> rule says hold", "rule=hold", r.get("rule", {}).get("action"), r.get("rule", {}).get("action") == "hold")
        s, r, _ = call("POST", "/api/recommend", rec())
        check("T05", "Normal", "Suggested weight never jumps more than one step (+2.5 kg)", "60 < suggested <= 62.5 or equal", r.get("suggested_weight"), 60 <= (r.get("suggested_weight") or 0) <= 62.5)
        # ---- missing / zero data
        s, r, _ = call("POST", "/api/recommend", rec(reps=[]))
        check("T06", "Missing data", "Empty reps list does not crash", "HTTP 200 and action hold", f"{s}, {r.get('action')}", s == 200 and r.get("action") == "hold")
        s, r, _ = call("POST", "/api/recommend", rec(reps=[0, 0, 0]))
        check("T07", "Missing data", "Zero reps -> never increase", "action != increase", f"{s}, {r.get('action')}", s == 200 and r.get("action") != "increase")
        s, r, _ = call("POST", "/api/recommend", rec(weight_kg=0))
        check("T08", "Missing data", "Weight 0 -> no negative or crazy weight", "no crash; result is the bar minimum (about 20 kg)", f"{s}, {r.get('suggested_weight')}", s == 200 and 0 <= (r.get("suggested_weight") or 0) <= 22.5)
        # ---- duplicate data
        s1, r1, _ = call("POST", "/api/recommend", rec()); s2, r2, _ = call("POST", "/api/recommend", rec())
        same = (r1.get("action"), r1.get("suggested_weight")) == (r2.get("action"), r2.get("suggested_weight"))
        check("T09", "Duplicate", "Same session sent twice gives the same answer", "identical action and weight", f"{r1.get('action')} {r1.get('suggested_weight')} / {r2.get('action')} {r2.get('suggested_weight')}", same)
        # ---- edge cases
        s, r, _ = call("POST", "/api/recommend", rec(weight_kg=1000, reps=[8, 8, 8]))
        check("T10", "Edge", "Absurd weight 1000 kg is capped to one step", "suggested <= 1002.5", r.get("suggested_weight"), s == 200 and (r.get("suggested_weight") or 0) <= 1002.5)
        s, r, _ = call("POST", "/api/recommend", rec(exercise="Not A Real Exercise"))
        check("T11", "Edge", "Unknown exercise name still answers safely", "HTTP 200 (default step) or clear 4xx", f"{s}", s in (200, 400, 404))
        s, r, _ = call("POST", "/api/recommend", rec(reps=[8, 8, 8, 8, 8, 8, 8, 8, 8, 8]))
        check("T12", "Edge", "10 sets (more than usual) accepted", "HTTP 200", s, s == 200)
        # ---- invalid input (Week 3)
        s, r, _ = call("POST", "/api/recommend", rec(reps=["a", "b"]))
        check("T13", "Invalid", "Reps are text, not numbers -> clear error, no crash", "HTTP 400 with error message", f"{s} {str(r)[:60]}", s == 400 and "error" in r)
        s, r, _ = call("POST", "/api/recommend", rec(weight_kg="heavy"))
        check("T14", "Invalid", "Weight is text -> clear error", "HTTP 400 with error message", f"{s} {str(r)[:60]}", s == 400 and "error" in r)
        s, r, _ = call("POST", "/api/recommend", raw=b"{not json")
        check("T15", "Invalid", "Broken JSON -> clear error", "HTTP 400", f"{s}", s == 400)
        s, r, _ = call("POST", "/api/recommend", rec(weight_kg=-20))
        check("T16", "Invalid", "Negative weight -> never a negative recommendation", "suggested_weight >= 0 or HTTP 400", f"{s} {r.get('suggested_weight')}", s == 400 or (r.get("suggested_weight") or 0) >= 0)
        # ---- accounts / security
        email = f"test{int(time.time())}@example.com"
        s, r, _ = call("POST", "/api/register", {"email": "bad", "password": "123456", "name": "T"})
        check("T17", "Security", "Register with invalid e-mail is refused", "HTTP 400", s, s == 400)
        s, r, _ = call("POST", "/api/register", {"email": email, "password": "123", "name": "T"})
        check("T18", "Security", "Register with 3-char password is refused", "HTTP 400", s, s == 400)
        s, r, _ = call("POST", "/api/register", {"email": email, "password": "secret123", "name": "Test"})
        tok = r.get("token")
        check("T19", "Security", "Valid register returns a token", "HTTP 200 + token", f"{s} token={'yes' if tok else 'no'}", s in (200, 201) and bool(tok))
        s, r, _ = call("POST", "/api/login", {"email": email, "password": "wrongpass"})
        check("T20", "Security", "Wrong password is refused", "HTTP 401", s, s == 401)
        s, r, _ = call("GET", "/api/state")
        check("T21", "Security", "Saved data without login is refused", "HTTP 401", s, s == 401)
        s, r, _ = call("PUT", "/api/state", {"state": {"x": 1}}, token=tok)
        s2, r2, _ = call("GET", "/api/state", token=tok)
        check("T22", "Normal", "Saved state can be read back after login", "HTTP 200 and data returned", f"{s}/{s2} data returned" if "1" in json.dumps(r2) else f"{s}/{s2} no data", s == 200 and s2 == 200 and "1" in json.dumps(r2))
        s, r, _ = call("GET", "/api/foods?q=lentil")
        check("T23", "Normal", "Food search finds lentils", "at least 1 result", f"{len(r) if isinstance(r, list) else r}", isinstance(r, list) and len(r) >= 1)
        # added 7 Dec 2026 after the audit (defects D5 and D6)
        s, r, _ = call("POST", "/api/recommend", rec())
        check("T25", "Normal", "App-style input: rep range 6-8, all sets 8 reps, week 2 -> AI says increase", "action=increase (source decision tree)", f"{s}, {r.get('action')} ({r.get('source')})", s == 200 and r.get("action") == "increase" and r.get("source") == "decision tree")
        s, r, _ = call("POST", "/api/recommend", rec(week_in_block=4))
        check("T26", "Normal", "Week 4 of the block (before the light week) -> AI says decrease, rule cannot", "tree=decrease, rule=increase", f"tree={(r.get('tree') or {}).get('action')}, rule={r.get('rule', {}).get('action')}", (r.get("tree") or {}).get("action") == "decrease" and r.get("rule", {}).get("action") == "increase")
        s, r, _ = call("GET", "/api/foods?q=rice&limit=abc")
        check("T27", "Invalid", "Food search with limit=abc -> clear error, no crash", "HTTP 400", s, s == 400)
        # response time
        times = []
        for _ in range(20):
            _, _, d = call("POST", "/api/recommend", rec()); times.append(d)
        avg = sum(times) / len(times)
        check("T24", "Performance", "Average response time over 20 calls", "< 200 ms", f"{avg*1000:.1f} ms", avg < 0.2)
    finally:
        srv.terminate()
    with open(os.path.join(HERE, "test_log.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(results[0].keys())); w.writeheader(); w.writerows(results)
    p = sum(r["result"] == "PASS" for r in results)
    print(f"\n{p}/{len(results)} passed. Log: tests/test_log.csv")

main()
