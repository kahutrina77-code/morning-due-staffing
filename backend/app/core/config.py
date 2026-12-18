from functools import lru_cache

from cryptography.fernet import Fernet
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    app_name: str = "Morning Due Staffing"
    environment: str = "development"
    secret_key: str
    database_url: str = ""
    session_hours: int = 12
    storage_dir: str = "./storage"
    # Encrypts two-step secrets at rest. Required in production, derived from SECRET_KEY otherwise.
    encryption_key: str = ""
    # None means "on in production, off elsewhere"
    require_owner_mfa: bool | None = None
    login_rate_limit_per_minute: int = 20  # 0 switches it off
    max_request_bytes: int = 12 * 1024 * 1024

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def owner_mfa_enforced(self) -> bool:
        if self.require_owner_mfa is not None:
            return self.require_owner_mfa
        return self.is_production

    @model_validator(mode="after")
    def _check_settings(self) -> "Settings":
        problems: list[str] = []
        if self.encryption_key:
            try:
                Fernet(self.encryption_key.encode())
            except ValueError:
                problems.append("ENCRYPTION_KEY is not a valid key")
        if self.is_production:
            if len(self.secret_key) < 32 or self.secret_key == "change-me":
                problems.append("SECRET_KEY must be a random value of at least 32 characters")
            if not self.encryption_key:
                problems.append("ENCRYPTION_KEY is required")
            if not self.database_url:
                problems.append("DATABASE_URL is required")
        if problems:
            raise ValueError("; ".join(problems))
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()