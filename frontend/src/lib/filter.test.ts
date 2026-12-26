import { describe, expect, it } from "vitest";
import type { Desfile } from "../types";
import { activeCount, filterDesfiles, NO_FILTERS, neighborhoodCounts, plain } from "./filter";

const d = (id: number, bloco: string, time: string, neighborhood: string): Desfile => ({
  id, bloco, date: "2026-02-14", time, address: "", neighborhood, lat: 0, lng: 0,
});

const ALL = [
  d(1, "Então, Brilha!", "05:00", "Centro"),
  d(2, "Bloco do Pirulito", "14:00", "Savassi"),
  d(3, "Tchanzinho Zona Norte", "14:30", "Pompéia"),
  d(4, "Sindicato do Sucesso", "18:00", "Savassi"),
];
const ids = (list: Desfile[]) => list.map((x) => x.id);

describe("filterDesfiles", () => {
  it("keeps everything without filters", () => {
    expect(ids(filterDesfiles(ALL, NO_FILTERS))).toEqual([1, 2, 3, 4]);
  });
  it("searches names ignoring accents and case", () => {
    expect(ids(filterDesfiles(ALL, { ...NO_FILTERS, q: "ENTAO" }))).toEqual([1]);
    expect(ids(filterDesfiles(ALL, { ...NO_FILTERS, q: " pirulito " }))).toEqual([2]);
    expect(ids(filterDesfiles(ALL, { ...NO_FILTERS, q: "bloco" }))).toEqual([2]);
  });
  it("filters by neighborhood", () => {
    expect(ids(filterDesfiles(ALL, { ...NO_FILTERS, neighborhood: "Savassi" }))).toEqual([2, 4]);
  });
  it("filters by start hour: from is inclusive, until is exclusive", () => {
    expect(ids(filterDesfiles(ALL, { ...NO_FILTERS, from: 14, until: 18 }))).toEqual([2, 3]);
    expect(ids(filterDesfiles(ALL, { ...NO_FILTERS, from: 18, until: 24 }))).toEqual([4]);
    expect(ids(filterDesfiles(ALL, { ...NO_FILTERS, until: 6 }))).toEqual([1]);
  });
  it("combines filters", () => {
    expect(ids(filterDesfiles(ALL, { q: "", neighborhood: "Savassi", from: 15, until: 24 }))).toEqual([4]);
  });
});

describe("activeCount", () => {
  it("counts each kind of filter once", () => {
    expect(activeCount(NO_FILTERS)).toBe(0);
    expect(activeCount({ q: "a", neighborhood: "Centro", from: 10, until: 24 })).toBe(3);
    expect(activeCount({ ...NO_FILTERS, from: 10, until: 12 })).toBe(1);
    expect(activeCount({ ...NO_FILTERS, q: "   " })).toBe(0);
  });
});

describe("neighborhoodCounts", () => {
  it("lists neighborhoods with the most blocos first", () => {
    expect(neighborhoodCounts(ALL)).toEqual([
      { name: "Savassi", count: 2 },
      { name: "Centro", count: 1 },
      { name: "Pompéia", count: 1 },
    ]);
  });
  it("ignores Desfiles without a neighborhood", () => {
    expect(neighborhoodCounts([d(9, "x", "10:00", "")])).toEqual([]);
  });
});

describe("plain", () => {
  it("removes accents and case", () => expect(plain("Pompéia ÁGUA")).toBe("pompeia agua"));
});
