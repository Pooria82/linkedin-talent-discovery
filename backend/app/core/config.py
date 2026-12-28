from typing import List, Union, Literal, Self
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "Talent Explorer"
    API_V1_STR: str = "/api/v1"
    LOG_LEVEL: str = "INFO"

    # Search Engine Configuration: "elasticsearch" or "database"
    DEMO_MODE: bool = True
    SEARCH_ENGINE: Literal["database", "elasticsearch", "auto"] = "database"

    # Elasticsearch
    ELASTICSEARCH_URL: str = "http://localhost:9200"
    ELASTICSEARCH_INDEX: str = "linkedin_profiles"

    # Database
    DATABASE_URL: str = "sqlite:///./data/demo.db"

    # Dataset path for auto-ingestion
    DEFAULT_DATASET_PATH: str = "./synthetic.json"

    # CORS
    BACKEND_CORS_ORIGINS: Union[List[str], str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ]

    @model_validator(mode="after")
    def check_storage(self) -> Self:
        """Reject conflicting demo settings before constructing services."""
        if self.DEMO_MODE:
            if self.SEARCH_ENGINE != "database":
                raise ValueError("Demo requires SEARCH_ENGINE=database")
            if not self.DATABASE_URL.startswith("sqlite:///") or self.DATABASE_URL.removeprefix(
                "sqlite:///"
            ) in ("", ":memory:"):
                raise ValueError("Demo requires a SQLite file")
            if not self.DEFAULT_DATASET_PATH:
                raise ValueError("Demo requires a synthetic fixture path")
        return self

    @property
    def cors_origins(self) -> List[str]:
        if self.DEMO_MODE:
            return []  # Same origin through the frontend proxy.
        if isinstance(self.BACKEND_CORS_ORIGINS, str):
            # Check if it is a JSON array string
            if self.BACKEND_CORS_ORIGINS.startswith("["):
                import json

                try:
                    return json.loads(self.BACKEND_CORS_ORIGINS)
                except Exception:
                    pass
            return [i.strip() for i in self.BACKEND_CORS_ORIGINS.split(",") if i.strip()]
        return self.BACKEND_CORS_ORIGINS

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


settings = Settings()
