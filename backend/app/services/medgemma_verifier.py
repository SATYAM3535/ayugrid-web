"""Assistive MedGemma EDL & register verification with mandatory human confirmation."""

from __future__ import annotations

import json
import re
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Dict, List, Optional

from sqlalchemy.orm import Session

from app.config import settings
from app.models import DrugMaster

CLINICAL_ALIASES: Dict[str, str] = {
    "pcm": "EDL-001",
    "paracetamol": "EDL-001",
    "crocin": "EDL-001",
    "dolo": "EDL-001",
    "amox": "EDL-002",
    "amoxicillin": "EDL-002",
    "ors": "EDL-003",
    "electral": "EDL-003",
    "oxy": "EDL-004",
    "oxytocin": "EDL-004",
    "insulin": "EDL-005",
    "actrapid": "EDL-005",
    "ceftriaxone": "EDL-006",
    "monocef": "EDL-006",
}


@dataclass(frozen=True)
class MedGemmaResult:
    raw_input: str
    standardized_edl_code: Optional[str]
    canonical_name: Optional[str]
    storage_suitability: str
    clinical_note: str
    status: str  # MATCHED / ALIAS_MAPPED / NEEDS_REVIEW
    verification_source: str  # medgemma_hf_live / catalog_fallback
    requires_human_confirmation: bool = True


def _extract_json(text: str) -> Optional[dict]:
    m = re.search(r"\{.*\}", text, re.DOTALL)
    if not m:
        return None
    try:
        return json.loads(m.group(0))
    except ValueError:
        return None


def _query_hf_medgemma(raw_name: str, catalog_lines: List[str]) -> Optional[dict]:
    if not settings.hf_api_token or settings.hf_api_token == "your_hf_api_token_here":
        return None
    url = f"https://router.huggingface.co/hf-inference/models/{settings.medgemma_hf_model}"
    prompt = (
        "Map the medicine name to the Essential Drug List catalog below and return ONLY JSON "
        "{edl_code, canonical_name, storage_suitability, clinical_note}.\n"
        f"Catalog:\n{chr(10).join(catalog_lines)}\nEntry: {raw_name}"
    )
    body = json.dumps(
        {"inputs": prompt, "parameters": {"max_new_tokens": 160, "temperature": 0.1}}
    ).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "Authorization": f"Bearer {settings.hf_api_token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=8.0) as resp:
            parsed = json.loads(resp.read().decode("utf-8"))
        if isinstance(parsed, list) and parsed and isinstance(parsed[0], dict):
            return _extract_json(str(parsed[0].get("generated_text", "")))
        if isinstance(parsed, dict) and "generated_text" in parsed:
            return _extract_json(str(parsed["generated_text"]))
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        return None
    return None


def verify_register_entry(db: Session, raw_name: str) -> MedGemmaResult:
    """Verify a medicine name via MedGemma or deterministic NLEM catalog fallback."""
    cleaned = raw_name.strip()
    if not cleaned:
        return MedGemmaResult(
            raw_input=raw_name,
            standardized_edl_code=None,
            canonical_name=None,
            storage_suitability="UNKNOWN",
            clinical_note="Blank entry requires manual pharmacist review.",
            status="NEEDS_REVIEW",
            verification_source="catalog_fallback",
        )

    drugs = db.query(DrugMaster).order_by(DrugMaster.edl_code.asc()).all()
    by_code = {d.edl_code.upper(): d for d in drugs}
    by_legacy = {d.legacy_code.upper(): d for d in drugs if d.legacy_code}
    catalog_lines = [
        f"- {d.edl_code}: {d.generic_name} {d.strength} ({d.dosage_form}, {d.storage_type})"
        for d in drugs
    ]

    hf_json = _query_hf_medgemma(cleaned, catalog_lines)
    if hf_json:
        code = str(hf_json.get("edl_code") or "").strip().upper()
        matched = by_code.get(code) or by_legacy.get(code)
        if matched:
            storage = (
                "2–8°C Cold-Chain (ILR required)"
                if matched.storage_type == "2_TO_8C"
                else "Ambient Dry Storage (<25°C)"
            )
            return MedGemmaResult(
                raw_input=cleaned,
                standardized_edl_code=matched.edl_code,
                canonical_name=f"{matched.generic_name} {matched.strength}",
                storage_suitability=str(hf_json.get("storage_suitability") or storage),
                clinical_note=str(
                    hf_json.get("clinical_note")
                    or f"Mapped to {matched.edl_code}. Confirm before committing."
                ),
                status="MATCHED",
                verification_source="medgemma_hf_live",
            )

    upper = cleaned.upper()
    direct = by_code.get(upper) or by_legacy.get(upper)
    if not direct:
        for d in drugs:
            if re.search(rf"(?<!\w){re.escape(d.generic_name.lower())}(?![a-z])", cleaned.lower()):
                direct = d
                break

    if direct:
        storage = (
            "2–8°C Cold-Chain (ILR required)"
            if direct.storage_type == "2_TO_8C"
            else "Ambient Dry Storage (<25°C)"
        )
        return MedGemmaResult(
            raw_input=cleaned,
            standardized_edl_code=direct.edl_code,
            canonical_name=f"{direct.generic_name} {direct.strength}",
            storage_suitability=storage,
            clinical_note=f"Exact NLEM EDL match {direct.edl_code} ({direct.dosage_form}, unit: {direct.issue_unit}).",
            status="MATCHED",
            verification_source="catalog_fallback",
        )

    lower = cleaned.lower()
    for alias, edl_code in CLINICAL_ALIASES.items():
        if re.search(rf"(?<!\w){re.escape(alias)}(?![a-z])", lower) and edl_code in by_code:
            d = by_code[edl_code]
            storage = (
                "2–8°C Cold-Chain (ILR required)"
                if d.storage_type == "2_TO_8C"
                else "Ambient Dry Storage (<25°C)"
            )
            return MedGemmaResult(
                raw_input=cleaned,
                standardized_edl_code=d.edl_code,
                canonical_name=f"{d.generic_name} {d.strength}",
                storage_suitability=storage,
                clinical_note=f"Clinical shorthand '{cleaned}' mapped to {d.edl_code} ({d.generic_name} {d.strength}). Review before saving.",
                status="ALIAS_MAPPED",
                verification_source="catalog_fallback",
            )

    return MedGemmaResult(
        raw_input=cleaned,
        standardized_edl_code=None,
        canonical_name=None,
        storage_suitability="NEEDS_REVIEW",
        clinical_note=f"No automatic NLEM match for '{cleaned}'. Select EDL code manually.",
        status="NEEDS_REVIEW",
        verification_source="catalog_fallback",
    )
