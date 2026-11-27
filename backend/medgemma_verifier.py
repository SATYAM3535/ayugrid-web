"""Server-side MedGemma medicine name verification with deterministic catalog fallback."""

from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.request
from typing import Dict, List, Literal, Optional, Tuple

from pydantic import BaseModel, Field


VerificationStatus = Literal[
    "VERIFIED",
    "ALIAS_MAPPED",
    "NEEDS_REVIEW",
    "UNMATCHED",
]
VerificationSource = Literal[
    "medgemma_live",
    "medgemma_hf_live",
    "catalog_fallback",
]


class CatalogMedicineItem(BaseModel):
    medicineId: str
    name: str
    strength: Optional[str] = None
    dosageForm: Optional[str] = None
    unit: Optional[str] = None


class VerifyMedicineNameRequest(BaseModel):
    raw_medicine_name: Optional[str] = None
    strength: Optional[str] = None
    dosage_form: Optional[str] = None
    unit: Optional[str] = None
    catalog: List[CatalogMedicineItem] = Field(default_factory=list)


class VerifyMedicineNameResponse(BaseModel):
    standardized_medicine_id: Optional[str]
    canonical_name: Optional[str]
    status: VerificationStatus
    reason: str
    verification_source: VerificationSource


# Clinical shorthand and register abbreviation aliases mapped to EDL medicine IDs
CLINICAL_ALIAS_TO_MED_ID: Dict[str, str] = {
    "al": "MED-01",
    "al tab": "MED-01",
    "al tablet": "MED-01",
    "al tabs": "MED-01",
    "artemether": "MED-01",
    "artemether lumefantrine": "MED-01",
    "artemether-lumefantrine": "MED-01",
    "act al": "MED-01",
    "coartem": "MED-01",
    "pcm iv": "MED-02",
    "iv pcm": "MED-02",
    "paracetamol iv": "MED-02",
    "paracetamol infusion": "MED-02",
    "inj paracetamol": "MED-02",
    "inj pcm": "MED-02",
    "pcm 100ml": "MED-02",
    "acetaminophen iv": "MED-02",
    "ors": "MED-03",
    "ors packet": "MED-03",
    "ors packets": "MED-03",
    "ors sachet": "MED-03",
    "who ors": "MED-03",
    "oral rehydration": "MED-03",
    "oral rehydration salts": "MED-03",
    "oxytocin": "MED-04",
    "inj oxytocin": "MED-04",
    "oxy inj": "MED-04",
    "oxytocin 10iu": "MED-04",
    "pitocin": "MED-04",
    "insulin": "MED-05",
    "human insulin": "MED-05",
    "insulin human": "MED-05",
    "inj insulin": "MED-05",
    "regular insulin": "MED-05",
    "actrapid": "MED-05",
    "ceftriaxone": "MED-06",
    "inj ceftriaxone": "MED-06",
    "ceftriaxone 1g": "MED-06",
    "cef 1g": "MED-06",
    "monocef": "MED-06",
    "rocephin": "MED-06",
    "amoxicillin": "MED-07",
    "amoxicillin 500": "MED-07",
    "amoxicillin 500mg": "MED-07",
    "amox 500": "MED-07",
    "cap amox": "MED-07",
    "amoxycillin": "MED-07",
    "amoxy 500": "MED-07",
    "rl": "MED-08",
    "rl 500": "MED-08",
    "rl 500ml": "MED-08",
    "ringer lactate": "MED-08",
    "ringers lactate": "MED-08",
    "ringer s lactate": "MED-08",
    "hartmann": "MED-08",
    "ns1": "MED-09",
    "dengue ns1": "MED-09",
    "ns1 kit": "MED-09",
    "ns1 antigen": "MED-09",
    "dengue kit": "MED-09",
    "dengue ns1 antigen kits": "MED-09",
    "tt": "MED-10",
    "tt inj": "MED-10",
    "inj tt": "MED-10",
    "tetanus": "MED-10",
    "tetanus toxoid": "MED-10",
    "metformin": "MED-11",
    "metformin 500": "MED-11",
    "metformin 500mg": "MED-11",
    "met 500": "MED-11",
    "tab metformin": "MED-11",
    "glycomet": "MED-11",
    "adrenaline": "MED-12",
    "inj adrenaline": "MED-12",
    "adrenaline bitartrate": "MED-12",
    "epinephrine": "MED-12",
    "adr amp": "MED-12",
}


def _normalize_text(value: Optional[str]) -> str:
    if not value:
        return ""
    cleaned = re.sub(r"[^a-z0-9]+", " ", value.lower())
    return re.sub(r"\s+", " ", cleaned).strip()


