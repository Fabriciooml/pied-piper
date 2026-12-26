import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { desfile, EDITION, renderApp, stubApi } from "../testing";
import type { Roteiro, RoteiroEntry } from "../types";

vi.mock("../components/MapView", () => ({ MapView: () => <div data-testid="map" /> }));

const entry = (id: number, bloco: string, date: string, time: string, extra: Partial<RoteiroEntry> = {}): RoteiroEntry => ({
  id, pbh_id: id * 10, position: id, note: "", stay_minutes: 60, done: false, done_by: null, added_by: "fab",
  bloco, date, time, address: "Rua A, 1", neighborhood: "Centro", lat: -19.9, lng: -43.9, ...extra,
});

const ROTEIRO: Roteiro = {
  id: "abc", title: "Rolê do grupo", edition_year: 2026, created_by: "fab", updated_by: "ana", updated_at: new Date().toISOString(),
  entries: [
    entry(1, "Bloco da Manhã", "2026-02-14", "10:00"),
    entry(2, "Bloco da Tarde", "2026-02-14", "16:00", { note: "Levar água" }),
    entry(3, "Bloco de Domingo", "2026-02-15", "11:00", { done: true, done_by: "ana" }),
  ],
};

const token = { body: { access_token: "t", token_type: "bearer", expires_in: 900 } };
const loggedOut = { "POST /auth/refresh": { status: 401 } };
const loggedIn = { "POST /auth/refresh": token, "GET /api/me": { body: { username: "fab", is_admin: false } } };
const common = {
  "GET /api/desfiles": { body: [desfile(10, "2026-02-14", "10:00", "Bloco da Manhã")] },
  "GET /api/edition": { body: EDITION },
  "GET /api/roteiros/abc": { body: ROTEIRO },
};

beforeEach(() => {
  history.replaceState(null, "", "/r/abc");
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});

describe("a Roteiro opened by link", () => {
  it("shows the entries grouped by day, read-only for a visitor", async () => {
    stubApi({ ...common, ...loggedOut });
    renderApp();
    expect(await screen.findByText("Rolê do grupo")).toBeInTheDocument();
    expect(screen.getByText(/sábado, 14 de fevereiro/i)).toBeInTheDocument();
    expect(screen.getByText(/domingo, 15 de fevereiro/i)).toBeInTheDocument();
    expect(screen.getByText("Levar água")).toBeInTheDocument();
    expect(screen.getByText(/Feito por ana/)).toBeInTheDocument();
    expect(screen.getByText(/só olhando/)).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remover/ })).not.toBeInTheDocument();
  });

  it("explains a roteiro that does not exist", async () => {
    stubApi({ ...loggedOut, "GET /api/roteiros/abc": { status: 404, body: { detail: "Roteiro não encontrado" } } });
    renderApp();
    expect(await screen.findByText(/não existe mais/)).toBeInTheDocument();
  });

  it("shows a Desfile that left the programação instead of hiding it", async () => {
    const gone = { ...ROTEIRO, entries: [entry(1, "x", "d", "t", { bloco: null, date: null, time: null, lat: null, lng: null })] };
    stubApi({ ...common, ...loggedOut, "GET /api/roteiros/abc": { body: gone } });
    renderApp();
    expect(await screen.findByText("Bloco fora da programação")).toBeInTheDocument();
    expect(screen.getByText("Fora da programação")).toBeInTheDocument();
  });
});

