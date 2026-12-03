/*
 * Cliente de Supabase (mismo proyecto que ChamuFlac; la URL y la clave publishable son públicas).
 * Detrás de este módulo para poder cambiar de proveedor sin tocar el resto.
 * NUNCA poner aquí claves secret/service_role.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://whvunvvspnbhwddesjqz.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_xxXTF0QResGSwV4VdZekfQ_-aq8nXHe";

let client: SupabaseClient | null = null;
/** Cliente del navegador (sesión guardada aparte de ChamuFlac). */
export function sb(): SupabaseClient {
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: "itinerarios-auth", persistSession: true, detectSessionInUrl: true, flowType: "pkce" } });
  return client;
}
/** Cliente sin sesión para el servidor (solo lecturas públicas, p. ej. viajes compartidos). */
export function sbServer(): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}
