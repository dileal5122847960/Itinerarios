"use client";
/* Pantalla 1: el viajero cuenta cómo es su viaje. */
import { useEffect, useState } from "react";
import type { TripRequest } from "@/lib/types";
import { INTERESTS, RESTRICTIONS, TRAVELERS, PACES, BUDGETS, SCHEDULES } from "@/lib/types";
import { TRAVELER_LABELS, PACE_LABELS, PACE_HINTS, BUDGET_LABELS, SCHEDULE_LABELS, INTEREST_LABELS, RESTRICTION_LABELS } from "./labels";

export type FormValues = Omit<TripRequest, "lang">;
export const EMPTY_FORM: FormValues = {
  destination: "", days: 3, startDate: "", travelers: "pareja", kidsAges: "", pace: "equilibrado", budget: "medio",
  schedule: "normal", interests: [], restrictions: [], base: "", notes: "",
};

function Chips<T extends string>({ options, labels, value, onChange, multi = false }: {
  options: readonly T[]; labels: Record<string, string>; value: T | T[]; onChange: (v: T | T[]) => void; multi?: boolean;
}) {
  const isOn = (o: T) => (multi ? (value as T[]).includes(o) : value === o);
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={isOn(o)}
          onClick={() => onChange(multi ? (isOn(o) ? (value as T[]).filter((x) => x !== o) : [...(value as T[]), o]) : o)}
          className={`rounded-full border px-3 py-1.5 text-sm transition ${isOn(o)
            ? "border-teal-600 bg-teal-600 text-white shadow-sm"
            : "border-slate-300 bg-white text-slate-700 hover:border-teal-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"}`}>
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
const inputCls = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/30 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100";

export default function TripForm({ initial, onSubmit, busy }: { initial: FormValues; onSubmit: (v: FormValues) => void; busy: boolean }) {
  const [v, setV] = useState<FormValues>(initial);
  const [err, setErr] = useState("");
  const set = <K extends keyof FormValues>(k: K, val: FormValues[K]) => setV((x) => ({ ...x, [k]: val }));
  const [today, setToday] = useState(""); // la fecha de hoy se calcula en el navegador (no al prerenderizar)
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setToday(new Date().toISOString().slice(0, 10)), []);

  return (
    <form className="space-y-6" onSubmit={(e) => {
      e.preventDefault();
      if (v.destination.trim().length < 2) return setErr("Escribí el destino (ciudad o país).");
      setErr(""); onSubmit(v);
    }}>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <Field label="¿A dónde vas?">
          <input className={inputCls} value={v.destination} maxLength={80} placeholder="Ej.: Lisboa, Portugal · Bariloche · Japón"
            onChange={(e) => set("destination", e.target.value)} autoFocus />
        </Field>
        <Field label="Días" hint="1 a 14">
          <div className="flex items-center gap-2">
            <button type="button" className="h-10 w-10 rounded-xl border border-slate-300 text-lg dark:border-slate-600" onClick={() => set("days", Math.max(1, v.days - 1))}>−</button>
            <span className="w-10 text-center text-lg font-bold">{v.days}</span>
            <button type="button" className="h-10 w-10 rounded-xl border border-slate-300 text-lg dark:border-slate-600" onClick={() => set("days", Math.min(14, v.days + 1))}>+</button>
          </div>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fecha de llegada" hint="opcional: para clima y cierres">
          <input type="date" className={inputCls} min={today || undefined} value={v.startDate || ""} onChange={(e) => set("startDate", e.target.value)} />
        </Field>
        <Field label="¿Dónde te alojás?" hint="opcional">
          <input className={inputCls} value={v.base} maxLength={80} placeholder="Barrio u hotel" onChange={(e) => set("base", e.target.value)} />
        </Field>
      </div>
      <Field label="¿Quiénes viajan?">
        <Chips options={TRAVELERS} labels={TRAVELER_LABELS} value={v.travelers} onChange={(x) => set("travelers", x as FormValues["travelers"])} />
        {v.travelers === "familia" && (
          <input className={inputCls} value={v.kidsAges} maxLength={40} placeholder="Edades de los chicos (ej.: 4 y 9)" onChange={(e) => set("kidsAges", e.target.value)} />
        )}
      </Field>
      <Field label="Ritmo" hint={PACE_HINTS[v.pace]}>
        <Chips options={PACES} labels={PACE_LABELS} value={v.pace} onChange={(x) => set("pace", x as FormValues["pace"])} />
      </Field>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Presupuesto">
          <Chips options={BUDGETS} labels={BUDGET_LABELS} value={v.budget} onChange={(x) => set("budget", x as FormValues["budget"])} />
        </Field>
        <Field label="Horarios">
          <Chips options={SCHEDULES} labels={SCHEDULE_LABELS} value={v.schedule} onChange={(x) => set("schedule", x as FormValues["schedule"])} />
        </Field>
      </div>
      <Field label="¿Qué te gusta?" hint="elegí varios">
        <Chips multi options={INTERESTS} labels={INTEREST_LABELS} value={v.interests} onChange={(x) => set("interests", x as FormValues["interests"])} />
      </Field>
      <Field label="Restricciones" hint="opcional">
        <Chips multi options={RESTRICTIONS} labels={RESTRICTION_LABELS} value={v.restrictions} onChange={(x) => set("restrictions", x as FormValues["restrictions"])} />
      </Field>
      <Field label="Algo más que debamos saber" hint={`${v.notes.length}/300`}>
        <textarea className={inputCls} rows={2} maxLength={300} value={v.notes}
          placeholder="Ej.: es nuestro aniversario · no nos gustan las multitudes · queremos ver un partido de fútbol"
          onChange={(e) => set("notes", e.target.value)} />
      </Field>
      {err && <p className="text-sm font-medium text-rose-600">{err}</p>}
      <button disabled={busy} className="w-full rounded-2xl bg-gradient-to-r from-teal-600 to-sky-600 px-6 py-3.5 text-lg font-bold text-white shadow-lg shadow-teal-600/25 transition hover:brightness-110 disabled:opacity-60">
        {busy ? "Armando tu viaje…" : "✨ Armar mi itinerario"}
      </button>
    </form>
  );
}
