"""End-to-end tests of the HTTP API against a real backend (see conftest.client)."""

import hashlib
import time
import urllib.error
import urllib.request

import pytest

from server.api import db
from tests.conftest import CLIMB, STUCK, session

# ---------- system ----------


def test_health(client):
    status, body = client.get("/api/health")
    assert status == 200 and body["ok"] is True
    assert body["foods"] == 561 and body["exercises"] == 136


def test_root_shows_health(client):
    assert client.get("/")[1]["ok"] is True


def test_real_data_model_is_loaded(client):
    assert "real-data coach" in client.get("/api/health")[1]["model"]


def test_unknown_route_is_404(client):
    assert client.get("/api/nothing")[0] == 404
    assert client.post("/api/nothing", {})[0] == 404


def _preflight(client, origin):
    req = urllib.request.Request(
        client.base + "/api/recommend",
        method="OPTIONS",
        headers={"Origin": origin, "Access-Control-Request-Method": "POST"},
    )
    try:
        with urllib.request.urlopen(req) as r:
            return r.headers["Access-Control-Allow-Origin"]
    except urllib.error.HTTPError as e:
        return e.headers["Access-Control-Allow-Origin"]


def test_cors_allows_the_dev_app_only(client):
    assert _preflight(client, "http://localhost:8081") == "http://localhost:8081"
    assert _preflight(client, "https://evil.example.com") is None


# ---------- recommend: normal ----------


def test_rule_baseline_is_returned(client, bench):
    assert client.post("/api/recommend", bench())[1]["rule"]["action"] == "increase"
    assert client.post("/api/recommend", bench(reps=[8, 7, 6]))[1]["rule"]["action"] == "hold"


def test_reads_the_whole_history(client, bench):
    status, r = client.post("/api/recommend", bench(day=30, history=STUCK))
    assert status == 200 and r["source"] == "AI coach (real data)"
    assert r["history_used"] == 6 and r["coach"]["sessions_read"] == 7


def test_same_session_different_history_different_advice(client, bench):
    stuck = client.post("/api/recommend", bench(day=30, history=STUCK))[1]["action"]
    climbing = client.post("/api/recommend", bench(day=30, history=CLIMB))[1]["action"]
    assert (stuck, climbing) == ("hold", "increase")


def test_reason_quotes_the_users_history(client, bench):
    reason = client.post("/api/recommend", bench(day=30, history=STUCK))[1]["reason"]
    assert reason.startswith("Your last 4 sessions: 60x8")


def test_same_request_same_answer(client, bench):
    a = client.post("/api/recommend", bench(day=30, history=CLIMB))[1]
    b = client.post("/api/recommend", bench(day=30, history=CLIMB))[1]
    assert (a["action"], a["suggested_weight"]) == (b["action"], b["suggested_weight"])


def test_probabilities_sum_to_one(client, bench):
    p = client.post("/api/recommend", bench(day=30, history=CLIMB))[1]["coach"]["probabilities"]
    assert set(p) == {"decrease", "hold", "increase"} and sum(p.values()) == pytest.approx(
        1, abs=0.01
    )


# ---------- recommend: guards through the API ----------


def test_g1_through_the_api(client, bench):
    r = client.post("/api/recommend", bench(day=30, reps=[8, 8], history=CLIMB))[1]
    assert r["action"] != "increase"


def test_g2_through_the_api(client, bench):
    climb = [
        session(d, w, [8, 8, 8])
        for d, w in ((9, 50), (12, 52.5), (16, 55), (19, 57.5), (23, 57.5), (26, 60))
    ]
    assert client.post("/api/recommend", bench(day=30, history=climb))[1]["action"] != "decrease"


def test_one_step_at_most(client, bench):
    w = client.post("/api/recommend", bench())[1]["suggested_weight"]
    assert 60 <= w <= 62.5
    assert client.post("/api/recommend", bench(weight_kg=1000))[1]["suggested_weight"] <= 1002.5


