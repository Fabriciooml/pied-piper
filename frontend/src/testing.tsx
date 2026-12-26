import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { vi } from "vitest";
import App from "./App";
import { AuthProvider } from "./hooks/useAuth";
import type { Desfile, Edition } from "./types";

export const desfile = (id: number, date: string, time: string, bloco: string): Desfile => ({
  id, bloco_id: id, bloco, date, time, address: "Rua A, 1", neighborhood: "Centro", lat: -19.9, lng: -43.9, styles: [], lgbt_friendly: false,
});

export const EDITION: Edition = { year: 2026, provisional: true, source: "PBH", updated_at: "2026-12-25T10:00:00Z", stale: false };

type Reply = { status?: number; body?: unknown };
export type Routes = Record<string, Reply | ((init?: RequestInit) => Reply)>;

/** Replaces fetch with fixed replies, keyed by "METHOD /path". Anything not listed is a 404. */
export function stubApi(routes: Routes) {
  const calls: { key: string; init?: RequestInit }[] = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${url}`;
    calls.push({ key, init });
    const entry = routes[key];
    const reply = typeof entry === "function" ? entry(init) : entry ?? { status: 404, body: {} };
    const status = reply.status ?? 200;
    return { ok: status < 400, status, json: async () => reply.body ?? {} };
  });
  return calls;
}

export function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </QueryClientProvider>,
  );
}
