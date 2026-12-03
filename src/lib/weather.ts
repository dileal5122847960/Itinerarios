/*
 * Clima con Open-Meteo (gratis, sin clave). Hay pronóstico real hasta 16 días adelante;
 * si el viaje es más lejos, no se muestra (más adelante: clima típico de la época).
 */
import type { LatLng } from "./geo";

/** rain: % de probabilidad (pronóstico); mm: lluvia caída (clima típico); typical: dato de referencia, no pronóstico. */
export type DayWeather = { date: string; code: number; max: number; min: number; rain: number; mm?: number; typical?: boolean };

export async function forecast(at: LatLng, startDate: string, days: number): Promise<Map<string, DayWeather>> {
  const out = new Map<string, DayWeather>();
  const start = new Date(startDate + "T12:00:00");
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const last = new Date(start); last.setDate(start.getDate() + days - 1);
  const limit = new Date(today); limit.setDate(today.getDate() + 15);
  if (last < today || start > limit) return out;
  const from = start < today ? today : start;
  const to = last > limit ? limit : last;
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${at.lat}&longitude=${at.lng}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&start_date=${iso(from)}&end_date=${iso(to)}`);
    const j = await r.json();
    const d = j?.daily;
    (d?.time || []).forEach((date: string, i: number) => out.set(date, { date, code: d.weather_code[i], max: Math.round(d.temperature_2m_max[i]), min: Math.round(d.temperature_2m_min[i]), rain: d.precipitation_probability_max?.[i] ?? 0 }));
  } catch { /* sin clima */ }
  return out;
}

/**
 * Clima típico para fechas lejanas (más de 16 días): lo que hizo esos mismos días del año pasado
 * (Open-Meteo Archive, gratis). Es una referencia, no un pronóstico.
 */
export async function typicalWeather(at: LatLng, startDate: string, days: number): Promise<Map<string, DayWeather>> {
  const out = new Map<string, DayWeather>();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const start = new Date(startDate + "T12:00:00");
  const past = new Date(start);
  const limit = new Date(); limit.setDate(limit.getDate() - 7); // el archivo llega hasta hace unos días
  while (past > limit) past.setFullYear(past.getFullYear() - 1);
  const end = new Date(past); end.setDate(past.getDate() + days - 1);
  try {
    const r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${at.lat}&longitude=${at.lng}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&start_date=${iso(past)}&end_date=${iso(end)}`);
    const j = await r.json();
    const d = j?.daily;
    (d?.time || []).forEach((_: string, i: number) => {
      const real = new Date(start); real.setDate(start.getDate() + i);
      const mm = Math.round((d.precipitation_sum?.[i] ?? 0) * 10) / 10;
      out.set(iso(real), { date: iso(real), code: d.weather_code[i], max: Math.round(d.temperature_2m_max[i]), min: Math.round(d.temperature_2m_min[i]), rain: 0, mm, typical: true });
    });
  } catch { /* sin datos */ }
  return out;
}

/** Ícono y texto según el código WMO. */
export function describe(code: number): { icon: string; text: string; wet: boolean } {
  if (code === 0) return { icon: "☀️", text: "Despejado", wet: false };
  if (code <= 2) return { icon: "🌤️", text: "Algo nublado", wet: false };
  if (code === 3) return { icon: "☁️", text: "Nublado", wet: false };
  if (code <= 48) return { icon: "🌫️", text: "Niebla", wet: false };
  if (code <= 57) return { icon: "🌦️", text: "Llovizna", wet: true };
  if (code <= 67) return { icon: "🌧️", text: "Lluvia", wet: true };
  if (code <= 77) return { icon: "🌨️", text: "Nieve", wet: true };
  if (code <= 82) return { icon: "🌧️", text: "Chaparrones", wet: true };
  if (code <= 86) return { icon: "🌨️", text: "Nevadas", wet: true };
  return { icon: "⛈️", text: "Tormenta", wet: true };
}
