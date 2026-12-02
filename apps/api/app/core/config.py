from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "TerraCase"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "postgresql+asyncpg://terracase:terracase@localhost:5432/terracase"
    test_database_url: str = "sqlite+aiosqlite:///./terracase-test.db"
    redis_url: str = "redis://localhost:6379/0"
    jwt_secret_key: str = "change-me-before-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    refresh_token_expire_days: int = 14
    password_reset_expire_minutes: int = 30
    auth_cookie_name: str = "terracase_refresh"
    auth_cookie_secure: bool = False
    app_cors_origins: str = "http://localhost:3000"
    ai_provider: str = "none"
    ai_api_key: str | None = None
    ai_model: str | None = None
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-2.0-flash"
    ai_external_processing_approved: bool = False
    ai_request_timeout_seconds: float = Field(default=20.0, gt=0, le=120)
    ai_max_retries: int = Field(default=2, ge=0, le=5)
    document_storage_root: str = "var/documents"
    storage_provider: str = "local"
    ocr_provider: str = "none"
    tesseract_cmd: str | None = None
    tesseract_data_dir: str | None = None
    tts_provider: str = "none"
    payment_provider: str = "none"
    email_provider: str = "none"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.app_cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
