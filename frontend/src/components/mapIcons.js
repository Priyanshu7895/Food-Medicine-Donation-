import L from "leaflet";

// Coloured CSS pins (no image files, so nothing breaks when bundling).
export const pinIcon = (kind = "donation") =>
  L.divIcon({
    className: "map-pin-wrap",
    html: `<span class="map-pin map-pin-${kind}"></span>`,
    iconSize: [30, 38],
    iconAnchor: [15, 36],
    popupAnchor: [0, -32],
  });

export const youIcon = () =>
  L.divIcon({
    className: "map-pin-wrap",
    html: `<span class="map-you"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });

export const DEFAULT_CENTER = (import.meta.env.VITE_MAP_CENTER || "20.5937,78.9629")
  .split(",")
  .map((n) => Number(n.trim()));

export const TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TILE_ATTRIBUTION = "&copy; OpenStreetMap contributors";
