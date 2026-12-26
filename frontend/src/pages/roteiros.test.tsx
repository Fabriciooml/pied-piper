import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { desfile, EDITION, renderApp, stubApi } from "../testing";
import type { Roteiro, RoteiroEntry } from "../types";

vi.mock("../components/MapView", () => ({ MapView: () => <div data-testid="map" /> }));

const entry = (id: number, bloco: string, date: string, time: string, extra: Partial<RoteiroEntry> = {}): RoteiroEntry => ({
  id, pbh_id: id * 10, position: id, note: "", done: false, done_by: null, added_by: "fab",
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
    const row = (await screen.findByText("Bloco da Manhã")).closest("[data-entry-id]") as HTMLElement;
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
    await screen.findByText("Bloco da Manhã");
    expect(screen.getByRole("button", { name: "Subir Bloco da Manhã" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Descer Bloco da Tarde" })).toBeDisabled(); // next one is another day
    await userEvent.click(screen.getByRole("button", { name: "Descer Bloco da Manhã" }));
    await waitFor(() => expect(calls.some((c) => c.key === "PUT /api/roteiros/abc/order")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.key === "PUT /api/roteiros/abc/order")!.init!.body as string)).toEqual({ entry_ids: [2, 1, 3] });
  });

  it("removes an entry", async () => {
    const calls = stubApi({ ...common, ...loggedIn, "DELETE /api/roteiros/abc/entries/2": { status: 204 } });
    renderApp();
    await screen.findByText("Bloco da Tarde");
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
