from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.institution import Institution
from app.schemas.institution import InstitutionCreate
from app.services.errors import DomainError


async def list_institutions(session: AsyncSession) -> list[Institution]:
    stmt = select(Institution).order_by(Institution.name.asc())
    result = await session.execute(stmt)
    return list(result.scalars().all())


async def create_institution(
    session: AsyncSession,
    payload: InstitutionCreate,
) -> Institution:
    await _assert_unique_name(session, payload.name)

    institution = Institution(
        name=payload.name,
        code=payload.code,
        institution_type=payload.institution_type,
    )
    session.add(institution)
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise DomainError(
            "Já existe uma instituição com este nome.",
            409,
        ) from None

    await session.refresh(institution)
    return institution


async def _assert_unique_name(session: AsyncSession, name: str) -> None:
    stmt = select(Institution.id).where(func.lower(Institution.name) == name.strip().lower())
    existing = await session.scalar(stmt)
    if existing is not None:
        raise DomainError(
            "Já existe uma instituição com este nome.",
            409,
        )
