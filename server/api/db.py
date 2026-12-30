"""SQLite storage: accounts, login sessions and each user's saved app state."""

import json
import secrets
import sqlite3
import time
from contextlib import contextmanager

from server.api import clerk
from server.api.security import hash_password, hash_token, verify_password
from server.api.settings import CONSENT_VERSION, DB_PATH, OWNER_EMAILS, TOKEN_DAYS

CLERK_PW = "clerk"  # stored instead of a password hash for Clerk users


class EmailTakenError(Exception):
    pass


@contextmanager
def connect():
    """One transaction: committed on success, rolled back on error, always closed."""
    con = sqlite3.connect(DB_PATH, timeout=10)
    con.row_factory = sqlite3.Row
    try:
        with con:
            yield con
    finally:
        con.close()


def init_db():
    with connect() as con:
        con.execute("PRAGMA journal_mode=WAL")  # readers do not block the writer
        con.execute(
            "CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, salt TEXT, pw TEXT, created REAL)"
        )
        con.execute(
            "CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER, expires REAL)"
        )
        con.execute(
            "CREATE TABLE IF NOT EXISTS state(user_id INTEGER PRIMARY KEY, data TEXT, updated REAL)"
        )
        # who agreed to saving health data, to which text and when (GDPR article 7 asks for this proof)
        con.execute(
            "CREATE TABLE IF NOT EXISTS consent(user_id INTEGER PRIMARY KEY, version INTEGER, agreed REAL)"
        )
        # version 2.0 stored login tokens readable and they never expired
        con.execute("DROP TABLE IF EXISTS tokens")
        con.execute("DELETE FROM sessions WHERE expires < ?", (time.time(),))


def _new_token(con, user_id):
    # The user gets the random token; the database keeps only its hash (see hash_token).
    token = secrets.token_urlsafe(32)
    con.execute(
        "INSERT INTO sessions VALUES(?,?,?)",
        (hash_token(token), user_id, time.time() + TOKEN_DAYS * 86400),
    )
    return token


def register(email, password, name):
    """Create an account and return a login token. Raises EmailTakenError."""
    stored = hash_password(password)
    with connect() as con:
        try:
            cur = con.execute(
                "INSERT INTO users(email,name,salt,pw,created) VALUES(?,?,?,?,?)",
                (email, name, "", stored, time.time()),
            )
        except sqlite3.IntegrityError as e:
            raise EmailTakenError(email) from e
        return _new_token(con, cur.lastrowid)


# checked when the email is unknown, so both answers take the same time
_NO_USER_HASH = hash_password(secrets.token_hex(16))


def login(email, password):
    """Return (token, user row) or None when the email or password is wrong."""
    with connect() as con:
        user = con.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
    if not user:
        verify_password(password, _NO_USER_HASH)
        return None
    if not verify_password(password, user["pw"], user["salt"]):
        return None
    # Accounts made by version 2.0 used an older hash: re-hash with scrypt at the next login.
    upgraded = None if user["pw"].startswith("scrypt$") else hash_password(password)
    with connect() as con:
        if upgraded:
            con.execute("UPDATE users SET pw=?, salt='' WHERE id=?", (upgraded, user["id"]))
        return _new_token(con, user["id"]), user


def user_for_token(token):
    """The user who owns this login token, or None if it is unknown or expired."""
    if not token:
        return None
    if clerk.looks_like_clerk_token(token):  # logged in through Clerk
        claims = clerk.read_token(token)
        return clerk_user(claims["sub"]) if claims else None
    with connect() as con:
        return con.execute(
            "SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>?",
            (hash_token(token), time.time()),
        ).fetchone()


def is_owner(token):
    """True for the owner's own login. Decided here on the server: the app cannot claim it.

    Only Clerk logins count, because the project's own login does not confirm email addresses.
    """
    if not clerk.looks_like_clerk_token(token):
        return False
    claims = clerk.read_token(token)
    return bool(claims) and clerk.verified_email(claims) in OWNER_EMAILS


def clerk_user(sub):
    """The local row for a Clerk user (made on first use). Clerk keeps the password and email."""
    email = f"{sub}@clerk.invalid"
    with connect() as con:
        con.execute(
            "INSERT OR IGNORE INTO users(email,name,salt,pw,created) VALUES(?,?,?,?,?)",
            (email, "", "", CLERK_PW, time.time()),
        )
        return con.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()


def logout(token):
    with connect() as con:
        con.execute("DELETE FROM sessions WHERE token_hash=?", (hash_token(token),))


def delete_user(user, password):
    """Remove the account and everything saved for it. False when the password is wrong."""
    # Clerk users have no password here; the valid Clerk token already proved who they are
    if user["pw"] != CLERK_PW and not verify_password(password, user["pw"], user["salt"]):
        return False
    with connect() as con:
        con.execute("DELETE FROM sessions WHERE user_id=?", (user["id"],))
        con.execute("DELETE FROM state WHERE user_id=?", (user["id"],))
        con.execute("DELETE FROM consent WHERE user_id=?", (user["id"],))
        con.execute("DELETE FROM users WHERE id=?", (user["id"],))
    return True


def consent_of(user_id):
    """When this user agreed to the current text (a time), or None."""
    with connect() as con:
        row = con.execute(
            "SELECT agreed FROM consent WHERE user_id=? AND version=?", (user_id, CONSENT_VERSION)
        ).fetchone()
    return row["agreed"] if row else None


def give_consent(user_id):
    with connect() as con:
        con.execute(
            "INSERT OR REPLACE INTO consent VALUES(?,?,?)", (user_id, CONSENT_VERSION, time.time())
        )


def withdraw_consent(user_id):
    """Forget the consent and delete everything that was saved because of it. The login stays."""
    with connect() as con:
        con.execute("DELETE FROM consent WHERE user_id=?", (user_id,))
        con.execute("DELETE FROM state WHERE user_id=?", (user_id,))


def load_state(user_id):
    with connect() as con:
        row = con.execute("SELECT data, updated FROM state WHERE user_id=?", (user_id,)).fetchone()
    return (json.loads(row["data"]), row["updated"]) if row else (None, None)


def totals():
    """Numbers for the owner page. Counts only: nobody's name, email or workouts."""
    week_ago = time.time() - 7 * 86400
    with connect() as con:

        def count(sql, *args):
            return con.execute(sql, args).fetchone()[0]

        return {
            "users": count("SELECT COUNT(*) FROM users"),
            "new_this_week": count("SELECT COUNT(*) FROM users WHERE created>?", week_ago),
            "active_this_week": count("SELECT COUNT(*) FROM state WHERE updated>?", week_ago),
        }


def save_state(user_id, data):
    """Save the app state (latest upload wins). False, and nothing saved, without consent."""
    # Consent is checked in the same statement, so a late upload cannot slip in after a withdrawal.
    with connect() as con:
        cur = con.execute(
            "INSERT INTO state SELECT ?,?,? WHERE EXISTS"
            " (SELECT 1 FROM consent WHERE user_id=? AND version=?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, updated=excluded.updated",
            (user_id, json.dumps(data), time.time(), user_id, CONSENT_VERSION),
        )
        return cur.rowcount > 0
