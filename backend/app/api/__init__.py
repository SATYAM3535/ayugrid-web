"""API router exports."""

from app.api.audit_ops import router as audit_router
from app.api.cmo_ops import router as cmo_router
from app.api.facility_ops import router as facility_router
from app.api.geography import router as geography_router
from app.api.gov_integration import router as gov_router
from app.api.transport_ops import router as transport_router

__all__ = [
    "audit_router",
    "cmo_router",
    "facility_router",
    "geography_router",
    "gov_router",
    "transport_router",
]
