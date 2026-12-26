import type { RoteiroEntry } from "../types";

export interface DayGroup {
  date: string | null; // null: Desfiles that left the programação
  entries: RoteiroEntry[];
}

/** Runs of entries that share a date, in the Roteiro's own order. */
export function groupEntries(entries: RoteiroEntry[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const entry of entries) {
    const last = groups[groups.length - 1];
    if (last && last.date === entry.date) last.entries.push(entry);
    else groups.push({ date: entry.date, entries: [entry] });
  }
  return groups;
}

/** The entry ids after moving one entry up or down inside its own day. Null when it cannot move. */
export function moveWithinDay(entries: RoteiroEntry[], entryId: number, direction: -1 | 1): number[] | null {
  const index = entries.findIndex((e) => e.id === entryId);
  const neighbour = entries[index + direction];
  if (index < 0 || !neighbour || neighbour.date !== entries[index].date) return null;
  const ids = entries.map((e) => e.id);
  [ids[index], ids[index + direction]] = [ids[index + direction], ids[index]];
  return ids;
}

const relative = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

/** "há 5 minutos" style text for a past ISO time. */
export function ago(iso: string, now = Date.now()): string {
  const minutes = Math.round((new Date(iso).getTime() - now) / 60000);
  if (Math.abs(minutes) < 1) return "agora";
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  return relative.format(Math.round(hours / 24), "day");
}
