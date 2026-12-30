"""Optional Clerk login: check the login token that the app gets from Clerk.

Clerk (clerk.com) runs the sign-up, login and password-reset pages. After a person logs in, the app
sends Clerk's signed token with each request. This module checks the signature with Clerk's public
keys (no secret key is needed) and returns the Clerk user id. It is off unless CLERK_PUBLISHABLE_KEY
(or CLERK_ISSUER) is set, so the project still runs with its own login.
"""

import base64
import os
from functools import lru_cache

import jwt

from server.api import settings  # noqa: F401


def issuer_from_key(publishable_key: str) -> str:
    """The key looks like pk_test_<base64 of 'your-name.clerk.accounts.dev$'>; that is Clerk's address."""
    encoded = publishable_key.split("_", 2)[-1]
    padded = encoded + "=" * (-len(encoded) % 4)
    host = base64.b64decode(padded).decode().rstrip("$")
    return f"https://{host}"


def _issuer() -> str:
    explicit = os.environ.get("CLERK_ISSUER", "").strip().rstrip("/")
    if explicit:
        return explicit
    key = os.environ.get("CLERK_PUBLISHABLE_KEY") or os.environ.get(
        "EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY", ""
    )
    return issuer_from_key(key.strip()) if key.strip() else ""


# importing `settings` above has already read server/.env and app/.env
ISSUER = _issuer()
ENABLED = bool(ISSUER)


@lru_cache(maxsize=1)
def _keys():
    # downloads Clerk's public keys once and remembers them
    return jwt.PyJWKClient(f"{ISSUER}/.well-known/jwks.json", cache_keys=True)


def looks_like_clerk_token(token: str | None) -> bool:
    return bool(ENABLED and token and token.count(".") == 2)


def read_token(token: str, keys=None) -> dict | None:
    """What a valid, unexpired token says (user id in "sub", email), otherwise None."""
    try:
        key = (keys or _keys()).get_signing_key_from_jwt(token).key
        return jwt.decode(
            token,
            key,
            algorithms=["RS256"],
            issuer=ISSUER,
            options={"require": ["exp", "sub"], "verify_aud": False},
            leeway=10,
        )
    except Exception:  # bad signature, expired, wrong issuer, Clerk unreachable
        return None


def verified_email(claims: dict) -> str:
    """The email in the token, but only if Clerk confirmed that it belongs to this person."""
    if claims.get("email_verified") not in (True, "true"):
        return ""
    return str(claims.get("email") or "").strip().lower()
