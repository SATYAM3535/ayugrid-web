# AyuGrid district demonstration

**Question for the panel**
Can a neighbouring facility cover a shortage while keeping its own reserve?

## Three-minute walkthrough

1. Open the CMO desk without signing in. The fresh Raichur demo includes synthetic batches and proposed transfers. Select a CHC to HWC transfer in the first panel. Read the medicine, cover, quantity and estimated travel time. The vehicle illustrates a trip. No GPS data is collected.
2. Select a held route. Explain which check failed. For example, a receiving facility without cold storage cannot take a refrigerated batch. A hold is a valid decision.
3. Click View map. Point out the donor, recipient and estimated travel time. Road estimates use OSRM with a geographic fallback. A dispatcher must still check vehicle and driver availability.
4. Return to CMO. Compare joint and sequential allocation. When the figures match, say so. Unit-kilometres measure transport work. They do not measure cost or patient benefit.
5. For a live stock change, choose Staff sign in. Use the district officer role to approve one pending voucher. Record the voucher code and sign out. Sign in as warehouse controller to dispatch that voucher under Transportation. Sign out and use the pharmacist role to acknowledge a partial delivery, then the balance. Open Audit to review each event. Use a voucher above five units for the partial-delivery shortcut.

## Code map

| Responsibility | Implementation |
| --- | --- |
| District summary and session UI | frontend/src/DistrictStory.tsx |
| WebGL scene, pause, reduced motion and disposal | frontend/src/RouteModel.ts |
| Server role policy, login, expiry and logout | backend/app/access.py |
| Stock calculations and eligibility | backend/app/services/stock_math.py and eligibility_rules.py |
| OR-Tools CBC and baseline | backend/app/services/redistribution_solver.py |
| Reservation, dispatch, receipt and audit | backend/app/services/voucher_workflow.py |
| Role and stock regression tests | backend/tests/test_access.py and test_transfer_idempotency.py |

## Operating boundaries

This public academic sandbox exposes synthetic inventory, routes and audit data to readers. Never enter identifiable personnel, patient records, confidential stock or real credentials in trial fields. Visiting a directory district can initialise synthetic records. There is no authorised state feed. A catalogue fallback is not a successful model inference.

The single-worker demo uses SQLite and in-memory two-hour sessions. Free hosting can reset the database and sessions on restart. Export a trial audit before redeploying. A fresh database generates a sample plan automatically. Keep only one worker. Write serialisation and login throttling are process-local. Roles are shared demo roles, not individual staff identities. Facility selection is a filter, not a security boundary. A real pilot needs individual identities, district and facility restrictions, persistent transactional storage, tested backups and independent review.

Staff passwords are generated separately. The repository contains salted scrypt verifiers for high-entropy demo passwords. Rotate on a private machine with fresh random values and salts before reusing the project. Never commit plaintext. A role hash override uses AYG_HASH_USR_CMHO_01, AYG_HASH_USR_WHC_02 or AYG_HASH_USR_PHC_04 with the corresponding salt.

## Verification

Use Python 3.12 and Node 20. In backend, install requirements and run python -m pytest tests -q. In frontend, run npm ci then npm run build. Start the combined service from backend with python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 and set FRONTEND_ORIGIN to http://127.0.0.1:8000 for local sign-in. The automated role test uses a disposable database and independent random passwords.

## Demonstrating a route

Choose Explore route, pause the simulated vehicle and scrub along the road. The speed control changes playback time only. A hold blocks animation. Road geometry comes from OSRM or a saved Raichur demo route based on [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. Straight lines indicate estimates when geometry is unavailable. Never use this display for emergency navigation.

GPS is optional and reads the viewing device only. The route display does not upload fixes to the application server. Stop tracking before projecting the screen. Remote fleet tracking would require an authenticated driver feed.

## Photo intake

In Facility choose Photo OCR and Try sample. This draws an English label and runs the same Tesseract.js worker as the camera and upload inputs. Browser assets are copied during prebuild. The image stays in the browser. Review the proposed name before Check medicine. Only the reviewed text goes to the verification endpoint, which logs it and can send it to Hugging Face when configured. Use synthetic labels only. Local catalogue indicates that no live inference was used.

For stock entry, sign in as pharmacist and activate one facility first. Compare name, strength, EDL, batch, expiry (YYYY-MM-DD), units and daily use with the original. OCR can miss or misread fields. Confirm adds units to the batch, so avoid repeated submissions. Do not use for clinical identification or patient documents.