def _fallback_verify(
    request: VerifyMedicineNameRequest,
    prefix_note: Optional[str] = None,
) -> VerifyMedicineNameResponse:
    raw = (request.raw_medicine_name or "").strip()
    norm = _normalize_text(raw)

    if not norm:
        return VerifyMedicineNameResponse(
            standardized_medicine_id=None,
            canonical_name=None,
            status="NEEDS_REVIEW",
            reason=prefix_note
            or "Blank or illegible medicine name requires manual officer review.",
            verification_source="catalog_fallback",
        )

    catalog_by_id: Dict[str, CatalogMedicineItem] = {
        item.medicineId.upper(): item for item in request.catalog
    }
    catalog_by_norm_name: Dict[str, CatalogMedicineItem] = {
        _normalize_text(item.name): item for item in request.catalog
    }

    # 1. Exact ID or exact canonical name match
    if raw.upper() in catalog_by_id:
        item = catalog_by_id[raw.upper()]
        return VerifyMedicineNameResponse(
            standardized_medicine_id=item.medicineId,
            canonical_name=item.name,
            status="VERIFIED",
            reason=f"Matched EDL identifier {item.medicineId} ({item.name}).",
            verification_source="catalog_fallback",
        )

    if norm in catalog_by_norm_name:
        item = catalog_by_norm_name[norm]
        return VerifyMedicineNameResponse(
            standardized_medicine_id=item.medicineId,
            canonical_name=item.name,
            status="VERIFIED",
            reason=f"Exact match to canonical EDL entry {item.medicineId} ({item.name}).",
            verification_source="catalog_fallback",
        )

    # 2. Clinical alias dictionary match
    alias_med_id = CLINICAL_ALIAS_TO_MED_ID.get(norm)
    if alias_med_id and alias_med_id in catalog_by_id:
        item = catalog_by_id[alias_med_id]
        return VerifyMedicineNameResponse(
            standardized_medicine_id=item.medicineId,
            canonical_name=item.name,
            status="ALIAS_MAPPED",
            reason=(
                f"Clinical shorthand '{raw}' mapped to EDL {item.medicineId} ({item.name})."
            ),
            verification_source="catalog_fallback",
        )

    # 3. Distinctive token overlap against catalog names
    raw_tokens = {t for t in norm.split(" ") if len(t) >= 4}
    token_hits: List[Tuple[int, CatalogMedicineItem]] = []
    if raw_tokens:
        for item in request.catalog:
            cat_tokens = set(_normalize_text(item.name).split(" "))
            overlap = len(raw_tokens & cat_tokens)
            if overlap > 0:
                token_hits.append((overlap, item))

    if len(token_hits) == 1:
        item = token_hits[0][1]
        return VerifyMedicineNameResponse(
            standardized_medicine_id=item.medicineId,
            canonical_name=item.name,
            status="ALIAS_MAPPED",
            reason=(
                f"Partial token match '{raw}' aligned to EDL {item.medicineId} ({item.name})."
            ),
            verification_source="catalog_fallback",
        )

    if len(token_hits) > 1:
        candidates = ", ".join(h[1].name for h in token_hits[:3])
        return VerifyMedicineNameResponse(
            standardized_medicine_id=None,
            canonical_name=None,
            status="NEEDS_REVIEW",
            reason=f"Ambiguous match for '{raw}' (candidates: {candidates}).",
            verification_source="catalog_fallback",
        )

    return VerifyMedicineNameResponse(
        standardized_medicine_id=None,
        canonical_name=None,
        status="UNMATCHED",
        reason=f"'{raw}' does not match any medicine in the district EDL catalog.",
        verification_source="catalog_fallback",
    )