# ---------- recommend: missing and edge data ----------


@pytest.mark.parametrize(
    "kw,check",
    [
        ({"reps": []}, lambda r: r["action"] == "hold"),
        ({"reps": [0, 0, 0]}, lambda r: r["action"] != "increase"),
        ({"weight_kg": 0}, lambda r: 0 <= r["suggested_weight"] <= 22.5),
        ({"weight_kg": -20}, lambda r: r["suggested_weight"] >= 0),
        ({"exercise": "Not A Real Exercise"}, lambda r: r["step"] == 2.5),
        ({"reps": [8] * 10}, lambda r: True),
        (
            {
                "history": [
                    {"day": "x", "weight": "heavy"},
                    None,
                    {"day": 20, "weight": 60, "reps": ["a"]},
                ]
            },
            lambda r: r["history_used"] == 0,
        ),
    ],
)
def test_edge_cases_answer_safely(client, bench, kw, check):
    status, r = client.post("/api/recommend", bench(**kw))
    assert status == 200 and check(r)


# ---------- malformed payloads ----------


@pytest.mark.parametrize("raw", [b"{not json", b"[]", b"null", b'"text"'])
def test_malformed_json_is_400(client, raw):
    status, body = client.post("/api/recommend", raw=raw)
    assert status == 400 and "error" in body


@pytest.mark.parametrize(
    "kw", [{"reps": ["a", "b"]}, {"weight_kg": "heavy"}, {"reps": "888"}, {"rep_min": "x"}]
)
def test_wrong_types_are_400(client, bench, kw):
    status, body = client.post("/api/recommend", bench(**kw))
    assert status == 400 and body["error"].startswith("Invalid input")


def test_food_search(client):
    status, hits = client.get("/api/foods?q=lentil")
    assert status == 200 and any("Lentil" in f["food"] for f in hits)
    assert len(client.get("/api/foods?q=&limit=5")[1]) == 5
    assert client.get("/api/foods?q=rice&limit=abc")[0] == 400


def test_exercise_catalogue(client):
    status, ex = client.get("/api/exercises")
    assert status == 200 and len(ex) == 136 and {"exercise", "weight_step_kg"} <= set(ex[0])


# ---------- accounts ----------


def _register(client, name="T", agree=True):
    email = f"user{time.time_ns()}@example.com"
    status, body = client.post(
        "/api/register", {"email": email, "password": "secret123", "name": name}
    )
    assert status == 200 and body["token"]
    if agree:
        client.agree(body["token"])
    return email, body["token"]


@pytest.mark.parametrize(
    "body", [{"email": "bad", "password": "123456"}, {"email": "a@example.com", "password": "123"}]
)
def test_register_validation(client, body):
    assert client.post("/api/register", body)[0] == 400


def test_register_login_and_duplicates(client):
    email, _ = _register(client)
    assert client.post("/api/register", {"email": email, "password": "secret123"})[0] == 409
    assert client.post("/api/login", {"email": email, "password": "wrongpass"})[0] == 401
    status, body = client.post("/api/login", {"email": email.upper(), "password": "secret123"})
    assert status == 200 and body["token"]


# ---------- offline -> online sync of the app state ----------


def test_state_needs_login(client):
    assert client.get("/api/state")[0] == 401
    assert client.put("/api/state", {"x": 1})[0] == 401
    assert client.get("/api/state", token="not-a-token")[0] == 401


def test_new_account_has_no_state(client):
    _, token = _register(client)
    status, body = client.get("/api/state", token=token)
    assert status == 200 and body["state"] is None and body["updated"] is None


def test_offline_state_is_uploaded_and_read_back(client):
    """The app keeps working offline, then uploads its whole state once the backend is reachable."""
    _, token = _register(client)
    offline = {
        "weeks": [{"days": [{"split": "Push", "finished": True}]}],
        "profile": {"name": "T"},
        "meals": {},
    }
    assert client.put("/api/state", offline, token=token) == (200, {"ok": True})
    status, body = client.get("/api/state", token=token)
    assert status == 200 and body["state"] == offline and body["updated"] > 0


