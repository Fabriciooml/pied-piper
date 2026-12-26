import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { desfile, EDITION, renderApp, stubApi } from "../testing";

vi.mock("../components/MapView", () => ({ MapView: () => <div data-testid="map" /> }));

const base = {
  "GET /api/desfiles": { body: [desfile(1, "2026-02-14", "10:00", "Bloco A")] },
  "GET /api/edition": { body: EDITION },
};
const token = { body: { access_token: "t", token_type: "bearer", expires_in: 900 } };

beforeEach(() => {
  history.replaceState(null, "", "/");
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});

describe("theme", () => {
  it("is applied on pages other than the main one, so their colors exist", async () => {
    document.documentElement.removeAttribute("data-theme");
    history.replaceState(null, "", "/convite/abc123");
    stubApi({ ...base, "POST /auth/refresh": { status: 401 }, "GET /api/invites/abc123": { body: { valid: true } } });
    renderApp();
    await screen.findByLabelText("Usuário");
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});

describe("login", () => {
  it("logs in and goes back to the map showing the user's options", async () => {
    history.replaceState(null, "", "/entrar");
    const calls = stubApi({
      ...base,
      "POST /auth/refresh": { status: 401 },
      "POST /auth/login": token,
      "GET /api/me": { body: { username: "ana", is_admin: false } },
    });
    renderApp();
    await userEvent.type(await screen.findByLabelText("Usuário"), "ana");
    await userEvent.type(screen.getByLabelText("Senha"), "correct-horse");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("button", { name: /Sair/ })).toBeInTheDocument();
    expect(JSON.parse(calls.find((c) => c.key === "POST /auth/login")!.init!.body as string)).toEqual({
      email: "ana", // the backend calls the login field "email"
      password: "correct-horse",
    });
    expect(screen.queryByRole("button", { name: "Admin" })).not.toBeInTheDocument();
  });

  it("says so when the password is wrong", async () => {
    history.replaceState(null, "", "/entrar");
    stubApi({ ...base, "POST /auth/refresh": { status: 401 }, "POST /auth/login": { status: 401 } });
    renderApp();
    await userEvent.type(await screen.findByLabelText("Usuário"), "ana");
    await userEvent.type(screen.getByLabelText("Senha"), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Usuário ou senha incorretos");
  });

  it("restores an existing session on load", async () => {
    stubApi({ ...base, "POST /auth/refresh": token, "GET /api/me": { body: { username: "fab", is_admin: true } } });
    renderApp();
    expect(await screen.findByRole("button", { name: "Admin" })).toBeInTheDocument();
  });
});

describe("invite page", () => {
  it("creates the account, logs in and opens the map", async () => {
    history.replaceState(null, "", "/convite/abc123");
    const calls = stubApi({
      ...base,
      "POST /auth/refresh": { status: 401 },
      "GET /api/invites/abc123": { body: { valid: true } },
      "POST /api/invites/abc123/accept": { status: 201, body: { username: "ana", is_admin: false } },
      "POST /auth/login": token,
      "GET /api/me": { body: { username: "ana", is_admin: false } },
    });
    renderApp();
    await userEvent.type(await screen.findByLabelText("Usuário"), "ana");
    await userEvent.type(screen.getByLabelText("Senha"), "correct-horse");
    await userEvent.type(screen.getByLabelText("Repita a senha"), "correct-horse");
    await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(await screen.findByRole("button", { name: /Sair/ })).toBeInTheDocument();
    expect(calls.some((c) => c.key === "POST /api/invites/abc123/accept")).toBe(true);
    expect(location.pathname).toBe("/");
  });

  it("refuses mismatched passwords before calling the server", async () => {
    history.replaceState(null, "", "/convite/abc123");
    const calls = stubApi({ ...base, "POST /auth/refresh": { status: 401 }, "GET /api/invites/abc123": { body: { valid: true } } });
    renderApp();
    await userEvent.type(await screen.findByLabelText("Usuário"), "ana");
    await userEvent.type(screen.getByLabelText("Senha"), "correct-horse");
    await userEvent.type(screen.getByLabelText("Repita a senha"), "different-one");
    await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("não são iguais");
    expect(calls.some((c) => c.key.includes("accept"))).toBe(false);
  });

  it("explains a used or expired invite", async () => {
    history.replaceState(null, "", "/convite/old");
    stubApi({ ...base, "POST /auth/refresh": { status: 401 }, "GET /api/invites/old": { status: 404, body: { detail: "Convite inválido ou expirado" } } });
    renderApp();
    expect(await screen.findByText("Convite inválido")).toBeInTheDocument();
  });
});

describe("admin page", () => {
  const admin = {
    ...base,
    "POST /auth/refresh": token,
    "GET /api/me": { body: { username: "fab", is_admin: true } },
    "GET /api/admin/snapshots": { body: [{ id: 3, edition_year: 2026, source: "x", started_at: "2026-12-25T10:00:00Z", finished_at: "2026-12-25T10:00:05Z", status: "ok", desfile_count: 450, error: null }] },
    "GET /api/admin/accounts": { body: [{ username: "fab", is_admin: true, is_active: true, created_at: "2026-12-25T10:00:00Z" }] },
    "GET /api/admin/duplicates": { body: [] },
  };

  it("lists snapshots and accounts, creates an invite link and pulls data", async () => {
    history.replaceState(null, "", "/admin");
    stubApi({
      ...admin,
      "POST /api/admin/invites": { status: 201, body: { token: "secret-token", expires_at: "2027-01-01T00:00:00Z" } },
      "POST /api/admin/pull": { body: { snapshot_id: 4, desfile_count: 450, unchanged: true } },
    });
    renderApp();
    expect(await screen.findByText(/450 desfiles/)).toBeInTheDocument();
    expect(screen.getByText(/fab · admin/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Criar convite" }));
    expect(await screen.findByTestId("invite-link")).toHaveTextContent("/convite/secret-token");

    await userEvent.click(screen.getByRole("button", { name: "Atualizar agora" }));
    expect(await screen.findByRole("status")).toHaveTextContent("450 desfiles (sem mudanças)");
  });

  it("shows a pull failure", async () => {
    history.replaceState(null, "", "/admin");
    stubApi({ ...admin, "POST /api/admin/pull": { status: 502, body: { detail: "A importação falhou: PBH fora do ar" } } });
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: "Atualizar agora" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("PBH fora do ar"));
  });

  it("keeps members out", async () => {
    history.replaceState(null, "", "/admin");
    stubApi({ ...base, "POST /auth/refresh": token, "GET /api/me": { body: { username: "ana", is_admin: false } } });
    renderApp();
    expect(await screen.findByText(/só para quem administra/)).toBeInTheDocument();
  });
});
