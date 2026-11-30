from typing import Annotated, NoReturn

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.fixed_income_position import (
    FixedIncomeCustodyTransfer,
    FixedIncomeCustodyTransferResult,
)
from app.services import fixed_income_position_service
from app.services.errors import DomainError

router = APIRouter(prefix="/fixed-income-positions", tags=["fixed-income-positions"])


def _raise_domain(exc: DomainError) -> NoReturn:
    raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.post(
    "/transfer-custody",
    response_model=FixedIncomeCustodyTransferResult,
    status_code=status.HTTP_200_OK,
)
async def transfer_fixed_income_custody(
    body: FixedIncomeCustodyTransfer,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> FixedIncomeCustodyTransferResult:
    try:
        return await fixed_income_position_service.transfer_fixed_income_custody(
            session,
            current_user,
            body,
        )
    except DomainError as exc:
        _raise_domain(exc)