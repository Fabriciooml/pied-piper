/** Google Maps link that opens navigation to a point (a Desfile's Concentração). */
export const directionsUrl = (point: { lat: number; lng: number }) =>
  `https://www.google.com/maps/dir/?api=1&destination=${point.lat},${point.lng}`;
