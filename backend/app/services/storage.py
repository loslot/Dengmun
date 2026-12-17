"""Private evidence storage on local disk (swap for S3 by keeping the same three functions)."""
import uuid
from pathlib import Path

from app.core.config import settings

_EXT = {"image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp"}


def sniff_image(data: bytes) -> str | None:
    """Detect the type from file contents; the client-supplied name and type are never trusted."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def _root() -> Path:
    root = Path(settings.storage_dir).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def save(data: bytes, mime: str) -> str:
    key = uuid.uuid4().hex + _EXT[mime]
    (_root() / key).write_bytes(data)
    return key


def path_for(key: str) -> Path:
    path = (_root() / key).resolve()
    if path.parent != _root():  # blocks path traversal
        raise ValueError("bad_key")
    return path