describe("editing as a member", () => {
  it("checks an entry off", async () => {
    const calls = stubApi({ ...common, ...loggedIn, "PATCH /api/roteiros/abc/entries/1": { status: 204 } });
    renderApp();
    await screen.findByLabelText("Anotação de Bloco da Manhã");
    const row = document.querySelector('[data-entry-id="1"]') as HTMLElement;
    await userEvent.click(within(row).getByRole("checkbox"));
    await waitFor(() => expect(calls.some((c) => c.key === "PATCH /api/roteiros/abc/entries/1")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.key === "PATCH /api/roteiros/abc/entries/1")!.init!.body as string)).toEqual({ done: true });
  });

  it("saves a note when the field loses focus", async () => {
    const calls = stubApi({ ...common, ...loggedIn, "PATCH /api/roteiros/abc/entries/1": { status: 204 } });
    renderApp();
    const field = await screen.findByLabelText("Anotação de Bloco da Manhã");
    await userEvent.type(field, "Chegar cedo");
    await userEvent.tab();
    await waitFor(() => expect(calls.some((c) => c.key === "PATCH /api/roteiros/abc/entries/1")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.key === "PATCH /api/roteiros/abc/entries/1")!.init!.body as string)).toEqual({ note: "Chegar cedo" });
  });

  it("moves an entry within its day and not across days", async () => {
    const calls = stubApi({ ...common, ...loggedIn, "PUT /api/roteiros/abc/order": { status: 204 } });
    renderApp();
    await screen.findByLabelText("Anotação de Bloco da Manhã");
    expect(screen.getByRole("button", { name: "Subir Bloco da Manhã" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Descer Bloco da Tarde" })).toBeDisabled(); // next one is another day
    await userEvent.click(screen.getByRole("button", { name: "Descer Bloco da Manhã" }));
    await waitFor(() => expect(calls.some((c) => c.key === "PUT /api/roteiros/abc/order")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.key === "PUT /api/roteiros/abc/order")!.init!.body as string)).toEqual({ entry_ids: [2, 1, 3] });
  });

  it("removes an entry", async () => {
    const calls = stubApi({ ...common, ...loggedIn, "DELETE /api/roteiros/abc/entries/2": { status: 204 } });
    renderApp();
    await screen.findByLabelText("Anotação de Bloco da Tarde");
    await userEvent.click(screen.getByRole("button", { name: "Remover Bloco da Tarde" }));
    await waitFor(() => expect(calls.some((c) => c.key === "DELETE /api/roteiros/abc/entries/2")).toBe(true));
  });

  it("renames the roteiro", async () => {
    const calls = stubApi({ ...common, ...loggedIn, "PATCH /api/roteiros/abc": { status: 204 } });
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: "Renomear" }));
    const field = screen.getByLabelText("Nome do roteiro");
    await userEvent.clear(field);
    await userEvent.type(field, "Sábado de bloco");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(calls.some((c) => c.key === "PATCH /api/roteiros/abc")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.key === "PATCH /api/roteiros/abc")!.init!.body as string)).toEqual({ title: "Sábado de bloco" });
  });
});

// Coordinates about 1.1 km apart (0.01 degree of latitude), so the walk is about 19 minutes.
const FAR = { lat: -19.91, lng: -43.9 };

