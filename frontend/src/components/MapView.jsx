import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { pinIcon, youIcon, DEFAULT_CENTER, TILE_URL, TILE_ATTRIBUTION } from "./mapIcons.js";
import { getExpiry } from "../utils/expiry.js";

// Builds the popup with DOM nodes (textContent) so donor-entered text can never inject HTML.
function buildPopup(d, canRequest, onRequest) {
  const root = document.createElement("div");
  root.className = "map-popup";

  const title = document.createElement("strong");
  title.textContent = d.title;
  root.appendChild(title);

  const meta = document.createElement("div");
  meta.className = "small text-muted";
  const parts = [d.category, d.quantity];
  if (d.city) parts.push(d.city);
  if (d.distanceKm !== undefined) parts.push(`${d.distanceKm} km away`);
  meta.textContent = parts.join(", ");
  root.appendChild(meta);

  const exp = getExpiry(d.expiryDate);
  if (exp.label) {
    const e = document.createElement("div");
    e.className = `small map-popup-${exp.state}`;
    e.textContent = exp.label;
    root.appendChild(e);
  }

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn btn-sm btn-brand mt-2";
  btn.textContent = canRequest ? "Request this" : "Verification needed";
  btn.disabled = !canRequest;
  btn.addEventListener("click", () => onRequest(d));
  root.appendChild(btn);

  return root;
}

// Read-only map of donations (only those that have a pin).
export default function MapView({ donations, userLocation, canRequest, onRequest }) {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const onRequestRef = useRef(onRequest);
  onRequestRef.current = onRequest;

  useEffect(() => {
    const map = L.map(elRef.current, { scrollWheelZoom: false }).setView(DEFAULT_CENTER, 4);
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const t = setTimeout(() => map.invalidateSize(), 150);
    return () => {
      clearTimeout(t);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    const points = [];
    donations.forEach((d) => {
      if (!d.location || !d.location.coordinates) return;
      const [lng, lat] = d.location.coordinates;
      points.push([lat, lng]);
      L.marker([lat, lng], { icon: pinIcon(d.category) })
        .bindPopup(buildPopup(d, canRequest, (x) => onRequestRef.current(x)))
        .addTo(layer);
    });

    if (userLocation) {
      points.push([userLocation.lat, userLocation.lng]);
      L.marker([userLocation.lat, userLocation.lng], { icon: youIcon(), interactive: false }).addTo(layer);
    }

    if (points.length) {
      map.fitBounds(L.latLngBounds(points).pad(0.25), { maxZoom: 15 });
    }
  }, [donations, userLocation, canRequest]);

  return (
    <div>
      <div ref={elRef} className="map-box map-box-lg" />
      <div className="map-legend small text-muted mt-2">
        <span><span className="legend-dot" style={{ background: "#16a34a" }} /> Food</span>
        <span><span className="legend-dot" style={{ background: "#ea580c" }} /> Medicine</span>
        {userLocation && <span><span className="legend-dot" style={{ background: "#2563eb" }} /> You</span>}
      </div>
    </div>
  );
}
