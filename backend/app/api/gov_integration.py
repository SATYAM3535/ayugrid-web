"""Health readiness, LGD/NLEM/DVDMS connector specs, and pilot governance endpoints."""

from __future__ import annotations

import asyncio
import json
from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse

from app.config import settings
from app.services.directory_loader import get_india_directory_summary
from app.services.realtime_events import event_broker

router = APIRouter(tags=["government"])


@router.get("/api/events/status")
def get_realtime_status() -> dict:
    """Return monotonic sequence number and latest ledger event in O(1) memory."""
    return event_broker.latest()


@router.get("/api/events/stream")
async def stream_realtime_events(request: Request) -> StreamingResponse:
    """Server-Sent Events (SSE) stream notifying open desks immediately on DB updates."""
    queue = event_broker.subscribe()
    behind_cf = bool(request.headers.get("cf-ray"))

    async def event_generator():
        try:
            latest_json = json.dumps(event_broker.latest())
            yield f"retry: 5000\ndata: {latest_json}\n\n"
            # Behind Cloudflare edge, close cleanly after flushing initial payload to avoid 5-min stream timeouts
            if behind_cf:
                return
            while True:
                try:
                    data = await asyncio.wait_for(queue.get(), timeout=10.0)
                    yield f"data: {data}\n\n"
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
                except asyncio.CancelledError:
                    break
        finally:
            event_broker.unsubscribe(queue)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/health")
def health_check() -> dict:
    """Return service, database, OR-Tools, and MedGemma readiness."""
    return {
        "status": "ok",
        "service": "ayugrid-dvdms-backend",
        "version": settings.app_version,
        "database": "sqlite" if settings.database_url.startswith("sqlite") else "postgresql",
        "optimizer": "ortools-cbc",
        "ortools": True,
        "medgemma_live": settings.is_medgemma_live,
        "medgemma_model": settings.medgemma_hf_model,
        "gemini_live": settings.is_gemini_live,
    }


@router.get("/api/gov/readiness")
def get_gov_readiness() -> dict:
    """Return All-India LGD coverage, DVDMS provenance mapping, safeguards, and pilot checklist."""
    directory = get_india_directory_summary()
    return {
        "coverage": {
            "states": directory["total_states"],
            "union_territories": directory["total_union_territories"],
            "districts": directory["total_districts"],
            "facility_tiers": directory["facility_tiers"],
        },
        "connectors": [
            {
                "name": "LGD Administrative Directory",
                "mode": "28 States + 8 UTs + Districts (geo_states_districts)",
                "status": "READY",
                "provenance_tag": "LGD_PUBLIC_DIRECTORY",
            },
            {
                "name": "Hierarchical Facility Registry",
                "mode": "DDW -> DH / SDH / CHC / PHC / HWC (CSV/XLSX/JSON)",
                "status": "READY",
                "provenance_tag": "PUBLIC_FACILITY_LIST / GOV_PORTAL_IMPORT",
            },
            {
                "name": "NLEM EDL Master & DVDMS Stock Ledger",
                "mode": "Batch CSV/XLSX Snapshot & QC Status Validation",
                "status": "READY",
                "provenance_tag": "DVDMS_EXPORT_IMPORT",
            },
            {
                "name": "MedGemma Assistive EDL Check",
                "mode": f"HF Inference ({settings.medgemma_hf_model}) + Catalog Fallback",
                "status": "LIVE" if settings.is_medgemma_live else "FALLBACK_READY",
                "provenance_tag": "FIELD_VERIFIED_COUNT",
            },
        ],
        "safeguards": [
            "Zero patient PII / Aadhaar / ABHA stored — only aggregate facility medicine batch balances.",
            "Every facility links to its reporting DDW via parent_warehouse_id.",
            "Human confirmation required before committing MedGemma checks or approving redistribution vouchers.",
            "Before/after stock balances and duplicate event_id checks enforced in ledger_audit_trail.",
        ],
        "pilot_checklist": [
            {"item": "Load LGD districts & district facility registry", "owner": "District Nodal Officer", "status": "Ready"},
            {"item": "Upload daily DVDMS stock snapshot (CSV/XLSX)", "owner": "Warehouse Controller", "status": "Ready"},
            {"item": "Verify held batches (QC_QUARANTINE / COLD_CHAIN_MISMATCH)", "owner": "CMHO / Approver", "status": "Ready"},
            {"item": "Dispatch challan & reconcile PHC receipt", "owner": "WHC & PHC Pharmacist", "status": "Ready"},
        ],
    }
