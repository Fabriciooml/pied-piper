import { describe, expect, it } from "vitest";
import type { Desfile } from "../types";
import { activeCount, filterDesfiles, NO_FILTERS, neighborhoodCounts, plain, tagFilterOn, untaggedBlocos } from "./filter";

const d = (id: number, bloco: string, time: string, neighborhood: string): Desfile => ({
  id, bloco_id: id, bloco, date: "2026-02-14", time, address: "", neighborhood, lat: 0, lng: 0, styles: [], lgbt_friendly: false,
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
    expect(ids(filterDesfiles(ALL, { ...NO_FILTERS, neighborhood: "Savassi", from: 15 }))).toEqual([4]);
  });
});

describe("activeCount", () => {
  it("counts each kind of filter once", () => {
    expect(activeCount(NO_FILTERS)).toBe(0);
    expect(activeCount({ ...NO_FILTERS, q: "a", neighborhood: "Centro", from: 10 })).toBe(3);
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

describe("tag filters", () => {
  const tagged = (id: number, styles: string[], lgbt = false): Desfile => ({ ...d(id, `B${id}`, "10:00", "Centro"), styles, lgbt_friendly: lgbt });
  const TAGGED = [tagged(1, ["samba"]), tagged(2, ["samba", "funk"]), tagged(3, ["rock"], true), tagged(4, []), tagged(5, [])];

  it("matches a Desfile that has any of the chosen styles", () => {
    expect(ids(filterDesfiles(TAGGED, { ...NO_FILTERS, styles: ["samba"] }))).toEqual([1, 2]);
    expect(ids(filterDesfiles(TAGGED, { ...NO_FILTERS, styles: ["funk", "rock"] }))).toEqual([2, 3]);
  });
  it("matches only blocos marked LGBT+ friendly", () => {
    expect(ids(filterDesfiles(TAGGED, { ...NO_FILTERS, lgbt: true }))).toEqual([3]);
  });
  it("combines a style with the LGBT+ flag", () => {
    expect(ids(filterDesfiles(TAGGED, { ...NO_FILTERS, styles: ["rock"], lgbt: true }))).toEqual([3]);
    expect(ids(filterDesfiles(TAGGED, { ...NO_FILTERS, styles: ["samba"], lgbt: true }))).toEqual([]);
  });
  it("counts as active filters, and never shows untagged blocos while a tag filter is on", () => {
    expect(activeCount({ ...NO_FILTERS, styles: ["samba", "funk"], lgbt: true })).toBe(2);
    expect(tagFilterOn(NO_FILTERS)).toBe(false);
    expect(tagFilterOn({ ...NO_FILTERS, lgbt: true })).toBe(true);
    expect(ids(filterDesfiles(TAGGED, { ...NO_FILTERS, styles: ["samba", "funk", "rock"] }))).not.toContain(4);
  });
  it("counts the different blocos that have no tag", () => {
    expect(untaggedBlocos(TAGGED)).toBe(2);
    expect(untaggedBlocos([tagged(1, []), { ...tagged(1, []), id: 9 }])).toBe(1); // two days of the same bloco
    expect(untaggedBlocos([tagged(1, [], true)])).toBe(0);
  });
});
