/*
 * Alojamientos reales cerca de un punto, desde OpenStreetMap (gratis; la consulta la hace el servidor,
 * ver lodging-server.ts).
 * Trae hoteles, hostels, casas de huéspedes, departamentos y moteles con su nombre, categoría,
 * dirección y teléfono. No trae precios ni disponibilidad (para eso hará falta un proveedor
 * con convenio: este módulo es el único lugar a cambiar).
 */

export type LodgingKind = "hotel" | "hostel" | "guest_house" | "apartment" | "motel";
export type Lodging = {
  id: string; name: string; kind: LodgingKind; lat: number; lng: number; km: number;
  stars?: number; address?: string; phone?: string; wheelchair?: boolean; pets?: boolean; rooms?: number;
};

export const KIND_LABEL: Record<LodgingKind, { label: string; icon: string; color: string }> = {
  hotel: { label: "Hotel", icon: "🏨", color: "#2563eb" },
  hostel: { label: "Hostel", icon: "🛏️", color: "#f97316" },
  guest_house: { label: "Casa de huéspedes", icon: "🏡", color: "#16a34a" },
  apartment: { label: "Departamento", icon: "🏢", color: "#9333ea" },
  motel: { label: "Motel", icon: "🚗", color: "#64748b" },
};

const cache = new Map<string, Lodging[]>();

/** Pide los alojamientos al servidor de la página (él consulta OpenStreetMap). */
export async function searchLodging(lat: number, lng: number, radiusM: number, signal?: AbortSignal): Promise<Lodging[]> {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)},${radiusM}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const r = await fetch("/api/lodging", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lat, lng, radius: radiusM }), signal });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const { items } = (await r.json()) as { items: Lodging[] };
  cache.set(key, items);
  return items;
}
