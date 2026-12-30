"""Clerk login tokens: accepted only when signed by Clerk's key, not expired and from our Clerk address."""

import base64
import time
import urllib.request
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

from server.api import app as web_app
from server.api import clerk, db, pages, routes, settings

ISSUER = "https://test-app.clerk.accounts.dev"


@pytest.fixture(scope="module")
def private_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def keys(private_key, monkeypatch):
    monkeypatch.setattr(clerk, "ISSUER", ISSUER)
    monkeypatch.setattr(clerk, "ENABLED", True)
    public = private_key.public_key()
    return SimpleNamespace(get_signing_key_from_jwt=lambda token: SimpleNamespace(key=public))


def make(private_key, **over):
    claims = {"sub": "user_123", "iss": ISSUER, "exp": time.time() + 60, "iat": time.time()}
    claims.update(over)
    return jwt.encode(claims, private_key, algorithm="RS256")


def test_issuer_comes_from_the_publishable_key():
    key = "pk_test_" + base64.b64encode(b"test-app.clerk.accounts.dev$").decode()
    assert clerk.issuer_from_key(key) == ISSUER


def test_valid_token_gives_the_user_id(private_key, keys):
    assert clerk.read_token(make(private_key), keys)["sub"] == "user_123"


def test_expired_token_is_refused(private_key, keys):
    assert clerk.read_token(make(private_key, exp=time.time() - 120), keys) is None


def test_token_from_another_issuer_is_refused(private_key, keys):
    assert clerk.read_token(make(private_key, iss="https://evil.example"), keys) is None


def test_token_signed_with_another_key_is_refused(keys):
    other = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    assert clerk.read_token(make(other), keys) is None


def test_garbage_is_refused(keys):
    assert clerk.read_token("not.a.token", keys) is None


def test_clerk_user_is_created_once_and_can_be_deleted(private_key, keys, monkeypatch):
    db.init_db()
    monkeypatch.setattr(clerk, "_keys", lambda: keys)
    token = make(private_key, sub="user_abc")
    first = db.user_for_token(token)
    again = db.user_for_token(token)
    assert first["id"] == again["id"]
    db.give_consent(first["id"])
    db.save_state(first["id"], {"a": 1})
    assert db.load_state(first["id"])[0] == {"a": 1}
    assert db.delete_user(first, "") is True
    assert db.load_state(first["id"]) == (None, None)


def test_own_login_tokens_still_work_when_clerk_is_on(keys):
    db.init_db()
    token = db.register("own@example.com", "password123", "Own")
    assert token.count(".") == 0  # not a Clerk token, so the normal lookup is used
    assert db.user_for_token(token)["email"] == "own@example.com"


# ---------- the owner ----------


@pytest.fixture
def login(private_key, keys, monkeypatch):
    """Gives a Clerk token for an email address; owner@example.com is the owner."""
    db.init_db()
    monkeypatch.setattr(clerk, "_keys", lambda: keys)
    monkeypatch.setattr(db, "OWNER_EMAILS", {"owner@example.com"})
    return lambda email, verified=True, **over: make(
        private_key, sub="user_" + email, email=email, email_verified=verified, **over
    )


def test_the_owner_gets_totals_and_no_private_data(client, login):
    token = login("Owner@Example.com")
    client.agree(token)
    client.put("/api/state", {"profile": {"name": "Secret Name"}}, token=token)
    assert client.get("/api/state", token=token)[1]["owner"] is True
    status, body = client.get("/api/owner/summary", token=token)
    assert status == 200 and body["users"] >= 1 and body["active_this_week"] >= 1
    assert "Secret" not in str(body) and "@" not in str(body)


def test_the_owner_is_also_a_normal_user(client, login):
    token = login("owner@example.com")
    client.agree(token)
    assert client.put("/api/state", {"weeks": [1]}, token=token)[0] == 200
    assert client.get("/api/state", token=token)[1]["state"] == {"weeks": [1]}


def test_everyone_else_is_refused(client, login):
    assert client.get("/api/owner/summary")[0] == 401
    for token in (
        login("friend@example.com"),
        login("owner@example.com", verified=False),  # typed the owner's email, never confirmed it
        login("owner@example.com", verified="false"),
    ):
        assert client.get("/api/owner/summary", token=token)[0] == 403
        assert client.get("/api/state", token=token)[1]["owner"] is False


def test_the_own_login_never_makes_an_owner(client, monkeypatch):
    # it does not confirm emails, so anybody could sign up with the owner's address
    monkeypatch.setattr(db, "OWNER_EMAILS", {"owner@example.com"})
    token = db.register("owner@example.com", "password123", "Impostor")
    assert client.get("/api/owner/summary", token=token)[0] == 403


def test_with_clerk_on_the_own_login_is_closed(client, keys):
    body = {"email": "a@example.com", "password": "password123", "name": "A"}
    assert client.post("/api/register", body)[0] == 403
    assert client.post("/api/login", body)[0] == 403


# ---------- what strangers can see ----------


def test_online_the_health_page_only_says_ok(monkeypatch):
    monkeypatch.setattr(settings, "PRODUCTION", True)
    assert routes.health() == {"ok": True}


def test_the_browser_may_load_clerk_but_nothing_else():
    policy = web_app.content_policy(ISSUER)
    script = next(r for r in policy.split("; ") if r.startswith("script-src"))
    bot_checks = "https://challenges.cloudflare.com https://*.protect.clerk.com:*"
    assert script == f"script-src 'self' {ISSUER} {bot_checks}"
    assert "clerk" not in web_app.content_policy("")


def test_download_page_links_only_to_a_safe_address(client, monkeypatch):
    assert "not ready yet" in pages.download()
    monkeypatch.setattr(settings, "ANDROID_APP_URL", "javascript:alert(1)")
    assert "javascript:" not in pages.download()
    monkeypatch.setattr(settings, "ANDROID_APP_URL", 'https://example.com/a.apk"><script>')
    assert "<script>" not in pages.download() and "https://example.com/a.apk" in pages.download()


def test_privacy_and_terms_pages_open(client, monkeypatch):
    monkeypatch.setattr(settings, "CONTACT_EMAIL", "help@example.com")
    assert "help@example.com" in pages.privacy() and "help@example.com" in pages.terms()
    monkeypatch.setattr(settings, "CONTROLLER_NAME", "Ana <b>")
    monkeypatch.setattr(settings, "SERVER_LOCATION", "Frankfurt")
    assert "Ana &lt;b&gt;" in pages.privacy() and "(Frankfurt)" in pages.privacy()
    for path in ("/privacy", "/terms", "/download"):
        with urllib.request.urlopen(client.base + path) as r:
            assert r.status == 200 and "text/html" in r.headers["Content-Type"]
