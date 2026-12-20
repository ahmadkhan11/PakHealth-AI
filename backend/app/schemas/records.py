from pydantic import BaseModel, Field


class RecordRejectRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=1000)
