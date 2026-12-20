from app.schemas.ai_care import CareGuideResponse
from app.services.ai.client import gemini_json_schema


def _contains_additional_properties(node) -> bool:
    if isinstance(node, dict):
        if "additionalProperties" in node or "additional_properties" in node:
            return True
        return any(_contains_additional_properties(value) for value in node.values())
    if isinstance(node, list):
        return any(_contains_additional_properties(item) for item in node)
    return False


def test_gemini_schema_strips_additional_properties():
    schema = gemini_json_schema(CareGuideResponse)
    assert schema["properties"]["disclaimer"]["type"] == "string"
    assert not _contains_additional_properties(schema)
