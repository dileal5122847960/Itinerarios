"use client";
/* Pantalla «Mis viajes»: los viajes guardados en la cuenta. */
import { useEffect, useState } from "react";
import { listTrips, deleteTrip, type TripRow } from "@/lib/trips";

const fmt = (iso: string) => new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" });

export default function MyTrips({ onOpen, onNew, currentId }: { onOpen: (id: string) => void; onNew: () => void; currentId: string | null }) {
  const [rows, setRows] = useState<TripRow[] | null>(null);
  const [err, setErr] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);
  useEffect(() => { listTrips().then(setRows).catch(() => setErr("No se pudieron cargar tus viajes.")); }, []);

  async function remove(id: string) {
    setConfirm(null);
    try { await deleteTrip(id); setRows((r) => (r || []).filter((x) => x.id !== id)); }
    catch { setErr("No se pudo borrar el viaje."); }
  }

  return (
    <section className="rounded-3xl bg-[var(--card)] p-5 shadow-2xl shadow-black/30 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-black text-[var(--head)]">🧳 Mis viajes</h2>
        <button onClick={onNew} className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--accent-ink)] shadow hover:brightness-110">➕ Nuevo viaje</button>
      </div>
      {err && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</p>}
      {!rows && !err && <p className="mt-6 text-center text-slate-500">Cargando…</p>}
      {rows && rows.length === 0 && <p className="mt-6 text-center text-slate-600">Todavía no guardaste viajes. Armá uno y se guarda solo.</p>}
      {rows && rows.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((t) => (
            <li key={t.id} className={`flex flex-col rounded-2xl bg-white p-4 shadow ring-1 ${t.id === currentId ? "ring-2 ring-[var(--accent)]" : "ring-slate-200"}`}>
              <button onClick={() => onOpen(t.id)} className="flex-1 text-left">
                <p className="text-lg font-bold leading-tight text-slate-900">✈️ {t.destination}</p>
                <p className="mt-1 text-sm text-slate-600">{t.days_count} {t.days_count === 1 ? "día" : "días"}{t.start_date ? ` · desde el ${fmt(t.start_date)}` : ""}</p>
                <p className="mt-1 text-xs text-slate-400">Guardado el {fmt(t.updated_at)}</p>
              </button>
              <div className="mt-3 flex gap-2">
                <button onClick={() => onOpen(t.id)} className="flex-1 rounded-xl bg-[var(--head)] px-3 py-2 text-sm font-bold text-white hover:brightness-125">Abrir</button>
                {confirm === t.id
                  ? <button onClick={() => remove(t.id)} className="rounded-xl bg-rose-600 px-3 py-2 text-sm font-bold text-white">¿Borrar? Sí</button>
                  : <button onClick={() => setConfirm(t.id)} aria-label="Borrar" className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200">🗑️</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
