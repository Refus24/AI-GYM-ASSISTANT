"""Password hashing, login-token hashing and request rate limits."""

import hashlib
import hmac
import secrets
import threading
import time
from collections import defaultdict, deque

# scrypt is a deliberately SLOW password hash, so guessing passwords is expensive.
# N = cost (memory and time), R = block size, P = parallelism.
SCRYPT_N, SCRYPT_R, SCRYPT_P = 2**15, 8, 1
_hashing = threading.BoundedSemaphore(4)  # each hash uses 32 MB; do not run hundreds at once


def _scrypt(password, salt, n, r, p):
    with _hashing:
        return hashlib.scrypt(
            password.encode(), salt=salt, n=n, r=r, p=p, maxmem=64 * 1024 * 1024
        ).hex()


def hash_password(password):
    # A random salt makes two users with the same password get different hashes.
    salt = secrets.token_bytes(16)
    digest = _scrypt(password, salt, SCRYPT_N, SCRYPT_R, SCRYPT_P)
    return f"scrypt${SCRYPT_N}${SCRYPT_R}${SCRYPT_P}${salt.hex()}${digest}"


def verify_password(password, stored, legacy_salt=None):
    """Check against a scrypt hash, or against the PBKDF2 hash of accounts made by version 2.0."""
    # compare_digest takes the same time however many characters match (stops timing attacks)
    if stored.startswith("scrypt$"):
        _, n, r, p, salt, digest = stored.split("$")
        return hmac.compare_digest(
            digest, _scrypt(password, bytes.fromhex(salt), int(n), int(r), int(p))
        )
    old = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(legacy_salt), 120_000)
    return hmac.compare_digest(stored, old.hex())


def hash_token(token):
    """Only this hash is stored, so a stolen database holds no usable logins."""
    return hashlib.sha256(token.encode()).hexdigest()


class RateLimiter:
    """At most `limit` hits per `window` seconds for each key.

    Kept in memory, so it counts per server process: run one process (the default).
    """

    def __init__(self):
        self._hits = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key, limit, window):
        """True if this key may act now. 'Sliding window': remember the time of each hit."""
        now = time.monotonic()
        with self._lock:  # the server handles several requests at once
            if len(self._hits) > 50_000:  # memory guard against an attacker using endless keys
                self._hits.clear()
            hits = self._hits[key]
            while hits and hits[0] <= now - window:  # forget hits older than the window
                hits.popleft()
            if len(hits) >= limit:
                return False
            hits.append(now)
            return True

    def reset(self):
        with self._lock:
            self._hits.clear()


limiter = RateLimiter()
