/*
 * (Solo servidor) Alojamientos reales de OpenStreetMap cerca de un punto.
 *  1) Overpass API: prueba varios servidores públicos (si uno está saturado, el siguiente).
 *  2) Respaldo: Nominatim (busca «hotel», «hostel»… dentro del área).
 * Las respuestas se guardan 6 h en memoria para no repetir consultas.
 */
import { distanceKm } from "./geo";
import type { Lodging, LodgingKind } from "./lodging";

const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const UA = "Itinerarios/0.1 (+https://itinerarios-pied.vercel.app)";
const KINDS: LodgingKind[] = ["hotel", "hostel", "guest_house", "apartment", "motel"];
const TTL = 6 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; items: Lodging[] }>();

type El = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

function fromTags(id: string, t: Record<string, string>, la: number, lo: number, c: { lat: number; lng: number }): Lodging | null {
  if (!t.name || !KINDS.includes(t.tourism as LodgingKind)) return null;
  const street = [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" ");
  const stars = parseInt(t.stars || "", 10);
  return {
    id, name: t.name, kind: t.tourism as LodgingKind, lat: la, lng: lo, km: distanceKm(c, { lat: la, lng: lo }),
    stars: stars >= 1 && stars <= 5 ? stars : undefined,
    address: street || t["addr:full"] || undefined,
    phone: t.phone || t["contact:phone"] || undefined,
    wheelchair: t.wheelchair === "yes" ? true : undefined,
    pets: t.dog === "yes" || t.pets === "yes" ? true : undefined,
    rooms: parseInt(t.rooms || "", 10) || undefined,
  };
}

async function overpass(lat: number, lng: number, r: number): Promise<Lodging[]> {
  const q = `[out:json][timeout:20];nwr(around:${r},${lat},${lng})["tourism"~"^(hotel|hostel|guest_house|apartment|motel)$"]["name"];out center tags 300;`;
  let last: unknown;
  for (const url of OVERPASS) {
    try {
      const res = await fetch(url, {
        method: "POST", body: new URLSearchParams({ data: q }), headers: { "User-Agent": UA, Accept: "application/json" },
        signal: AbortSignal.timeout(12000), cache: "no-store",
      });
      if (!res.ok) { last = new Error(`${url} → ${res.status}`); continue; }
      const j = (await res.json()) as { elements?: El[] };
      const out: Lodging[] = [];
      for (const e of j.elements || []) {
        const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon;
        if (la == null || lo == null) continue;
        const l = fromTags(`${e.type}/${e.id}`, e.tags || {}, la, lo, { lat, lng });
        if (l) out.push(l);
      }
      return out;
    } catch (err) { last = err; }
  }
  throw last ?? new Error("overpass sin respuesta");
}

/** Respaldo: Nominatim dentro de un recuadro (una consulta por tipo, como pide su política: de a una). */
async function nominatim(lat: number, lng: number, r: number): Promise<Lodging[]> {
  const dLat = r / 111320, dLng = r / (111320 * Math.cos((lat * Math.PI) / 180));
  const box = [lng - dLng, lat + dLat, lng + dLng, lat - dLat].join(",");
  const out: Lodging[] = [];
  for (const word of ["hotel", "hostel", "guest house", "apartment"]) {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(word)}&format=jsonv2&limit=40&bounded=1&viewbox=${box}&extratags=1&addressdetails=1`, {
      headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000), cache: "no-store",
    });
    if (!res.ok) continue;
    const list = (await res.json()) as { osm_type: string; osm_id: number; lat: string; lon: string; name?: string; type?: string; category?: string; extratags?: Record<string, string>; address?: Record<string, string> }[];
    for (const x of list) {
      if (x.category !== "tourism") continue;
      const t = { ...(x.extratags || {}), name: x.name || "", tourism: x.type || "", "addr:street": x.address?.road || "", "addr:housenumber": x.address?.house_number || "" };
      const l = fromTags(`${x.osm_type}/${x.osm_id}`, t, Number(x.lat), Number(x.lon), { lat, lng });
      if (l) out.push(l);
    }
  }
  return out;
}

export async function lodgingNear(lat: number, lng: number, r: number): Promise<Lodging[]> {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)},${r}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.items;
  let items: Lodging[];
  try { items = await overpass(lat, lng, r); }
  catch (err) { console.error("lodging: overpass falló, uso Nominatim:", err); items = await nominatim(lat, lng, r); }
  // Sin repetidos (a veces está el edificio y el punto) y del más cercano al más lejano
  const seen = new Set<string>();
  items = items.sort((a, b) => a.km - b.km).filter((x) => { const k = x.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  cache.set(key, { at: Date.now(), items });
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  return items;
}
