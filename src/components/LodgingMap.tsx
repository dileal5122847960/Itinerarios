"use client";
/* Mapa de alojamientos: un punto de color por tipo; el elegido, grande. */
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, AttributionControl, TileLayer, Marker, Circle, Tooltip, useMap } from "react-leaflet";
import { useEffect } from "react";
import { KIND_LABEL, type Lodging } from "@/lib/lodging";

const dot = (color: string, big: boolean) => L.divIcon({
  className: "",
  html: `<div style="width:${big ? 22 : 14}px;height:${big ? 22 : 14}px;border-radius:50%;background:${color};border:${big ? 3 : 2}px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.45)"></div>`,
  iconSize: [big ? 22 : 14, big ? 22 : 14], iconAnchor: [big ? 11 : 7, big ? 11 : 7],
});

function View({ center, radiusM, selected, visible }: { center: { lat: number; lng: number }; radiusM: number; selected: Lodging | null; visible: boolean }) {
  const map = useMap();
  useEffect(() => {
    const go = () => { map.invalidateSize(); map.fitBounds(L.latLng(center.lat, center.lng).toBounds(radiusM * 2.1)); };
    go(); const t = setTimeout(go, 250); return () => clearTimeout(t);
  }, [map, center, radiusM, visible]); // también al mostrarse (en el celular empieza oculto)
  useEffect(() => { if (selected) map.setView([selected.lat, selected.lng], Math.max(map.getZoom(), 16)); }, [map, selected]);
  return null;
}

export default function LodgingMap({ center, radiusM, items, selected, onSelect, visible }: {
  visible: boolean; center: { lat: number; lng: number }; radiusM: number; items: Lodging[]; selected: Lodging | null; onSelect: (l: Lodging) => void;
}) {
  return (
    <MapContainer attributionControl={false} center={[center.lat, center.lng]} zoom={15} scrollWheelZoom className="h-full w-full">
      <AttributionControl prefix={false} />
      <TileLayer attribution="© OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Circle center={[center.lat, center.lng]} radius={radiusM} pathOptions={{ color: "#0d9488", weight: 1.5, fillOpacity: 0.05, dashArray: "5 5" }} />
      {items.map((l) => (
        <Marker key={l.id} position={[l.lat, l.lng]} icon={dot(KIND_LABEL[l.kind].color, selected?.id === l.id)}
          zIndexOffset={selected?.id === l.id ? 1000 : 0} eventHandlers={{ click: () => onSelect(l) }}>
          <Tooltip direction="top" offset={[0, -8]}>{KIND_LABEL[l.kind].icon} {l.name}</Tooltip>
        </Marker>
      ))}
      <View center={center} radiusM={radiusM} selected={selected} visible={visible} />
    </MapContainer>
  );
}