describe("next stop", () => {
  it("shows the first pending stop with a way to get there and a quick check-off", async () => {
    const calls = stubApi({ ...common, ...loggedIn, "PATCH /api/roteiros/abc/entries/1": { status: 204 } });
    renderApp();
    const card = await screen.findByRole("region", { name: "Próxima parada" });
    expect(within(card).getByRole("heading", { name: "Bloco da Manhã" })).toBeInTheDocument(); // the first not done
    expect(within(card).getByRole("link", { name: "Como chegar" })).toHaveAttribute("href", expect.stringContaining("destination=-19.9,-43.9"));

    await userEvent.click(within(card).getByRole("button", { name: "Já fui" }));
    await waitFor(() => expect(calls.some((c) => c.key === "PATCH /api/roteiros/abc/entries/1")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.key === "PATCH /api/roteiros/abc/entries/1")!.init!.body as string)).toEqual({ done: true });
  });

  it("skips what is done and says so when everything is", async () => {
    const allDone = { ...ROTEIRO, entries: ROTEIRO.entries.map((e) => ({ ...e, done: true })) };
    stubApi({ ...common, ...loggedIn, "GET /api/roteiros/abc": { body: allDone } });
    renderApp();
    expect(await screen.findByText(/Tudo feito neste roteiro/)).toBeInTheDocument();
  });

  it("hides the quick check-off from visitors", async () => {
    stubApi({ ...common, ...loggedOut });
    renderApp();
    const card = await screen.findByRole("region", { name: "Próxima parada" });
    expect(within(card).queryByRole("button", { name: "Já fui" })).not.toBeInTheDocument();
  });

  it("asks for the location only when pressed, then shows distance and walk as an estimate", async () => {
    const getCurrentPosition = vi.fn((ok: PositionCallback) => ok({ coords: { latitude: FAR.lat, longitude: FAR.lng } } as GeolocationPosition));
    vi.stubGlobal("navigator", { ...navigator, geolocation: { getCurrentPosition } });
    stubApi({ ...common, ...loggedOut });
    renderApp();
    const card = await screen.findByRole("region", { name: "Próxima parada" });
    expect(getCurrentPosition).not.toHaveBeenCalled(); // never on page load

    await userEvent.click(within(card).getByRole("button", { name: "Usar minha localização" }));
    expect(await within(card).findByText(/A 1,1 km de você · ~19 min a pé/)).toBeInTheDocument();
    expect(within(card).getByText("estimativa")).toBeInTheDocument();
  });

  it("explains a refused location permission", async () => {
    const getCurrentPosition = vi.fn((_ok: PositionCallback, fail: PositionErrorCallback) => fail({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError));
    vi.stubGlobal("navigator", { ...navigator, geolocation: { getCurrentPosition } });
    stubApi({ ...common, ...loggedOut });
    renderApp();
    const card = await screen.findByRole("region", { name: "Próxima parada" });
    await userEvent.click(within(card).getByRole("button", { name: "Usar minha localização" }));
    expect(await within(card).findByText(/Sem permissão/)).toBeInTheDocument();
  });
});

describe("travel between stops", () => {
  const withEntries = (entries: RoteiroEntry[]) => stubApi({ ...common, ...loggedOut, "GET /api/roteiros/abc": { body: { ...ROTEIRO, entries } } });

  it("shows the walk between two stops of the same day", async () => {
    withEntries([entry(1, "A", "2026-02-14", "10:00"), entry(2, "B", "2026-02-14", "16:00", { lat: FAR.lat, lng: FAR.lng })]);
    renderApp();
    expect(await screen.findByText(/1,1 km · ~19 min a pé/)).toBeInTheDocument();
    expect(screen.queryByRole("note")).not.toBeInTheDocument(); // plenty of time, no warning
  });

  it("warns when there is not enough time, using the stay time of the first stop", async () => {
    withEntries([entry(1, "A", "2026-02-14", "10:00", { stay_minutes: 60 }), entry(2, "B", "2026-02-14", "11:10", { lat: FAR.lat, lng: FAR.lng })]);
    renderApp();
    expect(await screen.findByRole("note")).toHaveTextContent("Não dá tempo: chega por volta das 11:19 e o bloco começa às 11:10");
  });

  it("warns when it is tight", async () => {
    withEntries([entry(1, "A", "2026-02-14", "10:00"), entry(2, "B", "2026-02-14", "11:25", { lat: FAR.lat, lng: FAR.lng })]);
    renderApp();
    expect(await screen.findByRole("note")).toHaveTextContent("Em cima da hora");
  });

  it("shows nothing between stops on different days", async () => {
    withEntries([entry(1, "A", "2026-02-14", "10:00"), entry(2, "B", "2026-02-15", "10:00", { lat: FAR.lat, lng: FAR.lng })]);
    renderApp();
    await screen.findByRole("region", { name: "Próxima parada" }); // the page has loaded
    expect(screen.queryByText(/a pé/)).not.toBeInTheDocument();
  });
});

describe("stay time", () => {
  it("changes how long the group stays at a bloco", async () => {
    const calls = stubApi({ ...common, ...loggedIn, "PATCH /api/roteiros/abc/entries/1": { status: 204 } });
    renderApp();
    await userEvent.selectOptions(await screen.findByLabelText("Tempo em Bloco da Manhã"), "120");
    await waitFor(() => expect(calls.some((c) => c.key === "PATCH /api/roteiros/abc/entries/1")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.key === "PATCH /api/roteiros/abc/entries/1")!.init!.body as string)).toEqual({ stay_minutes: 120 });
  });

  it("is not editable by visitors", async () => {
    stubApi({ ...common, ...loggedOut });
    renderApp();
    await screen.findByRole("region", { name: "Próxima parada" });
    expect(screen.queryByLabelText("Tempo em Bloco da Manhã")).not.toBeInTheDocument();
  });
});

