import type { Desfile } from "../types";

/** Google Maps link that opens navigation to a Desfile's Concentração. */
export const directionsUrl = (d: Desfile) =>
  `https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}`;
