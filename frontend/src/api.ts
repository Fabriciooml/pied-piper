import type { Desfile, Edition } from "./types";

async function get<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Falha ao carregar ${path} (${response.status})`);
  return response.json() as Promise<T>;
}

export const api = {
  desfiles: () => get<Desfile[]>("/api/desfiles"),
  edition: () => get<Edition>("/api/edition"),
};
