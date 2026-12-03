"use client";
/* Pantalla 1: el viajero cuenta cómo es su viaje. */
import { useEffect, useState } from "react";
import type { TripRequest } from "@/lib/types";
import { INTERESTS, RESTRICTIONS, TRAVELERS, PACES, BUDGETS, SCHEDULES } from "@/lib/types";
import DestinationInput from "./DestinationInput";
import { TRAVELER_LABELS, PACE_LABELS, PACE_HINTS, BUDGET_LABELS, SCHEDULE_LABELS, INTEREST_LABELS, RESTRICTION_LABELS } from "./labels";

export type FormValues = Omit<TripRequest, "lang">;
export const EMPTY_FORM: FormValues = {
  destination: "", days: 3, startDate: "", travelers: "pareja", kidsAges: "", pace: "equilibrado", budget: "medio",
  schedule: "normal", interests: [], restrictions: [], base: "", notes: "",
};

const CHIP_ON: Record<string, string> = {
  teal: "border-teal-600 bg-teal-600 text-white shadow-md shadow-teal-600/25",
  sky: "border-sky-600 bg-sky-600 text-white shadow-md shadow-sky-600/25",
  orange: "border-orange-500 bg-orange-500 text-white shadow-md shadow-orange-500/25",
  rose: "border-rose-500 bg-rose-500 text-white shadow-md shadow-rose-500/25",
};
function Chips<T extends string>({ options, labels, value, onChange, multi = false, color = "teal" }: {
  options: readonly T[]; labels: Record<string, string>; value: T | T[]; onChange: (v: T | T[]) => void; multi?: boolean; color?: keyof typeof CHIP_ON;
}) {
  const isOn = (o: T) => (multi ? (value as T[]).includes(o) : value === o);
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={isOn(o)}
          onClick={() => onChange(multi ? (isOn(o) ? (value as T[]).filter((x) => x !== o) : [...(value as T[]), o]) : o)}
          className={`rounded-full border px-3.5 py-2 text-sm font-medium transition active:scale-95 ${isOn(o)
            ? CHIP_ON[color]
            : "border-white bg-white text-slate-700 shadow-sm hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"}`}>
          {labels[o] || o}
        </button>
      ))}
    </div>
  );
}

const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <div className="space-y-2">
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{label}</span>
      {hint && <span className="text-xs text-slate-500">{hint}</span>}
    </div>
    {children}
  </div>
);
const STEP_COLORS = ["from-teal-500 to-emerald-500", "from-sky-500 to-indigo-500", "from-orange-400 to-pink-500"];
const STEP_BODY = ["bg-teal-50 dark:bg-teal-950/70", "bg-sky-50 dark:bg-sky-950/70", "bg-orange-50 dark:bg-orange-950/60"];
const Step = ({ n, title, subtitle, children }: { n: number; title: string; subtitle: string; children: React.ReactNode }) => (
  <section className={`relative rounded-3xl shadow-2xl shadow-black/25 ${STEP_BODY[n - 1]}`}>
    <header className={`flex items-center gap-3 rounded-t-3xl bg-gradient-to-r ${STEP_COLORS[n - 1]} px-5 py-4 sm:px-6`}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/25 text-lg font-black text-white ring-1 ring-white/40">{n}</span>
      <div><h2 className="text-lg font-bold text-white">{title}</h2><p className="text-sm text-white/85">{subtitle}</p></div>
    </header>
    <div className="space-y-5 p-5 sm:p-6">{children}</div>
  </section>
);
const inputCls = "w-full rounded-xl border border-white bg-white px-3 py-2.5 shadow-sm text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/30 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100";

