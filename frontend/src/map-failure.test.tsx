import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { desfile, EDITION, renderApp, stubApi } from "./testing";

// A browser without WebGL2: MapLibre throws when the map is created.
vi.mock("maplibre-gl", () => ({
  Map: class {
    constructor() {
      throw new Error("WebGL2 is required to display this map.");
    }
  },
  Marker: class {},
  LngLatBounds: class {},
  setWorkerUrl: () => {},
}));
vi.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?url", () => ({ default: "worker.js" }));
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));

beforeEach(() => {
  history.replaceState(null, "", "/?day=2026-02-14");
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("when the map cannot start", () => {
  it("keeps the list working and explains the map is unavailable", async () => {
    stubApi({
      "POST /auth/refresh": { status: 401 },
      "GET /api/desfiles": { body: [desfile(1, "2026-02-14", "10:00", "Bloco da Manhã")] },
      "GET /api/edition": { body: EDITION },
    });
    renderApp();
    expect(await screen.findByText("Bloco da Manhã")).toBeInTheDocument();
    expect(screen.getByText(/O mapa não pôde ser mostrado/)).toBeInTheDocument();
  });
});
