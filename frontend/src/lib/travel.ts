/**
 * Walking estimates between stops. These are straight-line distances stretched by a detour factor,
 * not routes, so they are always shown as estimates.
 */
import type { RoteiroEntry } from "../types";

export const WALK_KMH = 4.5;
export const DETOUR_FACTOR = 1.3; // streets are longer than the straight line
export const TIGHT_MINUTES = 10; // arriving with less than this to spare is "em cima da hora"

export interface Point {
  lat: number;
  lng: number;
}

/** Straight-line distance in km (haversine). */
export function distanceKm(a: Point, b: Point): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export const walkMinutes = (km: number) => Math.max(1, Math.round(((km * DETOUR_FACTOR) / WALK_KMH) * 60));

export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

export const clock = (minutes: number) => {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** "450 m" under a kilometre (to the nearest 10 m), "1,2 km" above. */
export const formatDistance = (km: number) =>
  km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)} m` : `${km.toFixed(1).replace(".", ",")} km`;

export const formatWalk = (minutes: number) => {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
};

export type HopStatus = "ok" | "tight" | "late";

export interface Hop {
  km: number;
  walk: number; // minutes
  arriveAt: number; // minutes since midnight
  startsAt: number;
  status: HopStatus;
}

const located = (e: RoteiroEntry): e is RoteiroEntry & { date: string; time: string; lat: number; lng: number } =>
  e.date !== null && e.time !== null && e.lat !== null && e.lng !== null;

/** Can the group get from one stop to the next? Null when they are on different days or lack data. */
export function hopBetween(prev: RoteiroEntry, next: RoteiroEntry): Hop | null {
  if (!located(prev) || !located(next) || prev.date !== next.date) return null;
  const km = distanceKm(prev, next);
  const walk = walkMinutes(km);
  const arriveAt = toMinutes(prev.time) + prev.stay_minutes + walk;
  const startsAt = toMinutes(next.time);
  const slack = startsAt - arriveAt;
  return { km, walk, arriveAt, startsAt, status: slack < 0 ? "late" : slack < TIGHT_MINUTES ? "tight" : "ok" };
}

export function describeHop(hop: Hop): string {
  const base = `${formatDistance(hop.km)} · ~${formatWalk(hop.walk)} a pé`;
  if (hop.status === "late") return `Não dá tempo: chega por volta das ${clock(hop.arriveAt)} e o bloco começa às ${clock(hop.startsAt)}. ${base}`;
  if (hop.status === "tight") return `Em cima da hora: chega por volta das ${clock(hop.arriveAt)}, o bloco começa às ${clock(hop.startsAt)}. ${base}`;
  return base;
}

// Brazil has had no daylight saving time since 2019, so São Paulo is always UTC-3.
const startMs = (e: RoteiroEntry) => Date.parse(`${e.date}T${e.time}:00-03:00`);

/**
 * The stop to head for: the first one not yet done that has not started more than an hour ago.
 * When every pending stop is in the past, the first pending one.
 */
export function pickNextStop(entries: RoteiroEntry[], now: number): RoteiroEntry | null {
  const pending = entries.filter((e) => !e.done && e.date !== null && e.time !== null);
  return pending.find((e) => startMs(e) >= now - 60 * 60000) ?? pending[0] ?? null;
}

/** Minutes until the stop starts, negative once it has started. */
export const minutesUntil = (e: RoteiroEntry, now: number) => Math.round((startMs(e) - now) / 60000);
