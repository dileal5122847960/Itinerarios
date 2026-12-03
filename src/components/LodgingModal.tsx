"use client";
/*
 * Ventana de alojamiento (dentro de la página, sin ir a otros sitios): pestañas por barrio
 * recomendado y «Toda la ciudad», filtros por tipo, lista ordenada por cercanía y mapa.
 */
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Destination, Summary } from "@/lib/types";
import { geocodePlace, distanceKm } from "@/lib/geo";
import { searchLodging, KIND_LABEL, type Lodging, type LodgingKind } from "@/lib/lodging";

const LodgingMap = dynamic(() => import("./LodgingMap"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-slate-200 dark:bg-slate-700" /> });

type Area = { name: string; why?: string; lat?: number; lng?: number; radiusM: number };

export default function LodgingModal({ summary, place, start, onClose }: {
  summary: Summary; place: Destination | null; start: number; onClose: () => void;
}) {
  const city = summary.destination;
  const areas: Area[] = useMemo(() => [
    ...(summary.stay || []).map((z) => ({ name: z.zone, why: z.why, lat: z.lat, lng: z.lng, radiusM: 1200 })),
    { name: `Toda la ciudad`, lat: place?.lat, lng: place?.lng, radiusM: 4000 },
  ], [summary, place]);
  const [tab, setTab] = useState(Math.min(start, areas.length - 1));
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [items, setItems] = useState<Lodging[] | null>(null);
  const [err, setErr] = useState(false);
  const [retry, setRetry] = useState(0);
  const [kinds, setKinds] = useState<Set<LodgingKind>>(new Set());
  const [sel, setSel] = useState<Lodging | null>(null);
  const [showMap, setShowMap] = useState(false); // en el celular: lista o mapa
  const listRef = useRef<HTMLUListElement>(null);
  const area = areas[tab];
  const reset = () => { setItems(null); setErr(false); setSel(null); setKinds(new Set()); };

  // Cerrar con Escape y no desplazar la página de fondo
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [onClose]);

  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      let c: { lat: number; lng: number } | null = null;
      if (area.radiusM < 4000) {
        // «Km 8 (Playa Bonita)» → se prueba «Km 8 (Playa Bonita)», «Playa Bonita» y «Km 8»
        const town = city.split(",")[0];
        const names = [area.name, ...(area.name.match(/\(([^)]+)\)/)?.slice(1) || []), area.name.replace(/\s*\([^)]*\)/, "")]
          .map((x) => x.trim()).filter((x, i, arr) => x && arr.indexOf(x) === i);
        for (const n of names) {
          c = (await geocodePlace(`${n}, ${town}`, place).catch(() => null)) || null;
          if (c) break;
        }
        // La IA a veces da coordenadas imprecisas (en el agua, en otro barrio): solo si nada más sirvió y está cerca
        if (!c && area.lat != null && area.lng != null && (!place || distanceKm(place, { lat: area.lat, lng: area.lng }) < 40)) c = { lat: area.lat, lng: area.lng };
      }
      if (!c && place) c = { lat: place.lat, lng: place.lng };
      if (ac.signal.aborted) return;
      if (!c) { setErr(true); return; }
      setCenter(c);
      try { setItems(await searchLodging(c.lat, c.lng, area.radiusM, ac.signal)); }
      catch (e) { if ((e as Error).name !== "AbortError") setErr(true); }
    })();
    return () => ac.abort();
  }, [area, city, place, retry]);

  const counts = useMemo(() => {
    const m = new Map<LodgingKind, number>();
    for (const l of items || []) m.set(l.kind, (m.get(l.kind) || 0) + 1);
    return m;
  }, [items]);
  const shown = (items || []).filter((l) => !kinds.size || kinds.has(l.kind));

  const pick = (l: Lodging, fromMap = false) => {
    setSel(l);
    if (fromMap) { setShowMap(false); setTimeout(() => document.getElementById(`lod-${l.id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 50); }
  };
  const dist = (km: number) => km < 1 ? `${Math.round(km * 100) * 10} m` : `${km.toFixed(1)} km`;

  // Se dibuja directo en <body> para cubrir toda la pantalla (sin depender de los contenedores de la página)
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Alojamiento en ${city}`} className="fixed inset-0 z-[2000] flex h-dvh items-stretch justify-center bg-slate-950/70 backdrop-blur-sm sm:p-4" onClick={onClose}>
      <div className="flex h-full w-full max-w-6xl flex-col overflow-hidden bg-white shadow-2xl sm:rounded-3xl dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
        {/* Cabecera */}
        <div className="bg-[var(--head)] px-4 pb-3 pt-4 text-white sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-black sm:text-2xl">🏨 Alojamiento en {city.split(",")[0]}</h2>
              <p className="text-sm text-white/90">Hoteles, hostels, casas de huéspedes y departamentos cerca de cada zona.</p>
            </div>
            <button onClick={onClose} aria-label="Cerrar" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/20 text-lg font-bold hover:bg-white/30">✕</button>
          </div>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {areas.map((a, i) => (
              <button key={a.name + i} onClick={() => { if (i !== tab) { reset(); setTab(i); } }}
                className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-bold transition ${i === tab ? "bg-[var(--accent)] text-[var(--accent-ink)] shadow" : "bg-white/20 hover:bg-white/30"}`}>
                {i < areas.length - 1 ? "📍 " : "🌆 "}{a.name}
              </button>
            ))}
          </div>
        </div>

        {area.why && <p className="border-b border-slate-200 bg-slate-100 px-4 py-2 text-sm text-slate-700 sm:px-6 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">💡 {area.why}</p>}

        {/* Filtros */}
        {items && items.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 px-4 py-2 sm:px-6 dark:border-slate-700">
            {(Object.keys(KIND_LABEL) as LodgingKind[]).filter((k) => counts.get(k)).map((k) => {
              const on = kinds.has(k);
              return (
                <button key={k} onClick={() => setKinds((s) => { const n = new Set(s); if (on) n.delete(k); else n.add(k); return n; })}
                  className={`rounded-full px-3 py-1 text-xs font-bold ring-1 transition ${on ? "text-white ring-transparent" : "bg-white text-slate-700 ring-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600"}`}
                  style={on ? { background: KIND_LABEL[k].color } : undefined}>
                  <span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ background: on ? "#fff" : KIND_LABEL[k].color }} />
                  {KIND_LABEL[k].label} ({counts.get(k)})
                </button>
              );
            })}
            <button onClick={() => setShowMap((v) => !v)} className="ml-auto rounded-full bg-slate-800 px-3 py-1 text-xs font-bold text-white md:hidden">{showMap ? "☰ Lista" : "🗺️ Mapa"}</button>
          </div>
        )}

        {/* Lista + mapa */}
        <div className="relative flex min-h-0 flex-1">
          <div className={`min-h-0 flex-1 overflow-y-auto md:max-w-[46%] ${showMap ? "hidden md:block" : ""}`}>
            {!items && !err && <p className="p-6 text-center text-slate-500">Buscando alojamientos…</p>}
            {err && (
              <div className="p-6 text-center text-slate-600 dark:text-slate-300">
                <p>No se pudo consultar la lista de alojamientos.</p>
                <button onClick={() => { reset(); setRetry((n) => n + 1); }} className="mt-3 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--accent-ink)]">Reintentar</button>
              </div>
            )}
            {items && items.length === 0 && <p className="p-6 text-center text-slate-600 dark:text-slate-300">No hay alojamientos registrados en esta zona. Probá con «Toda la ciudad».</p>}
            {items && items.length > 0 && (
              <ul ref={listRef} className="divide-y divide-slate-100 dark:divide-slate-800">
                {shown.map((l) => {
                  const k = KIND_LABEL[l.kind];
                  return (
                    <li key={l.id} id={`lod-${l.id}`}>
                      <button onClick={() => pick(l)} className={`flex w-full gap-3 px-4 py-3 text-left transition sm:px-6 ${sel?.id === l.id ? "bg-[var(--accent)]/10" : "hover:bg-slate-50 dark:hover:bg-slate-800"}`}>
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg" style={{ background: k.color + "22" }}>{k.icon}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold text-slate-900 dark:text-white">{l.name}</span>
                          <span className="block text-xs font-semibold" style={{ color: k.color }}>
                            {k.label}{l.stars ? ` · ${"★".repeat(l.stars)}` : ""}{l.rooms ? ` · ${l.rooms} habitaciones` : ""}
                          </span>
                          {l.address && <span className="block truncate text-sm text-slate-600 dark:text-slate-300">{l.address}</span>}
                          <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                            📏 a {dist(l.km)} del centro de la zona{l.wheelchair ? " · ♿ accesible" : ""}{l.pets ? " · 🐕 admite mascotas" : ""}
                          </span>
                        </span>
                      </button>
                      {sel?.id === l.id && l.phone && (
                        <p className="bg-[var(--accent)]/10 px-4 pb-3 pl-[4.25rem] text-sm text-slate-700 sm:px-6 sm:pl-[4.75rem] dark:text-slate-200">
                          📞 Teléfono: <a className="font-semibold text-[var(--accent-text)] underline" href={`tel:${l.phone.split(";")[0].replace(/[^\d+]/g, "")}`}>{l.phone.split(";")[0]}</a>
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className={`min-h-0 flex-1 ${showMap ? "block" : "hidden md:block"}`}>
            {center && <LodgingMap visible={showMap} center={center} radiusM={area.radiusM} items={shown} selected={sel} onSelect={(l) => pick(l, true)} />}
          </div>
        </div>

        <p className="border-t border-slate-200 px-4 py-2 text-[11px] text-slate-500 sm:px-6 dark:border-slate-700 dark:text-slate-400">
          Datos de OpenStreetMap. Por ahora sin precios ni disponibilidad: consultalos directamente con el alojamiento.
        </p>
      </div>
    </div>,
    document.body,
  );
}
