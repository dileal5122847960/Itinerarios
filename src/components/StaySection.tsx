"use client";
/* «Dónde alojarte»: zonas recomendadas por la IA con botones para buscar alojamiento. */
import type { Summary } from "@/lib/types";
import { stayLinks, stayDates, guests, type StayTrip } from "@/lib/stay";

const COLORS = ["from-orange-500 to-rose-500", "from-sky-500 to-indigo-500", "from-emerald-500 to-teal-500", "from-fuchsia-500 to-purple-500"];

function Buttons({ zone, city, trip }: { zone: string; city: string; trip: StayTrip }) {
  const l = stayLinks(zone, city, trip);
  const cls = "rounded-lg px-3 py-1.5 text-xs font-bold shadow-sm transition hover:brightness-110";
  return (
    <div className="flex flex-wrap gap-1.5">
      <a href={l.booking} target="_blank" rel="noopener" className={`${cls} bg-[#003580] text-white`}>🔎 Booking</a>
      <a href={l.airbnb} target="_blank" rel="noopener" className={`${cls} bg-[#ff385c] text-white`}>🏠 Airbnb</a>
      <a href={l.google} target="_blank" rel="noopener" className={`${cls} bg-white text-slate-800 ring-1 ring-slate-200`}>🗺️ Google</a>
    </div>
  );
}

export default function StaySection({ summary, trip }: { summary: Summary; trip: StayTrip }) {
  const city = summary.destination;
  const zones = summary.stay || [];
  const d = stayDates(trip), g = guests(trip);
  const fmt = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("es-AR", { day: "numeric", month: "short" });
  const who = `${g.adults} ${g.adults === 1 ? "adulto" : "adultos"}${g.kids.length ? ` + ${g.kids.length} ${g.kids.length === 1 ? "chico" : "chicos"}` : ""}`;
  return (
    <section className="rounded-3xl bg-white/95 p-5 shadow-xl shadow-black/15 sm:p-6 dark:bg-slate-900/90 print:hidden">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-xl font-black text-slate-900 dark:text-white">🏨 Dónde alojarte</h3>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {d ? `${fmt(d.checkin)} → ${fmt(d.checkout)}` : "Sin fechas (agregalas para ver precios reales)"} · {who}
          </p>
        </div>
        <div className="flex flex-col items-start gap-1.5 text-sm font-semibold text-slate-700 sm:flex-row sm:items-center sm:gap-2 dark:text-slate-200">
          <span>Buscar en todo {city.split(",")[0]}:</span> <Buttons zone="" city={city} trip={trip} />
        </div>
      </div>
      {zones.length > 0 && (
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {zones.map((z, i) => (
            <div key={z.zone + i} className="flex flex-col overflow-hidden rounded-2xl bg-slate-50 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
              <div className={`bg-gradient-to-r ${COLORS[i % COLORS.length]} px-4 py-2 text-white`}>
                <p className="font-bold">📍 {z.zone}</p>
                {z.price && <p className="text-xs text-white/90">≈ {z.price}</p>}
              </div>
              <p className="flex-1 px-4 py-3 text-sm text-slate-700 dark:text-slate-200">{z.why}</p>
              <div className="px-4 pb-4"><Buttons zone={z.zone} city={city} trip={trip} /></div>
            </div>
          ))}
        </div>
      )}
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Los precios son aproximados; la disponibilidad y el precio final los ves en cada sitio.</p>
    </section>
  );
}
