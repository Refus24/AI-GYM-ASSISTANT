"""SQLite storage: accounts, login tokens and each user's saved app state."""

import hashlib
import hmac
import json
import secrets
import sqlite3
import time
from contextlib import contextmanager

from backend.settings import DB_PATH


class EmailTakenError(Exception):
    pass


@contextmanager
def connect():
    """One transaction: committed on success, rolled back on error, always closed."""
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    try:
        with con:
            yield con
    finally:
        con.close()


def init_db():
    with connect() as con:
        con.execute(
            "CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, salt TEXT, pw TEXT, created REAL)"
        )
        con.execute(
            "CREATE TABLE IF NOT EXISTS tokens(token TEXT PRIMARY KEY, user_id INTEGER, created REAL)"
        )
        con.execute(
            "CREATE TABLE IF NOT EXISTS state(user_id INTEGER PRIMARY KEY, data TEXT, updated REAL)"
        )


def hash_password(password, salt_hex):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt_hex), 120_000).hex()


def _new_token(con, user_id):
    token = secrets.token_hex(24)
    con.execute("INSERT INTO tokens VALUES(?,?,?)", (token, user_id, time.time()))
    return token


def register(email, password, name):
    """Create an account and return a login token. Raises EmailTakenError."""
    salt = secrets.token_hex(16)
    with connect() as con:
        try:
            cur = con.execute(
                "INSERT INTO users(email,name,salt,pw,created) VALUES(?,?,?,?,?)",
                (email, name, salt, hash_password(password, salt), time.time()),
            )
        except sqlite3.IntegrityError as e:
            raise EmailTakenError(email) from e
        return _new_token(con, cur.lastrowid)


def login(email, password):
    """Return (token, user row) or None when the email or password is wrong."""
    with connect() as con:
        user = con.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
        if not user or not hmac.compare_digest(user["pw"], hash_password(password, user["salt"])):
            return None
        return _new_token(con, user["id"]), user


def user_for_token(token):
    if not token:
        return None
    with connect() as con:
        return con.execute(
            "SELECT u.* FROM tokens t JOIN users u ON u.id=t.user_id WHERE t.token=?", (token,)
        ).fetchone()


def load_state(user_id):
    with connect() as con:
        row = con.execute("SELECT data, updated FROM state WHERE user_id=?", (user_id,)).fetchone()
    return (json.loads(row["data"]), row["updated"]) if row else (None, None)


def save_state(user_id, data):
    with connect() as con:
        con.execute(
            "INSERT INTO state VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, updated=excluded.updated",
            (user_id, json.dumps(data), time.time()),
        )
