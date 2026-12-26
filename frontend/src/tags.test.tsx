import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { desfile, EDITION, renderApp, stubApi } from "./testing";
import type { BlocoTag, Desfile } from "./types";

vi.mock("./components/MapView", () => ({ MapView: () => <div data-testid="map" /> }));

const STYLES = { styles: ["samba", "funk", "rock"] };
const tagged = (d: Desfile, styles: string[], lgbt = false): Desfile => ({ ...d, styles, lgbt_friendly: lgbt });
const DATA = [
  tagged(desfile(1, "2026-02-14", "10:00", "Bloco A"), ["samba"]),
  tagged(desfile(2, "2026-02-14", "12:00", "Bloco B"), ["funk"], true),
  desfile(3, "2026-02-14", "14:00", "Bloco C"), // nobody has tagged it
  desfile(4, "2026-02-14", "16:00", "Bloco D"),
];
const TAG = (id: number, kind: "style" | "lgbt", value: string, by: string): BlocoTag => ({ id, kind, value, added_by: by, added_at: "2026-12-25T10:00:00Z" });

const base = {
  "GET /api/desfiles": { body: DATA },
  "GET /api/edition": { body: EDITION },
  "GET /api/tag-options": { body: STYLES },
};
const loggedOut = { "POST /auth/refresh": { status: 401 } };
const member = (username: string, is_admin = false) => ({
  "POST /auth/refresh": { body: { access_token: "t", token_type: "bearer", expires_in: 900 } },
  "GET /api/me": { body: { username, is_admin } },
});

beforeEach(() => {
  history.replaceState(null, "", "/?day=2026-02-14");
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});