def _verify_via_huggingface(
    request: VerifyMedicineNameRequest,
    hf_token: str,
) -> Optional[VerifyMedicineNameResponse]:
    model_id = (
        os.getenv("MEDGEMMA_HF_MODEL", "google/medgemma-4b-it").strip()
        or "google/medgemma-4b-it"
    )
    hf_url = f"https://router.huggingface.co/hf-inference/models/{model_id}"
    catalog_summary = [
        {"medicineId": c.medicineId, "name": c.name, "strength": c.strength}
        for c in request.catalog
    ]
    prompt = (
        "Normalize raw_medicine_name against this Essential Drug List catalog only. "
        "Return strict JSON with keys: standardized_medicine_id, canonical_name, status "
        "(VERIFIED | ALIAS_MAPPED | NEEDS_REVIEW | UNMATCHED), reason. "
        "Never invent quantities or give clinical treatment advice.\n"
        f"raw_medicine_name: {request.raw_medicine_name!r}\n"
        f"strength: {request.strength!r}, dosage_form: {request.dosage_form!r}\n"
        f"catalog: {json.dumps(catalog_summary)}"
    )
    req_body = {
        "inputs": prompt,
        "parameters": {"max_new_tokens": 180, "return_full_text": False},
        "options": {"wait_for_model": False},
    }
    http_req = urllib.request.Request(
        hf_url,
        data=json.dumps(req_body).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {hf_token}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(http_req, timeout=10) as resp:
            raw_text = resp.read().decode("utf-8")
        parsed_outer = json.loads(raw_text)
        generated_text = ""
        if isinstance(parsed_outer, list) and parsed_outer:
            generated_text = str(parsed_outer[0].get("generated_text") or "")
        elif isinstance(parsed_outer, dict):
            generated_text = str(
                parsed_outer.get("generated_text") or json.dumps(parsed_outer)
            )

        catalog_by_id: Dict[str, CatalogMedicineItem] = {
            c.medicineId.upper(): c for c in request.catalog
        }
        json_match = re.search(r"\{[\s\S]*\}", generated_text)
        if json_match:
            parsed = json.loads(json_match.group(0))
            std_id = parsed.get("standardized_medicine_id")
            if std_id and str(std_id).upper() in catalog_by_id:
                item = catalog_by_id[str(std_id).upper()]
                status = parsed.get("status", "ALIAS_MAPPED")
                if status not in (
                    "VERIFIED",
                    "ALIAS_MAPPED",
                    "NEEDS_REVIEW",
                    "UNMATCHED",
                ):
                    status = "ALIAS_MAPPED"
                return VerifyMedicineNameResponse(
                    standardized_medicine_id=item.medicineId,
                    canonical_name=item.name,
                    status=status,
                    reason=str(
                        parsed.get("reason")
                        or f"Normalized via Hugging Face {model_id}."
                    ),
                    verification_source="medgemma_hf_live",
                )

        # Fallback regex extraction of EDL code (e.g. MED-02) from model response
        code_match = re.search(r"\b(MED-\d{2})\b", generated_text.upper())
        if code_match and code_match.group(1) in catalog_by_id:
            item = catalog_by_id[code_match.group(1)]
            return VerifyMedicineNameResponse(
                standardized_medicine_id=item.medicineId,
                canonical_name=item.name,
                status="ALIAS_MAPPED",
                reason=f"Matched EDL code {item.medicineId} via Hugging Face {model_id}.",
                verification_source="medgemma_hf_live",
            )
    except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, ValueError, KeyError, OSError):
        return None
    return None


def verify_medicine_name(
    request: VerifyMedicineNameRequest,
) -> VerifyMedicineNameResponse:
    """Verify/normalize a medicine name via custom MedGemma, HF MedGemma Inference API, or catalog fallback."""
    endpoint_url = os.getenv("MEDGEMMA_ENDPOINT_URL", "").strip()
    api_key = os.getenv("MEDGEMMA_API_KEY", "").strip()
    hf_token = os.getenv("HF_API_TOKEN", "").strip()

    if not endpoint_url:
        if hf_token and hf_token != "your_hf_api_token_here":
            hf_res = _verify_via_huggingface(request, hf_token)
            if hf_res is not None:
                return hf_res
        return _fallback_verify(request)

    try:
        payload_dict = {
            "raw_medicine_name": request.raw_medicine_name,
            "strength": request.strength,
            "dosage_form": request.dosage_form,
            "unit": request.unit,
            "catalog": [c.model_dump() for c in request.catalog],
            "instruction": (
                "Normalize raw_medicine_name against catalog only. Return strict JSON "
                "with standardized_medicine_id, canonical_name, status, reason. "
                "Never invent quantities or give clinical treatment advice."
            ),
        }
        req = urllib.request.Request(
            endpoint_url,
            data=json.dumps(payload_dict).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                **({"Authorization": f"Bearer {api_key}"} if api_key else {}),
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            raw_body = resp.read().decode("utf-8")
            parsed = json.loads(raw_body)

        catalog_ids = {c.medicineId for c in request.catalog}
        std_id = parsed.get("standardized_medicine_id")
        if std_id is not None and std_id not in catalog_ids:
            return _fallback_verify(
                request,
                prefix_note="MedGemma response ID not in EDL catalog; verified locally.",
            )

        status = parsed.get("status", "NEEDS_REVIEW")
        if status not in ("VERIFIED", "ALIAS_MAPPED", "NEEDS_REVIEW", "UNMATCHED"):
            status = "NEEDS_REVIEW"

        return VerifyMedicineNameResponse(
            standardized_medicine_id=std_id,
            canonical_name=parsed.get("canonical_name"),
            status=status,
            reason=str(parsed.get("reason") or "Verified by MedGemma endpoint."),
            verification_source="medgemma_live",
        )
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError, OSError):
        return _fallback_verify(request)
