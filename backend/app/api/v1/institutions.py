from typing import Annotated, NoReturn

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.institution import InstitutionCreate, InstitutionRead
from app.services import institution_service
from app.services.errors import DomainError

router = APIRouter(prefix="/institutions", tags=["institutions"])


def _raise_domain(exc: DomainError) -> NoReturn:
    raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.get("", response_model=list[InstitutionRead])
async def list_institutions(
    _current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> list[InstitutionRead]:
    institutions = await institution_service.list_institutions(session)
    return [InstitutionRead.model_validate(item) for item in institutions]


@router.post(
    "",
    response_model=InstitutionRead,
    status_code=status.HTTP_201_CREATED,
)
async def create_institution(
    payload: InstitutionCreate,
    _current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> InstitutionRead:
    try:
        institution = await institution_service.create_institution(session, payload)
    except DomainError as exc:
        _raise_domain(exc)
    return InstitutionRead.model_validate(institution)
