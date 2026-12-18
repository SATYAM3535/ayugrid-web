# Maintaining AyuGrid

Start at the first failing boundary. Use synthetic input and record the branch, commit, facility code and a test voucher ID. Never attach cookies, passwords, patient photos or production exports to a ticket.

## Follow one transaction

| Step | Browser under frontend/src | Server under backend/app | First thing to verify |
|---|---|---|---|
| Startup | main.tsx and App.tsx | main.py, config.py, database.py | GET /health. Check database type, solver and model flags |
| Authentication | DistrictStory.tsx and api/client.ts | access.py | GET /api/session. 401 means sign-in is needed. 403 means check origin, role and actor |
| Photo | sections/PhotoReader.tsx and labelParser.ts | No server until Check medicine | Inspect image quality and recognized text. Verify /assets/ocr/worker.min.js loads |
| Review | sections/FacilitySection.tsx | api/facility_ops.py and services/medgemma_verifier.py | Inspect verification_source. Verify pack and strength manually |
| Stock | sections/FacilitySection.tsx | services/dvdms_importer.py and models/batch_ledger.py | Verify facility, batch, QC status and unit of issue. Repeat confirmation adds stock |
| Plan | sections/CmoSection.tsx | api/cmo_ops.py, services/stock_math.py, eligibility_rules.py, redistribution_solver.py | Compare usable stock, burn rate, donor reserve, holds and solver output in that order |
| Transport | sections/JourneyMap.tsx and TransportSection.tsx | api/transport_ops.py, services/transport_router.py and voucher_workflow.py | Check route_source, voucher status and quantities. A route is not dispatch authority |
| Receipt and audit | sections/AuditSection.tsx | services/audit_service.py, api/audit_ops.py | Reconcile quantities and event IDs against the same voucher |
| Proposed integrations | sections/GovInvolvementSection.tsx | api/gov_integration.py | Treat as demonstration until an agency validates the exchange |

## Local release check

Use Python 3.12 and Node 24 for the TypeScript unit tests. In PowerShell from the repository root with an isolated Python environment and no production credentials:

```powershell
Set-Location backend
python -m pip install -r requirements.txt httpx
$env:DATABASE_URL = "sqlite:///./local-check.sqlite"
python -m pytest tests -q
Set-Location ../frontend
npm.cmd ci
node --experimental-strip-types --test tests/labelParser.test.mjs
npm.cmd run build
Set-Location ../backend
$env:FRONTEND_ORIGIN = "http://127.0.0.1:8000"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Smoke test the sample and one unreadable table as a visitor. Use independent staff sessions for approval, dispatch and receipt. Check that an unauthorized write fails. When a test fails, add the smallest synthetic reproduction before changing code. Keep database migrations separate from UI changes.

## Change discipline

1. Branch from a clean main and use a short topic name. Keep the failing test, fix and evidence together. Run git diff --check and inspect git diff --cached.
2. Request review for permissions, stock mathematics and write paths. Record the tested commit and build hash. Do not add secrets, video captures, real records or generated OCR assets.
3. Before an authorized deploy export demo evidence. Render may reset SQLite and sessions. Verify /health and the browser after deployment. A code rollback does not restore data.
4. Revert an isolated regression with git revert followed by the same checks. Avoid rewriting published history.

## Before any operational use

Replace shared accounts with individual identities, enforce facility scope server-side, test concurrent writes, require idempotency for intake, use durable transactional storage and restore drills, protect audit records and agree on retention. A local filter is not an authorization boundary. Tesseract can misread names. Catalogue matching does not establish clinical equivalence.
