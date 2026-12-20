from app.services.safety_rules import RULESET_VERSION, evaluate_safety_rules


def test_penicillin_amoxicillin_positive():
    result = evaluate_safety_rules(
        allergies=[{"id": "alg-1", "allergen": "Penicillin", "is_active": True}],
        records=[{
            "id": "rec-1",
            "title": "Synthetic prescription",
            "record_data": {"medications": [{"name": "Amoxicillin"}]},
        }],
        labs=[],
    )
    assert result["ruleset_version"] == RULESET_VERSION
    assert any(item["rule_id"] == "PH-SAFE-ALLERGY-PENICILLIN-AMOX-v1" for item in result["alerts"])
    assert result["clinician_review_required"] is True


def test_penicillin_rule_negative_without_medicine():
    result = evaluate_safety_rules(
        allergies=[{"id": "alg-1", "allergen": "Penicillin", "is_active": True}],
        records=[{"id": "rec-1", "title": "Visit", "record_data": {"medications": [{"name": "Paracetamol"}]}}],
        labs=[],
    )
    assert result["alerts"] == []


def test_inactive_allergy_does_not_alert():
    result = evaluate_safety_rules(
        allergies=[{"id": "alg-1", "allergen": "Penicillin", "is_active": False}],
        records=[{"id": "rec-1", "title": "Rx", "record_data": {"medications": [{"name": "Amoxicillin"}]}}],
        labs=[],
    )
    assert result["alerts"] == []


def test_renal_rule_positive_and_missing_history():
    positive = evaluate_safety_rules(
        allergies=[],
        records=[{
            "id": "rec-k",
            "title": "Chronic kidney disease",
            "record_category": "kidney",
            "record_data": {"medications": [{"name": "Ibuprofen"}]},
        }],
        labs=[],
    )
    missing = evaluate_safety_rules(
        allergies=[],
        records=[{
            "id": "rec-2",
            "title": "Seasonal illness",
            "record_data": {"medications": [{"name": "Ibuprofen"}]},
        }],
        labs=[],
    )
    assert any(item["rule_id"] == "PH-SAFE-RENAL-MEDICATION-v1" for item in positive["alerts"])
    assert missing["alerts"] == []


def test_hba1c_worsening_and_boundary_equal_values():
    worsening = evaluate_safety_rules(
        allergies=[],
        records=[],
        labs=[
            {"id": "lab-1", "test_name": "HbA1c", "value_numeric": 7.1, "measured_at": "2026-01-01"},
            {"id": "lab-2", "test_name": "HbA1c", "value_numeric": 8.0, "measured_at": "2026-06-01"},
        ],
    )
    equal = evaluate_safety_rules(
        allergies=[],
        records=[],
        labs=[
            {"id": "lab-1", "test_name": "HbA1c", "value_numeric": 7.1, "measured_at": "2026-01-01"},
            {"id": "lab-2", "test_name": "HbA1c", "value_numeric": 7.1, "measured_at": "2026-06-01"},
        ],
    )
    missing = evaluate_safety_rules(
        allergies=[],
        records=[],
        labs=[{"id": "lab-1", "test_name": "HbA1c", "value_numeric": None, "measured_at": "2026-01-01"}],
    )
    assert any(item["rule_id"] == "PH-SAFE-HBA1C-TREND-v1" for item in worsening["alerts"])
    assert equal["alerts"] == []
    assert missing["alerts"] == []


def test_warfarin_aspirin_interaction_and_single_drug():
    both = evaluate_safety_rules(
        allergies=[],
        records=[],
        labs=[],
        prescriptions=[{
            "id": "rx-1",
            "medical_record_id": "rec-9",
            "items": [{"medicine_name": "Warfarin"}, {"medicine_name": "Aspirin"}],
        }],
    )
    single = evaluate_safety_rules(
        allergies=[],
        records=[],
        labs=[],
        prescriptions=[{"id": "rx-1", "items": [{"medicine_name": "Warfarin"}]}],
    )
    assert any(item["rule_id"] == "PH-SAFE-DDI-WARFARIN-ASPIRIN-v1" for item in both["alerts"])
    assert single["alerts"] == []
