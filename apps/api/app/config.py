"""Central application configuration.

All configuration is read from environment variables so that no secrets or
environment-specific values are ever hardcoded. See `.env.example` at the
repo root for the full list of supported variables.
"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="", extra="ignore")

    app_name: str = "AI SRE & CloudOps Platform API"
    environment: str = "local"
    api_prefix: str = "/api"

    # Phase 1 is read-only by design. This flag exists so future phases can
    # gate remediation/execution features behind an explicit, auditable
    # switch instead of silently enabling them.
    read_only_mode: bool = True

    database_url: str = "sqlite:///./cloudops.db"

    # Connector mode: "mock" (default, Phase 1) or "live" (future phases).
    aws_connector_mode: str = "mock"
    kubernetes_connector_mode: str = "mock"
    monitoring_connector_mode: str = "mock"

    # AI provider: "mock" (default, no API key required) or "openai".
    ai_provider: str = "mock"
    openai_api_key: str | None = None
    openai_model: str = "gpt-4o-mini"

    cors_origins: str = "http://localhost:3000"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
