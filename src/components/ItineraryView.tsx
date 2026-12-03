"use client";
/* Pantallas 2 y 3: el itinerario va apareciendo día por día; pestañas, mapa, clima, compartir. */
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { Day, Summary } from "@/lib/types";
import { geocodeDestination, geocodePlace, distanceKm, travelLabel, mapsSearchUrl, mapsRouteUrl, type LatLng } from "@/lib/geo";
import { forecast, describe, type DayWeather } from "@/lib/weather";
import { itineraryText, kindIcon } from "@/lib/share";
import { LOADING_MESSAGES } from "./labels";

const DayMap = dynamic(() => import("./DayMap"), { ssr: false, loading: () => <div className="h-64 w-full animate-pulse rounded-2xl bg-slate-200 sm:h-80 dark:bg-slate-700" /> });

type Props = { summary: Summary | null; days: Day[]; loading: boolean; totalDays: number; startDate?: string; onNew: () => void; onEdit: () => void };

function dateOf(startDate: string | undefined, n: number) {
  if (!startDate) return null;
  const d = new Date(startDate + "T12:00:00"); d.setDate(d.getDate() + n - 1);
  return d.toISOString().slice(0, 10);
}
// Color por tipo de actividad
const KIND_BORDER: Record<string, string> = { visita: "border-sky-500", comida: "border-orange-500", paseo: "border-emerald-500", noche: "border-indigo-500", descanso: "border-amber-400", excursion: "border-teal-600", compras: "border-pink-500" };
const KIND_TINT: Record<string, string> = { visita: "bg-sky-50 dark:bg-slate-800", comida: "bg-orange-50 dark:bg-slate-800", paseo: "bg-emerald-50 dark:bg-slate-800", noche: "bg-indigo-50 dark:bg-slate-800", descanso: "bg-amber-50 dark:bg-slate-800", excursion: "bg-teal-50 dark:bg-slate-800", compras: "bg-pink-50 dark:bg-slate-800" };
const KIND_BG: Record<string, string> = { visita: "bg-sky-500", comida: "bg-orange-500", paseo: "bg-emerald-500", noche: "bg-indigo-500", descanso: "bg-amber-400", excursion: "bg-teal-600", compras: "bg-pink-500" };
const fmtDate = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" });

