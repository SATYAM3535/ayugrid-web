# AyuGrid | District medicine redistribution

[Open the synthetic console](https://ayugrid-web.onrender.com/) · [Demo and backend walkthrough](EXPO.md)

[Developer map and troubleshooting](docs/MAINTENANCE.md) · [OCR evidence and limitations](docs/OCR.md)

**Prototype boundaries** | Synthetic SQLite demo. No government connection. The optional model may be unavailable. Staff must verify catalogue suggestions. The audit table is not tamper-proof.

Visitors can inspect the district without signing in. Staff sign in separately to approve, dispatch and receive transfers. This deployment uses resettable synthetic records. Avoid entering confidential information.


AyuGrid Web is a modular, database-backed public-health supply chain decision-support application aligned with **e-Aushadhi / DVDMS** operational workflows. It combines FEFO batch stock ledgers, deterministic burn-rate math, two-stage **Google OR-Tools CBC** district redistribution optimization, **MedGemma / NLEM EDL** verification with mandatory human confirmation, interactive road-route GIS mapping, and a database-backed movement and approval history.

## Key Capabilities

- **All-India LGD Directory & Facility Hierarchy:** Covers 28 States, 8 Union Territories, 192 directory districts, and hierarchical facility tiers (`DDW` → `DH`, `SDH`, `CHC`, `PHC`, `HWC`) with explicit provenance (`PUBLIC_FACILITY_LIST`, `GOV_PORTAL_IMPORT`, `DVDMS_EXPORT_IMPORT`, `FIELD_VERIFIED_COUNT`).
- **5 DVDMS Facility Desks (`Facility`):** Batch Stock Ledger & QC release/quarantine, Supplier PO Inward Receipt, Last-Mile Drug Distribution Counter (DDC) auto-FEFO dispensing, Online Facility Indents & Direct Warehouse Issue, Condemnation Write-Offs (`CNDM-...`), CSV/XLSX Snapshot Ingestion, and assistive MedGemma EDL mapping.
- **District Approval & Solver (`CMO`):** Shortage alerts (<14d coverage), near-expiry/expired alerts, joint **OR-Tools CBC** redistribution vs. first-come-first-served baseline comparison, explicit hold reason codes (`COLD_CHAIN_MISMATCH`, `STALE_STOCK_COUNT`, `EXPIRED_BATCH`, etc.), and role-gated Approve/Reject actions (`USR-CMHO-01`, `USR-WHC-02`, `USR-PHC-04`).
- **Interactive Routing & Gate Pass (`Transportation`):** Leaflet + OpenStreetMap district coverage map with OSRM road route polylines (Haversine fallback), Dispatch → In-Transit → Physical Receipt reconciliation with idempotent `event_id` protection, and printable Delivery Challans (`CHLN-...`).
- **Real-Time Sync & Scoped Audit (`Audit` / `Government Involvement`):** Live SSE / O(1) sequence sync, district-scoped audit log with CSV/JSON export, and 12-language regional UI switcher.

## Project Structure

```text
├── Dockerfile              # Multi-stage Node 20 + Python 3.12 container (serves SPA + API)
├── render.yaml             # Render Blueprint configuration
├── backend/
│   ├── app/
│   │   ├── main.py         # FastAPI app, SQLite WAL init, SPA static mount
│   │   ├── config.py       # Typed settings & optional HF/Gemini/OSRM env vars
│   │   ├── database.py     # SQLAlchemy engine & session lifecycle
│   │   ├── api/            # geography, facility_ops, cmo_ops, transport_ops, audit_ops, gov_integration
│   │   ├── models/         # geo_master, facility_master, drug_master, batch_ledger, indent_and_voucher, audit_ledger
│   │   └── services/       # directory_loader, stock_math, eligibility_rules, redistribution_solver, voucher_workflow, dvdms_importer, transport_router, medgemma_verifier, audit_service, realtime_events
│   ├── tests/              # pytest suite (burn math, eligibility, CSV ingestion, OR-Tools benchmark, voucher idempotency)
│   └── requirements.txt
└── frontend/
    └── src/
        ├── App.tsx         # Top navigation, role/language switcher, live sync
        ├── api/client.ts   # Typed REST client
        ├── i18n/locales.ts # 12 Indian regional languages with English fallback
        └── sections/       # FacilitySection, CmoSection, TransportSection, AuditSection, GovInvolvementSection
```

## Local Development

### 1. Backend (`Python 3.12`)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 127.0.0.1 --port 8010
```

Run backend unit & solver tests:

```bash
pytest -v backend/tests
```

### 2. Frontend (`React 18` + `TypeScript` + `Vite`)

```bash
cd frontend
npm install
npm run dev
```

Build production static assets (served directly by FastAPI on `/` when built):

```bash
cd frontend
npm run build
```

## Deploy on Render

This repository includes a single-service multi-stage [Dockerfile](./Dockerfile) and [render.yaml](./render.yaml) Blueprint:

1. Push this repository to GitHub (`ayugrid-web`).
2. In Render Dashboard, create a **New Web Service** (or **New Blueprint**) connected to your GitHub repository.
3. Render automatically builds `frontend/dist` and runs FastAPI + OR-Tools on `$PORT` (`healthCheckPath: /health`).
4. Optionally configure `HF_API_TOKEN` / `GEMINI_API_KEY` environment variables in Render Dashboard; deterministic catalog fallbacks run cleanly when keys are omitted.
