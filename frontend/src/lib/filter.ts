import type { Desfile } from "../types";

export interface Filters {
  q: string; // part of a bloco name
  neighborhood: string; // exact neighborhood name, "" for all
  from: number; // start hour, 0-23: shows Desfiles that start at or after from:00
  until: number; // end hour, 1-24: shows Desfiles that start before until:00
  styles: string[]; // user-added music styles; a Desfile matches when it has any of them
  lgbt: boolean; // only blocos users marked as LGBT+ friendly
}

export const NO_FILTERS: Filters = { q: "", neighborhood: "", from: 0, until: 24, styles: [], lgbt: false };

/** Lowercase without accents, so "então" matches "Entao". */
export const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export const hourOf = (time: string) => Number(time.slice(0, 2));

export function matches(d: Desfile, f: Filters): boolean {
  const hour = hourOf(d.time);
  return (
    hour >= f.from &&
    hour < f.until &&
    (!f.neighborhood || d.neighborhood === f.neighborhood) &&
    (!f.q.trim() || plain(d.bloco).includes(plain(f.q))) &&
    (f.styles.length === 0 || f.styles.some((style) => d.styles.includes(style))) &&
    (!f.lgbt || d.lgbt_friendly)
  );
}

export const filterDesfiles = (desfiles: Desfile[], f: Filters) => desfiles.filter((d) => matches(d, f));

/** How many filters are set, for the badge on the Filtros button. */
export function activeCount(f: Filters): number {
  return (
    (f.q.trim() ? 1 : 0) +
    (f.neighborhood ? 1 : 0) +
    (f.from !== NO_FILTERS.from || f.until !== NO_FILTERS.until ? 1 : 0) +
    (f.styles.length > 0 ? 1 : 0) +
    (f.lgbt ? 1 : 0)
  );
}

/** True when a tag filter is on, which only ever shows blocos that someone has tagged. */
export const tagFilterOn = (f: Filters) => f.styles.length > 0 || f.lgbt;

/** How many different blocos in the list have no tag at all, so a tag filter cannot show them. */
export function untaggedBlocos(desfiles: Desfile[]): number {
  return new Set(desfiles.filter((d) => d.styles.length === 0 && !d.lgbt_friendly).map((d) => d.bloco_id)).size;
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
