import { describe, expect, it } from "vitest";
import type { RoteiroEntry } from "../types";
import { clock, describeHop, distanceKm, formatDistance, formatWalk, hopBetween, minutesUntil, pickNextStop, toMinutes, walkMinutes } from "./travel";

const entry = (id: number, time: string, lat: number, lng: number, extra: Partial<RoteiroEntry> = {}): RoteiroEntry => ({
  id, pbh_id: id, position: id, note: "", stay_minutes: 60, done: false, done_by: null, added_by: "x",
  bloco: `B${id}`, date: "2026-02-14", time, address: null, neighborhood: null, lat, lng, ...extra,
});

// About 1.1 km apart in Belo Horizonte (0.01 degree of latitude).
const A = { lat: -19.9, lng: -43.9 };
const B = { lat: -19.91, lng: -43.9 };

describe("distance and walking time", () => {
  it("measures the straight line", () => {
    expect(distanceKm(A, B)).toBeCloseTo(1.11, 1);
    expect(distanceKm(A, A)).toBe(0);
  });
  it("stretches it by the detour factor at 4.5 km/h", () => {
    expect(walkMinutes(1)).toBe(17); // 1 km * 1.3 / 4.5 km/h = 17.3 min
    expect(walkMinutes(0)).toBe(1); // never zero
  });
  it("formats distances and times for people", () => {
    expect(formatDistance(0.452)).toBe("450 m");
    expect(formatDistance(0.001)).toBe("10 m");
    expect(formatDistance(1.234)).toBe("1,2 km");
    expect(formatWalk(16)).toBe("16 min");
    expect(formatWalk(60)).toBe("1 h");
    expect(formatWalk(75)).toBe("1 h 15 min");
    expect(clock(870)).toBe("14:30");
    expect(clock(24 * 60 + 5)).toBe("00:05");
    expect(toMinutes("09:05")).toBe(545);
  });
});

describe("hopBetween", () => {
  const first = entry(1, "10:00", A.lat, A.lng); // stays 60 min, leaves 11:00
  it("is ok with room to spare", () => {
    const hop = hopBetween(first, entry(2, "13:00", B.lat, B.lng))!;
    expect(hop.status).toBe("ok");
    expect(hop.walk).toBe(19);
    expect(hop.arriveAt).toBe(toMinutes("11:19"));
  });
  it("is tight when less than 10 minutes remain", () => {
    expect(hopBetween(first, entry(2, "11:25", B.lat, B.lng))!.status).toBe("tight");
  });
  it("is late when the next one starts before arrival", () => {
    expect(hopBetween(first, entry(2, "11:10", B.lat, B.lng))!.status).toBe("late");
  });
  it("uses the stay time of the earlier stop", () => {
    const stays = entry(1, "10:00", A.lat, A.lng, { stay_minutes: 180 });
    expect(hopBetween(stays, entry(2, "13:00", B.lat, B.lng))!.status).toBe("late"); // leaves 13:00, then walks
  });
  it("gives nothing across days or without a location", () => {
    expect(hopBetween(first, entry(2, "13:00", B.lat, B.lng, { date: "2026-02-15" }))).toBeNull();
    expect(hopBetween(first, entry(2, "13:00", 0, 0, { lat: null, lng: null }))).toBeNull();
    expect(hopBetween(first, entry(2, "13:00", 0, 0, { date: null, time: null }))).toBeNull();
  });
  it("describes each case in words", () => {
    const ok = describeHop(hopBetween(first, entry(2, "13:00", B.lat, B.lng))!);
    expect(ok).toBe("1,1 km · ~19 min a pé");
    expect(describeHop(hopBetween(first, entry(2, "11:10", B.lat, B.lng))!)).toMatch(/^Não dá tempo: chega por volta das 11:19 e o bloco começa às 11:10/);
    expect(describeHop(hopBetween(first, entry(2, "11:25", B.lat, B.lng))!)).toMatch(/^Em cima da hora/);
  });
});

describe("pickNextStop", () => {
  const at = (iso: string) => Date.parse(iso);
  const list = [
    entry(1, "10:00", A.lat, A.lng, { done: true }),
    entry(2, "14:00", A.lat, A.lng),
    entry(3, "16:00", A.lat, A.lng),
  ];
  it("skips what is done", () => {
    expect(pickNextStop(list, at("2026-02-14T09:00:00-03:00"))!.id).toBe(2);
  });
  it("moves on once a stop started more than an hour ago", () => {
    expect(pickNextStop(list, at("2026-02-14T14:30:00-03:00"))!.id).toBe(2); // just started, still the one
    expect(pickNextStop(list, at("2026-02-14T15:30:00-03:00"))!.id).toBe(3);
  });
  it("falls back to the first pending stop when all are in the past", () => {
    expect(pickNextStop(list, at("2026-12-26T12:00:00-03:00"))!.id).toBe(2);
  });
  it("is null when nothing is pending", () => {
    expect(pickNextStop(list.map((e) => ({ ...e, done: true })), 0)).toBeNull();
    expect(pickNextStop([], 0)).toBeNull();
  });
  it("counts minutes until the start", () => {
    expect(minutesUntil(list[1], at("2026-02-14T13:35:00-03:00"))).toBe(25);
    expect(minutesUntil(list[1], at("2026-02-14T14:10:00-03:00"))).toBe(-10);
  });
});
