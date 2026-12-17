"""Turn whatever a person types into one canonical (type, value) pair.

Canonical forms (normalizing a canonical value returns it unchanged):
  phone    +85512345678            E.164
  account  123456789012            digits only
  url      example.com             host only, lowercase, no "www."
  handle   facebook:some.shop | telegram:scamuser | @scamuser
"""
import re
from dataclasses import dataclass
from urllib.parse import urlparse

KHMER_DIGITS = str.maketrans("០១២៣៤៥៦៧៨៩", "0123456789")


class InvalidIdentifier(ValueError):
    pass


@dataclass(frozen=True)
class Parsed:
    type: str
    value: str


_CANONICAL_HANDLE = re.compile(r"^(facebook|telegram):([a-z0-9._\-]{3,100})$")
_FACEBOOK = re.compile(
    r"^(?:https?://)?(?:www\.|m\.|web\.|mbasic\.)?(?:facebook\.com|fb\.com)/"
    r"(?:profile\.php\?id=(\d+)|([a-z0-9.\-]{3,100}))"
)
_FACEBOOK_RESERVED = {"pages", "groups", "share", "people", "watch", "marketplace", "story.php", "photo", "events", "reel"}
_TELEGRAM = re.compile(r"^(?:https?://)?(?:t\.me|telegram\.me)/@?([a-z0-9_]{4,32})")
_AT_HANDLE = re.compile(r"^@([a-z0-9_.]{3,32})$")
_NUMBERISH = re.compile(r"^\+?\d{6,20}$")
_DOMAIN = re.compile(r"^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$")


def normalize(raw: str) -> Parsed:
    q = raw.strip().translate(KHMER_DIGITS)
    if not q or len(q) > 300:
        raise InvalidIdentifier("empty_or_too_long")
    low = q.lower()

    if m := _CANONICAL_HANDLE.match(low):
        return Parsed("handle", low)
    if m := _FACEBOOK.match(low):
        name = m.group(1) or m.group(2)
        if name in _FACEBOOK_RESERVED:
            raise InvalidIdentifier("unsupported_facebook_link")
        return Parsed("handle", f"facebook:{name}")
    if m := _TELEGRAM.match(low):
        return Parsed("handle", f"telegram:{m.group(1)}")
    if m := _AT_HANDLE.match(low):
        return Parsed("handle", f"@{m.group(1)}")

    digits = re.sub(r"[\s\-.()]", "", q)
    if _NUMBERISH.match(digits):
        return _phone_or_account(digits)

    if "@" not in q:  # e-mail addresses are not supported identifiers
        if host := _host(low):
            return Parsed("url", host)
    raise InvalidIdentifier("unrecognized")


def _phone_or_account(s: str) -> Parsed:
    if s.startswith("+"):
        d = s[1:]
        if d.startswith("855"):
            national = d[3:].removeprefix("0")
            if 8 <= len(national) <= 9:
                return Parsed("phone", "+855" + national)
            raise InvalidIdentifier("bad_cambodian_number")
        if 8 <= len(d) <= 15:
            return Parsed("phone", "+" + d)
        raise InvalidIdentifier("bad_phone")
    if s.startswith("855") and len(s) in (11, 12):
        return Parsed("phone", "+" + s)
    if s.startswith("0") and len(s) in (9, 10):  # local Cambodian format
        return Parsed("phone", "+855" + s[1:])
    if 6 <= len(s) <= 20:
        return Parsed("account", s)
    raise InvalidIdentifier("bad_number")


def _host(q: str) -> str | None:
    candidate = q if "://" in q else "//" + q
    try:
        host = urlparse(candidate).hostname
    except ValueError:
        return None
    if not host:
        return None
    host = host.removeprefix("www.")
    try:
        host = host.encode("idna").decode()
    except UnicodeError:
        return None
    return host if _DOMAIN.match(host) else None
