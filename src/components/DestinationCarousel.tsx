"use client";
/*
 * Carrusel de fotos de los destinos más turísticos del mundo (arriba, a todo lo ancho).
 * Las fotos salen de Wikipedia/Wikimedia (uso libre, sin clave): la foto principal del artículo,
 * pedida al tamaño justo. Se guardan en este navegador para no pedirlas cada vez.
 * Si una foto no carga, queda una tarjeta de color con el nombre (nunca un hueco).
 */
import { useEffect, useRef, useState } from "react";

type Dest = { q: string; city: string; country: string; tag: string; color: string };
// q: búsqueda (en inglés, como están catalogadas las fotos en Wikimedia Commons)
const DESTS: Dest[] = [
  { q: "Eiffel Tower Paris", city: "París", country: "Francia", tag: "La ciudad de la luz", color: "from-indigo-600 to-rose-500" },
  { q: "Machu Picchu", city: "Cusco", country: "Perú", tag: "La ciudadela inca entre las nubes", color: "from-emerald-600 to-teal-500" },
  { q: "Oia Santorini", city: "Santorini", country: "Grecia", tag: "Atardeceres sobre el Egeo", color: "from-sky-600 to-blue-500" },
  { q: "Iguazu Falls", city: "Puerto Iguazú", country: "Argentina", tag: "Una de las maravillas naturales del mundo", color: "from-green-600 to-emerald-500" },
  { q: "Colosseum Rome", city: "Roma", country: "Italia", tag: "Dos mil años de historia en cada calle", color: "from-amber-600 to-orange-500" },
  { q: "Perito Moreno Glacier", city: "El Calafate", country: "Argentina", tag: "Hielo milenario en la Patagonia", color: "from-cyan-600 to-sky-500" },
  { q: "Sagrada Familia Barcelona", city: "Barcelona", country: "España", tag: "Gaudí, playa y tapas", color: "from-orange-600 to-amber-500" },
  { q: "Kyoto temple", city: "Kioto", country: "Japón", tag: "Templos, jardines y tradición", color: "from-red-600 to-orange-500" },
  { q: "Rio de Janeiro Sugarloaf", city: "Río de Janeiro", country: "Brasil", tag: "Playas, samba y morros", color: "from-teal-600 to-lime-500" },
  { q: "Manhattan skyline", city: "Nueva York", country: "Estados Unidos", tag: "La ciudad que nunca duerme", color: "from-slate-700 to-indigo-500" },
  { q: "Taj Mahal", city: "Agra", country: "India", tag: "El monumento al amor", color: "from-fuchsia-600 to-pink-500" },
  { q: "Sydney Opera House", city: "Sídney", country: "Australia", tag: "Puerto, playas y surf", color: "from-blue-600 to-cyan-500" },
];
const CACHE_KEY = "dest-photos-v2";
type Photo = { url: string; credit: string } | null;

const strip = (html: string) => html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, 60);

/**
 * Busca una foto horizontal y de buena calidad en Wikimedia Commons: primero entre las
 * «Featured pictures», después entre las «Quality images». Devuelve la URL al ancho pedido
 * y el crédito (autor y licencia), que piden sus licencias.
 */
async function photoOf(q: string, width: number): Promise<Photo> {
  for (const cat of ["Featured_pictures_on_Wikimedia_Commons", "Quality_images"]) {
    const url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=15"
      + `&gsrsearch=${encodeURIComponent(`${q} filetype:bitmap incategory:${cat}`)}`
      + `&prop=imageinfo&iiprop=url|size|extmetadata&iiextmetadatafilter=Artist|LicenseShortName&iiurlwidth=${width}`;
    const r = await fetch(url);
    if (!r.ok) continue;
    const j = await r.json();
    const pages = Object.values(j?.query?.pages || {}) as { index?: number; imageinfo?: { width: number; height: number; thumburl?: string; url: string; extmetadata?: Record<string, { value: string }> }[] }[];
    pages.sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
    for (const p of pages) {
      const ii = p.imageinfo?.[0];
      if (!ii) continue;
      const ratio = ii.width / ii.height;
      if (ratio < 1.35 || ratio > 2.6 || ii.width < 1200) continue; // solo horizontales, sin panorámicas extremas
      const artist = strip(ii.extmetadata?.Artist?.value || "");
      const lic = ii.extmetadata?.LicenseShortName?.value || "";
      return { url: ii.thumburl || ii.url, credit: [artist, lic].filter(Boolean).join(" · ") };
    }
  }
  return null;
}

