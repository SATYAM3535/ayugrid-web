"""Exercise authentication and write policy against a disposable district."""
import hashlib
import secrets

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app import access
from app.database import Base, get_db
from app.main import create_app
from app.services import transport_router
from app.services.redistribution_solver import run_district_redistribution


def test_role_bound_transfer(tmp_path, monkeypatch):
    engine = create_engine(f"sqlite:///{tmp_path}/test.db", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    session = sessionmaker(engine, autoflush=False)
    monkeypatch.setattr(transport_router, "_OSRM_COOLDOWN_UNTIL", float("inf"))
    with session() as db:
        run_district_redistribution(db, state="Karnataka", district="Raichur")

    def temporary_database():
        with session() as db:
            yield db

    app = create_app()
    app.dependency_overrides[get_db] = temporary_database
    client = TestClient(app)
    overview = client.get("/api/cmo/overview").json()
    order = next(v for v in overview["transfers"] if v["status"] == "PENDING" and v["offered_units"] > 5)
    number = order["id"]
    qty = order["offered_units"]
    approval = f"/api/cmo/transfers/{number}/approve"
    dispatch = f"/api/transport/routes/{number}/dispatch"
    receipt = f"/api/transport/routes/{number}/receive"

    def credentials(role):
        password = secrets.token_urlsafe(24)
        salt = secrets.token_bytes(16)
        digest = hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1)
        monkeypatch.setitem(access.verifiers, role, {"salt": salt.hex(), "hash": digest.hex()})
        result = client.post("/api/session/login", json={"role": role, "password": password})
        assert result.is_success and "HttpOnly" in result.headers["set-cookie"]
        assert client.get("/api/session").json()["role"] == role
        return dict(actor_id=role, actor_role=access.ROLES[role])

    assert client.post(approval, json={}).status_code == 401
    assert client.post("/api/session/login", json={"role": access.CMO, "password": "wrong"}).status_code == 401
    officer = credentials(access.CMO)
    assert client.post(dispatch, json={}).status_code == 403
    assert client.post(approval, json={**officer, "actor_id": access.PHC}).status_code == 403
    assert client.post(approval, json=dict(officer, approved_units=qty+1, event_id="bad")).status_code == 400
    assert client.post(approval, json=dict(officer, approved_units=qty, event_id="app")).is_success
    warehouse = credentials(access.STORE)
    assert client.post(dispatch, json=dict(warehouse, carrier_name="Van 1", event_id="dispatch")).is_success
    pharmacy = credentials(access.PHC)
    for count, event, expected in [(qty-5,"part","PARTIAL_RECEIVED"), (5,"final","RECEIVED")]:
        response = client.post(receipt, json=dict(pharmacy, received_units=count, event_id=event))
        assert response.json()["status"] == expected
    assert client.post("/api/session/logout").is_success
    assert client.get("/api/session").json()["role"] is None
    client.close()
    engine.dispose()
