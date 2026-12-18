"""FastAPI application entrypoint wiring database initialization and all 6 domain routers."""

from __future__ import annotations

from contextlib import asynccontextmanager
import asyncio
from pathlib import Path

from app.access import authorize, router as session_router
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api import (
    audit_router,
    cmo_router,
    facility_router,
    geography_router,
    gov_router,
    transport_router,
)
from app.config import settings
from app.models import TransferVoucher
from app.services.redistribution_solver import run_district_redistribution
from app.database import SessionLocal, init_db
from app.services.directory_loader import ensure_district_facilities_and_stock
from app.services.realtime_events import event_broker


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize DVDMS-aligned database tables, attach SSE loop, and seed Raichur."""
    event_broker.attach_loop(asyncio.get_running_loop())
    init_db()
    db = SessionLocal()
    try:
        ensure_district_facilities_and_stock(db, state="Karnataka", district="Raichur")
        if not db.query(TransferVoucher.id).first():
            run_district_redistribution(db, state="Karnataka", district="Raichur",
                                        actor_id="DEMO", actor_role="Synthetic initial plan")
    finally:
        db.close()
    yield


def create_app() -> FastAPI:
    """Create and configure the AyuGrid FastAPI application."""
    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="DVDMS / e-Aushadhi Aligned District Medicine Redistribution API",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.frontend_origin, "http://127.0.0.1:5173"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(session_router)
    application.include_router(gov_router)
    application.include_router(geography_router, dependencies=[Depends(authorize)])
    application.include_router(facility_router, dependencies=[Depends(authorize)])
    application.include_router(cmo_router, dependencies=[Depends(authorize)])
    application.include_router(transport_router, dependencies=[Depends(authorize)])
    application.include_router(audit_router, dependencies=[Depends(authorize)])

    dist_dir = Path(__file__).resolve().parents[2] / "frontend" / "dist"
    assets_dir = dist_dir / "assets"
    if dist_dir.exists():
        if assets_dir.exists():
            application.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend-assets")

        @application.get("/{full_path:path}", include_in_schema=False)
        def serve_spa(full_path: str):
            if full_path.startswith(("api/", "health", "docs", "redoc", "openapi.json")):
                raise HTTPException(status_code=404, detail="Not Found")
            candidate = (dist_dir / full_path).resolve()
            if full_path and candidate.is_file() and candidate.is_relative_to(dist_dir.resolve()):
                return FileResponse(str(candidate))
            index_file = dist_dir / "index.html"
            if index_file.exists():
                return FileResponse(str(index_file))
            raise HTTPException(status_code=404, detail="Frontend build missing")

    return application


app = create_app()
