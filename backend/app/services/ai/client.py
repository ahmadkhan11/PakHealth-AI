from typing import Any

from google import genai
from pydantic import BaseModel

from app.core.config import settings


MODEL_NAME = "gemini-3.5-flash-lite"


def gemini_json_schema(model: type[BaseModel]) -> dict[str, Any]:
    """Return a Gemini-safe JSON schema without unsupported additionalProperties."""

    schema = model.model_json_schema()

    def strip(node: Any) -> None:
        if isinstance(node, dict):
            node.pop("additionalProperties", None)
            node.pop("additional_properties", None)
            for value in node.values():
                strip(value)
        elif isinstance(node, list):
            for item in node:
                strip(item)

    strip(schema)
    return schema


def get_gemini_client():
    api_key = settings.gemini_api_key

    if api_key is None or not api_key.get_secret_value():
        raise RuntimeError(
            "Gemini API key is not configured. "
            "Set GEMINI_API_KEY in backend/.env."
        )

    return genai.Client(
        api_key=api_key.get_secret_value()
    )
