"""Road distance, ETA, and GeoJSON polyline helper via OSRM with Haversine fallback."""

from __future__ import annotations

import json
import math
from pathlib import Path
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Dict, List, Tuple

from app.config import settings


@dataclass(frozen=True)
class RoadRouteResult:
    distance_km: float
    eta_minutes: int
    route_source: str  # "osrm" | "haversine_fallback"
    coordinates: List[List[float]]


_ROUTE_CACHE: Dict[Tuple[float, float, float, float], RoadRouteResult] = {}
_OSRM_COOLDOWN_UNTIL: float = 0.0
# Snapshot of the synthetic Raichur demonstration's OpenStreetMap / OSRM routes.
_DEMO_ROADS = json.loads(Path(__file__).with_name("raichur_routes.json").read_text())


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Compute great-circle distance in kilometers between two coordinates."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2 - lat1), math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def get_road_route(
    origin_lat: float,
    origin_lng: float,
    dest_lat: float,
    dest_lng: float,
) -> RoadRouteResult:
    """Fetch road distance, ETA, and polyline from OSRM; fall back cleanly if offline."""
    global _OSRM_COOLDOWN_UNTIL
    key = (round(origin_lat, 5), round(origin_lng, 5), round(dest_lat, 5), round(dest_lng, 5))
    if key in _ROUTE_CACHE:
        return _ROUTE_CACHE[key]

    if time.monotonic() >= _OSRM_COOLDOWN_UNTIL:
        url = (
            f"{settings.osrm_url}/{origin_lng},{origin_lat};{dest_lng},{dest_lat}"
            "?overview=full&geometries=geojson"
        )
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "AyuGrid/4.0"})
            with urllib.request.urlopen(req, timeout=1.5) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
            routes = payload.get("routes") or []
            if routes:
                top = routes[0]
                dist_km = round(float(top["distance"]) / 1000.0, 2)
                eta_min = max(5, int(round(float(top["duration"]) / 60.0)))
                raw_coords = (top.get("geometry") or {}).get("coordinates") or []
                latlngs = [[float(c[1]), float(c[0])] for c in raw_coords] or [
                    [origin_lat, origin_lng],
                    [dest_lat, dest_lng],
                ]
                res = RoadRouteResult(
                    distance_km=dist_km,
                    eta_minutes=eta_min,
                    route_source="osrm",
                    coordinates=latlngs,
                )
                _ROUTE_CACHE[key] = res
                return res
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError, OSError):
            _OSRM_COOLDOWN_UNTIL = time.monotonic() + 120.0

    cached = _DEMO_ROADS.get(",".join(format(n, ".5f") for n in key))
    if cached:
        result = RoadRouteResult(cached[0], cached[1], "demo_snapshot", cached[2])
        _ROUTE_CACHE[key] = result
        return result

    straight_km = haversine_km(origin_lat, origin_lng, dest_lat, dest_lng)
    road_km = round(max(1.0, straight_km * 1.25), 2)
    eta_min = max(10, int(round((road_km / 38.0) * 60.0)))
    fallback = RoadRouteResult(
        distance_km=road_km,
        eta_minutes=eta_min,
        route_source="haversine_fallback",
        coordinates=[[origin_lat, origin_lng], [dest_lat, dest_lng]],
    )
    _ROUTE_CACHE[key] = fallback
    return fallback
