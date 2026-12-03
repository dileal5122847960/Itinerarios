"use client";
/* Mapa del día con OpenStreetMap (gratis): paradas numeradas y el recorrido en orden. */
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, AttributionControl, TileLayer, Marker, Polyline, Tooltip, useMap } from "react-leaflet";
import { useEffect } from "react";

export type MapPoint = { n: number; lat: number; lng: number; label: string };

function Fit({ points, center }: { points: MapPoint[]; center: { lat: number; lng: number } | null }) {
  const map = useMap();
  useEffect(() => {
    // El mapa puede haberse creado antes de tener su tamaño final: recalcularlo antes de encuadrar
    const fit = () => {
      map.invalidateSize();
      if (!points.length) { if (center) map.setView([center.lat, center.lng], 12); return; }
      if (points.length === 1) map.setView([points[0].lat, points[0].lng], 15);
      else map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [36, 36], maxZoom: 16 });
    };
    fit();
    const t = setTimeout(fit, 250);
    return () => clearTimeout(t);
  }, [map, points, center]);
  return null;
}

const pin = (n: number) => L.divIcon({
  className: "",
  html: `<div style="width:28px;height:28px;border-radius:50%;background:#0d9488;color:#fff;display:grid;place-items:center;font:700 13px system-ui;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)">${n}</div>`,
  iconSize: [28, 28], iconAnchor: [14, 14],
});

export default function DayMap({ points, center }: { points: MapPoint[]; center: { lat: number; lng: number } | null }) {
  const start: [number, number] = points[0] ? [points[0].lat, points[0].lng] : center ? [center.lat, center.lng] : [0, 0];
  return (
    <MapContainer attributionControl={false} center={start} zoom={points.length ? 14 : center ? 12 : 2} scrollWheelZoom={false} className="h-64 w-full rounded-2xl sm:h-80">
      <AttributionControl prefix={false} />
      <TileLayer attribution="© OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {points.length > 1 && <Polyline positions={points.map((p) => [p.lat, p.lng])} pathOptions={{ color: "#0d9488", weight: 3, dashArray: "6 6" }} />}
      {points.map((p) => (
        <Marker key={p.n} position={[p.lat, p.lng]} icon={pin(p.n)}>
          <Tooltip direction="top" offset={[0, -12]}>{p.label}</Tooltip>
        </Marker>
      ))}
      <Fit points={points} center={center} />
    </MapContainer>
  );
}
