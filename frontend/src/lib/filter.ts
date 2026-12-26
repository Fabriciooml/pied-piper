import type { Desfile } from "../types";

export interface Filters {
  q: string; // part of a bloco name
  neighborhood: string; // exact neighborhood name, "" for all
  from: number; // start hour, 0-23: shows Desfiles that start at or after from:00
  until: number; // end hour, 1-24: shows Desfiles that start before until:00
}

export const NO_FILTERS: Filters = { q: "", neighborhood: "", from: 0, until: 24 };

/** Lowercase without accents, so "então" matches "Entao". */
export const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export const hourOf = (time: string) => Number(time.slice(0, 2));

export function matches(d: Desfile, f: Filters): boolean {
  const hour = hourOf(d.time);
  return (
    hour >= f.from &&
    hour < f.until &&
    (!f.neighborhood || d.neighborhood === f.neighborhood) &&
    (!f.q.trim() || plain(d.bloco).includes(plain(f.q)))
  );
}

export const filterDesfiles = (desfiles: Desfile[], f: Filters) => desfiles.filter((d) => matches(d, f));

/** How many filters are set, for the badge on the Filtros button. */
export function activeCount(f: Filters): number {
  return (f.q.trim() ? 1 : 0) + (f.neighborhood ? 1 : 0) + (f.from !== NO_FILTERS.from || f.until !== NO_FILTERS.until ? 1 : 0);
}

export interface NeighborhoodCount {
  name: string;
  count: number;
}

/** Neighborhoods that have Desfiles in the given list, most blocos first. */
export function neighborhoodCounts(desfiles: Desfile[]): NeighborhoodCount[] {
  const counts = new Map<string, number>();
  for (const d of desfiles) if (d.neighborhood) counts.set(d.neighborhood, (counts.get(d.neighborhood) ?? 0) + 1);
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "pt-BR"));
}
