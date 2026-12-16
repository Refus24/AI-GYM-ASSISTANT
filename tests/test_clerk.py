"""Clerk login tokens: accepted only when signed by Clerk's key, not expired and from our Clerk address."""

import base64
import time
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

from server.api import clerk, db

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
    assert clerk.user_id(make(private_key), keys) == "user_123"


def test_expired_token_is_refused(private_key, keys):
    assert clerk.user_id(make(private_key, exp=time.time() - 120), keys) is None


def test_token_from_another_issuer_is_refused(private_key, keys):
    assert clerk.user_id(make(private_key, iss="https://evil.example"), keys) is None


def test_token_signed_with_another_key_is_refused(keys):
    other = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    assert clerk.user_id(make(other), keys) is None


def test_garbage_is_refused(keys):
    assert clerk.user_id("not.a.token", keys) is None


def test_clerk_user_is_created_once_and_can_be_deleted(private_key, keys, monkeypatch):
    db.init_db()
    monkeypatch.setattr(clerk, "_keys", lambda: keys)
    token = make(private_key, sub="user_abc")
    first = db.user_for_token(token)
    again = db.user_for_token(token)
    assert first["id"] == again["id"]
    db.save_state(first["id"], {"a": 1})
    assert db.load_state(first["id"])[0] == {"a": 1}
    assert db.delete_user(first, "") is True
    assert db.load_state(first["id"]) == (None, None)


def test_own_login_tokens_still_work_when_clerk_is_on(keys):
    db.init_db()
    token = db.register("own@example.com", "password123", "Own")
    assert token.count(".") == 0  # not a Clerk token, so the normal lookup is used
    assert db.user_for_token(token)["email"] == "own@example.com"
