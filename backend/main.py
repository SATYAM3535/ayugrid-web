"""Ayugrid FastAPI backend exposing OR-Tools optimization and Gemini endpoints."""

from __future__ import annotations

import base64
import os
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from gemini_service import (
    DecisionIntelligenceRequest,
    DecisionIntelligenceResponse,
    DigitizeRegisterResponse,
    digitize_register_image,
    generate_decision_intelligence,
)
from gis_service import (
    GisRouteRequest,
    GisRouteResponse,
    compute_gis_route,
)
from medgemma_verifier import (
    VerifyMedicineNameRequest,
    VerifyMedicineNameResponse,
    verify_medicine_name,
)
from optimizer import (
    OptimizationRequest,
    OptimizationResponse,
    optimize_redistribution,
)

load_dotenv()

FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")

app = FastAPI(
    title="Ayugrid Operations API",
    version="0.3.0",
    description="District healthcare medicine logistics, OR-Tools optimization, and Gemini intelligence API.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class HealthResponse(BaseModel):
    status: str
    service: str
    optimizer: str
    ortools: bool
    gemini_configured: bool
    gemini_live: bool
    medgemma_live: bool
    google_gis_live: bool


class DigitizeRegisterJsonRequest(BaseModel):
    imageBase64: str
    mimeType: str = "image/png"
    targetFacilityId: Optional[str] = None
    simDate: Optional[str] = None
    presetId: Optional[str] = None
    filename: Optional[str] = None


@app.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    """Return service, optimizer, and engine readiness status without exposing secrets."""
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    gemini_live = bool(gemini_key and gemini_key != "your_gemini_api_key_here")
    medgemma_url = os.getenv("MEDGEMMA_ENDPOINT_URL", "").strip()
    hf_token = os.getenv("HF_API_TOKEN", "").strip()
    medgemma_live = bool(
        (medgemma_url and medgemma_url != "your_medgemma_endpoint_url_here")
        or (hf_token and hf_token != "your_hf_api_token_here")
    )
    google_maps_key = os.getenv("GOOGLE_MAPS_API_KEY", "").strip()
    google_gis_live = bool(
        google_maps_key and google_maps_key != "your_google_maps_api_key_here"
    )
    return HealthResponse(
        status="ok",
        service="ayugrid-backend",
        optimizer="ortools-cbc",
        ortools=True,
        gemini_configured=gemini_live,
        gemini_live=gemini_live,
        medgemma_live=medgemma_live,
        google_gis_live=google_gis_live,
    )


@app.post("/api/optimize-redistribution", response_model=OptimizationResponse)
def api_optimize_redistribution(
    payload: OptimizationRequest,
) -> OptimizationResponse:
    """Compute constrained district-wide medicine redistribution transfers."""
    return optimize_redistribution(payload)


@app.post("/api/digitize-register", response_model=DigitizeRegisterResponse)
async def api_digitize_register(request: Request) -> DigitizeRegisterResponse:
    """Digitize an uploaded physical register image (multipart upload or JSON base64)."""
    content_type = request.headers.get("content-type", "").lower()

    if "multipart/form-data" in content_type:
        form = await request.form()
        uploaded = form.get("file")
        if uploaded is None or not hasattr(uploaded, "read"):
            raise HTTPException(status_code=400, detail="Missing 'file' upload field.")
        image_bytes = await uploaded.read()
        mime_type = getattr(uploaded, "content_type", None) or "image/png"
        filename = getattr(uploaded, "filename", None)
        target_facility_id = str(form.get("targetFacilityId") or "") or None
        sim_date = str(form.get("simDate") or "") or None
        preset_id = str(form.get("presetId") or "") or None
    else:
        raw_body = await request.json()
        parsed = DigitizeRegisterJsonRequest.model_validate(raw_body)
        b64_data = parsed.imageBase64
        if "," in b64_data and b64_data.startswith("data:"):
            b64_data = b64_data.split(",", 1)[1]
        try:
            image_bytes = base64.b64decode(b64_data)
        except Exception as exc:
            raise HTTPException(
                status_code=400, detail="Invalid base64 image payload."
            ) from exc
        mime_type = parsed.mimeType
        filename = parsed.filename
        target_facility_id = parsed.targetFacilityId
        sim_date = parsed.simDate
        preset_id = parsed.presetId

    if not image_bytes:
        raise HTTPException(status_code=400, detail="Empty image payload.")

    return digitize_register_image(
        image_bytes=image_bytes,
        mime_type=mime_type,
        target_facility_id=target_facility_id,
        sim_date=sim_date,
        preset_id=preset_id,
        filename=filename,
    )


@app.post("/api/decision-intelligence", response_model=DecisionIntelligenceResponse)
def api_decision_intelligence(
    payload: DecisionIntelligenceRequest,
) -> DecisionIntelligenceResponse:
    """Generate a grounded operational briefing from pre-computed simulation & optimizer outputs."""
    return generate_decision_intelligence(payload)


@app.post("/api/verify-medicine-name", response_model=VerifyMedicineNameResponse)
def api_verify_medicine_name(
    payload: VerifyMedicineNameRequest,
) -> VerifyMedicineNameResponse:
    """Normalize and verify an extracted medicine name against the district EDL catalog."""
    return verify_medicine_name(payload)


@app.post("/api/gis-route", response_model=GisRouteResponse)
def api_gis_route(payload: GisRouteRequest) -> GisRouteResponse:
    """Resolve inter-facility route distance and travel time via Google Maps Routes API or synthetic fallback."""
    return compute_gis_route(payload)
