from pydantic import BaseModel, ConfigDict, Field


class CareGuideResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    conditions: list[str] = Field(default_factory=list)
    recovery_notes: list[str] = Field(default_factory=list)
    exercise_plan: list[str] = Field(default_factory=list)
    medicine_considerations: list[str] = Field(default_factory=list)
    questions_for_clinician: list[str] = Field(default_factory=list)
    disclaimer: str