export default function TripForm({ initial, onSubmit, busy }: { initial: FormValues; onSubmit: (v: FormValues) => void; busy: boolean }) {
  const [v, setV] = useState<FormValues>(initial);
  const [err, setErr] = useState("");
  const set = <K extends keyof FormValues>(k: K, val: FormValues[K]) => setV((x) => ({ ...x, [k]: val }));
  const [today, setToday] = useState(""); // la fecha de hoy se calcula en el navegador (no al prerenderizar)
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setToday(new Date().toISOString().slice(0, 10)), []);

  return (
    <form className="space-y-5" onSubmit={(e) => {
      e.preventDefault();
      if (v.destination.trim().length < 2) return setErr("Escribí el destino (ciudad o país).");
      setErr(""); onSubmit(v);
    }}>
      <Step n={1} title="El viaje" subtitle="A dónde, cuántos días y cuándo">
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Field label="¿A dónde vas?">
            <DestinationInput className={inputCls + " text-lg"} value={v.destination} onChange={(x) => set("destination", x)} />
          </Field>
          <Field label="Días" hint="1 a 14">
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Menos días" className="h-11 w-11 rounded-xl bg-white text-xl font-bold text-teal-700 shadow-sm hover:bg-teal-100 dark:bg-slate-800 dark:text-slate-200" onClick={() => set("days", Math.max(1, v.days - 1))}>−</button>
              <span className="w-10 text-center text-2xl font-black text-teal-700 dark:text-teal-300">{v.days}</span>
              <button type="button" aria-label="Más días" className="h-11 w-11 rounded-xl bg-white text-xl font-bold text-teal-700 shadow-sm hover:bg-teal-100 dark:bg-slate-800 dark:text-slate-200" onClick={() => set("days", Math.min(14, v.days + 1))}>+</button>
            </div>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fecha de llegada" hint="para clima y cierres">
            <input type="date" className={inputCls} min={today || undefined} value={v.startDate || ""} onChange={(e) => set("startDate", e.target.value)} />
          </Field>
          <Field label="¿Dónde te alojás?" hint="opcional">
            <input className={inputCls} value={v.base} maxLength={80} placeholder="Barrio u hotel" onChange={(e) => set("base", e.target.value)} />
          </Field>
        </div>
      </Step>

      <div className="space-y-5">
      <Step n={2} title="Quiénes y cómo" subtitle="Compañía, ritmo y presupuesto">
        <Field label="¿Quiénes viajan?">
          <Chips color="sky" options={TRAVELERS} labels={TRAVELER_LABELS} value={v.travelers} onChange={(x) => set("travelers", x as FormValues["travelers"])} />
          {v.travelers === "familia" && (
            <input className={inputCls} value={v.kidsAges} maxLength={40} placeholder="Edades de los chicos (ej.: 4 y 9)" onChange={(e) => set("kidsAges", e.target.value)} />
          )}
        </Field>
        <Field label="Ritmo" hint={PACE_HINTS[v.pace]}>
          <Chips color="sky" options={PACES} labels={PACE_LABELS} value={v.pace} onChange={(x) => set("pace", x as FormValues["pace"])} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Presupuesto">
            <Chips color="sky" options={BUDGETS} labels={BUDGET_LABELS} value={v.budget} onChange={(x) => set("budget", x as FormValues["budget"])} />
          </Field>
          <Field label="Horarios">
            <Chips color="sky" options={SCHEDULES} labels={SCHEDULE_LABELS} value={v.schedule} onChange={(x) => set("schedule", x as FormValues["schedule"])} />
          </Field>
        </div>
      </Step>

      <Step n={3} title="Lo que te gusta" subtitle="Elegí todo lo que quieras">
        <Field label="Intereses" hint={v.interests.length ? `${v.interests.length} elegidos` : "elegí varios"}>
          <Chips multi color="orange" options={INTERESTS} labels={INTEREST_LABELS} value={v.interests} onChange={(x) => set("interests", x as FormValues["interests"])} />
        </Field>
        <Field label="Restricciones" hint="opcional">
          <Chips multi color="rose" options={RESTRICTIONS} labels={RESTRICTION_LABELS} value={v.restrictions} onChange={(x) => set("restrictions", x as FormValues["restrictions"])} />
        </Field>
        <Field label="Algo más que debamos saber" hint={`${v.notes.length}/300`}>
          <textarea className={inputCls} rows={2} maxLength={300} value={v.notes}
            placeholder="Ej.: es nuestro aniversario · no nos gustan las multitudes · queremos ver un partido de fútbol"
            onChange={(e) => set("notes", e.target.value)} />
        </Field>
      </Step>
      </div>
      {err && <p className="rounded-xl bg-rose-600 px-3 py-2 text-sm font-semibold text-white shadow">{err}</p>}
      <button disabled={busy} className="sticky bottom-3 w-full rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-pink-500 px-6 py-4 text-lg font-extrabold text-white shadow-2xl shadow-black/30 transition hover:scale-[1.01] hover:brightness-110 active:scale-[.99] disabled:opacity-60">
        {busy ? "Armando tu viaje…" : "✨ Armar mi itinerario"}
      </button>
    </form>
  );
}
