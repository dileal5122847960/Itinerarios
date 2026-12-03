/*
 * Alojamientos reales cerca de un punto, desde OpenStreetMap (Overpass API, gratis).
 * Trae hoteles, hostels, casas de huéspedes, departamentos y moteles con su nombre, categoría,
 * dirección y teléfono. No trae precios ni disponibilidad (para eso hará falta un proveedor
 * con convenio: este módulo es el único lugar a cambiar).
 */
import { distanceKm } from "./geo";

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

const SERVERS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
const cache = new Map<string, Lodging[]>();

type El = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

export async function searchLodging(lat: number, lng: number, radiusM: number, signal?: AbortSignal): Promise<Lodging[]> {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)},${radiusM}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const q = `[out:json][timeout:25];nwr(around:${radiusM},${lat},${lng})["tourism"~"^(hotel|hostel|guest_house|apartment|motel)$"]["name"];out center tags 250;`;
  let lastErr: unknown;
  for (const url of SERVERS) {
    try {
      const r = await fetch(url, { method: "POST", body: new URLSearchParams({ data: q }), signal });
      if (!r.ok) { lastErr = new Error(`HTTP ${r.status}`); continue; }
      const j = (await r.json()) as { elements?: El[] };
      const out: Lodging[] = [];
      for (const e of j.elements || []) {
        const t = e.tags || {};
        const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon;
        if (la == null || lo == null || !t.name) continue;
        const street = [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" ");
        const stars = parseInt(t.stars || "", 10);
        out.push({
          id: `${e.type}/${e.id}`, name: t.name, kind: t.tourism as LodgingKind, lat: la, lng: lo,
          km: distanceKm({ lat, lng }, { lat: la, lng: lo }),
          stars: stars >= 1 && stars <= 5 ? stars : undefined,
          address: street || t["addr:full"] || undefined,
          phone: t.phone || t["contact:phone"] || undefined,
          wheelchair: t.wheelchair === "yes" ? true : undefined,
          pets: t.dog === "yes" || t.pets === "yes" ? true : undefined,
          rooms: parseInt(t.rooms || "", 10) || undefined,
        });
      }
      // Sin repetidos (a veces está el edificio y el punto) y del más cercano al más lejano
      const seen = new Set<string>();
      const list = out.sort((a, b) => a.km - b.km).filter((x) => { const k = x.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
      cache.set(key, list);
      return list;
    } catch (err) {
      if ((err as Error).name === "AbortError") throw err;
      lastErr = err;
    }
  }
  throw lastErr ?? new Error("sin respuesta");
}
