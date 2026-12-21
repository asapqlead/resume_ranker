from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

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
