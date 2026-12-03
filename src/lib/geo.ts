/*
 * Ubicación y distancias (gratis, sin claves). Se hace en el navegador de cada viajero:
 *  • Destino: geocodificador de Open-Meteo (también da la zona horaria para el clima).
 *  • Lugares: Photon (OpenStreetMap), cerca del destino. Si un lugar no aparece, se marca
 *    como «sin verificar» (puede ser un nombre inventado o mal escrito por la IA).
 *  • Traslados: distancia en línea recta → estimación a pie / en transporte (sin servicios pagos).
 */
export type LatLng = { lat: number; lng: number };

const cache = new Map<string, Promise<LatLng | null | undefined>>();

export function geocodeDestination(name: string, lang = "es"): Promise<LatLng | null> {
  const key = "d:" + name.toLowerCase();
  if (!cache.has(key)) {
    const city = name.split(",")[0].trim();
    cache.set(key, fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=${lang}&format=json`)
      .then((r) => r.json())
      .then((j) => (j?.results?.[0] ? { lat: j.results[0].latitude, lng: j.results[0].longitude } : null))
      .catch(() => { cache.delete(key); return null; }));
  }
  return cache.get(key)! as Promise<LatLng | null>;
}

/**
 * Busca un lugar cerca del destino. Descarta resultados a más de 80 km (otro lugar con el mismo nombre).
 * Devuelve null si NO existe en el mapa y undefined si no se pudo consultar (sin conexión): así solo
 * se marca «sin verificar» lo que de verdad no se encontró.
 */
export function geocodePlace(query: string, near: LatLng | null): Promise<LatLng | null | undefined> {
  const key = "p:" + query.toLowerCase() + (near ? `@${near.lat.toFixed(2)},${near.lng.toFixed(2)}` : "");
  if (!cache.has(key)) {
    const bias = near ? `&lat=${near.lat}&lon=${near.lng}` : "";
    cache.set(key, fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=1${bias}`)
      .then((r) => r.json())
      .then((j) => {
        const c = j?.features?.[0]?.geometry?.coordinates;
        if (!c) return null;
        const p = { lat: c[1], lng: c[0] };
        return near && distanceKm(p, near) > 80 ? null : p;
      })
      .catch(() => { cache.delete(key); return undefined; }));
  }
  return cache.get(key)!;
}

export function distanceKm(a: LatLng, b: LatLng) {
  const R = 6371, toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** «8 min a pie» o «3,2 km · transporte» (calles reales: ~1,3× la línea recta; a pie ~4,5 km/h). */
export function travelLabel(km: number): { text: string; walk: boolean } {
  const street = km * 1.3;
  if (street < 1.6) return { text: `${Math.max(1, Math.round((street / 4.5) * 60))} min a pie`, walk: true };
  return { text: `${street.toFixed(1).replace(".", ",")} km · transporte (~${Math.round((street / 18) * 60) + 5} min)`, walk: false };
}

export const mapsSearchUrl = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

/** Ruta del día en Google Maps con todas las paradas (máx. 9 intermedias). */
export function mapsRouteUrl(queries: string[]) {
  if (queries.length < 2) return mapsSearchUrl(queries[0] || "");
  const [origin, ...rest] = queries;
  const destination = rest.pop()!;
  const waypoints = rest.slice(0, 9).join("|");
  return `https://www.google.com/maps/dir/?api=1&travelmode=walking&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}${waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : ""}`;
}
