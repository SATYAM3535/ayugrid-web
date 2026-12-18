"""Typed application settings loaded from environment variables and backend/.env."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")


@dataclass(frozen=True)
class Settings:
    """Immutable runtime settings for the AyuGrid DVDMS-aligned backend."""

    app_name: str = "AyuGrid DVDMS District Medicine Redistribution API"
    app_version: str = "4.0.0"
    database_url: str = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{(BACKEND_DIR / 'ayugrid_dvdms.db').as_posix()}",
    )
    osrm_url: str = os.getenv(
        "OSRM_URL",
        "https://router.project-osrm.org/route/v1/driving",
    ).rstrip("/")
    frontend_origin: str = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "").strip()
    gemini_model: str = (
        os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
    )
    medgemma_endpoint_url: str = os.getenv("MEDGEMMA_ENDPOINT_URL", "").strip()
    medgemma_api_key: str = os.getenv("MEDGEMMA_API_KEY", "").strip()
    hf_api_token: str = os.getenv("HF_API_TOKEN", "").strip()
    medgemma_hf_model: str = (
        os.getenv("MEDGEMMA_HF_MODEL", "google/medgemma-4b-it").strip()
        or "google/medgemma-4b-it"
    )

    @property
    def is_gemini_live(self) -> bool:
        return bool(
            self.gemini_api_key and self.gemini_api_key != "your_gemini_api_key_here"
        )

    @property
    def is_medgemma_live(self) -> bool:
        return bool(
            (
                self.medgemma_endpoint_url
                and self.medgemma_endpoint_url != "your_medgemma_endpoint_url_here"
            )
            or (self.hf_api_token and self.hf_api_token != "your_hf_api_token_here")
        )


settings = Settings()
