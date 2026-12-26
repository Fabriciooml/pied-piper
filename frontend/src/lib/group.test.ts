import { describe, expect, it } from "vitest";
import type { Desfile } from "../types";
import { daysWithCounts, groupByHour, pickInitialDay } from "./group";

const make = (id: number, date: string, time: string, bloco = `Bloco ${id}`): Desfile => ({
  id, bloco_id: id, bloco, date, time, address: "", neighborhood: "", lat: 0, lng: 0, styles: [], lgbt_friendly: false,
});

describe("daysWithCounts", () => {
  it("counts Desfiles per date, in date order", () => {
    const result = daysWithCounts([make(1, "2026-02-15", "10:00"), make(2, "2026-02-14", "10:00"), make(3, "2026-02-15", "11:00")]);
    expect(result).toEqual([{ date: "2026-02-14", count: 1 }, { date: "2026-02-15", count: 2 }]);
  });
});

describe("pickInitialDay", () => {
  const days = [{ date: "2026-02-14", count: 59 }, { date: "2026-02-15", count: 71 }];
  it("prefers today when it has Desfiles", () => {
    expect(pickInitialDay(days, "2026-02-14")).toBe("2026-02-14");
  });
  it("falls back to the busiest day", () => {
    expect(pickInitialDay(days, "2026-12-25")).toBe("2026-02-15");
  });
  it("returns null without data", () => {
    expect(pickInitialDay([], "2026-02-14")).toBeNull();
  });
});

describe("groupByHour", () => {
  it("groups one date by hour and sorts by time then name", () => {
    const groups = groupByHour(
      [make(1, "2026-02-14", "14:30", "B"), make(2, "2026-02-14", "14:00", "Z"), make(3, "2026-02-14", "14:00", "A"), make(4, "2026-02-15", "14:00")],
      "2026-02-14",
    );
    expect(groups.map((g) => g.hour)).toEqual(["14h"]);
    expect(groups[0].desfiles.map((d) => d.id)).toEqual([3, 2, 1]);
  });
});
