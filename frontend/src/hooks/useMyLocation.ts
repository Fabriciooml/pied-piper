import { useCallback, useState } from "react";
import type { Point } from "../lib/travel";

export type LocationState =
  | { status: "idle" }
  | { status: "asking" }
  | { status: "ok"; point: Point }
  | { status: "denied" }
  | { status: "unavailable" };

/** The user's position, asked for only when a button is pressed (never on page load). */
export function useMyLocation(): [LocationState, () => void] {
  const [state, setState] = useState<LocationState>({ status: "idle" });

  const ask = useCallback(() => {
    if (!navigator.geolocation) return setState({ status: "unavailable" });
    setState({ status: "asking" });
    navigator.geolocation.getCurrentPosition(
      (p) => setState({ status: "ok", point: { lat: p.coords.latitude, lng: p.coords.longitude } }),
      (e) => setState({ status: e.code === e.PERMISSION_DENIED ? "denied" : "unavailable" }),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
    );
  }, []);

  return [state, ask];
}