def test_latest_upload_wins(client):
    _, token = _register(client)
    client.put("/api/state", {"v": 1}, token=token)
    first = client.get("/api/state", token=token)[1]["updated"]
    client.put("/api/state", {"v": 2}, token=token)
    body = client.get("/api/state", token=token)[1]
    assert body["state"] == {"v": 2} and body["updated"] >= first


def test_state_is_private_to_each_user(client):
    _, a = _register(client, "A")
    _, b = _register(client, "B")
    client.put("/api/state", {"owner": "A"}, token=a)
    assert client.get("/api/state", token=b)[1]["state"] is None


def test_state_must_be_json_object(client):
    _, token = _register(client)
    assert client.put("/api/state", raw=b"[1,2]", token=token)[0] == 400


# ---------- consent and the user's rights (GDPR) ----------


def test_health_data_is_only_saved_with_consent(client):
    _, token = _register(client, agree=False)
    assert client.get("/api/state", token=token)[1]["consent"] is None
    assert client.put("/api/state", {"v": 1}, token=token)[0] == 403
    assert client.get("/api/state", token=token)[1]["state"] is None
    client.agree(token)
    assert client.get("/api/state", token=token)[1]["consent"] > 0
    assert client.put("/api/state", {"v": 1}, token=token)[0] == 200


@pytest.mark.parametrize(
    "ticked",
    [{}, {"health_data": True}, {"age_16": True}, {"health_data": "yes", "age_16": 1}],
)
def test_both_boxes_must_be_ticked(client, ticked):
    _, token = _register(client, agree=False)
    assert client.post("/api/consent", ticked, token=token)[0] == 400
    assert client.get("/api/state", token=token)[1]["consent"] is None


def test_withdrawing_consent_deletes_the_data_and_stops_saving(client):
    _, token = _register(client)
    _, other = _register(client)
    client.put("/api/state", {"v": 1}, token=token)
    client.put("/api/state", {"v": 2}, token=other)
    assert client.request("DELETE", "/api/consent", token=token)[0] == 200
    body = client.get("/api/state", token=token)[1]  # the login itself still works
    assert body["state"] is None and body["consent"] is None
    assert client.put("/api/state", {"v": 1}, token=token)[0] == 403
    assert client.get("/api/state", token=other)[1]["state"] == {"v": 2}


def test_a_new_consent_text_asks_everybody_again(client, monkeypatch):
    _, token = _register(client)
    monkeypatch.setattr(db, "CONSENT_VERSION", 2)
    assert client.get("/api/state", token=token)[1]["consent"] is None
    assert client.put("/api/state", {"v": 1}, token=token)[0] == 403


def test_a_user_can_download_only_their_own_data(client):
    email, token = _register(client, "Ana")
    client.put("/api/state", {"weeks": [1]}, token=token)
    status, body = client.get("/api/export", token=token)
    assert status == 200 and body["account"]["login"] == email and body["data"] == {"weeks": [1]}
    assert "scrypt" not in str(body)
    assert client.get("/api/export")[0] == 401
    for call in (("POST", "/api/consent"), ("DELETE", "/api/consent")):
        assert client.request(*call, {} if call[0] == "POST" else None)[0] == 401


# ---------- performance ----------


def test_average_response_under_200_ms(client, bench):
    t0 = time.perf_counter()
    for _ in range(20):
        client.post("/api/recommend", bench(day=30, history=STUCK))
    assert (time.perf_counter() - t0) / 20 < 0.2


# ---------- security ----------


def test_password_guessing_is_blocked(client):
    email, _ = _register(client)
    codes = [
        client.post("/api/login", {"email": email, "password": "wrongpass"})[0] for _ in range(12)
    ]
    assert codes == [401] * 10 + [429] * 2


