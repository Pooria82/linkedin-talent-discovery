from typing import List, Union
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "LinkedIn Search & Intelligence Engine"
    API_V1_STR: str = "/api/v1"
    LOG_LEVEL: str = "INFO"

    # Search Engine Configuration: "elasticsearch" or "database"
    SEARCH_ENGINE: str = "elasticsearch"

    # Elasticsearch
    ELASTICSEARCH_URL: str = "http://localhost:9200"
    ELASTICSEARCH_INDEX: str = "linkedin_profiles"

    # Database
    DATABASE_URL: str = "sqlite:///./data/linkedin.db"

    # Dataset path for auto-ingestion
    DEFAULT_DATASET_PATH: str = "./data/candidates_300.txt"

    # CORS
    BACKEND_CORS_ORIGINS: Union[List[str], str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ]

    @property
    def cors_origins(self) -> List[str]:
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
