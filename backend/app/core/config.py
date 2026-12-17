from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """All configuration comes from environment variables (see .env.example)."""

    model_config = SettingsConfigDict(env_file=("../.env", ".env"), extra="ignore")

    env: str = "development"
    database_url: str = "postgresql+psycopg://dengmun:dengmun@localhost:5432/dengmun"
    secret_key: str = "dev-only-change-me"
    cors_origins: str = "http://localhost:3000"
    trust_proxy: bool = False  # true only when behind your own reverse proxy / CDN
    turnstile_secret: str = ""  # empty = CAPTCHA disabled (development only)
    storage_dir: str = "./storage"
    max_upload_mb: int = 5
    max_files_per_report: int = 3
    admin_session_hours: int = 8
    verify_min_reporters: int = 3  # rule for the public "Verified" badge

    @property
    def is_prod(self) -> bool:
        return self.env == "production"

    @property
    def origins(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @model_validator(mode="after")
    def _require_real_secret_in_prod(self) -> "Settings":
        if self.is_prod and (self.secret_key.startswith("dev-only") or len(self.secret_key) < 32):
            raise ValueError("SECRET_KEY must be a random string of 32+ characters in production")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
