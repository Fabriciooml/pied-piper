import type { AccountRow, BlocoTag, Desfile, DuplicatePair, Edition, InviteCreated, Me, PullResult, Roteiro, RoteiroSummary, SnapshotRow } from "./types";

/** The login token lives in memory only. The long-lived refresh token is an httpOnly cookie. */
let accessToken: string | null = null;
export const hasAccessToken = () => accessToken !== null;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  return fetch(path, { ...init, headers });
}

async function parse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const detail = typeof body.detail === "string" ? body.detail : `Erro ${response.status}`;
    throw new ApiError(response.status, detail);
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

/** Gets a new login token from the refresh cookie. Returns false when there is no valid session. */
export async function refreshSession(): Promise<boolean> {
  const response = await fetch("/auth/refresh", { method: "POST" });
  if (!response.ok) {
    accessToken = null;
    return false;
  }
  accessToken = (await response.json()).access_token;
  return true;
}

/** A request that quietly renews the login token once if it has expired. */
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response = await send(path, init);
  if (response.status === 401 && accessToken && (await refreshSession())) {
    response = await send(path, init);
  }
  return parse<T>(response);
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

const send_ = <T>(method: string, path: string, body?: unknown) =>
  request<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  desfiles: () => request<Desfile[]>("/api/desfiles"),
  edition: () => request<Edition>("/api/edition"),
  me: () => request<Me>("/api/me"),

  // The backend's login field is called "email"; it holds the username.
  async login(username: string, password: string): Promise<void> {
    const body = await parse<{ access_token: string }>(
      await fetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: username, password }),
      }),
    );
    accessToken = body.access_token;
  },
  async logout(): Promise<void> {
    await fetch("/auth/logout", { method: "POST" });
    accessToken = null;
  },

  tags: {
    options: () => request<{ styles: string[] }>("/api/tag-options"),
    list: (blocoId: number) => request<BlocoTag[]>(`/api/blocos/${blocoId}/tags`),
    add: (blocoId: number, kind: "style" | "lgbt", value: string) =>
      post<BlocoTag[]>(`/api/blocos/${blocoId}/tags`, { kind, value }),
    remove: (blocoId: number, tagId: number) => send_<void>("DELETE", `/api/blocos/${blocoId}/tags/${tagId}`),
  },

  roteiros: {
    list: () => request<RoteiroSummary[]>("/api/roteiros"),
    get: (id: string) => request<Roteiro>(`/api/roteiros/${id}`),
    create: (title: string) => post<Roteiro>("/api/roteiros", { title }),
    rename: (id: string, title: string) => send_<void>("PATCH", `/api/roteiros/${id}`, { title }),
    remove: (id: string) => send_<void>("DELETE", `/api/roteiros/${id}`),
    addEntry: (id: string, pbhId: number) => post<Roteiro>(`/api/roteiros/${id}/entries`, { pbh_id: pbhId }),
    changeEntry: (id: string, entryId: number, change: { note?: string; done?: boolean; stay_minutes?: number }) =>
      send_<void>("PATCH", `/api/roteiros/${id}/entries/${entryId}`, change),
    removeEntry: (id: string, entryId: number) => send_<void>("DELETE", `/api/roteiros/${id}/entries/${entryId}`),
    reorder: (id: string, entryIds: number[]) => send_<void>("PUT", `/api/roteiros/${id}/order`, { entry_ids: entryIds }),
  },

  invite: {
    check: (token: string) => request<{ valid: boolean }>(`/api/invites/${encodeURIComponent(token)}`),
    accept: (token: string, username: string, password: string) =>
      post<Me>(`/api/invites/${encodeURIComponent(token)}/accept`, { username, password }),
  },

  admin: {
    createInvite: () => post<InviteCreated>("/api/admin/invites"),
    accounts: () => request<AccountRow[]>("/api/admin/accounts"),
    snapshots: () => request<SnapshotRow[]>("/api/admin/snapshots"),
    pull: () => post<PullResult>("/api/admin/pull"),
    duplicates: () => request<DuplicatePair[]>("/api/admin/duplicates"),
    merge: (keepId: number, dropId: number) => post<void>("/api/admin/blocos/merge", { keep_id: keepId, drop_id: dropId }),
    notDuplicate: (firstId: number, secondId: number) =>
      post<void>("/api/admin/duplicates/dismiss", { first_id: firstId, second_id: secondId }),
  },
};
