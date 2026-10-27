import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { pinIcon, DEFAULT_CENTER, TILE_URL, TILE_ATTRIBUTION } from "./mapIcons.js";

// Lets a donor drop a pin for the pickup area: click the map, drag the pin, or use GPS.
// value: { lat, lng } | null      onChange: (value | null) => void
export default function LocationPicker({ value, onChange }) {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState("");

  onChangeRef.current = onChange;

  // create the map once
  useEffect(() => {
    const map = L.map(elRef.current, { scrollWheelZoom: false }).setView(
      value ? [value.lat, value.lng] : DEFAULT_CENTER,
      value ? 15 : 4
    );
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION }).addTo(map);
    map.on("click", (e) => onChangeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
    mapRef.current = map;
    const t = setTimeout(() => map.invalidateSize(), 150);

    return () => {
      clearTimeout(t);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // keep the pin in sync with `value`
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (value) {
      if (!markerRef.current) {
        const marker = L.marker([value.lat, value.lng], { icon: pinIcon("donation"), draggable: true }).addTo(map);
        marker.on("dragend", (e) => {
          const p = e.target.getLatLng();
          onChangeRef.current({ lat: p.lat, lng: p.lng });
        });
        markerRef.current = marker;
      } else {
        markerRef.current.setLatLng([value.lat, value.lng]);
      }
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [value?.lat, value?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const locate = () => {
    if (!navigator.geolocation) {
      setGeoError("Your browser doesn't support location access. Click the map to place a pin instead.");
      return;
    }
    setLocating(true);
    setGeoError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        mapRef.current?.setView([p.lat, p.lng], 16);
        onChange(p);
        setLocating(false);
      },
      () => {
        setGeoError("Couldn't get your location. Allow location access, or click the map to place a pin.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
        <button type="button" className="btn btn-sm btn-outline-glow" onClick={locate} disabled={locating}>
          {locating ? "Finding you..." : "Use my current location"}
        </button>
        {value && (
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onChange(null)}>
            Remove pin
          </button>
        )}
        <span className="small text-muted">
          {value ? `Pin set (${value.lat.toFixed(4)}, ${value.lng.toFixed(4)})` : "Click the map to drop a pin"}
        </span>
      </div>
      {geoError && <div className="alert alert-danger py-2 small">{geoError}</div>}
      <div ref={elRef} className="map-box" />
    </div>
  );
}
