from types import SimpleNamespace

from app.api import safety


class FakeQuery:
    def __init__(self):
        self.inserted = None

    def select(self, *args, **kwargs):
        return self

    def eq(self, *args, **kwargs):
        return self

    def insert(self, payloads):
        self.inserted = payloads
        return self

    def execute(self):
        if self.inserted is not None:
            return SimpleNamespace(data=self.inserted)
        return SimpleNamespace(data=[{"id": "rec-1"}])


class FakeAdmin:
    def __init__(self):
        self.query = FakeQuery()

    def table(self, name):
        return self.query


def test_persist_alerts_accepts_source_record_ids(monkeypatch):
    fake = FakeAdmin()
    monkeypatch.setattr(safety, "supabase_admin", fake)
    saved = safety._persist_alerts(
        "pat-1",
        [{
            "rule_id": "PH-SAFE-ALLERGY-PENICILLIN-AMOX-v1",
            "severity": "high",
            "title": "Synthetic allergy conflict",
            "explanation": "Demonstration rule only.",
            "source_record_ids": ["rec-1"],
        }],
    )
    assert saved is True
    assert fake.query.inserted[0]["medical_record_id"] == "rec-1"
    assert fake.query.inserted[0]["alert_type"] == "PH-SAFE-ALLERGY-PENICILLIN-AMOX-v1"
