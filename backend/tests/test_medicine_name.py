"""A short alias must not match part of an unrelated word."""
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from app.services import medgemma_verifier as verifier


@pytest.mark.parametrize("label,expected", [
    ("PCM 500mg", "EDL-001"),
    ("Paracetamol 500 mg", "EDL-001"),
    ("outdoors", None),
    ("epoxy", None),
    ("", None),
])
def test_word_boundaries(label, expected, monkeypatch):
    monkeypatch.setattr(verifier, "_query_hf_medgemma", lambda *_: None)
    db = MagicMock()
    db.query.return_value.order_by.return_value.all.return_value = [
        SimpleNamespace(edl_code=code, generic_name=name, strength=strength,
                        dosage_form="demo", issue_unit="pack", storage_type="AMBIENT",
                        legacy_code=None)
        for code, name, strength in [
            ("EDL-001", "Paracetamol", "500 mg"),
            ("EDL-003", "Oral rehydration salts", "demo"),
            ("EDL-004", "Oxytocin", "demo"),
        ]
    ]
    result = verifier.verify_register_entry(db, label)
    assert result.standardized_edl_code == expected
    assert result.requires_human_confirmation
