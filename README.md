# Ayugrid — District Healthcare Medicine Logistics & Digital Twin Console

Ayugrid is a government-facing district public health medicine logistics console built around a deterministic Synthetic District Digital Twin (`SYNTHETIC DATA — DIGITAL TWIN`).

## Architecture & Intelligence Layer Boundary

- **Source-of-Truth Boundary**: Ayugrid operates strictly as a decision-support, forecasting, and optimization intelligence layer over upstream state telemetry feeds (`e-Aushadhi Sync`, `DVMS Feed`) and human-verified physical stock registers (`Register OCR`).
- **Advisory AI Guardrails**: Gemini Vision (`POST /api/digitize-register`) extracts structured ledger fields with `null` on smudged/illegible cells and isolates untrusted margin instructions. Gemini Decision Intelligence (`POST /api/decision-intelligence`) explains pre-computed simulation KPIs and OR-Tools transfer plans without altering quantities or authorizing transfers.
- **Simulated Official Approval State Machine**: All dispatch approvals (`Pending -> Approved -> Dispatched -> Received`) are explicitly marked as simulated operational workflows with strict physical stock conservation (`Δ = 0` units across donor reservation, transit, and destination receipt).

## Local Setup

### 1. Backend (`Python 3.11+` / FastAPI / OR-Tools / Google GenAI)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Optionally set GEMINI_API_KEY in .env (runs in deterministic fallback mode if unset)
uvicorn main:app --reload --port 8000
```

### 2. Frontend (`React 18` / TypeScript / Vite / Tailwind CSS)

```bash
cd frontend
npm install
npm run dev
```

Production build check:

```bash
cd frontend
npm run build
```

## Google Cloud Run Deployment (`backend/`)

Build and deploy the FastAPI + OR-Tools + Gemini container to Cloud Run on port `8080` with `GEMINI_API_KEY` injected via Secret Manager:

```bash
cd backend

# 1. Build container image with Cloud Build
gcloud builds submit --tag gcr.io/YOUR_GCP_PROJECT_ID/ayugrid-backend:latest .

# 2. Deploy to Cloud Run (bind GEMINI_API_KEY secret and frontend origin)
gcloud run deploy ayugrid-backend \
  --image gcr.io/YOUR_GCP_PROJECT_ID/ayugrid-backend:latest \
  --platform managed \
  --region asia-south1 \
  --port 8080 \
  --allow-unauthenticated \
  --set-env-vars FRONTEND_ORIGIN=https://your-ayugrid-frontend.example.com \
  --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest
```

Set `VITE_API_BASE_URL` in the frontend build environment to the deployed Cloud Run service URL.

## Verification Checklist

1. **Normal Demand & Forecast Tracking (`DCC` / `SRR`)**:
   - Baseline `T+0d` (`2026-11-27`) renders 15 facilities (`WH-01`, `DH-01`, `CHC-01..03`, `PHC-01..10`) and 12 essential medicines across `Raichur, Karnataka`, `Ganjam, Odisha`, and `Sitapur, Uttar Pradesh`.
   - Advancing `+1 Day` updates FEFO consumption, decrements shelf-life countdowns, and computes realized `MAE` and `MAPE %` in `Stockout & Risk Radar` (`SRR`).
2. **Outbreak Surge Stress-Testing (`OSP`)**:
   - Scenario presets (`Baseline Demand`, `Dengue Surge`, `Malaria Surge`, `Seasonal Monsoon Surge`), multiplier slider (`1.0x`–`3.5x`), and facility multi-select recalculate 14-day surge demand and risk tier shifts live.
3. **Insufficient District Inventory (`DCC` / `ROP`)**:
   - At least 1–2 outbreak-critical medicines per district exhibit genuine district-wide surge deficits, and `ROP` reports exact remaining unmet units with constraint reasons.
4. **Strict Expired Batch Exclusion (`BEL` / `ROP`)**:
   - Expired batches (`expiryDate <= simDate`) show `0` usable units allocated in `Batch & Expiry Ledger`, `Facility Inventory`, and `ROP` optimization totals.
5. **Donor Minimum Reserve Protection (`CCR` / `ROP`)**:
   - Optimizer enforces protected reserve floors (`WH-01`: `15d`, `DH-01`: `10d`, `CHC`: `7d`, `PHC`: `5d`) and cold-chain/road eligibility (`PHC-08`, `PHC-10` non-cold-chain; `PHC-09` road-restricted).
6. **Stock Conservation & Duplicate Approval/Receipt Prevention (`ROP` / `DFA`)**:
   - `Pending -> Approved` reserves donor stock without changing total physical units (`Δ = 0`).
   - `Approved -> Dispatched -> Received` releases donor physical/reserved stock and credits destination stock (`source: 'AyuGrid Transfer'`) with exact conservation (`Δ = 0`).
   - Duplicate approval or duplicate receipt actions are blocked and recorded as `DUPLICATE_BLOCKED` in the immutable Audit Log inside `Data Feeds & Audit` (`DFA`).
