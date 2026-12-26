import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

// The map needs WebGL, which the test environment does not have.
vi.mock("./components/MapView", () => ({ MapView: () => <div data-testid="map" /> }));
import type { Desfile } from "./types";

const desfile = (id: number, date: string, time: string, bloco: string): Desfile => ({
  id, bloco, date, time, address: "Rua A, 1", neighborhood: "Centro", lat: -19.9, lng: -43.9,
});

const DATA = [
  desfile(1, "2026-02-14", "10:00", "Bloco da Manhã"),
  desfile(2, "2026-02-14", "14:00", "Bloco da Tarde"),
  desfile(3, "2026-02-15", "11:00", "Bloco de Domingo"),
];

beforeEach(() => {
  history.replaceState(null, "", "/");
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("fetch", async (url: string) => ({
    ok: true,
    json: async () => (url.endsWith("/edition") ? { year: 2026, provisional: true, source: "PBH", updated_at: "2026-12-25T10:00:00Z", stale: false } : DATA),
  }));
});

function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><App /></QueryClientProvider>);
}

describe("App", () => {
  it("opens on the busiest day and lists its blocos by hour", async () => {
    renderApp();
    expect(await screen.findByText("Bloco da Manhã")).toBeInTheDocument();
    expect(screen.getByText("Bloco da Tarde")).toBeInTheDocument();
    expect(screen.queryByText("Bloco de Domingo")).not.toBeInTheDocument();
    expect(screen.getByText("2026 · provisório")).toBeInTheDocument();
  });

  it("switches day and keeps it in the URL", async () => {
    renderApp();
    await screen.findByText("Bloco da Manhã");
    await userEvent.click(screen.getByRole("button", { name: /dom 15/ }));
    expect(await screen.findByText("Bloco de Domingo")).toBeInTheDocument();
    expect(location.search).toBe("?day=2026-02-15");
  });

  it("shows details and a directions link when a bloco is selected", async () => {
    renderApp();
    await userEvent.click(await screen.findByText("Bloco da Tarde"));
    const link = await screen.findByRole("link", { name: "Como chegar" });
    expect(link).toHaveAttribute("href", expect.stringContaining("destination=-19.9,-43.9"));
    await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
    await waitFor(() => expect(screen.queryByRole("link", { name: "Como chegar" })).not.toBeInTheDocument());
  });

  it("warns when the programação is stale", async () => {
    vi.stubGlobal("fetch", async (url: string) => ({
      ok: true,
      json: async () => (url.endsWith("/edition") ? { year: 2026, provisional: true, source: "PBH", updated_at: null, stale: true } : DATA),
    }));
    renderApp();
    expect(await screen.findByText(/possivelmente desatualizada/)).toBeInTheDocument();
  });

  it("explains when blocos cannot be loaded", async () => {
    vi.stubGlobal("fetch", async () => ({ ok: false, status: 500, json: async () => ({}) }));
    renderApp();
    expect(await screen.findByText(/Não foi possível carregar/)).toBeInTheDocument();
  });
});
