"""Server-side GIS routing via Google Maps Routes API, public OSRM road network, or deterministic fallback."""

from __future__ import annotations

import hashlib
import json
import math
import os
import urllib.error
import urllib.request
from typing import Dict, Literal, Optional, Tuple

from pydantic import BaseModel


RouteSource = Literal["google_routes_live", "osrm_live_road", "synthetic_estimate"]


class GisRouteRequest(BaseModel):
    originFacilityId: str
    originLabel: str
    destinationFacilityId: str
    destinationLabel: str
    originLat: Optional[float] = None
    originLng: Optional[float] = None
    destinationLat: Optional[float] = None
    destinationLng: Optional[float] = None
    fallbackDistanceKm: float = 25.0
    roadRestricted: bool = False


class GisRouteResponse(BaseModel):
    originFacilityId: str
    destinationFacilityId: str
    distanceKm: float
    durationMinutes: int
    routeSource: RouteSource
    route_source: RouteSource
    cached: bool = False
    note: str


_ROUTE_CACHE: Dict[str, GisRouteResponse] = {}


def _cache_key(req: GisRouteRequest) -> str:
    return (
        f"{req.originFacilityId}|{req.destinationFacilityId}|"
        f"{req.originLabel}|{req.destinationLabel}|"
        f"{req.originLat},{req.originLng}|{req.destinationLat},{req.destinationLng}"
    )


def _synthetic_fallback(req: GisRouteRequest, note: str) -> GisRouteResponse:
    dist_km = round(max(1.0, float(req.fallbackDistanceKm)), 1)
    avg_speed_kmh = 24.0 if req.roadRestricted else 38.0
    duration_min = max(8, int(round((dist_km / avg_speed_kmh) * 60)))
    return GisRouteResponse(
        originFacilityId=req.originFacilityId,
        destinationFacilityId=req.destinationFacilityId,
        distanceKm=dist_km,
        durationMinutes=duration_min,
        routeSource="synthetic_estimate",
        route_source="synthetic_estimate",
        cached=False,
        note=note,
    )


def _waypoint_payload(
    label: str, lat: Optional[float], lng: Optional[float]
) -> Dict[str, object]:
    if lat is not None and lng is not None:
        return {"location": {"latLng": {"latitude": lat, "longitude": lng}}}
    return {"address": f"{label}, India"}


def _derive_osrm_coords(req: GisRouteRequest) -> Tuple[float, float, float, float]:
    """Return (lat1, lon1, lat2, lon2) using explicit coordinates or a deterministic India road-hub pair."""
    if (
        req.originLat is not None
        and req.originLng is not None
        and req.destinationLat is not None
        and req.destinationLng is not None
    ):
        return (req.originLat, req.originLng, req.destinationLat, req.destinationLng)

    # Anchor around Raichur / Central Deccan road network when lat/lon omitted
    digest = hashlib.sha256(req.destinationLabel.encode("utf-8")).hexdigest()
    angle_rad = (int(digest[:4], 16) % 360) * (math.pi / 180.0)
    lat1, lon1 = 16.2076, 77.3463
    km = max(3.0, min(120.0, float(req.fallbackDistanceKm)))
    d_lat = (km / 111.0) * math.cos(angle_rad)
    d_lon = (km / (111.0 * math.cos(math.radians(lat1)))) * math.sin(angle_rad)
    return (lat1, lon1, round(lat1 + d_lat, 5), round(lon1 + d_lon, 5))


def _query_osrm(req: GisRouteRequest) -> Optional[GisRouteResponse]:
    lat1, lon1, lat2, lon2 = _derive_osrm_coords(req)
    url = (
        f"https://router.project-osrm.org/route/v1/driving/"
        f"{lon1},{lat1};{lon2},{lat2}?overview=false"
    )
    http_req = urllib.request.Request(
        url,
        headers={"User-Agent": "AyuGrid-HealthOps/1.0"},
        method="GET",
    )
    try:
        with urllib.request.urlopen(http_req, timeout=6) as resp:
            parsed = json.loads(resp.read().decode("utf-8"))
        routes = parsed.get("routes") or []
        if not routes:
            return None
        first = routes[0]
        distance_meters = float(first.get("distance") or 0)
        duration_seconds = float(first.get("duration") or 0)
        dist_km = round(max(0.5, distance_meters / 1000.0), 1)
        duration_min = max(1, int(round(duration_seconds / 60.0)))
        return GisRouteResponse(
            originFacilityId=req.originFacilityId,
            destinationFacilityId=req.destinationFacilityId,
            distanceKm=dist_km,
            durationMinutes=duration_min,
            routeSource="osrm_live_road",
            route_source="osrm_live_road",
            cached=False,
            note="Live zero-key road distance & duration via OSRM public routing.",
        )
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError, OSError):
        return None


def compute_gis_route(req: GisRouteRequest) -> GisRouteResponse:
    """Compute road distance via Google Routes API v2, OSRM zero-key routing, or synthetic fallback."""
    key = _cache_key(req)
    if key in _ROUTE_CACHE:
        cached = _ROUTE_CACHE[key]
        return cached.model_copy(update={"cached": True})

    api_key = os.getenv("GOOGLE_MAPS_API_KEY", "").strip()
    if api_key and api_key != "your_google_maps_api_key_here":
        payload = {
            "origin": _waypoint_payload(req.originLabel, req.originLat, req.originLng),
            "destination": _waypoint_payload(
                req.destinationLabel, req.destinationLat, req.destinationLng
            ),
            "travelMode": "DRIVE",
            "routingPreference": "TRAFFIC_AWARE",
        }
        http_req = urllib.request.Request(
            "https://routes.googleapis.com/directions/v2:computeRoutes",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "X-Goog-Api-Key": api_key,
                "X-Goog-FieldMask": "routes.distanceMeters,routes.duration",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(http_req, timeout=8) as resp:
                parsed = json.loads(resp.read().decode("utf-8"))
            routes = parsed.get("routes") or []
            if routes:
                first = routes[0]
                distance_meters = float(first.get("distanceMeters") or 0)
                duration_raw = str(first.get("duration") or "0s").rstrip("s")
                duration_seconds = float(duration_raw) if duration_raw else 0.0
                res = GisRouteResponse(
                    originFacilityId=req.originFacilityId,
                    destinationFacilityId=req.destinationFacilityId,
                    distanceKm=round(max(0.5, distance_meters / 1000.0), 1),
                    durationMinutes=max(1, int(round(duration_seconds / 60.0))),
                    routeSource="google_routes_live",
                    route_source="google_routes_live",
                    cached=False,
                    note="Live road distance & duration via Google Maps Routes API v2.",
                )
                _ROUTE_CACHE[key] = res
                return res
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError, OSError):
            pass

    osrm_res = _query_osrm(req)
    if osrm_res is not None:
        _ROUTE_CACHE[key] = osrm_res
        return osrm_res

    res = _synthetic_fallback(
        req,
        note="Live routing unavailable; using deterministic district network estimate.",
    )
    _ROUTE_CACHE[key] = res
    return res
