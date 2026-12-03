"use client";
/* «Dónde alojarte»: zonas recomendadas por la IA; cada una abre la ventana de alojamiento. */
import type { Summary } from "@/lib/types";

const COLORS = ["from-orange-500 to-rose-500", "from-sky-500 to-indigo-500", "from-emerald-500 to-teal-500", "from-fuchsia-500 to-purple-500"];

export default function StaySection({ summary, onOpen }: { summary: Summary; onOpen: (i: number) => void }) {
  const zones = summary.stay || [];
  return (
    <section className="rounded-3xl bg-white/95 p-5 shadow-xl shadow-black/15 sm:p-6 dark:bg-slate-900/90 print:hidden">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-xl font-black text-slate-900 dark:text-white">🏨 Dónde alojarte</h3>
          <p className="text-sm text-slate-600 dark:text-slate-300">{zones.length ? "Las zonas que más te convienen para este viaje." : "Alojamientos de toda la ciudad."}</p>
        </div>
        <button onClick={() => onOpen(zones.length)} className="rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 px-4 py-2 text-sm font-bold text-white shadow-md hover:brightness-110">
          🔎 Buscar en toda la ciudad
        </button>
      </div>
      {zones.length > 0 && (
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {zones.map((z, i) => (
            <div key={z.zone + i} className="flex flex-col overflow-hidden rounded-2xl bg-slate-50 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
              <div className={`bg-gradient-to-r ${COLORS[i % COLORS.length]} px-4 py-2 font-bold text-white`}>📍 {z.zone}</div>
              <p className="flex-1 px-4 py-3 text-sm text-slate-700 dark:text-slate-200">{z.why}</p>
              <div className="px-4 pb-4">
                <button onClick={() => onOpen(i)} className="w-full rounded-xl bg-slate-900 px-3 py-2 text-sm font-bold text-white hover:bg-slate-700 dark:bg-white dark:text-slate-900">🔎 Ver alojamientos acá</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
