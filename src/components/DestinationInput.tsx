"use client";
/* Campo de destino con sugerencias de lugares reales mientras se escribe (Open-Meteo, gratis). */
import { useEffect, useRef, useState } from "react";
import { searchCities, type Place } from "@/lib/places";

export default function DestinationInput({ value, onChange, className }: { value: string; onChange: (v: string) => void; className: string }) {
  const [items, setItems] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const picked = useRef(""); // lo último elegido de la lista (no volver a buscarlo)
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2 || q === picked.current) { setItems([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try { const r = await searchCities(q, "es", 10, ctrl.signal); setItems(r); setActive(-1); setOpen(true); }
      catch { /* sin sugerencias */ }
      finally { setLoading(false); }
    }, 280);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [value]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const pick = (p: Place) => { picked.current = p.label; onChange(p.label); setOpen(false); setItems([]); };

  return (
    <div ref={wrap} className="relative">
      <input className={className} value={value} maxLength={80} placeholder="Lisboa · Bariloche · Japón…" autoComplete="off"
        role="combobox" aria-controls="dest-list" aria-expanded={open && items.length > 0} aria-autocomplete="list"
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => items.length && setOpen(true)}
        onKeyDown={(e) => {
          if (!open || !items.length) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % items.length); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + items.length) % items.length); }
          if (e.key === "Enter" && active >= 0) { e.preventDefault(); pick(items[active]); }
          if (e.key === "Escape") setOpen(false);
        }} />
      {loading && <span className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-slate-200 border-t-[var(--accent)]" />}
      {open && items.length > 0 && (
        <ul id="dest-list" role="listbox" className="absolute z-50 mt-2 max-h-[min(22rem,60vh)] w-full overflow-y-auto overscroll-contain rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
          {items.map((p, i) => (
            <li key={`${p.label}-${i}`} role="option" aria-selected={i === active}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)}
                className={`flex w-full items-center gap-3 px-4 py-2.5 text-left ${i === active ? "bg-slate-100 dark:bg-slate-700" : "hover:bg-slate-50 dark:hover:bg-slate-700"}`}>
                <span className="text-lg">📍</span>
                <span className="min-w-0"><b className="block truncate text-slate-900 dark:text-white">{p.name}</b>
                  <span className="block truncate text-sm text-slate-500">{[p.region !== p.name ? p.region : "", p.country].filter(Boolean).join(", ")}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
