import type { Desfile } from "../types";

export interface DayCount {
  date: string;
  count: number;
}

/**
 * Every date that has Desfiles, in order, with how many. When `matching` is given, the
 * counts are of those Desfiles only, but every day stays listed (with 0 when none match).
 */
export function daysWithCounts(desfiles: Desfile[], matching: Desfile[] = desfiles): DayCount[] {
  const counts = new Map<string, number>();
  for (const d of desfiles) counts.set(d.date, 0);
  for (const d of matching) counts.set(d.date, (counts.get(d.date) ?? 0) + 1);
  return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count }));
}

/** The day to open on: today when it has Desfiles, otherwise the busiest day. */
export function pickInitialDay(days: DayCount[], today: string): string | null {
  if (days.length === 0) return null;
  if (days.some((d) => d.date === today)) return today;
  return days.reduce((best, d) => (d.count > best.count ? d : best)).date;
}

export interface HourGroup {
  hour: string; // "14h"
  desfiles: Desfile[];
}

/** Desfiles of one date grouped by start hour, in time order. */
export function groupByHour(desfiles: Desfile[], date: string): HourGroup[] {
  const groups = new Map<string, Desfile[]>();
  const sorted = desfiles
    .filter((d) => d.date === date)
    .sort((a, b) => a.time.localeCompare(b.time) || a.bloco.localeCompare(b.bloco));
  for (const d of sorted) {
    const hour = `${d.time.slice(0, 2)}h`;
    groups.set(hour, [...(groups.get(hour) ?? []), d]);
  }
  return [...groups.entries()].map(([hour, items]) => ({ hour, desfiles: items }));
}
