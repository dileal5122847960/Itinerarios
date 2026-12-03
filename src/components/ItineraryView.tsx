"use client";
/* Pantallas 2 y 3: el itinerario va apareciendo día por día; pestañas, mapa, clima, compartir. */
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { Activity, Day, Destination, Summary } from "@/lib/types";
import { geocodeDestination, geocodePlace, distanceKm, travelLabel, type LatLng } from "@/lib/geo";
import { forecast, typicalWeather, describe, type DayWeather } from "@/lib/weather";
import { itineraryText, kindIcon } from "@/lib/share";
import { LOADING_MESSAGES } from "./labels";
import StaySection from "./StaySection";
import type { MapFocus } from "./DayMap";
import LodgingModal from "./LodgingModal";

const DayMap = dynamic(() => import("./DayMap"), { ssr: false, loading: () => <div className="h-64 w-full animate-pulse rounded-2xl bg-slate-200 sm:h-80 dark:bg-slate-700" /> });

type Props = {
  summary: Summary | null; days: Day[]; place: Destination | null; loading: boolean; totalDays: number; startDate?: string;
  onNew: () => void; onEdit: () => void; onChange: (days: Day[]) => void;
};

function dateOf(startDate: string | undefined, n: number) {
  if (!startDate) return null;
  const d = new Date(startDate + "T12:00:00"); d.setDate(d.getDate() + n - 1);
  return d.toISOString().slice(0, 10);
}
// Color por tipo de actividad
const fmtDate = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" });

