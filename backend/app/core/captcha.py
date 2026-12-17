import httpx
from fastapi import HTTPException

from app.core.config import settings

VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"


def verify_captcha(token: str | None, ip: str) -> None:
    """Cloudflare Turnstile check. Skipped when TURNSTILE_SECRET is empty (development)."""
    if not settings.turnstile_secret:
        return
    if not token:
        raise HTTPException(400, "captcha_failed")
    try:
        res = httpx.post(
            VERIFY_URL,
            data={"secret": settings.turnstile_secret, "response": token, "remoteip": ip},
            timeout=5,
        )
        ok = res.json().get("success") is True
    except (httpx.HTTPError, ValueError):
        ok = False
    if not ok:
        raise HTTPException(400, "captcha_failed")