export default function ItineraryView({ summary, days, loading, totalDays, startDate, onNew, onEdit }: Props) {
  const [tab, setTab] = useState(1);
  const [center, setCenter] = useState<LatLng | null>(null);
  const [coords, setCoords] = useState<Record<string, LatLng | null>>({});
  const [weather, setWeather] = useState<Map<string, DayWeather>>(new Map());
  const [msg, setMsg] = useState(0);
  const [copied, setCopied] = useState(false);

  // Mensajes mientras llega el primer día
  useEffect(() => { if (!loading) return; const t = setInterval(() => setMsg((m) => (m + 1) % LOADING_MESSAGES.length), 2200); return () => clearInterval(t); }, [loading]);
  // Destino → centro del mapa y clima
  useEffect(() => {
    if (!summary) return;
    geocodeDestination(summary.destination).then((c) => {
      setCenter(c);
      if (c && startDate) forecast(c, startDate, totalDays).then(setWeather);
    });
  }, [summary, startDate, totalDays]);
  // Ubicar cada lugar (uno por uno, sin apurar al servicio gratuito)
  useEffect(() => {
    let alive = true;
    (async () => {
      for (const d of days) for (const a of d.activities) {
        if (!alive) return;
        if (a.mapQuery in coords) continue;
        const c = await geocodePlace(a.mapQuery, center);
        if (!alive) return;
        if (c === undefined) continue; // sin conexión con el mapa: no se marca nada
        setCoords((x) => ({ ...x, [a.mapQuery]: c }));
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, center]);

  const day = days.find((d) => d.number === tab) || days[0];
  const points = useMemo(() => (day ? day.activities.map((a, i) => ({ n: i + 1, label: a.place, c: coords[a.mapQuery] })).filter((p) => p.c).map((p) => ({ n: p.n, label: p.label, lat: p.c!.lat, lng: p.c!.lng })) : []), [day, coords]);
  const share = itineraryText(summary, days);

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
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 via-sky-600 to-indigo-600 p-6 text-white shadow-2xl shadow-sky-700/30 sm:p-8 print:bg-none print:p-0 print:text-black print:shadow-none">
          <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-orange-400/40 blur-2xl print:hidden" />
          <span aria-hidden className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-teal-300/30 blur-2xl print:hidden" />
          <p className="relative text-sm font-semibold uppercase tracking-widest text-teal-100 print:hidden">Tu viaje · {totalDays} {totalDays === 1 ? "día" : "días"}</p>
          <h2 className="relative text-3xl font-black sm:text-4xl">✈️ {summary.destination}</h2>
          <p className="relative mt-2 max-w-3xl text-teal-50 print:text-slate-700">{summary.summary}</p>
          {summary.tips.length > 0 && <ul className="relative mt-4 grid gap-2 text-sm text-white sm:grid-cols-2 print:text-slate-700">{summary.tips.map((t, i) => <li key={i} className="rounded-xl bg-white/15 px-3 py-2 backdrop-blur">💡 {t}</li>)}</ul>}
        </section>
      )}

      {/* Compartir */}
      <div className="flex flex-wrap gap-2 print:hidden">
        <a className="rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-green-600/25 hover:brightness-110" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(share)}`}>🟢 WhatsApp</a>
        <button className="rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 backdrop-blur hover:bg-white/25" onClick={() => navigator.clipboard?.writeText(share).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })}>{copied ? "✓ Copiado" : "📋 Copiar"}</button>
        <button className="rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 backdrop-blur hover:bg-white/25" onClick={() => window.print()}>📄 PDF</button>
        <button className="rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 backdrop-blur hover:bg-white/25" onClick={onEdit}>✏️ Cambiar datos</button>
        <button className="rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 backdrop-blur hover:bg-white/25" onClick={onNew}>➕ Nuevo viaje</button>
      </div>

      {/* Pestañas por día */}
      <div className="flex gap-2 overflow-x-auto pb-1 print:hidden">
        {Array.from({ length: totalDays }, (_, i) => i + 1).map((n) => {
          const ready = days.some((d) => d.number === n);
          return (
            <button key={n} disabled={!ready} onClick={() => setTab(n)}
              className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-bold transition ${(day?.number === n) ? "bg-white text-teal-700 shadow-lg shadow-black/20" : ready ? "bg-white/15 text-white ring-1 ring-white/30 backdrop-blur hover:bg-white/25" : "bg-white/5 text-white/40"}`}>
              Día {n}{!ready && loading ? " …" : ""}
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
            {wd && <span className="rounded-full bg-white/90 px-3 py-1 text-sm font-semibold text-sky-800 shadow">{wd.icon} {wd.text} · {w!.min}°/{w!.max}°{w!.rain ? ` · 💧${w!.rain}%` : ""}</span>}
          </div>
          {rainy && day.rainPlan && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-100">☔ <b>Se anuncia lluvia:</b> {day.rainPlan}</div>
          )}
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="space-y-3 lg:sticky lg:top-6 lg:order-2">
            <div className="overflow-hidden rounded-3xl shadow-xl ring-4 ring-white/80 dark:ring-slate-800"><DayMap points={points} center={center} /></div>
            <a className="flex items-center justify-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-teal-700 shadow-lg hover:bg-teal-50" target="_blank" rel="noopener" href={mapsRouteUrl(day.activities.map((a) => a.mapQuery))}>🗺️ Abrir la ruta del día en Google Maps</a>
          </div>
          <ol className="space-y-3 lg:order-1">
            {day.activities.map((a, i) => {
              const prev = i ? coords[day.activities[i - 1].mapQuery] : null, here = coords[a.mapQuery];
              const tr = prev && here ? travelLabel(distanceKm(prev, here)) : null;
              return (
                <li key={i}>
                  {tr && <p className="ml-6 border-l-2 border-dashed border-white/50 py-1 pl-4 text-xs font-medium text-white/90">{tr.walk ? "🚶" : "🚇"} {tr.text}</p>}
                  <article className={`rounded-2xl border-l-4 p-4 shadow-xl shadow-black/15 transition hover:-translate-y-0.5 hover:shadow-2xl ${KIND_TINT[a.kind] || "bg-teal-50"} ${KIND_BORDER[a.kind] || "border-teal-500"}`}>
                    <div className="flex items-start gap-3">
                      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-black text-white shadow-md ${KIND_BG[a.kind] || "bg-teal-600"}`}>{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-teal-700 dark:text-teal-300">{a.time} · {kindIcon(a.kind)} {Math.round(a.durationMin / 15) * 15 >= 60 ? `${Math.floor(a.durationMin / 60)} h${a.durationMin % 60 ? ` ${a.durationMin % 60} min` : ""}` : `${a.durationMin} min`}{a.cost ? ` · ${a.cost}` : ""}</p>
                        <h4 className="text-lg font-bold leading-tight">{a.place}</h4>
                        {a.description && <p className="mt-1 text-slate-600 dark:text-slate-300">{a.description}</p>}
                        {a.tip && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">💡 {a.tip}</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                          <a className="font-semibold text-teal-700 hover:underline dark:text-teal-300" target="_blank" rel="noopener" href={mapsSearchUrl(a.mapQuery)}>📍 Ver en Google Maps</a>
                          {a.booking && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-900/40 dark:text-rose-200">Conviene reservar</span>}
                          {a.mapQuery in coords && !coords[a.mapQuery] && <span className="text-xs text-slate-400" title="No lo encontramos en OpenStreetMap: verificá que exista antes de ir.">⚠️ sin verificar en el mapa</span>}
                        </div>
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

      {/* Versión para imprimir / PDF: todos los días */}
      <div className="hidden whitespace-pre-wrap text-sm print:block">{itineraryText(summary, days, true)}</div>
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