export default function ItineraryView({ summary, days, place, loading, totalDays, startDate, onNew, onEdit, onChange }: Props) {
  const [tab, setTab] = useState(1);
  const [lodging, setLodging] = useState<number | null>(null); // ventana de alojamiento (índice de zona)
  const [center, setCenter] = useState<LatLng | null>(null);
  const [focus, setFocus] = useState<(MapFocus & { day: number }) | null>(null); // lugar marcado en el mapa
  const [notFound, setNotFound] = useState<string | null>(null);
  const [coords, setCoords] = useState<Record<string, LatLng | null>>({});
  const [approx, setApprox] = useState<Record<string, boolean>>({}); // ubicados con las coordenadas de la IA
  const [altOpen, setAltOpen] = useState<string | null>(null);
  const [weather, setWeather] = useState<Map<string, DayWeather>>(new Map());
  const [msg, setMsg] = useState(0);
  const [copied, setCopied] = useState(false);

  // Mensajes mientras llega el primer día
  useEffect(() => { if (!loading) return; const t = setInterval(() => setMsg((m) => (m + 1) % LOADING_MESSAGES.length), 2200); return () => clearInterval(t); }, [loading]);
  // Destino → centro del mapa y clima (pronóstico si faltan ≤16 días; si no, clima típico de esa fecha)
  useEffect(() => {
    const go = (c: LatLng | null) => {
      setCenter(c);
      if (!c || !startDate) return;
      forecast(c, startDate, totalDays).then((f) => (f.size ? f : typicalWeather(c, startDate, totalDays))).then(setWeather);
    };
    if (place) go({ lat: place.lat, lng: place.lng });
    else if (summary) geocodeDestination(summary.destination).then(go);
  }, [place, summary, startDate, totalDays]);
  // Ubicar cada lugar (uno por uno, sin apurar al servicio gratuito)
  useEffect(() => {
    let alive = true;
    (async () => {
      for (const d of days) for (const a of d.activities) {
        if (!alive) return;
        if (a.mapQuery in coords) continue;
        const c = await geocodePlace(a.mapQuery, center);
        if (!alive) return;
        // Si OpenStreetMap no lo encuentra (o no responde), se usan las coordenadas de la IA si son de la zona
        const ai = a.lat != null && a.lng != null && (!center || distanceKm({ lat: a.lat, lng: a.lng }, center) < 80) ? { lat: a.lat, lng: a.lng } : null;
        if (!c && ai) { setApprox((x) => ({ ...x, [a.mapQuery]: true })); setCoords((x) => ({ ...x, [a.mapQuery]: ai })); continue; }
        if (c === undefined) continue; // sin conexión y sin coordenadas: no se marca nada
        setCoords((x) => ({ ...x, [a.mapQuery]: c }));
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, center]);

  const day = days.find((d) => d.number === tab) || days[0];
  const points = useMemo(() => (day ? day.activities.map((a, i) => ({ n: i + 1, label: a.place, c: coords[a.mapQuery] })).filter((p) => p.c).map((p) => ({ n: p.n, label: p.label, lat: p.c!.lat, lng: p.c!.lng })) : []), [day, coords]);
  /** Marca un lugar en el mapa de la pantalla (y lo lleva a la vista en el celular). */
  async function showOnMap(dayN: number, q: string, label: string, ai: { lat?: number; lng?: number }, n?: number) {
    setNotFound(null);
    let c: LatLng | null | undefined = coords[q] || (ai.lat != null && ai.lng != null ? { lat: ai.lat, lng: ai.lng } : null);
    if (!c) c = await geocodePlace(q, center).catch(() => null);
    if (!c) { setNotFound(label); return; }
    const at = c;
    setFocus((prev) => ({ ...at, label, n, day: dayN, at: (prev?.at ?? 0) + 1 }));
    if (!window.matchMedia("(min-width: 1024px)").matches) document.getElementById("day-map")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  const share = itineraryText(summary, days);

  /** Cambiar una actividad por una de sus alternativas (la original pasa a ser alternativa). */
  function swap(dayNo: number, idx: number, altIdx: number) {
    onChange(days.map((d) => {
      if (d.number !== dayNo) return d;
      const acts = d.activities.map((a, i) => {
        if (i !== idx || !a.alternatives?.[altIdx]) return a;
        const alt = a.alternatives[altIdx];
        const oldAsAlt = { place: a.place, description: a.description, mapQuery: a.mapQuery, lat: a.lat, lng: a.lng };
        const rest = a.alternatives.filter((_, k) => k !== altIdx);
        const next: Activity = { ...a, place: alt.place, description: alt.description, mapQuery: alt.mapQuery, lat: alt.lat, lng: alt.lng, tip: undefined, booking: undefined, alternatives: [oldAsAlt, ...rest] };
        return next;
      });
      return { ...d, activities: acts };
    }));
    setAltOpen(null);
  }

  if (!days.length) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <div className="h-14 w-14 animate-spin rounded-full border-4 border-white/30 border-t-white" />
        <p className="text-lg font-semibold text-white">{summary ? `Armando tu viaje a ${summary.destination}…` : "Armando tu viaje…"}</p>
        <p className="text-white/85">{LOADING_MESSAGES[msg]}</p>
        {summary && <p className="max-w-xl text-white/90">{summary.summary}</p>}
      </div>
    );
  }

  const date = day ? day.date || dateOf(startDate, day.number) : null;
  const w = date ? weather.get(date) : undefined;
  const wd = w ? describe(w.code) : null;
  const rainy = !!wd && (wd.wet || (w?.rain ?? 0) >= 60);

  return (
    <div className="space-y-5 print:space-y-3">
      {summary && (
        <section className="relative overflow-hidden rounded-3xl bg-[var(--head)] p-6 text-white shadow-2xl shadow-black/30 ring-1 ring-white/10 sm:p-8 print:bg-none print:p-0 print:text-black print:shadow-none">
          <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-[var(--accent)]/35 blur-3xl print:hidden" />
          <span aria-hidden className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-sky-300/10 blur-3xl print:hidden" />
          <p className="relative text-sm font-semibold uppercase tracking-widest text-[var(--accent-2)] print:hidden">Tu viaje · {totalDays} {totalDays === 1 ? "día" : "días"}</p>
          <h2 className="relative text-3xl font-black sm:text-4xl">✈️ {summary.destination}</h2>
          <p className="relative mt-2 max-w-3xl text-white/85 print:text-slate-700">{summary.summary}</p>
          {summary.tips.length > 0 && <ul className="relative mt-4 grid gap-2 text-sm text-white sm:grid-cols-2 print:text-slate-700">{summary.tips.map((t, i) => <li key={i} className="rounded-xl bg-white/15 px-3 py-2 backdrop-blur">💡 {t}</li>)}</ul>}
        </section>
      )}

      {/* Compartir */}
      <div className="flex flex-wrap gap-2 print:hidden">
        <a className="rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 backdrop-blur hover:bg-white/25" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(share)}`}>🟢 WhatsApp</a>
        <button className="rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 backdrop-blur hover:bg-white/25" onClick={() => navigator.clipboard?.writeText(share).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })}>{copied ? "✓ Copiado" : "📋 Copiar"}</button>
        <button className="rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 backdrop-blur hover:bg-white/25" onClick={() => window.print()}>📄 PDF</button>
        {summary && <button className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] shadow-md shadow-black/20 hover:brightness-110" onClick={() => setLodging(0)}>🏨 Alojamiento</button>}
        <button className="rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 backdrop-blur hover:bg-white/25" onClick={onEdit}>✏️ Cambiar datos</button>
        <button className="rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 backdrop-blur hover:bg-white/25" onClick={onNew}>➕ Nuevo viaje</button>
      </div>

      {/* Pestañas por día */}
      <div className="flex gap-2 overflow-x-auto pb-1 print:hidden">
        {Array.from({ length: totalDays }, (_, i) => i + 1).map((n) => {
          const ready = days.some((d) => d.number === n);
          return (
            <button key={n} disabled={!ready} onClick={() => setTab(n)}
              className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-bold transition ${(day?.number === n) ? "bg-[var(--accent)] text-[var(--accent-ink)] shadow-lg shadow-black/20" : ready ? "bg-white/15 text-white ring-1 ring-white/30 backdrop-blur hover:bg-white/25" : "bg-white/5 text-white/40"}`}>
              Día {n}{(() => { const w2 = weather.get(dateOf(startDate, n) || ""); return w2 ? ` ${describe(w2.code).icon}` : ""; })()}{!ready && loading ? " …" : ""}
            </button>
          );
        })}
      </div>

      {day && (
        <section className="space-y-4 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-2xl font-extrabold text-white drop-shadow">Día {day.number}{day.title ? ` · ${day.title}` : ""}</h3>
              <p className="text-sm text-white/85">{[date && fmtDate(date), day.zone && `📍 ${day.zone}`].filter(Boolean).join(" · ")}</p>
            </div>
            {wd ? (
              <span className="rounded-2xl bg-white/90 px-3 py-1.5 text-sm font-semibold text-[var(--head)] shadow" title={w!.typical ? "Lo que hizo ese mismo día del año pasado (referencia, no pronóstico)" : "Pronóstico"}>
                {wd.icon} {w!.typical ? "Clima típico" : wd.text} · {w!.min}° / {w!.max}°{w!.typical ? (w!.mm ? ` · 💧 ${String(w!.mm).replace(".", ",")} mm` : " · sin lluvia") : w!.rain ? ` · 💧 ${w!.rain}%` : ""}
                {w!.typical && <small className="block text-[11px] font-normal text-slate-500">referencia: mismo día del año pasado</small>}
              </span>
            ) : !startDate ? <span className="rounded-full bg-white/15 px-3 py-1 text-xs text-white ring-1 ring-white/30">🌡️ Poné la fecha de llegada para ver el clima</span> : null}
          </div>
          {rainy && day.rainPlan && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-100">☔ <b>Se anuncia lluvia:</b> {day.rainPlan}</div>
          )}
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="space-y-3 lg:sticky lg:top-6 lg:order-2">
            <div id="day-map" className="overflow-hidden rounded-3xl shadow-xl ring-4 ring-white/80 dark:ring-slate-800"><DayMap points={points} center={center} focus={focus && focus.day === day.number ? focus : null} /></div>
            {focus && focus.day === day.number && <button type="button" onClick={() => setFocus(null)} className="w-full rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-[var(--head)] shadow-lg hover:bg-slate-100">↩ Ver todo el día</button>}
            {notFound && <p className="rounded-xl bg-white/90 px-3 py-2 text-center text-sm text-slate-700 shadow">No encontramos «{notFound}» en el mapa.</p>}
            <p className="text-center text-xs text-white/85">🗺️ Recorrido del día: los números siguen el orden de las actividades{Object.keys(approx).length ? " · algunas ubicaciones son aproximadas" : ""}.</p>
          </div>
          <ol className="space-y-3 lg:order-1">
            {day.activities.map((a, i) => {
              const prev = i ? coords[day.activities[i - 1].mapQuery] : null, here = coords[a.mapQuery];
              const tr = prev && here ? travelLabel(distanceKm(prev, here)) : null;
              return (
                <li key={i}>
                  {tr && <p className="ml-6 border-l-2 border-dashed border-white/50 py-1 pl-4 text-xs font-medium text-white/90">{tr.walk ? "🚶" : "🚇"} {tr.text}</p>}
                  <article className={`rounded-2xl border-l-4 p-4 shadow-xl shadow-black/15 transition hover:-translate-y-0.5 hover:shadow-2xl bg-white border-[var(--accent)] dark:bg-slate-800`}>
                    <div className="flex items-start gap-3">
                      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-black text-white shadow-md bg-[var(--head)]`}>{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--accent-text)]">{a.time} · {kindIcon(a.kind)} {Math.round(a.durationMin / 15) * 15 >= 60 ? `${Math.floor(a.durationMin / 60)} h${a.durationMin % 60 ? ` ${a.durationMin % 60} min` : ""}` : `${a.durationMin} min`}</p>
                        <h4 className="text-lg font-bold leading-tight">{a.place}</h4>
                        {a.description && <p className="mt-1 text-slate-600 dark:text-slate-300">{a.description}</p>}
                        {a.tip && <p className="mt-2 rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-700 dark:bg-slate-700 dark:text-slate-100">💡 {a.tip}</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                          <button type="button" onClick={() => showOnMap(day.number, a.mapQuery, a.place, a, i + 1)} className="font-semibold text-[var(--head)] hover:underline dark:text-slate-200">📍 Ver en el mapa</button>
                          {a.booking && <span className="rounded-full bg-[var(--accent)]/10 px-2 py-0.5 text-xs font-semibold text-[var(--accent-text)]">Conviene reservar</span>}
                          {a.alternatives?.length ? (
                            <button type="button" onClick={() => setAltOpen(altOpen === `${day.number}-${i}` ? null : `${day.number}-${i}`)}
                              className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[var(--head)] shadow-sm ring-1 ring-slate-300 hover:bg-slate-100">
                              🔄 {altOpen === `${day.number}-${i}` ? "Ocultar alternativas" : `${a.alternatives.length} alternativas`}
                            </button>
                          ) : null}
                          {approx[a.mapQuery] && <span className="text-xs text-slate-500" title="OpenStreetMap no lo encontró: se muestra la ubicación aproximada.">≈ ubicación aproximada</span>}
                          {a.mapQuery in coords && !coords[a.mapQuery] && <span className="text-xs text-slate-400" title="No lo encontramos en OpenStreetMap: verificá que exista antes de ir.">⚠️ sin verificar en el mapa</span>}
                        </div>
                        {altOpen === `${day.number}-${i}` && a.alternatives && (
                          <ul className="mt-3 space-y-2">
                            {a.alternatives.map((alt, k) => (
                              <li key={k} className="flex flex-wrap items-center gap-3 rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
                                <div className="min-w-0 flex-1">
                                  <b className="block text-slate-900 dark:text-white">{alt.place}</b>
                                  {alt.description && <span className="text-sm text-slate-600 dark:text-slate-300">{alt.description}</span>}
                                </div>
                                <button type="button" onClick={() => showOnMap(day.number, alt.mapQuery, alt.place, alt)} className="text-xs font-semibold text-[var(--head)] hover:underline">📍 Ver en el mapa</button>
                                <button type="button" onClick={() => swap(day.number, i, k)} className="rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-bold text-[var(--accent-ink)] shadow hover:brightness-110">Elegir esta</button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>
          </div>
          {!rainy && day.rainPlan && <p className="rounded-2xl bg-white/15 px-4 py-3 text-sm text-white ring-1 ring-white/25 backdrop-blur">☔ <b>Plan B si llueve:</b> {day.rainPlan}</p>}
        </section>
      )}

      {summary && <div id="alojamiento" className="scroll-mt-4"><StaySection summary={summary} onOpen={setLodging} /></div>}

      {summary && lodging !== null && <LodgingModal summary={summary} place={place} start={lodging} onClose={() => setLodging(null)} />}

      {/* Versión para imprimir / PDF: todos los días */}
      <div className="hidden whitespace-pre-wrap text-sm print:block">{itineraryText(summary, days)}</div>
      {loading && <p className="text-center text-sm font-medium text-white/90 print:hidden">Armando los días que faltan…</p>}
      {!loading && days.length < totalDays && (
        <p className="rounded-2xl bg-amber-100 p-3 text-center text-sm font-medium text-amber-900 shadow-lg print:hidden">
          Llegaron {days.length} de {totalDays} días. Tocá «Cambiar datos» y volvé a generar para completar el viaje.
        </p>
      )}
      <p className="text-center text-xs text-white/70">Los horarios, precios y aperturas pueden cambiar: confirmá antes de ir.</p>
    </div>
  );
}