describe("tag filters", () => {
  it("filters by style and says how many blocos are untagged and hidden", async () => {
    stubApi({ ...base, ...loggedOut });
    renderApp();
    await screen.findByText("Bloco A");
    await userEvent.click(screen.getByRole("button", { name: /Filtros/ }));
    const group = screen.getByRole("group", { name: /Marcações de usuários/ });
    expect(within(group).getByText("não oficial")).toBeInTheDocument();

    await userEvent.click(within(group).getByRole("button", { name: "samba" }));
    expect(screen.getByText("Bloco A")).toBeInTheDocument();
    expect(screen.queryByText("Bloco B")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("1 de 4 blocos neste dia · 2 blocos ainda não têm marcação e não aparecem aqui");
    expect(location.search).toContain("estilo=samba");
  });

  it("filters by LGBT+ friendly", async () => {
    stubApi({ ...base, ...loggedOut });
    renderApp();
    await screen.findByText("Bloco A");
    await userEvent.click(screen.getByRole("button", { name: /Filtros/ }));
    await userEvent.click(screen.getByRole("button", { name: "LGBT+ friendly" }));
    expect(screen.getByText("Bloco B")).toBeInTheDocument();
    expect(screen.queryByText("Bloco A")).not.toBeInTheDocument();
    expect(location.search).toContain("lgbt=1");
  });

  it("reads the tag filters from the URL", async () => {
    history.replaceState(null, "", "/?day=2026-02-14&estilo=samba,funk");
    stubApi({ ...base, ...loggedOut });
    renderApp();
    expect(await screen.findByText("Bloco A")).toBeInTheDocument();
    expect(screen.getByText("Bloco B")).toBeInTheDocument();
    expect(screen.queryByText("Bloco C")).not.toBeInTheDocument();
  });
});

describe("tags on a bloco", () => {
  const open = async (name: string) => userEvent.click(await screen.findByText(name));

  it("shows who added each tag, labelled as unofficial, to a visitor, who cannot edit", async () => {
    stubApi({ ...base, ...loggedOut, "GET /api/blocos/1/tags": { body: [TAG(7, "style", "samba", "ana")] } });
    renderApp();
    await open("Bloco A");
    const box = await screen.findByRole("region", { name: "Marcações de usuários" });
    expect(await within(box).findByText("samba")).toHaveAttribute("title", "Marcado por ana");
    expect(within(box).getByText(/não oficial/)).toBeInTheDocument();
    expect(within(box).queryByRole("button", { name: "Marcar este bloco" })).not.toBeInTheDocument();
  });

  it("says so when nobody has tagged the bloco", async () => {
    stubApi({ ...base, ...loggedOut, "GET /api/blocos/3/tags": { body: [] } });
    renderApp();
    await open("Bloco C");
    expect(await screen.findByText("Ninguém marcou este bloco ainda.")).toBeInTheDocument();
  });

  it("lets a member add a style and the LGBT+ flag", async () => {
    const calls = stubApi({
      ...base, ...member("ana"),
      "GET /api/blocos/3/tags": { body: [] },
      "POST /api/blocos/3/tags": { status: 201, body: [] },
    });
    renderApp();
    await open("Bloco C");
    await userEvent.click(await screen.findByRole("button", { name: "Marcar este bloco" }));
    await userEvent.click(screen.getByRole("button", { name: "funk" }));
    await userEvent.click(screen.getByRole("button", { name: "LGBT+ friendly" }));

    const posts = calls.filter((c) => c.key === "POST /api/blocos/3/tags").map((c) => JSON.parse(c.init!.body as string));
    expect(posts).toEqual([{ kind: "style", value: "funk" }, { kind: "lgbt", value: "friendly" }]);
    expect(screen.getByText(/Sem marcação quer dizer que ninguém disse nada/)).toBeInTheDocument();
  });

  it("lets a member remove their own tag, but not someone else's", async () => {
    const calls = stubApi({
      ...base, ...member("ana"),
      "GET /api/blocos/1/tags": { body: [TAG(7, "style", "samba", "ana"), TAG(8, "style", "funk", "bia")] },
      "DELETE /api/blocos/1/tags/7": { status: 204 },
    });
    renderApp();
    await open("Bloco A");
    await userEvent.click(await screen.findByRole("button", { name: "Marcar este bloco" }));
    expect(screen.getByRole("button", { name: "funk" })).toBeDisabled(); // bia's tag
    expect(screen.getByRole("button", { name: "samba" })).toBeEnabled(); // ana's own

    await userEvent.click(screen.getByRole("button", { name: "samba" }));
    await waitFor(() => expect(calls.some((c) => c.key === "DELETE /api/blocos/1/tags/7")).toBe(true));
  });

  it("lets an admin remove anyone's tag", async () => {
    stubApi({ ...base, ...member("fab", true), "GET /api/blocos/1/tags": { body: [TAG(8, "style", "funk", "bia")] } });
    renderApp();
    await open("Bloco A");
    await userEvent.click(await screen.findByRole("button", { name: "Marcar este bloco" }));
    expect(screen.getByRole("button", { name: "funk" })).toBeEnabled();
  });

  it("shows the server's message when a tag cannot be saved", async () => {
    stubApi({
      ...base, ...member("ana"),
      "GET /api/blocos/3/tags": { body: [] },
      "POST /api/blocos/3/tags": { status: 422, body: { detail: "Essa marcação não existe" } },
    });
    renderApp();
    await open("Bloco C");
    await userEvent.click(await screen.findByRole("button", { name: "Marcar este bloco" }));
    await userEvent.click(screen.getByRole("button", { name: "funk" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Essa marcação não existe");
  });
});

describe("admin: possible duplicate blocos", () => {
  const PAIR = { a: { id: 3, name: "Zona Norte", desfiles: 2, tags: 1 }, b: { id: 4, name: "Zona Norte ZN", desfiles: 1, tags: 0 } };
  const admin = {
    ...base, ...member("fab", true),
    "GET /api/admin/snapshots": { body: [] },
    "GET /api/admin/accounts": { body: [] },
    "GET /api/admin/duplicates": { body: [PAIR] },
  };
  beforeEach(() => {
    history.replaceState(null, "", "/admin");
    vi.stubGlobal("confirm", () => true);
  });

  it("lists pairs with what each has, and merges into the chosen one", async () => {
    const calls = stubApi({ ...admin, "POST /api/admin/blocos/merge": { status: 204 } });
    renderApp();
    expect(await screen.findByText(/2 desfiles, 1 marcações/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Manter “Zona Norte”" }));
    await waitFor(() => expect(calls.some((c) => c.key === "POST /api/admin/blocos/merge")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.key === "POST /api/admin/blocos/merge")!.init!.body as string)).toEqual({ keep_id: 3, drop_id: 4 });
  });

  it("merges nothing when the admin cancels the confirmation", async () => {
    vi.stubGlobal("confirm", () => false);
    const calls = stubApi({ ...admin, "POST /api/admin/blocos/merge": { status: 204 } });
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: "Manter “Zona Norte ZN”" }));
    expect(calls.some((c) => c.key === "POST /api/admin/blocos/merge")).toBe(false);
  });

  it("marks a pair as different blocos", async () => {
    const calls = stubApi({ ...admin, "POST /api/admin/duplicates/dismiss": { status: 204 } });
    renderApp();
    await userEvent.click(await screen.findByRole("button", { name: "São blocos diferentes" }));
    await waitFor(() => expect(calls.some((c) => c.key === "POST /api/admin/duplicates/dismiss")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.key === "POST /api/admin/duplicates/dismiss")!.init!.body as string)).toEqual({ first_id: 3, second_id: 4 });
  });

  it("still shows the rest of the page when the duplicates cannot load", async () => {
    stubApi({ ...admin, "GET /api/admin/duplicates": { status: 500 }, "GET /api/admin/accounts": { body: [{ username: "fab", is_admin: true, is_active: true, created_at: "2026-12-25T10:00:00Z" }] } });
    renderApp();
    expect(await screen.findByText(/fab · admin/)).toBeInTheDocument();
    expect(screen.getByText(/Parte da página não carregou/)).toBeInTheDocument();
  });
});