export default function DestinationCarousel({ onPick }: { onPick: (label: string) => void }) {
  const [photos, setPhotos] = useState<Record<string, Photo>>({});
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const x0 = useRef<number | null>(null);
  const n = DESTS.length;

  useEffect(() => {
    let saved: Record<string, Photo> = {};
    try { saved = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}"); } catch { /* nada */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhotos(saved);
    const width = window.innerWidth > 1100 ? 1920 : window.innerWidth > 700 ? 1280 : 960;
    let alive = true;
    (async () => {
      const out = { ...saved };
      for (const d of DESTS) {
        if (out[d.q] !== undefined) continue;
        try { out[d.q] = await photoOf(d.q, width); } catch { continue; } // sin conexión: se reintenta la próxima vez
        if (!alive) return;
        setPhotos({ ...out });
      }
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(out)); } catch { /* nada */ }
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 5500);
    return () => clearInterval(t);
  }, [paused, n]);

  const go = (k: number) => setI(((k % n) + n) % n);
  const d = DESTS[i];

  return (
    <section className="relative isolate left-1/2 h-[460px] w-[calc(100vw-1rem)] -translate-x-1/2 overflow-hidden rounded-[1.75rem] shadow-2xl shadow-black/40 sm:h-[560px] sm:w-[calc(100vw-2rem)] lg:h-[min(72vh,680px)]"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onPointerDown={(e) => { x0.current = e.clientX; }}
      onPointerUp={(e) => { if (x0.current == null) return; const dx = e.clientX - x0.current; x0.current = null; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1)); }}
      aria-roledescription="carrusel" aria-label="Destinos para inspirarte">
      {DESTS.map((x, k) => (
        <div key={x.q} aria-hidden={k !== i} className={`absolute inset-0 transition-opacity duration-1000 ${k === i ? "opacity-100" : "opacity-0"}`}>
          <div className={`absolute inset-0 bg-gradient-to-br ${x.color}`} />
          {photos[x.q] && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photos[x.q]!.url} alt={`${x.city}, ${x.country}`} loading={Math.abs(k - i) <= 1 ? "eager" : "lazy"}
              className={`absolute inset-0 h-full w-full object-cover object-center transition-transform duration-[7000ms] ease-out ${k === i ? "scale-105" : "scale-100"}`}
              onError={() => setPhotos((p) => ({ ...p, [x.q]: null }))} />
          )}
        </div>
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/40" />

      {/* Título de la página */}
      <div className="absolute inset-x-0 top-0 p-6 sm:p-10">
        <h1 className="max-w-3xl text-4xl font-black leading-[1.05] tracking-tight text-white drop-shadow-lg sm:text-6xl">
          Tu viaje, <span className="bg-gradient-to-r from-amber-200 via-orange-300 to-pink-300 bg-clip-text text-transparent">hecho a tu medida</span>
        </h1>
        <p className="mt-3 max-w-2xl text-base text-white/90 drop-shadow sm:text-lg">Contanos cómo viajás y te armamos un itinerario día por día, con horarios, mapa, clima y consejos locales.</p>
      </div>

      {/* Destino de la foto */}
      <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-6 sm:p-10">
        <div className="text-white">
          <p className="text-sm font-semibold uppercase tracking-widest text-white/80">{d.country}</p>
          <p className="text-3xl font-extrabold drop-shadow sm:text-4xl">{d.city}</p>
          <p className="text-white/90">{d.tag}</p>
        </div>
        <button type="button" onClick={() => onPick(`${d.city}, ${d.country}`)}
          className="rounded-2xl bg-white px-5 py-3 font-bold text-slate-900 shadow-xl transition hover:scale-105 active:scale-95">
          ✈️ Armar viaje a {d.city}
        </button>
      </div>

      {/* Controles */}
      <button type="button" aria-label="Anterior" onClick={() => go(i - 1)} className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/20 text-2xl text-white backdrop-blur hover:bg-white/35 sm:grid">‹</button>
      <button type="button" aria-label="Siguiente" onClick={() => go(i + 1)} className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/20 text-2xl text-white backdrop-blur hover:bg-white/35 sm:grid">›</button>
      <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
        {DESTS.map((x, k) => (
          <button key={x.q} type="button" aria-label={x.city} onClick={() => go(k)}
            className={`h-1.5 rounded-full transition-all ${k === i ? "w-6 bg-white" : "w-1.5 bg-white/50 hover:bg-white/80"}`} />
        ))}
      </div>
      <span className="absolute right-3 top-3 max-w-[60%] truncate rounded-full bg-black/35 px-2 py-0.5 text-[10px] text-white/85 backdrop-blur" title="Wikimedia Commons">
        📷 {photos[d.q]?.credit ? `${photos[d.q]!.credit} · ` : ""}Wikimedia Commons
      </span>
    </section>
  );
}
