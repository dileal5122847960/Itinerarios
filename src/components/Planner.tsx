"use client";
/* Controla el flujo: formulario → generando (por partes) → itinerario. Recuerda el último viaje. */
import { useEffect, useRef, useState } from "react";
import type { Day, Destination, StreamEvent, Summary } from "@/lib/types";
import TripForm, { EMPTY_FORM, type FormValues } from "./TripForm";
import ItineraryView from "./ItineraryView";
import { Logo, Features } from "./Hero";
import DestinationCarousel from "./DestinationCarousel";
import AccountMenu from "./AccountMenu";
import MyTrips from "./MyTrips";
import { useUser, signInWithGoogle } from "@/lib/auth";
import { saveTrip, loadTrip, type SavedTrip } from "@/lib/trips";

const store = {
  get<T>(k: string): T | null { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : null; } catch { return null; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* lleno o bloqueado */ } },
};

export default function Planner() {
  const [view, setView] = useState<"form" | "result" | "trips">("form");
  const [form, setForm] = useState<FormValues>(EMPTY_FORM);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [place, setPlace] = useState<Destination | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [formKey, setFormKey] = useState(0); // al elegir un destino del carrusel, el formulario se rellena
  const abort = useRef<AbortController | null>(null);
  const { user, ready } = useUser();
  const [tripId, setTripId] = useState<string | null>(null); // id en «Mis viajes» (null = sin guardar)
  const [saveState, setSaveState] = useState<"" | "saving" | "saved" | "error">("");
  const [saveMsg, setSaveMsg] = useState("");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Guarda en la cuenta (si hay sesión). Devuelve el id. */
  async function persist(t: SavedTrip, id: string | null) {
    setSaveState("saving");
    try {
      const nid = await saveTrip(t, id);
      setTripId(nid); setSaveState("saved"); setSaveMsg("");
      const last = store.get<Record<string, unknown>>("trip:last");
      if (last) store.set("trip:last", { ...last, id: nid, owner: user?.id });
      return nid;
    } catch (e) {
      setSaveState("error");
      setSaveMsg((e as { message?: string }).message?.includes("300") ? (e as Error).message : "No se pudo guardar en tu cuenta.");
      return id;
    }
  }

  // Al volver: el último formulario y el último itinerario
  useEffect(() => {
    const f = store.get<FormValues>("trip:form");
    const last = store.get<{ summary: Summary; days: Day[]; form: FormValues; place?: Destination; id?: string }>("trip:last");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (f) setForm({ ...EMPTY_FORM, ...f });
    if (last?.days?.length) { setSummary(last.summary); setDays(last.days); setPlace(last.place || null); setForm({ ...EMPTY_FORM, ...last.form }); setTripId(last.id || null); setView("result"); }
  }, []);

  // Al ingresar: si el viaje en pantalla no está guardado, se guarda solo
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const last = store.get<{ summary: Summary; days: Day[]; form: FormValues; place?: Destination; id?: string; owner?: string }>("trip:last");
    if (last?.days?.length && (!last.id || last.owner !== userId)) void Promise.resolve().then(() => persist({ form: { ...EMPTY_FORM, ...last.form }, summary: last.summary, days: last.days, place: last.place || null }, null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  async function generate(v: FormValues) {
    abort.current?.abort();
    const ctrl = new AbortController(); abort.current = ctrl;
    setForm(v); store.set("trip:form", v);
    setSummary(null); setPlace(null); setDays([]); setError(""); setLoading(true); setView("result"); setTripId(null); setSaveState("");
    window.scrollTo({ top: 0, behavior: "smooth" });
    let s: Summary | null = null, pl: Destination | null = null; const got: Day[] = [];
    try {
      const res = await fetch("/api/itinerary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...v, lang: "es" }), signal: ctrl.signal });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "No se pudo generar el itinerario.");
      }
      const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i); buf = buf.slice(i + 1);
          if (!line.trim()) continue;
          const e = JSON.parse(line) as StreamEvent;
          if (e.event === "place") { pl = e.data; setPlace(e.data); }
          if (e.event === "summary") { s = e.data; setSummary(e.data); }
          if (e.event === "day") { got.push(e.data); setDays([...got].sort((a, b) => a.number - b.number)); }
          if (e.event === "error") setError(e.message);
        }
      }
      if (got.length) {
        store.set("trip:last", { summary: s, days: got, form: v, place: pl });
        if (user) await persist({ form: v, summary: s, days: got.sort((a, b) => a.number - b.number), place: pl }, null);
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError((err as Error).message || "No se pudo generar el itinerario.");
    } finally {
      setLoading(false);
    }
  }

  const header = (small: boolean) => (
    <div className="flex items-center justify-between gap-3 print:hidden">
      <button onClick={() => { abort.current?.abort(); setView("form"); }} className="text-left"><Logo small={small} /></button>
      <AccountMenu user={user} ready={ready} onMyTrips={() => setView("trips")} />
    </div>
  );

  async function openTrip(id: string) {
    try {
      const t = await loadTrip(id);
      abort.current?.abort();
      setForm({ ...EMPTY_FORM, ...t.form }); setSummary(t.summary); setDays(t.days); setPlace(t.place); setError("");
      setTripId(id); setSaveState("saved"); setView("result");
      store.set("trip:last", { ...t, id, owner: user?.id });
      window.scrollTo({ top: 0 });
    } catch { setError("No se pudo abrir el viaje."); }
  }
  const newTrip = () => { abort.current?.abort(); setForm(EMPTY_FORM); setSummary(null); setPlace(null); setDays([]); setTripId(null); setSaveState(""); store.set("trip:last", null); setView("form"); };

  if (view === "trips" && (!ready || user)) {
    return <div className="space-y-6">{header(true)}<MyTrips onOpen={openTrip} onNew={newTrip} currentId={tripId} /></div>;
  }

  if (view === "form" || view === "trips") {
    // Arriba: carrusel de destinos (a todo lo ancho). Abajo: el formulario.
    return (
      <div className="space-y-6">
        {header(false)}
        <DestinationCarousel onPick={(label) => {
          setForm((f) => ({ ...f, destination: label }));
          setFormKey((k) => k + 1);
          setTimeout(() => document.getElementById("viaje")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
        }} />
        <Features />
        <div id="viaje" className="scroll-mt-4"><TripForm key={formKey} initial={form} busy={loading} onSubmit={generate} /></div>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {header(true)}
      {!loading && days.length > 0 && (
        <div className="print:hidden">
          {!user && ready && (
            <p className="flex flex-wrap items-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5 text-sm text-white ring-1 ring-white/25 backdrop-blur">
              💾 Ingresá para guardar este viaje y verlo desde cualquier equipo.
              <button onClick={() => signInWithGoogle()} className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-[var(--head)]">Ingresar con Google</button>
            </p>
          )}
          {user && saveState === "saving" && <p className="text-sm text-white/80">Guardando…</p>}
          {user && saveState === "saved" && <p className="text-sm text-white/85">✓ Guardado en <button className="font-semibold underline" onClick={() => setView("trips")}>Mis viajes</button></p>}
          {user && saveState === "error" && (
            <p className="text-sm text-white">⚠️ {saveMsg} <button className="font-semibold underline" onClick={() => persist({ form, summary, days, place }, tripId)}>Reintentar</button></p>
          )}
        </div>
      )}
      {error && (
        <div className="rounded-2xl bg-white p-4 font-medium text-rose-700 shadow-xl">
          {error} <button className="ml-2 font-semibold underline" onClick={() => generate(form)}>Reintentar</button>
          <button className="ml-3 font-semibold underline" onClick={() => setView("form")}>Volver</button>
        </div>
      )}
      {(!error || days.length > 0) && (
        <ItineraryView summary={summary} days={days} place={place}
          onChange={(d) => {
            setDays(d); const last = store.get<Record<string, unknown>>("trip:last"); if (last) store.set("trip:last", { ...last, days: d });
            if (user && tripId) { // guardar el cambio (agrupando cambios seguidos)
              if (saveTimer.current) clearTimeout(saveTimer.current);
              saveTimer.current = setTimeout(() => persist({ form, summary, days: d, place }, tripId), 800);
            }
          }} loading={loading} totalDays={form.days} startDate={form.startDate || undefined}
          onEdit={() => { abort.current?.abort(); setView("form"); }}
          onNew={newTrip} />
      )}
    </div>
  );
}
