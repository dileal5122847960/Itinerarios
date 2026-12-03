/*
 * Buscar destinos reales (gratis, sin clave):
 *  1) Open-Meteo Geocoding (ciudades y pueblos de GeoNames, muy rápido).
 *  2) Respaldo en el servidor: Nominatim (OpenStreetMap) para países, regiones, islas, parques…
 * Se usa en el navegador (sugerencias al escribir) y en el servidor (verificar antes de llamar a la IA).
 */
export type Place = { name: string; region: string; country: string; lat: number; lng: number; label: string };

export async function searchCities(q: string, lang = "es", count = 6, signal?: AbortSignal): Promise<Place[]> {
  const name = q.split(",")[0].trim();
  if (name.length < 2) return [];
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=${count}&language=${lang}&format=json`, { signal });
  const j = await r.json();
  type R = { name: string; admin1?: string; country?: string; country_code?: string; latitude: number; longitude: number };
  // Primero los que coinciden con lo escrito después de la coma («San Clemente, Buenos Aires») y
  // después los del país de quien busca (por el idioma del navegador, p. ej. es-AR → Argentina)
  const hint = q.split(",").slice(1).join(" ").trim().toLowerCase();
  const myCountry = typeof navigator !== "undefined" ? (navigator.language.split("-")[1] || "").toUpperCase() : "";
  const score = (x: R) => (hint && `${x.admin1 || ""} ${x.country || ""}`.toLowerCase().includes(hint) ? 2 : 0) + (myCountry && x.country_code === myCountry ? 1 : 0);
  const list: R[] = j?.results || [];
  return list.map((x, i) => ({ x, i, s: score(x) })).sort((a, b) => b.s - a.s || a.i - b.i).map(({ x }) => ({
    name: x.name, region: x.admin1 || "", country: x.country || "", lat: x.latitude, lng: x.longitude,
    label: [x.name, x.admin1 && x.admin1 !== x.name ? x.admin1 : "", x.country].filter(Boolean).join(", "),
  }));
}

/** Solo en el servidor (Nominatim pide identificarse y como máximo 1 consulta por segundo). */
export async function searchAnyPlace(q: string, lang = "es"): Promise<Place | null> {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&limit=1&accept-language=${lang}&addressdetails=1`, {
    headers: { "User-Agent": "Itinerarios/0.1 (+https://itinerarios-pied.vercel.app)" },
  });
  const j = await r.json();
  const x = j?.[0];
  if (!x) return null;
  const country = x.address?.country || "";
  const name = x.name || q;
  return { name, region: x.address?.state || "", country, lat: Number(x.lat), lng: Number(x.lon), label: [name, country && country !== name ? country : ""].filter(Boolean).join(", ") };
}

/**
 * ¿Existe este destino? Devuelve el lugar encontrado, null si no existe, o undefined si no se
 * pudo comprobar (servicios caídos): en ese caso se deja pasar para no bloquear al viajero.
 */
export async function verifyDestination(q: string, lang = "es"): Promise<Place | null | undefined> {
  let reached = false;
  try {
    const cities = await searchCities(q, lang, 5);
    reached = true;
    // Si escribió «Ciudad, País», preferir la del país indicado
    const hint = q.split(",").slice(1).join(",").trim().toLowerCase();
    const best = (hint && cities.find((c) => c.country.toLowerCase().includes(hint) || c.region.toLowerCase().includes(hint))) || cities[0];
    if (best) return best;
  } catch { /* probar el respaldo */ }
  try {
    const any = await searchAnyPlace(q, lang);
    reached = true;
    if (any) return any;
  } catch { /* sin respaldo */ }
  return reached ? null : undefined;
}
