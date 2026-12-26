import { describe, expect, it } from "vitest";
import type { RoteiroEntry } from "../types";
import { ago, groupEntries, moveWithinDay } from "./roteiro";

const entry = (id: number, date: string | null): RoteiroEntry => ({
  id, pbh_id: id, position: id, note: "", stay_minutes: 60, done: false, done_by: null, added_by: "x",
  bloco: `B${id}`, date, time: "10:00", address: null, neighborhood: null, lat: null, lng: null,
});

describe("groupEntries", () => {
  it("makes a group for each run of the same date, keeping the order", () => {
    const groups = groupEntries([entry(1, "2026-02-14"), entry(2, "2026-02-14"), entry(3, "2026-02-15"), entry(4, null)]);
    expect(groups.map((g) => [g.date, g.entries.map((e) => e.id)])).toEqual([
      ["2026-02-14", [1, 2]],
      ["2026-02-15", [3]],
      [null, [4]],
    ]);
  });
});

describe("moveWithinDay", () => {
  const entries = [entry(1, "2026-02-14"), entry(2, "2026-02-14"), entry(3, "2026-02-15")];
  it("swaps with the neighbour of the same day", () => {
    expect(moveWithinDay(entries, 2, -1)).toEqual([2, 1, 3]);
    expect(moveWithinDay(entries, 1, 1)).toEqual([2, 1, 3]);
  });
  it("does not move past the edge of a day", () => {
    expect(moveWithinDay(entries, 1, -1)).toBeNull();
    expect(moveWithinDay(entries, 2, 1)).toBeNull();
    expect(moveWithinDay(entries, 3, -1)).toBeNull();
  });
});

describe("ago", () => {
  const now = new Date("2026-02-14T12:00:00Z").getTime();
  it("speaks in minutes, hours and days", () => {
    expect(ago("2026-02-14T11:57:00Z", now)).toBe("há 3 minutos");
    expect(ago("2026-02-14T09:00:00Z", now)).toBe("há 3 horas");
    expect(ago("2026-02-12T12:00:00Z", now)).toBe("anteontem");
    expect(ago("2026-02-14T12:00:20Z", now)).toBe("agora");
  });
});
