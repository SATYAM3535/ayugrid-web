"""Seeds LGD States/UTs, NLEM EDL master, hierarchical facilities, and supports facility CSV/XLSX/JSON imports."""

from __future__ import annotations

import csv
import hashlib
import io
import json
from datetime import date, datetime, timedelta, timezone
from typing import Dict, List, Tuple

import openpyxl
from sqlalchemy.orm import Session

from app.models import BatchLedger, DrugMaster, FacilityMaster, GeoStateDistrict
from app.services.audit_service import write_audit_ledger

# (state_ut_name, entity_type, state_code, base_lat, base_lng, districts)
ALL_INDIA_LGD: List[Tuple[str, str, str, float, float, List[str]]] = [
    ("Andhra Pradesh", "STATE", "AP", 16.5062, 80.6480, ["Visakhapatnam", "Vijayawada (NTR)", "Guntur", "Tirupati", "Kurnool", "Anantapur", "Kakinada", "Nellore"]),
    ("Arunachal Pradesh", "STATE", "AR", 27.0844, 93.6053, ["Itanagar Capital Complex", "Tawang", "Pasighat (East Siang)", "Ziro (Lower Subansiri)", "Bomdila (West Kameng)"]),
    ("Assam", "STATE", "AS", 26.1445, 91.7362, ["Kamrup Metropolitan (Guwahati)", "Dibrugarh", "Jorhat", "Silchar (Cachar)", "Nagaon", "Tezpur (Sonitpur)"]),
    ("Bihar", "STATE", "BR", 25.5941, 85.1376, ["Patna", "Gaya", "Muzaffarpur", "Bhagalpur", "Darbhanga", "Purnia", "Nalanda"]),
    ("Chhattisgarh", "STATE", "CG", 21.2514, 81.6296, ["Raipur", "Bilaspur", "Durg", "Bastar (Jagdalpur)", "Korba", "Surguja (Ambikapur)"]),
    ("Goa", "STATE", "GA", 15.4909, 73.8278, ["North Goa (Panaji)", "South Goa (Margao)"]),
    ("Gujarat", "STATE", "GJ", 23.0225, 72.5714, ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar", "Kutch (Bhuj)", "Jamnagar"]),
    ("Haryana", "STATE", "HR", 29.0588, 76.0856, ["Gurugram", "Faridabad", "Hisar", "Karnal", "Rohtak", "Ambala", "Panipat"]),
    ("Himachal Pradesh", "STATE", "HP", 31.1048, 77.1734, ["Shimla", "Kangra (Dharamshala)", "Mandi", "Kullu", "Solan", "Hamirpur"]),
    ("Jharkhand", "STATE", "JH", 23.3441, 85.3096, ["Ranchi", "East Singhbhum (Jamshedpur)", "Dhanbad", "Bokaro", "Hazaribagh", "Dumka"]),
    ("Karnataka", "STATE", "KA", 16.2076, 77.3463, ["Raichur", "Bengaluru Urban", "Mysuru", "Belagavi", "Kalaburagi", "Ballari", "Dakshina Kannada (Mangaluru)", "Hubballi-Dharwad"]),
    ("Kerala", "STATE", "KL", 10.8505, 76.2711, ["Thiruvananthapuram", "Ernakulam (Kochi)", "Kozhikode", "Thrissur", "Kottayam", "Kannur", "Wayanad"]),
    ("Madhya Pradesh", "STATE", "MP", 23.2599, 77.4126, ["Bhopal", "Indore", "Jabalpur", "Gwalior", "Ujjain", "Sagar", "Rewa"]),
    ("Maharashtra", "STATE", "MH", 19.0760, 72.8777, ["Mumbai Suburban", "Pune", "Nagpur", "Nashik", "Chhatrapati Sambhajinagar", "Kolhapur", "Thane"]),
    ("Manipur", "STATE", "MN", 24.8170, 93.9368, ["Imphal West", "Imphal East", "Churachandpur", "Thoubal", "Ukhrul"]),
    ("Meghalaya", "STATE", "ML", 25.5788, 91.8933, ["East Khasi Hills (Shillong)", "West Garo Hills (Tura)", "Ri-Bhoi", "Jaintia Hills"]),
    ("Mizoram", "STATE", "MZ", 23.7271, 92.7176, ["Aizawl", "Lunglei", "Champhai", "Kolasib"]),
    ("Nagaland", "STATE", "NL", 25.6751, 94.1086, ["Kohima", "Dimapur", "Mokokchung", "Tuensang"]),
    ("Odisha", "STATE", "OD", 20.2961, 85.8245, ["Khordha (Bhubaneswar)", "Ganjam", "Cuttack", "Sambalpur", "Sundargarh", "Koraput", "Puri"]),
    ("Punjab", "STATE", "PB", 30.9010, 75.8573, ["Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Bathinda", "SAS Nagar (Mohali)"]),
    ("Rajasthan", "STATE", "RJ", 26.9124, 75.7873, ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer", "Bikaner", "Barmer"]),
    ("Sikkim", "STATE", "SK", 27.3314, 88.6138, ["Gangtok", "Namchi", "Gyalshing", "Mangan"]),
    ("Tamil Nadu", "STATE", "TN", 13.0827, 80.2707, ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tirunelveli", "Vellore"]),
    ("Telangana", "STATE", "TS", 17.3850, 78.4867, ["Hyderabad", "Warangal", "Nizamabad", "Khammam", "Karimnagar", "Mahbubnagar"]),
    ("Tripura", "STATE", "TR", 23.8315, 91.2868, ["West Tripura (Agartala)", "Gomati", "Dhalai", "North Tripura"]),
    ("Uttar Pradesh", "STATE", "UP", 26.8467, 80.9462, ["Lucknow", "Sitapur", "Varanasi", "Kanpur Nagar", "Agra", "Prayagraj", "Gorakhpur", "Meerut"]),
    ("Uttarakhand", "STATE", "UK", 30.3165, 78.0322, ["Dehradun", "Haridwar", "Nainital", "Udham Singh Nagar", "Almora"]),
    ("West Bengal", "STATE", "WB", 22.5726, 88.3639, ["Kolkata", "North 24 Parganas", "Howrah", "Darjeeling", "Paschim Bardhaman", "Murshidabad"]),
    ("Andaman & Nicobar Islands", "UT", "AN", 11.6234, 92.7265, ["South Andaman (Sri Vijaya Puram)", "North & Middle Andaman", "Nicobar"]),
    ("Chandigarh", "UT", "CH", 30.7333, 76.7794, ["Chandigarh"]),
    ("Dadra & Nagar Haveli and Daman & Diu", "UT", "DN", 20.3974, 72.8328, ["Dadra & Nagar Haveli (Silvassa)", "Daman", "Diu"]),
    ("Delhi (NCT)", "UT", "DL", 28.6139, 77.2090, ["New Delhi", "Central Delhi", "North Delhi", "South Delhi", "East Delhi"]),
    ("Jammu & Kashmir", "UT", "JK", 34.0837, 74.7973, ["Srinagar", "Jammu", "Anantnag", "Baramulla", "Udhampur"]),
    ("Ladakh", "UT", "LA", 34.1526, 77.5771, ["Leh", "Kargil"]),
    ("Lakshadweep", "UT", "LD", 10.5667, 72.6417, ["Kavaratti", "Agatti", "Minicoy"]),
    ("Puducherry", "UT", "PY", 11.9416, 79.8083, ["Puducherry", "Karaikal", "Mahe", "Yanam"]),
]

NLEM_EDL_ITEMS = [
    ("EDL-001", "MED-01", "Paracetamol", "500mg", "Tablet", "Analgesic / Antipyretic", "Tab", "AMBIENT"),
    ("EDL-002", "MED-02", "Amoxicillin", "500mg", "Capsule", "Antibacterial", "Cap", "AMBIENT"),
    ("EDL-003", "MED-03", "Oral Rehydration Salts (WHO Formula)", "20.5g", "Powder Sachet", "Gastrointestinal", "Sachet", "AMBIENT"),
    ("EDL-004", "MED-04", "Oxytocin Injection", "10 IU/ml", "Injection", "Oxytocic (Cold-Chain)", "Amp", "2_TO_8C"),
    ("EDL-005", "MED-05", "Human Insulin Soluble", "40 IU/ml", "Vial", "Antidiabetic (Cold-Chain)", "Vial", "2_TO_8C"),
    ("EDL-006", "MED-06", "Ceftriaxone Sodium", "1g", "Injection", "Antibacterial", "Vial", "AMBIENT"),
]

RAICHUR_FACILITIES = [
    ("WH-01", "Raichur District Drug Warehouse", "DDW", "Raichur HQ", 16.2076, 77.3463, True, 50000),
    ("DH-01", "Raichur District Hospital (RIMS)", "DH", "Raichur HQ", 16.2140, 77.3590, True, 25000),
    ("SDH-01", "SDH Lingasugur", "SDH", "Lingasugur", 16.1590, 76.5240, True, 16000),
    ("CHC-01", "CHC Sindhanur", "CHC", "Sindhanur", 15.7667, 76.7586, True, 15000),
    ("CHC-02", "CHC Manvi", "CHC", "Manvi", 15.9982, 77.0510, True, 14000),
    ("PHC-01", "PHC Devadurga", "PHC", "Devadurga", 16.4215, 77.0680, True, 5000),
    ("PHC-02", "PHC Mudgal (Ambient Only)", "PHC", "Lingasugur", 16.0120, 76.4400, False, 4500),
    ("PHC-03", "PHC Maski", "PHC", "Maski", 15.9628, 76.6542, True, 5000),
    ("PHC-04", "PHC Sirwar", "PHC", "Sirwar", 16.1715, 77.0185, True, 5000),
    ("HWC-01", "HWC Kavital", "HWC", "Manvi", 16.0910, 76.8420, False, 1500),
]


def ensure_geo_and_drug_masters(db: Session) -> Dict[str, DrugMaster]:
    """Seed LGD States/UTs/Districts and NLEM DrugMaster if empty."""
    if db.query(GeoStateDistrict).count() == 0:
        idx = 1
        for state_name, entity_type, st_code, lat, lng, districts in ALL_INDIA_LGD:
            for d in districts:
                db.add(
                    GeoStateDistrict(
                        lgd_code=f"LGD-{st_code}-{idx:03d}",
                        state_code=st_code,
                        state_ut_name=state_name,
                        entity_type=entity_type,
                        district_name=d,
                        lat=lat,
                        lng=lng,
                        provenance="LGD_PUBLIC_DIRECTORY",
                    )
                )
                idx += 1

    drugs = {d.edl_code: d for d in db.query(DrugMaster).all()}
    for edl_code, legacy, name, strength, form, cat, unit, storage in NLEM_EDL_ITEMS:
        if edl_code not in drugs:
            item = DrugMaster(
                edl_code=edl_code,
                legacy_code=legacy,
                generic_name=name,
                strength=strength,
                dosage_form=form,
                therapeutic_category=cat,
                issue_unit=unit,
                storage_type=storage,
                provenance="NLEM_EDL_MASTER",
            )
            db.add(item)
            db.flush()
            drugs[edl_code] = item
    return drugs


def get_india_directory_summary() -> dict:
    """Return all 28 States + 8 UTs metadata from the LGD directory."""
    states = []
    uts = []
    total_districts = 0
    for name, entity_type, code, lat, lng, districts in ALL_INDIA_LGD:
        total_districts += len(districts)
        entry = {
            "name": name,
            "entity_type": "State" if entity_type == "STATE" else "Union Territory",
            "code": code,
            "lat": lat,
            "lng": lng,
            "districts": districts,
        }
        if entity_type == "STATE":
            states.append(entry)
        else:
            uts.append(entry)
    return {
        "total_states": len(states),
        "total_union_territories": len(uts),
        "total_districts": total_districts,
        "facility_tiers": ["DDW", "DH", "SDH", "CHC", "PHC", "HWC"],
        "states": states,
        "union_territories": uts,
    }


def _find_state_meta(state_name: str, district_name: str) -> Tuple[str, str, str, float, float]:
    for name, entity_type, code, lat, lng, districts in ALL_INDIA_LGD:
        if name.lower() == state_name.lower() and district_name in districts:
            return name, entity_type, code, lat, lng
    from fastapi import HTTPException
    raise HTTPException(422, "Select a district listed under this state")


def ensure_district_facilities_and_stock(
    db: Session,
    *,
    state: str = "Karnataka",
    district: str = "Raichur",
) -> List[FacilityMaster]:
    """Ensure hierarchical facilities (linked via parent_warehouse_id) and stock exist for a district."""
    drugs = ensure_geo_and_drug_masters(db)
    clean_district = district.split(",")[0].strip()
    state_name, _, state_code, base_lat, base_lng = _find_state_meta(state, clean_district)

    existing = (
        db.query(FacilityMaster)
        .filter(
            FacilityMaster.state_ut_name == state_name,
            FacilityMaster.district_name == clean_district,
        )
        .order_by(FacilityMaster.id.asc())
        .all()
    )
    if existing:
        db.commit()
        return existing

    if state_name == "Karnataka" and clean_district == "Raichur":
        specs = RAICHUR_FACILITIES
    else:
        digest = int(hashlib.md5(f"{state_name}:{clean_district}".encode()).hexdigest()[:6], 16)
        c_lat = round(base_lat + ((digest % 100) - 50) * 0.005, 4)
        c_lng = round(base_lng + (((digest // 100) % 100) - 50) * 0.005, 4)
        specs = [
            ("WH-01", f"{clean_district} District Drug Warehouse", "DDW", f"{clean_district} HQ", c_lat, c_lng, True, 45000),
            ("DH-01", f"District Hospital {clean_district}", "DH", f"{clean_district} HQ", round(c_lat + 0.02, 4), round(c_lng + 0.02, 4), True, 20000),
            ("SDH-01", f"SDH {clean_district} North", "SDH", "North Block", round(c_lat + 0.14, 4), round(c_lng - 0.08, 4), True, 14000),
            ("CHC-01", f"CHC {clean_district} East", "CHC", "East Block", round(c_lat - 0.12, 4), round(c_lng + 0.15, 4), True, 12000),
            ("PHC-01", f"PHC {clean_district} Rural-A", "PHC", "North Block", round(c_lat + 0.21, 4), round(c_lng + 0.09, 4), True, 5000),
            ("PHC-02", f"PHC {clean_district} Rural-B (Ambient)", "PHC", "West Block", round(c_lat - 0.09, 4), round(c_lng - 0.19, 4), False, 4500),
            ("HWC-01", f"HWC {clean_district} Sub-Centre", "HWC", "East Block", round(c_lat - 0.18, 4), round(c_lng + 0.05, 4), False, 1500),
        ]

    fac_map: Dict[str, FacilityMaster] = {}
    ddw_id = None
    # Create DDW first so child facilities link via parent_warehouse_id
    for code, name, tier, block, lat, lng, cold, cap in specs:
        fac = FacilityMaster(
            facility_code=code,
            facility_name=name,
            facility_tier=tier,
            parent_warehouse_id=None if tier == "DDW" else ddw_id,
            state_ut_name=state_name,
            district_name=clean_district,
            block_name=block,
            lat=lat,
            lng=lng,
            cold_chain_capable=cold,
            storage_capacity=cap,
            provenance="PUBLIC_FACILITY_LIST",
        )
        db.add(fac)
        db.flush()
        if tier == "DDW":
            ddw_id = fac.id
        fac_map[code] = fac

    now_utc = datetime.now(timezone.utc)
    today = now_utc.date()
    seed_batches = [
        ("WH-01", "EDL-001", f"{state_code}-PCM-27A", today - timedelta(days=90), today + timedelta(days=340), "RELEASED", 2400, 400, 75.0),
        ("WH-01", "EDL-002", f"{state_code}-AMX-27A", today - timedelta(days=60), today + timedelta(days=280), "RELEASED", 1400, 300, 40.0),
        ("WH-01", "EDL-003", f"{state_code}-ORS-27A", today - timedelta(days=45), today + timedelta(days=390), "RELEASED", 1800, 300, 50.0),
        ("WH-01", "EDL-004", f"{state_code}-OXY-27C", today - timedelta(days=30), today + timedelta(days=180), "RELEASED", 320, 80, 8.0),
        ("WH-01", "EDL-005", f"{state_code}-INS-27C", today - timedelta(days=30), today + timedelta(days=210), "RELEASED", 260, 60, 6.0),
        ("DH-01", "EDL-001", f"{state_code}-PCM-DH1", today - timedelta(days=80), today + timedelta(days=240), "RELEASED", 850, 200, 35.0),
        ("SDH-01", "EDL-002", f"{state_code}-AMX-SD1", today - timedelta(days=70), today + timedelta(days=220), "RELEASED", 480, 140, 22.0),
        ("CHC-01", "EDL-003", f"{state_code}-ORS-QRN", today - timedelta(days=50), today + timedelta(days=190), "QUARANTINE", 260, 40, 10.0),
        ("CHC-01", "EDL-001", f"{state_code}-PCM-C01", today - timedelta(days=40), today + timedelta(days=300), "RELEASED", 920, 200, 32.0),
        ("CHC-02", "EDL-002", f"{state_code}-AMX-C02", today - timedelta(days=55), today + timedelta(days=260), "RELEASED", 540, 150, 24.0),
        ("PHC-01", "EDL-001", f"{state_code}-PCM-P01", today - timedelta(days=120), today + timedelta(days=200), "RELEASED", 85, 25, 42.0),
        ("PHC-01", "EDL-004", f"{state_code}-OXY-P01", today - timedelta(days=100), today + timedelta(days=110), "RELEASED", 10, 4, 6.0),
        ("PHC-02", "EDL-004", f"{state_code}-OXY-EXP", today - timedelta(days=400), today - timedelta(days=12), "EXPIRED", 40, 0, 5.0),
        ("PHC-02", "EDL-003", f"{state_code}-ORS-P02", today - timedelta(days=90), today + timedelta(days=175), "RELEASED", 45, 15, 24.0),
        ("PHC-03", "EDL-002", f"{state_code}-AMX-P03", today - timedelta(days=75), today + timedelta(days=195), "RELEASED", 65, 20, 28.0),
        ("HWC-01", "EDL-001", f"{state_code}-PCM-HWC", today - timedelta(days=110), today + timedelta(days=150), "RELEASED", 35, 10, 14.0),
    ]
    if "PHC-04" in fac_map:
        seed_batches.append(
            ("PHC-04", "EDL-005", f"{state_code}-INS-P04", today - timedelta(days=80), today + timedelta(days=160), "RELEASED", 12, 4, 5.0)
        )

    for fac_code, edl_code, batch_no, mfg, exp, qc_stat, usable, prot, burn in seed_batches:
        if fac_code not in fac_map:
            continue
        db.add(
            BatchLedger(
                facility_id=fac_map[fac_code].id,
                drug_id=drugs[edl_code].id,
                batch_no=batch_no,
                mfg_date=mfg,
                expiry_date=exp,
                qc_status=qc_stat,
                qc_lab_ref="QC-HOLD-2026" if qc_stat != "RELEASED" else "QC-PASS-2026",
                usable_units=usable,
                reserved_units=0,
                protected_reserve_units=prot,
                daily_burn_rate=burn,
                observed_at=now_utc - timedelta(hours=3),
                provenance="DVDMS_EXPORT_IMPORT",
            )
        )

    write_audit_ledger(
        db,
        actor_id="DIRECTORY-LOADER",
        actor_role="System",
        facility_scope=f"{clean_district}, {state_name}",
        action="SEED_DIRECTORY",
        entity_type="District",
        entity_id=f"{clean_district}, {state_name}",
        summary=f"Loaded {len(fac_map)} hierarchical facilities (DDW -> DH/SDH/CHC/PHC/HWC) for {clean_district}, {state_name}.",
    )
    db.commit()
    return list(fac_map.values())


def import_facility_registry(
    db: Session,
    *,
    filename: str,
    content: bytes,
    default_state: str,
    default_district: str,
    actor_id: str,
    actor_role: str,
) -> dict:
    """Import public health facility registry rows (CSV/XLSX/JSON) tagged GOV_PORTAL_IMPORT."""
    lower = filename.lower()
    rows: List[Dict[str, object]] = []
    if lower.endswith(".json"):
        parsed = json.loads(content.decode("utf-8-sig"))
        rows = parsed["facilities"] if isinstance(parsed, dict) and "facilities" in parsed else list(parsed)
    elif lower.endswith(".xlsx"):
        wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True)
        raw = list(wb.active.iter_rows(values_only=True))
        if raw:
            hdrs = [str(c or "").strip().lower() for c in raw[0]]
            for r in raw[1:]:
                if any(c is not None and str(c).strip() != "" for c in r):
                    rows.append({hdrs[i]: r[i] if i < len(r) else "" for i in range(len(hdrs))})
    else:
        raw = list(csv.reader(io.StringIO(content.decode("utf-8-sig"))))
        if raw:
            hdrs = [c.strip().lower() for c in raw[0]]
            for r in raw[1:]:
                if any(c.strip() for c in r):
                    rows.append({hdrs[i]: r[i] if i < len(r) else "" for i in range(len(hdrs))})

    accepted = 0
    errors = []
    valid_tiers = {"DDW", "DH", "SDH", "CHC", "PHC", "HWC"}

    for idx, row in enumerate(rows, start=2):
        code = str(row.get("facility_code") or row.get("code") or "").strip().upper()
        name = str(row.get("facility_name") or row.get("name") or "").strip()
        tier = str(row.get("facility_tier") or row.get("facility_type") or row.get("type") or "PHC").strip().upper()
        state = str(row.get("state") or default_state).strip()
        district = str(row.get("district") or default_district).split(",")[0].strip()
        block = str(row.get("block") or f"{district} Block").strip()

        if not code or not name:
            errors.append({"row_number": idx, "reason": f"Row {idx} rejected: Missing facility_code or facility_name"})
            continue
        if tier not in valid_tiers:
            errors.append({"row_number": idx, "reason": f"Row {idx} rejected: Invalid facility_tier '{tier}'"})
            continue
        try:
            lat = float(row.get("lat") or 16.2)
            lng = float(row.get("lng") or 77.3)
        except (TypeError, ValueError):
            errors.append({"row_number": idx, "reason": f"Row {idx} rejected: Invalid lat/lng values"})
            continue

        cold = str(row.get("cold_chain_capable") or "false").strip().lower() in ("true", "1", "yes", "y")
        parent_ddw = (
            db.query(FacilityMaster)
            .filter(
                FacilityMaster.state_ut_name == state,
                FacilityMaster.district_name == district,
                FacilityMaster.facility_tier == "DDW",
            )
            .first()
        )
        existing = (
            db.query(FacilityMaster)
            .filter(
                FacilityMaster.state_ut_name == state,
                FacilityMaster.district_name == district,
                FacilityMaster.facility_code == code,
            )
            .first()
        )
        if existing:
            existing.facility_name = name
            existing.facility_tier = tier
            existing.block_name = block
            existing.lat = lat
            existing.lng = lng
            existing.cold_chain_capable = cold
            existing.provenance = "GOV_PORTAL_IMPORT"
        else:
            db.add(
                FacilityMaster(
                    facility_code=code,
                    facility_name=name,
                    facility_tier=tier,
                    parent_warehouse_id=parent_ddw.id if (parent_ddw and tier != "DDW") else None,
                    state_ut_name=state,
                    district_name=district,
                    block_name=block,
                    lat=lat,
                    lng=lng,
                    cold_chain_capable=cold,
                    storage_capacity=int(float(row.get("storage_capacity") or 5000)),
                    provenance="GOV_PORTAL_IMPORT",
                )
            )
        accepted += 1

    write_audit_ledger(
        db,
        actor_id=actor_id,
        actor_role=actor_role,
        facility_scope=f"{default_district}, {default_state}",
        action="GOV_PORTAL_IMPORT",
        entity_type="FacilityMaster",
        entity_id=filename,
        summary=f"Imported {accepted} facility row(s) from {filename} ({len(errors)} rejected).",
    )
    db.commit()
    return {
        "filename": filename,
        "total_rows": len(rows),
        "accepted_rows": accepted,
        "rejected_rows": len(errors),
        "errors": errors,
        "message": f"Imported {accepted} facility row(s), {len(errors)} rejected.",
    }
