"""Single-worker synthetic console. Public reads, authenticated operational changes."""
import asyncio
import hashlib
import hmac
import json
import os
import secrets
import time
from collections import defaultdict, deque
from pathlib import Path

from collections.abc import Mapping
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, SecretStr
from .config import settings

CMO, STORE, PHC = "USR-CMHO-01", "USR-WHC-02", "USR-PHC-04"
ROLES = {
    CMO: "District Approving Officer (CMHO / CMO)",
    STORE: "Warehouse Controller (DDW)",
    PHC: "PHC / Facility Pharmacist",
}
# Exact FastAPI route templates. Newly added operations are denied by default.
POLICY = {
    "/api/cmo/optimize": {CMO},
    "/api/cmo/transfers/{voucher_id}/approve": {CMO},
    "/api/cmo/transfers/{voucher_id}/reject": {CMO},
    "/api/transport/routes/{voucher_id}/dispatch": {STORE},
    "/api/transport/routes/{voucher_id}/receive": {PHC},
    "/api/geography/facilities/import": {CMO},
    "/api/facility/login": set(ROLES),
    "/api/facility/stock/import": {CMO, STORE},
    "/api/facility/stock/adjust": {CMO, PHC},
    "/api/facility/stock/qc": {STORE, CMO},
    "/api/facility/stock/condemn": {CMO},
    "/api/facility/po-receipt": {STORE},
    "/api/facility/ddc-dispense": {PHC},
    "/api/facility/indents": {PHC},
    "/api/facility/indents/{indent_id}/issue": {STORE},
    "/api/facility/medgemma-check": set(ROLES),
    "/api/facility/medgemma-commit": {PHC},
}
router = APIRouter(prefix="/api/session")
sessions = {}
failures = defaultdict(deque)
write_lock = asyncio.Lock()
cookie = "ayugrid_staff"
verifiers = json.loads(Path(__file__).with_name("staff.json").read_text())


class Credentials(BaseModel):
    role: str
    password: SecretStr


def identity(request: Request):
    token = request.cookies.get(cookie)
    role, expiry = sessions.get(token, (None, 0))
    return role if expiry > time.monotonic() else None


def same_origin(request: Request):
    origin = request.headers.get("origin")
    if origin and origin not in {settings.frontend_origin.rstrip("/"), "https://ayugrid-web.onrender.com", "http://127.0.0.1:5173"}:
        raise HTTPException(403, "Unexpected origin")


@router.get("")
async def current(request: Request, response: Response):
    response.headers["Cache-Control"] = "no-store"
    return {"role": identity(request)}


@router.post("/login")
async def login(payload: Credentials, request: Request, response: Response):
    same_origin(request)
    now = time.monotonic()
    bucket = failures[(request.client.host if request.client else "local", payload.role if payload.role in ROLES else "?")]
    while bucket and bucket[0] < now - 120:
        bucket.popleft()
    if len(bucket) >= 6:
        raise HTTPException(429, "Too many attempts. Wait two minutes.")
    secret = payload.password.get_secret_value().encode()
    entry = verifiers.get(payload.role)
    if not entry or len(secret) > 256:
        raise HTTPException(401, "Check role and password")
    actual = hashlib.scrypt(secret, salt=bytes.fromhex(entry["salt"]), n=16384, r=8, p=1).hex()
    expected = os.getenv("AYG_HASH_" + payload.role.replace("-", "_"), entry["hash"])
    if not hmac.compare_digest(actual, expected):
        bucket.append(now)
        raise HTTPException(401, "Check role and password")
    bucket.clear()
    for key, (_, expiry) in list(sessions.items()):
        if expiry <= now:
            sessions.pop(key, None)
    sessions.pop(request.cookies.get(cookie), None)
    token = secrets.token_urlsafe(32)
    sessions[token] = (payload.role, now + 7200)
    response.set_cookie(cookie, token, max_age=7200, httponly=True, samesite="strict",
                        secure=bool(os.getenv("RENDER")) or request.url.scheme == "https")
    return {"role": payload.role}


@router.post("/logout")
async def logout(request: Request, response: Response):
    same_origin(request)
    sessions.pop(request.cookies.get(cookie), None)
    response.delete_cookie(cookie)
    return {"role": None}


async def authorize(request: Request):
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        yield
        return
    same_origin(request)
    role = identity(request)
    if not role:
        raise HTTPException(401, "Staff sign-in required. Public preview is read-only.")
    route = request.scope["route"].path
    if role not in POLICY.get(route, set()):
        raise HTTPException(403, "This operation requires another staff role.")
    if "multipart/form-data" in request.headers.get("content-type", ""):
        fields = await request.form()
    else:
        fields = await request.json()
    key = "role_code" if route.endswith("/login") else "requested_by" if route.endswith("/indents") else "actor_id"
    if not route.endswith("/medgemma-check"):
        if not isinstance(fields, Mapping):
            raise HTTPException(422, "Expected an object")
        if fields.get(key) != role or (key == "actor_id" and fields.get("actor_role") != ROLES[role]):
            raise HTTPException(403, "Staff identity does not match the session")
    async with write_lock:
        if identity(request) != role:
            raise HTTPException(401, "Session expired")
        yield