def test_logout_ends_the_token(client):
    _, token = _register(client)
    assert client.post("/api/logout", {}, token=token)[0] == 200
    assert client.get("/api/state", token=token)[0] == 401


def test_delete_account_needs_the_password(client):
    email, token = _register(client)
    wrong = client.request("DELETE", "/api/account", {"password": "nope-nope"}, token=token)
    assert wrong[0] == 403
    right = client.request("DELETE", "/api/account", {"password": "secret123"}, token=token)
    assert right[0] == 200
    assert client.get("/api/state", token=token)[0] == 401
    assert client.post("/api/login", {"email": email, "password": "secret123"})[0] == 401


def test_tokens_and_passwords_are_not_stored_readable(client):
    _, token = _register(client)
    with db.connect() as con:
        stored = str([tuple(r) for r in con.execute("SELECT * FROM sessions")])
        stored += str([tuple(r) for r in con.execute("SELECT pw FROM users")])
    assert token not in stored and "secret123" not in stored


def test_expired_token_is_refused(client):
    _, token = _register(client)
    with db.connect() as con:
        con.execute("UPDATE sessions SET expires=1")
    assert client.get("/api/state", token=token)[0] == 401


def test_old_password_hashes_still_log_in_and_are_upgraded(client):
    salt = "00" * 16
    old = hashlib.pbkdf2_hmac("sha256", b"secret123", bytes.fromhex(salt), 120_000).hex()
    with db.connect() as con:
        con.execute(
            "INSERT INTO users(email,name,salt,pw,created) VALUES(?,?,?,?,0)",
            ("old@example.com", "Old", salt, old),
        )
    assert (
        client.post("/api/login", {"email": "old@example.com", "password": "secret123"})[0] == 200
    )
    with db.connect() as con:
        row = con.execute("SELECT pw FROM users WHERE email='old@example.com'").fetchone()
    assert row["pw"].startswith("scrypt$")


def test_too_large_request_is_refused(client):
    assert client.post("/api/recommend", raw=b" " * 1_100_000)[0] == 413


@pytest.mark.parametrize(
    "raw", [b'{"weight_kg": NaN}', b'{"weight_kg": 1e999}', b'{"reps": [1e999]}']
)
def test_impossible_numbers_are_400(client, raw):
    assert client.post("/api/recommend", raw=raw)[0] == 400


def test_security_headers(client):
    with urllib.request.urlopen(client.base + "/api/health") as r:
        assert r.headers["X-Content-Type-Options"] == "nosniff"
        assert "default-src 'self'" in r.headers["Content-Security-Policy"]
        assert r.headers["Server"] != "GymAI/2.0"


def test_health_shows_no_file_paths(client):
    model = client.get("/api/health")[1]["model"]
    assert "\\" not in model and "/" not in model


# ---------- one-process mode: the backend also serves the app's web build ----------


def test_serves_the_web_app_when_built(client, tmp_path, monkeypatch):
    from server.api import app as web_app

    (tmp_path / "index.html").write_text("<html>app</html>")
    (tmp_path / "main.js").write_text("console.log(1)")
    monkeypatch.setattr(web_app, "WEB_DIR", tmp_path)

    with urllib.request.urlopen(client.base + "/") as r:
        assert r.read() == b"<html>app</html>"
    with urllib.request.urlopen(client.base + "/main.js") as r:
        assert "javascript" in r.headers["Content-Type"]
    with urllib.request.urlopen(client.base + "/some/screen") as r:  # single-page app routes
        assert r.read() == b"<html>app</html>"
    with urllib.request.urlopen(
        client.base + "/../../etc/passwd"
    ) as r:  # never leaves the build folder
        assert r.read() == b"<html>app</html>"
    assert client.get("/api/health")[1]["ok"] is True  # the API still answers
