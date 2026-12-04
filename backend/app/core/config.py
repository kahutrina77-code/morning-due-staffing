from functools import lru_cache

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


@lru_cache
def get_settings() -> Settings:
    return Settings()