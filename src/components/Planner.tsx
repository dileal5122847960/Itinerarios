"use client";
/* Controla el flujo: formulario → generando (por partes) → itinerario. Recuerda el último viaje. */
import { useEffect, useRef, useState } from "react";
import type { Day, Destination, StreamEvent, Summary } from "@/lib/types";
import TripForm, { EMPTY_FORM, type FormValues } from "./TripForm";
import ItineraryView from "./ItineraryView";
import { Logo, Features } from "./Hero";
import DestinationCarousel from "./DestinationCarousel";

const store = {
  get<T>(k: string): T | null { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : null; } catch { return null; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* lleno o bloqueado */ } },
};

export default function Planner() {
  const [view, setView] = useState<"form" | "result">("form");
  const [form, setForm] = useState<FormValues>(EMPTY_FORM);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [place, setPlace] = useState<Destination | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [formKey, setFormKey] = useState(0); // al elegir un destino del carrusel, el formulario se rellena
  const abort = useRef<AbortController | null>(null);

  // Al volver: el último formulario y el último itinerario
  useEffect(() => {
    const f = store.get<FormValues>("trip:form");
    const last = store.get<{ summary: Summary; days: Day[]; form: FormValues; place?: Destination }>("trip:last");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (f) setForm({ ...EMPTY_FORM, ...f });
    if (last?.days?.length) { setSummary(last.summary); setDays(last.days); setPlace(last.place || null); setForm({ ...EMPTY_FORM, ...last.form }); setView("result"); }
  }, []);

  async function generate(v: FormValues) {
    abort.current?.abort();
    const ctrl = new AbortController(); abort.current = ctrl;
    setForm(v); store.set("trip:form", v);
    setSummary(null); setPlace(null); setDays([]); setError(""); setLoading(true); setView("result");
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
      if (got.length) store.set("trip:last", { summary: s, days: got, form: v, place: pl });
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError((err as Error).message || "No se pudo generar el itinerario.");
    } finally {
      setLoading(false);
    }
  }

  if (view === "form") {
    // Arriba: carrusel de destinos (a todo lo ancho). Abajo: el formulario.
    return (
      <div className="space-y-6">
        <Logo />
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
      <div className="flex items-center justify-between print:hidden">
        <button onClick={() => { abort.current?.abort(); setView("form"); }} className="text-left"><Logo small /></button>
      </div>
      {error && (
        <div className="rounded-2xl bg-white p-4 font-medium text-rose-700 shadow-xl">
          {error} <button className="ml-2 font-semibold underline" onClick={() => generate(form)}>Reintentar</button>
          <button className="ml-3 font-semibold underline" onClick={() => setView("form")}>Volver</button>
        </div>
      )}
      {(!error || days.length > 0) && (
        <ItineraryView summary={summary} days={days} place={place}
          onChange={(d) => { setDays(d); const last = store.get<Record<string, unknown>>("trip:last"); if (last) store.set("trip:last", { ...last, days: d }); }} loading={loading} totalDays={form.days} startDate={form.startDate || undefined} trip={{ startDate: form.startDate || undefined, days: form.days, travelers: form.travelers, kidsAges: form.kidsAges }}
          onEdit={() => { abort.current?.abort(); setView("form"); }}
          onNew={() => { abort.current?.abort(); setForm(EMPTY_FORM); setSummary(null); setPlace(null); setDays([]); store.set("trip:last", null); setView("form"); }} />
      )}
    </div>
  );
}
