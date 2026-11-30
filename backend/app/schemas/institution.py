from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

InstitutionTypeValue = Literal["BROKERAGE", "BANK", "BOTH"]


def _normalize_institution_name(value: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError("Nome da instituição é obrigatório.")
    return normalized


class InstitutionCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    code: str | None = Field(default=None, max_length=20)
    institution_type: InstitutionTypeValue

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        return _normalize_institution_name(value)

    @field_validator("code", mode="before")
    @classmethod
    def empty_code_to_none(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = str(value).strip()
        return stripped or None


class InstitutionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    code: str | None
    institution_type: str