describe("the Roteiros list", () => {
  it("creates a roteiro and opens it", async () => {
    history.replaceState(null, "", "/roteiros");
    stubApi({
      ...common, ...loggedIn,
      "GET /api/roteiros": { body: [{ id: "abc", title: "Rolê do grupo", edition_year: 2026, updated_by: "ana", updated_at: new Date().toISOString(), entry_count: 3 }] },
      "POST /api/roteiros": { status: 201, body: { ...ROTEIRO, id: "new1", title: "Domingo", entries: [] } },
      "GET /api/roteiros/new1": { body: { ...ROTEIRO, id: "new1", title: "Domingo", entries: [] } },
    });
    renderApp();
    expect(await screen.findByText("Rolê do grupo")).toBeInTheDocument();
    expect(screen.getByText(/3 paradas · editado por ana/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Nome do novo roteiro"), "Domingo");
    await userEvent.click(screen.getByRole("button", { name: "Criar roteiro" }));
    expect(await screen.findByRole("heading", { name: "Domingo" })).toBeInTheDocument();
    expect(location.pathname).toBe("/r/new1");
  });

  it("asks a visitor to log in", async () => {
    history.replaceState(null, "", "/roteiros");
    stubApi({ ...common, ...loggedOut });
    renderApp();
    expect(await screen.findByText(/Entre para ver e criar/)).toBeInTheDocument();
  });
});

describe("adding from the map and list", () => {
  beforeEach(() => history.replaceState(null, "", "/?day=2026-02-14"));

  it("adds the selected Desfile to an existing roteiro", async () => {
    const calls = stubApi({
      ...common, ...loggedIn,
      "GET /api/roteiros": { body: [{ id: "abc", title: "Rolê do grupo", edition_year: 2026, updated_by: "ana", updated_at: new Date().toISOString(), entry_count: 3 }] },
      "POST /api/roteiros/abc/entries": { status: 201, body: ROTEIRO },
    });
    renderApp();
    await userEvent.click(await screen.findByText("Bloco da Manhã"));
    await userEvent.click(await screen.findByRole("button", { name: "Adicionar ao roteiro" }));
    await userEvent.click(await screen.findByRole("button", { name: /Rolê do grupo/ }));
    expect(await screen.findByRole("status")).toHaveTextContent("Adicionado a “Rolê do grupo”");
    expect(JSON.parse(calls.find((c) => c.key === "POST /api/roteiros/abc/entries")!.init!.body as string)).toEqual({ pbh_id: 10 });
  });

  it("creates a roteiro and adds the Desfile in one step", async () => {
    const calls = stubApi({
      ...common, ...loggedIn,
      "GET /api/roteiros": { body: [] },
      "POST /api/roteiros": { status: 201, body: { ...ROTEIRO, id: "new1", title: "Sábado", entries: [] } },
      "POST /api/roteiros/new1/entries": { status: 201, body: ROTEIRO },
    });
    renderApp();
    await userEvent.click(await screen.findByText("Bloco da Manhã"));
    await userEvent.click(await screen.findByRole("button", { name: "Adicionar ao roteiro" }));
    await userEvent.type(await screen.findByLabelText("Nome do novo roteiro"), "Sábado");
    await userEvent.click(screen.getByRole("button", { name: "Criar e adicionar" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Adicionado a “Sábado”");
    expect(calls.some((c) => c.key === "POST /api/roteiros/new1/entries")).toBe(true);
  });

  it("sends a visitor to the login page", async () => {
    stubApi({ ...common, ...loggedOut });
    renderApp();
    await userEvent.click(await screen.findByText("Bloco da Manhã"));
    await userEvent.click(await screen.findByRole("button", { name: "Entrar para adicionar ao roteiro" }));
    expect(location.pathname).toBe("/entrar");
  });
});
