import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { useEffect, useRef } from "react";
import { config } from "../config";
import { mapStyles } from "../theme/mapStyles";
import type { ThemeId } from "../theme/themes";
import type { Desfile } from "../types";
import styles from "./MapView.module.css";

interface Props {
  desfiles: Desfile[];
  selectedId: number | null;
  theme: ThemeId;
  onSelect: (id: number) => void;
}

// Vite bundles the worker as its own file; MapLibre must be told where it is.
maplibregl.setWorkerUrl(workerUrl);

const lngLat = (d: Desfile): [number, number] => [d.lng, d.lat];

export function MapView({ desfiles, selectedId, theme, onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);

  // Create the map once.
  useEffect(() => {
    if (!container.current) return;
    map.current = new maplibregl.Map({
      container: container.current,
      style: mapStyles[theme],
      center: [config.defaultCenter.lng, config.defaultCenter.lat],
      zoom: config.defaultZoom,
      attributionControl: { compact: true },
    });
    map.current.on("error", (e) => console.error("Mapa:", e.error?.message));
    return () => {
      map.current?.remove();
      map.current = null;
    };
    // The theme is applied by the effect below; creating the map must not depend on it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    map.current?.setStyle(mapStyles[theme]);
  }, [theme]);

  // Redraw the pins whenever the shown Desfiles or the selection change.
  useEffect(() => {
    const current = map.current;
    if (!current) return;
    markers.current.forEach((m) => m.remove());
    markers.current = desfiles.map((d) => {
      const pin = document.createElement("button");
      pin.className = `${styles.pin} ${d.id === selectedId ? styles.selected : ""}`;
      pin.title = `${d.time} ${d.bloco}`;
      pin.setAttribute("aria-label", `${d.time} ${d.bloco}`);
      pin.addEventListener("click", () => onSelect(d.id));
      return new maplibregl.Marker({ element: pin }).setLngLat(lngLat(d)).addTo(current);
    });

    const selected = desfiles.find((d) => d.id === selectedId);
    if (selected) {
      current.easeTo({ center: lngLat(selected), zoom: Math.max(current.getZoom(), 15) });
    } else if (desfiles.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      desfiles.forEach((d) => bounds.extend(lngLat(d)));
      current.fitBounds(bounds, { padding: 40, maxZoom: 15, duration: 0 });
    }
  }, [desfiles, selectedId, onSelect]);

  return (
    <div className={styles.wrap}>
      <div ref={container} className={styles.map} />
    </div>
  );
}
