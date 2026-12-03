"use client";
/* Mapa del día con OpenStreetMap (gratis): paradas numeradas y el recorrido en orden. */
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, AttributionControl, TileLayer, Marker, Polyline, Tooltip, useMap } from "react-leaflet";
import { useEffect } from "react";

export type MapPoint = { n: number; lat: number; lng: number; label: string };
/** Lugar elegido con «Ver en el mapa»: n = número de la actividad; sin n, una alternativa. */
export type MapFocus = { lat: number; lng: number; label: string; n?: number; at: number };

function Focus({ focus }: { focus: MapFocus | null }) {
  const map = useMap();
  useEffect(() => { if (focus) map.flyTo([focus.lat, focus.lng], 17, { duration: 0.6 }); }, [map, focus]);
  return null;
}

const ring = L.divIcon({
  className: "",
  html: `<div style="width:44px;height:44px;border-radius:50%;border:3px solid #ff6b4a;background:rgba(255,107,74,.18);box-shadow:0 0 0 6px rgba(255,107,74,.15)"></div>`,
  iconSize: [44, 44], iconAnchor: [22, 22],
});

function Fit({ points, center, focused }: { points: MapPoint[]; center: { lat: number; lng: number } | null; focused: boolean }) {
  const map = useMap();
  useEffect(() => {
    // El mapa puede haberse creado antes de tener su tamaño final: recalcularlo antes de encuadrar
    if (focused) return;
    const fit = () => {
      map.invalidateSize();
      if (!points.length) { if (center) map.setView([center.lat, center.lng], 12); return; }
      if (points.length === 1) map.setView([points[0].lat, points[0].lng], 15);
      else map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [36, 36], maxZoom: 16 });
    };
    fit();
    const t = setTimeout(fit, 250);
    return () => clearTimeout(t);
  }, [map, points, center, focused]);
  return null;
}

const pin = (n: number) => L.divIcon({
  className: "",
  html: `<div style="width:28px;height:28px;border-radius:50%;background:#ff6b4a;color:#fff;display:grid;place-items:center;font:700 13px system-ui;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)">${n}</div>`,
  iconSize: [28, 28], iconAnchor: [14, 14],
});

export default function DayMap({ points, center, focus = null }: { points: MapPoint[]; center: { lat: number; lng: number } | null; focus?: MapFocus | null }) {
  const start: [number, number] = points[0] ? [points[0].lat, points[0].lng] : center ? [center.lat, center.lng] : [0, 0];
  return (
    <MapContainer attributionControl={false} center={start} zoom={points.length ? 14 : center ? 12 : 2} scrollWheelZoom={false} className="h-64 w-full rounded-2xl sm:h-80">
      <AttributionControl prefix={false} />
      <TileLayer attribution="© OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {points.length > 1 && <Polyline positions={points.map((p) => [p.lat, p.lng])} pathOptions={{ color: "#13315c", weight: 3, dashArray: "6 6" }} />}
      {points.map((p) => (
        <Marker key={p.n} position={[p.lat, p.lng]} icon={pin(p.n)}>
          <Tooltip direction="top" offset={[0, -12]}>{p.label}</Tooltip>
        </Marker>
      ))}
      {focus && (
        <Marker key={focus.at} position={[focus.lat, focus.lng]} icon={ring} zIndexOffset={-100}>
          <Tooltip permanent direction="top" offset={[0, -22]}>{focus.n ? `${focus.n}. ` : "Alternativa: "}{focus.label}</Tooltip>
        </Marker>
      )}
      <Fit points={points} center={center} focused={!!focus} />
      <Focus focus={focus} />
    </MapContainer>
  );
}
