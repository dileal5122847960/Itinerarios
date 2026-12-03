/* «Mis viajes»: guardar, listar, abrir y borrar viajes de la cuenta (tabla itin_trips, con RLS). */
import { sb } from "./supabase";
import type { Day, Destination, Summary } from "./types";
import type { FormValues } from "@/components/TripForm";

export type SavedTrip = { form: FormValues; summary: Summary | null; days: Day[]; place: Destination | null };
export type TripRow = { id: string; destination: string; days_count: number; start_date: string | null; updated_at: string; created_at: string };

const row = (t: SavedTrip) => ({
  destination: (t.summary?.destination || t.form.destination).slice(0, 160),
  days_count: t.form.days, start_date: t.form.startDate || null,
  form: t.form, summary: t.summary, days: t.days, place: t.place,
});

/** Guarda un viaje nuevo (devuelve su id) o actualiza uno existente. */
export async function saveTrip(t: SavedTrip, id?: string | null): Promise<string> {
  if (id) {
    const { error } = await sb().from("itin_trips").update(row(t)).eq("id", id);
    if (error) throw error;
    return id;
  }
  const { data, error } = await sb().from("itin_trips").insert(row(t)).select("id").single();
  if (error) throw error;
  return data.id as string;
}

export async function listTrips(): Promise<TripRow[]> {
  const { data, error } = await sb().from("itin_trips").select("id, destination, days_count, start_date, updated_at, created_at").order("updated_at", { ascending: false }).limit(300);
  if (error) throw error;
  return data as TripRow[];
}

export async function loadTrip(id: string): Promise<SavedTrip> {
  const { data, error } = await sb().from("itin_trips").select("form, summary, days, place").eq("id", id).single();
  if (error) throw error;
  return data as SavedTrip;
}

export async function deleteTrip(id: string) {
  const { error } = await sb().from("itin_trips").delete().eq("id", id);
  if (error) throw error;
}
