import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from tests.conftest import create_institution, create_user, login_headers


@pytest.mark.asyncio
async def test_list_institutions_requires_auth(client: AsyncClient):
    response = await client.get("/api/v1/institutions")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_list_institutions_ordered_by_name(
    client: AsyncClient,
    db_session: AsyncSession,
):
    await create_user(db_session, email="user@test.com", password="secret123")
    await create_institution(db_session, name="XP Investimentos", code="102")
    await create_institution(
        db_session,
        name="Banco Inter",
        code="077",
        institution_type="BOTH",
    )
    headers = await login_headers(client, "user@test.com", "secret123")

    response = await client.get("/api/v1/institutions", headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert [item["name"] for item in body] == ["Banco Inter", "XP Investimentos"]
    assert set(body[0].keys()) == {"id", "name", "code", "institution_type"}
    assert body[0]["institution_type"] == "BOTH"
    assert body[1]["code"] == "102"


@pytest.mark.asyncio
async def test_create_institution_requires_auth(client: AsyncClient):
    response = await client.post(
        "/api/v1/institutions",
        json={"name": "Nova Corretora", "institution_type": "BROKERAGE"},
    )
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_create_institution_success(
    client: AsyncClient,
    db_session: AsyncSession,
):
    await create_user(db_session, email="user@test.com", password="secret123")
    headers = await login_headers(client, "user@test.com", "secret123")

    response = await client.post(
        "/api/v1/institutions",
        headers=headers,
        json={
            "name": "  Clear Corretora  ",
            "code": "  ",
            "institution_type": "BROKERAGE",
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["name"] == "Clear Corretora"
    assert body["code"] is None
    assert body["institution_type"] == "BROKERAGE"
    assert "id" in body

    list_response = await client.get("/api/v1/institutions", headers=headers)
    names = [item["name"] for item in list_response.json()]
    assert "Clear Corretora" in names


@pytest.mark.asyncio
async def test_create_institution_duplicate_name_conflict(
    client: AsyncClient,
    db_session: AsyncSession,
):
    await create_user(db_session, email="user@test.com", password="secret123")
    await create_institution(db_session, name="XP Investimentos", code="102")
    headers = await login_headers(client, "user@test.com", "secret123")

    response = await client.post(
        "/api/v1/institutions",
        headers=headers,
        json={"name": "xp investimentos", "institution_type": "BROKERAGE"},
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Já existe uma instituição com este nome."
