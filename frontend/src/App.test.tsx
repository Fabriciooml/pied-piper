import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { desfile, EDITION, renderApp, stubApi } from "./testing";

// The map needs WebGL, which the test environment does not have.
vi.mock("./components/MapView", () => ({ MapView: () => <div data-testid="map" /> }));

const DATA = [
  desfile(1, "2026-02-14", "10:00", "Bloco da Manhã"),
  desfile(2, "2026-02-14", "14:00", "Bloco da Tarde"),
  desfile(3, "2026-02-15", "11:00", "Bloco de Domingo"),
];

const loggedOut = {
  "POST /auth/refresh": { status: 401 },
  "GET /api/desfiles": { body: DATA },
  "GET /api/edition": { body: EDITION },
};

beforeEach(() => {
  history.replaceState(null, "", "/");
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});

describe("main page", () => {
  it("opens on the busiest day and lists its blocos by hour", async () => {
    stubApi(loggedOut);
    renderApp();
    expect(await screen.findByText("Bloco da Manhã")).toBeInTheDocument();
    expect(screen.getByText("Bloco da Tarde")).toBeInTheDocument();
    expect(screen.queryByText("Bloco de Domingo")).not.toBeInTheDocument();
    expect(screen.getByText("2026 · provisório")).toBeInTheDocument();
  });

  it("switches day and keeps it in the URL", async () => {
    stubApi(loggedOut);
    renderApp();
    await screen.findByText("Bloco da Manhã");
    await userEvent.click(screen.getByRole("button", { name: /dom 15/ }));
    expect(await screen.findByText("Bloco de Domingo")).toBeInTheDocument();
    expect(location.search).toBe("?day=2026-02-15");
  });

  it("shows details and a directions link when a bloco is selected", async () => {
    stubApi(loggedOut);
    renderApp();
    await userEvent.click(await screen.findByText("Bloco da Tarde"));
    const link = await screen.findByRole("link", { name: "Como chegar" });
    expect(link).toHaveAttribute("href", expect.stringContaining("destination=-19.9,-43.9"));
    await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
    await waitFor(() => expect(screen.queryByRole("link", { name: "Como chegar" })).not.toBeInTheDocument());
  });

  it("warns when the programação is stale", async () => {
    stubApi({ ...loggedOut, "GET /api/edition": { body: { ...EDITION, updated_at: null, stale: true } } });
    renderApp();
    expect(await screen.findByText(/possivelmente desatualizada/)).toBeInTheDocument();
  });

  it("explains when blocos cannot be loaded", async () => {
    stubApi({ ...loggedOut, "GET /api/desfiles": { status: 500 } });
    renderApp();
    expect(await screen.findByText(/Não foi possível carregar/)).toBeInTheDocument();
  });
});
