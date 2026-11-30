import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer from "../src/features/auth/authSlice";
import uiReducer from "../src/features/ui/uiSlice";
import { EditFixedIncomeDrawer } from "../src/features/fixed-income/components/EditFixedIncomeDrawer";
import type { FixedIncomeRow } from "../src/features/fixed-income/utils/mapFixedIncomeView";
import * as accountsApi from "../src/services/accountsApi";
import * as assetsApi from "../src/services/assetsApi";
import * as positionsApi from "../src/services/fixedIncomePositionsApi";

vi.mock("../src/services/assetsApi", () => ({
  fetchAsset: vi.fn(),
  updateAsset: vi.fn(),
}));

vi.mock("../src/services/accountsApi", () => ({
  fetchBrokerageAccounts: vi.fn(),
}));

vi.mock("../src/services/fixedIncomePositionsApi", () => ({
  transferFixedIncomeCustody: vi.fn(),
}));

function renderDrawer(row: FixedIncomeRow = sampleRow) {
  const store = configureStore({
    reducer: { auth: authReducer, ui: uiReducer },
    preloadedState: {
      auth: {
        accessToken: "token",
        tempToken: null,
        requires2fa: false,
        phase: "credentials" as const,
        status: "idle" as const,
        profileStatus: "idle" as const,
        currentUser: {
          id: "user-1",
          email: "test@test.com",
          name: "Test User",
          is_household_owner: true,
        },
        error: null,
      },
      ui: {
        themeMode: "light" as const,
        sidebarCollapsed: false,
        valuesHidden: false,
      },
    },
  });

  return render(
    <Provider store={store}>
      <MemoryRouter>
        <EditFixedIncomeDrawer row={row} open onClose={vi.fn()} onSaved={vi.fn()} />
      </MemoryRouter>
    </Provider>,
  );
}

const sampleRow: FixedIncomeRow = {
  id: "acc-1-asset-1",
  assetId: "asset-1",
  brokerageAccountId: "acc-1",
  userId: "user-1",
  instrumentBadge: "CDB",
  instrumentBadgeClass: "bg-tertiary-container text-on-tertiary",
  title: "CDB Teste",
  issuerLine: "Banco X",
  indexerPrimary: "110% CDI",
  indexerSecondary: "Pós-fixado DI",
  taxExempt: false,
  taxLabel: "Tributável (IR Regr. 15%)",
  holderInitial: "T",
  holderName: "Test",
  holderAccent: "primary",
  custodian: "BTG Pactual",
  maturityDate: "2026-01-01",
  maturityLine: "01/01/2026",
  investedAmount: 10000,
  grossBalance: 11000,
  netBalance: 10850,
  gainAmount: 1000,
  gainPercent: 10,
  hasValuation: true,
  valuationRecency: "Hoje",
  valuationDate: "2025-11-01",
  indexerTags: ["cdi"],
  searchBlob: "cdb teste",
};

describe("EditFixedIncomeDrawer", () => {
  beforeEach(() => {
    vi.mocked(accountsApi.fetchBrokerageAccounts).mockResolvedValue([
      {
        id: "acc-1",
        user_id: "user-1",
        institution_id: "inst-1",
        account_number: "99",
        created_at: "2024-01-01T00:00:00Z",
        institution: {
          id: "inst-1",
          name: "BTG Pactual",
          code: null,
          institution_type: "BROKERAGE",
        },
      },
      {
        id: "acc-2",
        user_id: "user-1",
        institution_id: "inst-2",
        account_number: "12",
        created_at: "2024-01-01T00:00:00Z",
        institution: {
          id: "inst-2",
          name: "Inter",
          code: null,
          institution_type: "BANK",
        },
      },
    ]);
    vi.mocked(positionsApi.transferFixedIncomeCustody).mockResolvedValue({
      asset_id: "asset-1",
      from_brokerage_account_id: "acc-1",
      to_brokerage_account_id: "acc-2",
      transactions_updated: 1,
      valuations_updated: 1,
      income_events_updated: 0,
    });
    vi.mocked(assetsApi.fetchAsset).mockResolvedValue({
      id: "asset-1",
      ticker: null,
      name: "CDB Teste",
      asset_type: "FIXED_INCOME",
      issuer: "Banco X",
      maturity_date: "2026-01-01",
      indexer: "110% CDI",
      created_at: "2024-01-01T00:00:00Z",
    });
    vi.mocked(assetsApi.updateAsset).mockResolvedValue({
      id: "asset-1",
      ticker: null,
      name: "CDB Atualizado",
      asset_type: "FIXED_INCOME",
      issuer: "Banco Y",
      maturity_date: "2027-06-01",
      indexer: "120% CDI",
      created_at: "2024-01-01T00:00:00Z",
    });
  });

  it("loads asset fields and saves updates", async () => {
    const onSaved = vi.fn();
    const onClose = vi.fn();

    const store = configureStore({
      reducer: { auth: authReducer, ui: uiReducer },
      preloadedState: {
        auth: {
          accessToken: "token",
          tempToken: null,
          requires2fa: false,
          phase: "credentials" as const,
          status: "idle" as const,
          profileStatus: "idle" as const,
          currentUser: {
            id: "user-1",
            email: "test@test.com",
            name: "Test User",
            is_household_owner: true,
          },
          error: null,
        },
        ui: { themeMode: "light" as const, sidebarCollapsed: false, valuesHidden: false },
      },
    });

    render(
      <Provider store={store}>
        <MemoryRouter>
          <EditFixedIncomeDrawer row={sampleRow} open onClose={onClose} onSaved={onSaved} />
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue("CDB Teste")).toBeTruthy();
    });

    fireEvent.change(screen.getByDisplayValue("CDB Teste"), {
      target: { value: "CDB Atualizado" },
    });
    fireEvent.change(screen.getByDisplayValue("Banco X"), {
      target: { value: "Banco Y" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => {
      expect(assetsApi.updateAsset).toHaveBeenCalledWith("asset-1", {
        name: "CDB Atualizado",
        asset_type: "FIXED_INCOME",
        ticker: null,
        issuer: "Banco Y",
        indexer: "110% CDI",
        maturity_date: "2026-01-01",
      });
    });

    expect(onSaved).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});