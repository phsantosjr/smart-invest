import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from tests.conftest import (
    create_asset,
    create_brokerage_account,
    create_institution,
    create_user,
    login_headers,
)


@pytest.mark.asyncio
async def test_transfer_fixed_income_custody(
    client: AsyncClient,
    db_session: AsyncSession,
):
    user = await create_user(db_session, email="custody@test.com", password="secret123")
    institution_a = await create_institution(db_session, name="Banco A")
    institution_b = await create_institution(db_session, name="Banco B")
    account_from = await create_brokerage_account(
        db_session,
        user=user,
        institution=institution_a,
        account_number="111",
    )
    account_to = await create_brokerage_account(
        db_session,
        user=user,
        institution=institution_b,
        account_number="222",
    )
    asset = await create_asset(
        db_session,
        name="CDB Teste",
        ticker=None,
        asset_type="FIXED_INCOME",
    )
    headers = await login_headers(client, "custody@test.com", "secret123")

    buy = await client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "brokerage_account_id": str(account_from.id),
            "asset_id": str(asset.id),
            "transaction_type": "BUY",
            "quantity": "1",
            "unit_price": "10000",
            "fees": "0",
            "transaction_date": "2026-01-01",
        },
    )
    assert buy.status_code == 201

    valuation = await client.post(
        "/api/v1/fixed-income-valuations",
        headers=headers,
        json={
            "brokerage_account_id": str(account_from.id),
            "asset_id": str(asset.id),
            "applied_value": "10000.00",
            "current_value": "10500.00",
            "valuation_date": "2026-06-01",
        },
    )
    assert valuation.status_code == 201

    transfer = await client.post(
        "/api/v1/fixed-income-positions/transfer-custody",
        headers=headers,
        json={
            "asset_id": str(asset.id),
            "from_brokerage_account_id": str(account_from.id),
            "to_brokerage_account_id": str(account_to.id),
        },
    )
    assert transfer.status_code == 200
    body = transfer.json()
    assert body["transactions_updated"] == 1
    assert body["valuations_updated"] == 1

    portfolio = await client.get("/api/v1/portfolio", headers=headers)
    positions = portfolio.json()["positions"]
    assert len(positions) == 1
    assert positions[0]["brokerage_account_id"] == str(account_to.id)


@pytest.mark.asyncio
async def test_transfer_custody_with_valuation_only_position(
    client: AsyncClient,
    db_session: AsyncSession,
):
    """Positions visible from valuations alone (no BUY) must still be transferable."""
    user = await create_user(db_session, email="fi-val@test.com", password="secret123")
    institution_a = await create_institution(db_session, name="Banco Val A")
    institution_b = await create_institution(db_session, name="Banco Val B")
    account_from = await create_brokerage_account(
        db_session,
        user=user,
        institution=institution_a,
        account_number="v1",
    )
    account_to = await create_brokerage_account(
        db_session,
        user=user,
        institution=institution_b,
        account_number="v2",
    )
    asset = await create_asset(
        db_session,
        name="LCI sem compra",
        ticker=None,
        asset_type="FIXED_INCOME",
    )
    headers = await login_headers(client, "fi-val@test.com", "secret123")

    valuation = await client.post(
        "/api/v1/fixed-income-valuations",
        headers=headers,
        json={
            "brokerage_account_id": str(account_from.id),
            "asset_id": str(asset.id),
            "applied_value": "25000.00",
            "current_value": "26000.00",
            "valuation_date": "2026-06-01",
        },
    )
    assert valuation.status_code == 201

    transfer = await client.post(
        "/api/v1/fixed-income-positions/transfer-custody",
        headers=headers,
        json={
            "asset_id": str(asset.id),
            "from_brokerage_account_id": str(account_from.id),
            "to_brokerage_account_id": str(account_to.id),
        },
    )
    assert transfer.status_code == 200
    assert transfer.json()["valuations_updated"] == 1
    assert transfer.json()["transactions_updated"] == 0