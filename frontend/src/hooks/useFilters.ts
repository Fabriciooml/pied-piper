import { useCallback, useState } from "react";
import { type Filters, NO_FILTERS } from "../lib/filter";

const KEYS = { q: "q", neighborhood: "bairro", from: "de", until: "ate", styles: "estilo", lgbt: "lgbt" } as const;

function fromUrl(): Filters {
  const p = new URLSearchParams(location.search);
  const hour = (key: string, fallback: number, min: number, max: number) => {
    const n = Number(p.get(key));
    return p.get(key) !== null && Number.isInteger(n) && n >= min && n <= max ? n : fallback;
  };
  return {
    q: p.get(KEYS.q) ?? "",
    neighborhood: p.get(KEYS.neighborhood) ?? "",
    from: hour(KEYS.from, NO_FILTERS.from, 0, 23),
    until: hour(KEYS.until, NO_FILTERS.until, 1, 24),
    styles: (p.get(KEYS.styles) ?? "").split(",").filter(Boolean),
    lgbt: p.get(KEYS.lgbt) === "1",
  };
}

/** The Desfile filters, kept in the URL (?q=…&bairro=…&de=14&ate=18) so a view can be shared. */
export function useFilters(): [Filters, (change: Partial<Filters>) => void, () => void] {
  const [filters, setFilters] = useState<Filters>(fromUrl);

  const write = useCallback((next: Filters) => {
    const url = new URL(location.href);
    for (const [field, key] of Object.entries(KEYS) as [keyof Filters, string][]) {
      const value = next[field];
      const text = Array.isArray(value) ? value.join(",") : typeof value === "boolean" ? (value ? "1" : "") : String(value);
      if (text === "" || value === NO_FILTERS[field]) url.searchParams.delete(key);
      else url.searchParams.set(key, text);
    }
    history.replaceState(null, "", url);
    setFilters(next);
  }, []);

  const change = useCallback((part: Partial<Filters>) => write({ ...filters, ...part }), [filters, write]);
  const clear = useCallback(() => write(NO_FILTERS), [write]);
  return [filters, change, clear];
}
