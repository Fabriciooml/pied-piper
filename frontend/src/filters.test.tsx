import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { desfile, EDITION, renderApp, stubApi } from "./testing";
import type { Desfile } from "./types";

vi.mock("./components/MapView", () => ({ MapView: () => <div data-testid="map" /> }));

const at = (d: Desfile, neighborhood: string): Desfile => ({ ...d, neighborhood });
const DATA = [
  at(desfile(1, "2026-02-14", "05:00", "Então, Brilha!"), "Centro"),
  at(desfile(2, "2026-02-14", "14:00", "Bloco do Pirulito"), "Savassi"),
  at(desfile(3, "2026-02-14", "16:30", "Tchanzinho Zona Norte"), "Pompéia"),
  at(desfile(4, "2026-02-14", "18:00", "Sindicato do Sucesso"), "Savassi"),
  at(desfile(5, "2026-02-15", "11:00", "Bloco de Domingo"), "Centro"),
];

beforeEach(() => {
  history.replaceState(null, "", "/?day=2026-02-14");
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  stubApi({
    "POST /auth/refresh": { status: 401 },
    "GET /api/desfiles": { body: DATA },
    "GET /api/edition": { body: EDITION },
  });
});

const visibleNames = () => screen.queryAllByRole("button", { pressed: false }).map((b) => b.textContent ?? "");

describe("filters", () => {
  it("searches by name ignoring accents, keeps it in the URL, and shows how many match", async () => {
    renderApp();
    await screen.findByText("Bloco do Pirulito");
    await userEvent.type(screen.getByLabelText("Buscar bloco"), "entao");

    expect(screen.getByText("Então, Brilha!")).toBeInTheDocument();
    expect(screen.queryByText("Bloco do Pirulito")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("1 de 4 blocos neste dia");
    expect(location.search).toContain("q=entao");
  });

  it("filters by neighborhood, with counts for the day", async () => {
    renderApp();
    await screen.findByText("Bloco do Pirulito");
    await userEvent.click(screen.getByRole("button", { name: /Filtros/ }));
    const select = screen.getByLabelText("Bairro");
    expect(screen.getByRole("option", { name: "Savassi (2)" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Domingo/ })).not.toBeInTheDocument();

    await userEvent.selectOptions(select, "Savassi");
    expect(screen.getByText("Bloco do Pirulito")).toBeInTheDocument();
    expect(screen.getByText("Sindicato do Sucesso")).toBeInTheDocument();
    expect(screen.queryByText("Então, Brilha!")).not.toBeInTheDocument();
    expect(location.search).toContain("bairro=Savassi");
  });

  it("filters by start hour", async () => {
    renderApp();
    await screen.findByText("Bloco do Pirulito");
    await userEvent.click(screen.getByRole("button", { name: /Filtros/ }));
    await userEvent.selectOptions(screen.getByLabelText("Começa a partir das"), "14");
    await userEvent.selectOptions(screen.getByLabelText("e antes das"), "18");

    expect(screen.getByText("Bloco do Pirulito")).toBeInTheDocument();
    expect(screen.getByText("Tchanzinho Zona Norte")).toBeInTheDocument();
    expect(screen.queryByText("Sindicato do Sucesso")).not.toBeInTheDocument(); // starts at 18:00
    expect(screen.queryByText("Então, Brilha!")).not.toBeInTheDocument();
  });

  it("shows how many match on each day, and keeps days with none", async () => {
    renderApp();
    await screen.findByText("Bloco do Pirulito");
    await userEvent.type(screen.getByLabelText("Buscar bloco"), "domingo");
    expect(screen.getByRole("button", { name: "sáb 14, 0 blocos" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "dom 15, 1 blocos" })).toBeInTheDocument();
    expect(await screen.findByText(/Nenhum bloco com esses filtros neste dia/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "dom 15, 1 blocos" }));
    expect(await screen.findByText("Bloco de Domingo")).toBeInTheDocument(); // the filter followed to the next day
  });

  it("clears every filter at once", async () => {
    history.replaceState(null, "", "/?day=2026-02-14&q=zzz&bairro=Savassi&de=10");
    renderApp();
    expect(await screen.findByText(/Nenhum bloco com esses filtros/)).toBeInTheDocument(); // read from the URL
    await userEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(await screen.findByText("Bloco do Pirulito")).toBeInTheDocument();
    expect(location.search).toBe("?day=2026-02-14");
    expect(visibleNames().length).toBeGreaterThan(0);
  });

  it("ignores nonsense in the URL", async () => {
    history.replaceState(null, "", "/?day=2026-02-14&de=abc&ate=99");
    renderApp();
    expect(await screen.findByText("Bloco do Pirulito")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument(); // no filter is active
  });
});
