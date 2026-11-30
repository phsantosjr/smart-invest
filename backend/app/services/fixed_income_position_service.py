from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.asset import Asset
from app.models.asset_income_event import AssetIncomeEvent
from app.models.brokerage_account import BrokerageAccount
from app.models.fixed_income_valuation import FixedIncomeValuation
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.fixed_income_position import (
    FixedIncomeCustodyTransfer,
    FixedIncomeCustodyTransferResult,
)
from app.services.errors import DomainError
from app.services.fixed_income_valuation_service import _get_fixed_income_asset_or_raise
from app.services.position_math import compute_position_from_transactions


async def _get_owned_account(
    session: AsyncSession,
    account_id: UUID,
    user_id: UUID,
) -> BrokerageAccount:
    account = await session.get(BrokerageAccount, account_id)
    if account is None or account.user_id != user_id:
        raise DomainError("Conta não encontrada.", 404)
    return account


async def _open_transaction_position_exists(
    session: AsyncSession,
    *,
    brokerage_account_id: UUID,
    asset_id: UUID,
) -> bool:
    stmt = (
        select(Transaction)
        .where(
            Transaction.brokerage_account_id == brokerage_account_id,
            Transaction.asset_id == asset_id,
        )
        .order_by(Transaction.transaction_date, Transaction.created_at)
    )
    result = await session.execute(stmt)
    rows = list(result.scalars().all())
    quantity, _, _ = compute_position_from_transactions(rows)
    return quantity > 0


async def _has_valuation_for_position(
    session: AsyncSession,
    *,
    brokerage_account_id: UUID,
    asset_id: UUID,
) -> bool:
    stmt = (
        select(FixedIncomeValuation.id)
        .where(
            FixedIncomeValuation.brokerage_account_id == brokerage_account_id,
            FixedIncomeValuation.asset_id == asset_id,
        )
        .limit(1)
    )
    return await session.scalar(stmt) is not None


async def _custody_position_exists(
    session: AsyncSession,
    *,
    brokerage_account_id: UUID,
    asset_id: UUID,
) -> bool:
    if await _open_transaction_position_exists(
        session,
        brokerage_account_id=brokerage_account_id,
        asset_id=asset_id,
    ):
        return True
    return await _has_valuation_for_position(
        session,
        brokerage_account_id=brokerage_account_id,
        asset_id=asset_id,
    )


async def transfer_fixed_income_custody(
    session: AsyncSession,
    current_user: User,
    body: FixedIncomeCustodyTransfer,
) -> FixedIncomeCustodyTransferResult:
    await _get_fixed_income_asset_or_raise(session, body.asset_id)
    await _get_owned_account(session, body.from_brokerage_account_id, current_user.id)
    await _get_owned_account(session, body.to_brokerage_account_id, current_user.id)

    if not await _custody_position_exists(
        session,
        brokerage_account_id=body.from_brokerage_account_id,
        asset_id=body.asset_id,
    ):
        raise DomainError(
            "Não há posição deste título na conta de origem "
            "(transações ou marcações de saldo).",
            404,
        )

    if await _custody_position_exists(
        session,
        brokerage_account_id=body.to_brokerage_account_id,
        asset_id=body.asset_id,
    ):
        raise DomainError(
            "Já existe posição deste título na conta de destino. "
            "Consolide manualmente antes de transferir.",
            409,
        )

    tx_filter = (
        Transaction.brokerage_account_id == body.from_brokerage_account_id,
        Transaction.asset_id == body.asset_id,
    )
    valuation_filter = (
        FixedIncomeValuation.brokerage_account_id == body.from_brokerage_account_id,
        FixedIncomeValuation.asset_id == body.asset_id,
    )
    income_filter = (
        AssetIncomeEvent.brokerage_account_id == body.from_brokerage_account_id,
        AssetIncomeEvent.asset_id == body.asset_id,
    )

    tx_count = await session.scalar(
        select(func.count()).select_from(Transaction).where(*tx_filter),
    )
    valuation_count = await session.scalar(
        select(func.count()).select_from(FixedIncomeValuation).where(*valuation_filter),
    )
    income_count = await session.scalar(
        select(func.count()).select_from(AssetIncomeEvent).where(*income_filter),
    )

    await session.execute(
        update(Transaction)
        .where(*tx_filter)
        .values(brokerage_account_id=body.to_brokerage_account_id),
    )
    await session.execute(
        update(FixedIncomeValuation)
        .where(*valuation_filter)
        .values(brokerage_account_id=body.to_brokerage_account_id),
    )
    await session.execute(
        update(AssetIncomeEvent)
        .where(*income_filter)
        .values(brokerage_account_id=body.to_brokerage_account_id),
    )

    await session.commit()

    return FixedIncomeCustodyTransferResult(
        asset_id=body.asset_id,
        from_brokerage_account_id=body.from_brokerage_account_id,
        to_brokerage_account_id=body.to_brokerage_account_id,
        transactions_updated=int(tx_count or 0),
        valuations_updated=int(valuation_count or 0),
        income_events_updated=int(income_count or 0),
    )