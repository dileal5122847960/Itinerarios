"use client";
/* Botón de cuenta arriba a la derecha: «Ingresar» o el menú con Mis viajes y Salir. */
import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { signInWithGoogle, signOut, displayName } from "@/lib/auth";

export default function AccountMenu({ user, ready, onMyTrips }: { user: User | null; ready: boolean; onMyTrips: () => void }) {
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  if (!ready) return <span className="h-10 w-28" />;
  if (!user) return (
    <div className="flex flex-col items-end">
      <button onClick={() => signInWithGoogle().catch(() => setErr("No se pudo abrir el ingreso con Google."))}
        className="flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[var(--head)] shadow-lg hover:bg-slate-100">
        <span aria-hidden className="text-base">G</span> Ingresar con Google
      </button>
      {err && <span className="mt-1 text-xs text-white">{err}</span>}
    </div>
  );
  const pic = user.user_metadata?.avatar_url as string | undefined;
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 rounded-full bg-white/15 py-1 pl-1 pr-3 text-sm font-semibold text-white ring-1 ring-white/30 backdrop-blur hover:bg-white/25">
        {pic
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={pic} alt="" referrerPolicy="no-referrer" className="h-8 w-8 rounded-full" />
          : <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--accent)] font-bold text-[var(--accent-ink)]">{displayName(user).slice(0, 1).toUpperCase()}</span>}
        {displayName(user)} ▾
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-52 overflow-hidden rounded-2xl bg-white py-1 text-slate-800 shadow-2xl ring-1 ring-slate-200">
          <p className="truncate px-4 py-2 text-xs text-slate-500">{user.email}</p>
          <button className="block w-full px-4 py-2.5 text-left text-sm font-semibold hover:bg-slate-100" onClick={() => { setOpen(false); onMyTrips(); }}>🧳 Mis viajes</button>
          <button className="block w-full px-4 py-2.5 text-left text-sm font-semibold hover:bg-slate-100" onClick={() => { setOpen(false); signOut(); }}>↪ Salir</button>
        </div>
      )}
    </div>
  );
}
