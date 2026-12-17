import hashlib
import hmac
import time

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError

from app.core.config import settings

_ph = PasswordHasher()
ADMIN_COOKIE = "dm_admin"


def hash_password(password: str) -> str:
    return _ph.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _ph.verify(password_hash, password)
    except (VerifyMismatchError, InvalidHashError):
        return False


# Verified against when the e-mail is unknown, so response time does not reveal valid accounts.
DUMMY_HASH = hash_password("dengmun-dummy-password")


def reporter_hash(ip: str, user_agent: str) -> str:
    """Keyed hash of the reporter. Never shown publicly; only used to spot repeat abuse."""
    msg = f"{ip}|{user_agent}".encode()
    return hmac.new(settings.secret_key.encode(), msg, hashlib.sha256).hexdigest()


def make_token(subject: int | str, kind: str, ttl_seconds: int) -> str:
    payload = {"sub": str(subject), "kind": kind, "exp": int(time.time()) + ttl_seconds}
    return jwt.encode(payload, settings.secret_key, algorithm="HS256")


def read_token(token: str, kind: str) -> str | None:
    """Return the subject if the token is valid, unexpired and of the expected kind."""
    try:
        data = jwt.decode(token, settings.secret_key, algorithms=["HS256"], options={"require": ["exp", "sub"]})
    except jwt.PyJWTError:
        return None
    return data["sub"] if data.get("kind") == kind else None
