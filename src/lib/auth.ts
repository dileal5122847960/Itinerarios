"use client";
/* Sesión: ingreso con Google (vuelve a esta misma página) y salida. */
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { sb } from "./supabase";

export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const c = sb();
    c.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setReady(true); });
    const { data } = c.auth.onAuthStateChange((e, s) => {
      setUser(s?.user ?? null); setReady(true);
      // Al volver de Google la dirección trae ?code=…: se limpia
      if (e === "SIGNED_IN" && /[?&]code=/.test(location.search)) history.replaceState(null, "", location.pathname);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return { user, ready };
}

export async function signInWithGoogle() {
  try { localStorage.setItem("auth:return", location.pathname + location.search); } catch { /* sin almacenamiento */ }
  const { error } = await sb().auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/" } });
  if (error) throw error;
}

export const signOut = () => sb().auth.signOut();

export function displayName(u: User) {
  const m = u.user_metadata || {};
  return (m.full_name || m.name || u.email || "").split(" ")[0];
}
