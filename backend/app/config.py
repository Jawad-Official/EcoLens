from functools import lru_cache

from pydantic import ConfigDict, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    nasa_api_key: str | None = None
    nasa_firms_map_key: str | None = None
    openaq_api_key: str | None = None
    echolens_cache_db: str = ".cache/echolens.sqlite3"
    echolens_cache_ttl_seconds: int = 900
    echolens_cors_origins_str: str = Field(
        default="http://localhost:3000",
        alias="echolens_cors_origins",
    )

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        populate_by_name=True,
    )

    @property
    def echolens_cors_origins(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.echolens_cors_origins_str.split(",")
            if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    return Settings()
