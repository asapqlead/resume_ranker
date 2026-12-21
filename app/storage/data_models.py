from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.core.config import MAX_BYTES

Score = Annotated[float, Field(strict=True, ge=0, le=100, allow_inf_nan=False)]
CATEGORIES = (
    "completeness",
    "technical_skills",
    "experience",
    "education",
    "presentation",
)


class Assessment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    category_scores: dict[str, Score]
    feedback: str = Field(min_length=1, max_length=4000)
    suggestions: list[Annotated[str, StringConstraints(max_length=500)]] = Field(
        max_length=8
    )


class Upload(BaseModel):
    filename: str = Field(
        min_length=1, max_length=240, pattern=r"(?i)^[^/\\\x00-\x1f]+\.(pdf|docx)$"
    )
    file_size: int = Field(strict=True, gt=0, le=MAX_BYTES)
