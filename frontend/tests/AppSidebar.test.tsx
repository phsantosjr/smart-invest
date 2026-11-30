import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import authReducer from "../src/features/auth/authSlice";
import uiReducer from "../src/features/ui/uiSlice";
import { AppSidebar } from "../src/components/shell/AppSidebar";

function renderSidebar(sidebarCollapsed = false) {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      ui: uiReducer,
    },
    preloadedState: {
      auth: {
        accessToken: "token",
        tempToken: null,
        requires2fa: false,
        phase: "credentials" as const,
        status: "idle" as const,
        profileStatus: "idle" as const,
        currentUser: {
          id: "1",
          email: "user@test.com",
          name: "Test User",
          is_household_owner: true,
        },
        error: null,
      },
      ui: {
        themeMode: "light" as const,
        sidebarCollapsed,
        valuesHidden: false,
      },
    },
  });

  return {
    store,
    ...render(
      <Provider store={store}>
        <MemoryRouter>
          <AppSidebar />
        </MemoryRouter>
      </Provider>,
    ),
  };
}

describe("AppSidebar", () => {
  it("shows nav labels when expanded and hides them when collapsed", () => {
    const { store } = renderSidebar(false);
    expect(screen.getByText("Dashboard / Carteira")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Recolher menu lateral" }));
    expect(store.getState().ui.sidebarCollapsed).toBe(true);
    expect(screen.queryByText("Dashboard / Carteira")).toBeNull();
    expect(screen.getByRole("button", { name: "Expandir menu lateral" })).toBeTruthy();
  });

  it("expands the sidebar when collapsed", () => {
    const { store } = renderSidebar(true);
    fireEvent.click(screen.getByRole("button", { name: "Expandir menu lateral" }));
    expect(store.getState().ui.sidebarCollapsed).toBe(false);
    expect(screen.getByText("Dashboard / Carteira")).toBeTruthy();
  });
});