/*
 * Formatos de datos compartidos entre el servidor y la pantalla.
 * La IA responde en "JSON Lines": una línea de resumen y una línea por día. Cada línea se valida
 * con estos esquemas antes de mostrarla (lo que no cumple, se descarta).
 */
import { z } from "zod";

export const TRAVELERS = ["solo", "pareja", "familia", "amigos"] as const;
export const PACES = ["relajado", "equilibrado", "intenso"] as const;
export const BUDGETS = ["economico", "medio", "premium"] as const;
export const SCHEDULES = ["madrugador", "normal", "noctambulo"] as const;
export const INTERESTS = [
  "gastronomia", "museos", "historia", "naturaleza", "playa", "vida-nocturna", "compras",
  "arte", "arquitectura", "fotografia", "aventura", "relax", "joyas-ocultas", "mercados", "musica",
] as const;
export const RESTRICTIONS = ["sin-tacc", "vegetariano", "vegano", "movilidad-reducida", "mascota", "sin-alcohol"] as const;

/** Lo que completa el viajero (todo con límites, porque viaja hasta la IA). */
export const TripRequestSchema = z.object({
  destination: z.string().trim().min(2).max(80),
  days: z.number().int().min(1).max(14),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  travelers: z.enum(TRAVELERS),
  kidsAges: z.string().trim().max(40).optional().default(""),
  pace: z.enum(PACES),
  budget: z.enum(BUDGETS),
  schedule: z.enum(SCHEDULES).default("normal"),
  interests: z.array(z.enum(INTERESTS)).max(10).default([]),
  restrictions: z.array(z.enum(RESTRICTIONS)).max(6).default([]),
  base: z.string().trim().max(80).optional().default(""), // barrio u hotel donde se aloja
  notes: z.string().trim().max(300).optional().default(""),
  lang: z.string().regex(/^[a-z]{2}$/).default("es"),
});
export type TripRequest = z.infer<typeof TripRequestSchema>;

const coord = (max: number) => z.number().min(-max).max(max).optional().catch(undefined);

/** Otra opción para una actividad (misma zona, otro estilo o precio). */
export const AlternativeSchema = z.object({
  place: z.string().min(1).max(120),
  description: z.string().max(300).catch(""),
  cost: z.string().max(60).optional().catch(undefined),
  mapQuery: z.string().min(2).max(160),
  lat: coord(90), lng: coord(180),
});
export type Alternative = z.infer<typeof AlternativeSchema>;

export const ActivitySchema = z.object({
  time: z.string().regex(/^\d{1,2}:\d{2}$/),
  kind: z.enum(["visita", "comida", "paseo", "noche", "descanso", "excursion", "compras"]).catch("visita"),
  place: z.string().min(1).max(120),
  durationMin: z.number().int().min(5).max(720).catch(60),
  description: z.string().max(400).catch(""),
  tip: z.string().max(300).optional().catch(undefined),
  cost: z.string().max(60).optional().catch(undefined),
  booking: z.boolean().optional().catch(undefined),
  mapQuery: z.string().min(2).max(160),
  lat: coord(90), lng: coord(180), // aproximadas (de la IA); se verifican con OpenStreetMap
  alternatives: z.array(AlternativeSchema).max(3).optional().catch(undefined),
});
export type Activity = z.infer<typeof ActivitySchema>;

export const DaySchema = z.object({
  type: z.literal("day"),
  number: z.number().int().min(1).max(14),
  date: z.string().nullable().optional(),
  zone: z.string().max(120).catch(""),
  title: z.string().max(140).catch(""),
  rainPlan: z.string().max(400).catch(""),
  activities: z.array(ActivitySchema).min(1).max(12),
});
export type Day = z.infer<typeof DaySchema>;

export const SummarySchema = z.object({
  type: z.literal("summary"),
  destination: z.string().max(120),
  country: z.string().max(80).catch(""),
  summary: z.string().max(600).catch(""),
  currency: z.string().max(10).catch(""),
  tips: z.array(z.string().max(200)).max(8).catch([]),
  stay: z.array(z.object({
    zone: z.string().max(80),
    why: z.string().max(240).catch(""),
    lat: z.number().min(-90).max(90).optional().catch(undefined),
    lng: z.number().min(-180).max(180).optional().catch(undefined),
  })).max(4).optional().catch(undefined),
});
export type Stay = NonNullable<Summary["stay"]>[number];
export type Summary = z.infer<typeof SummarySchema>;

/** Lo que el servidor le va mandando a la pantalla, línea por línea (NDJSON). */
export type Destination = { label: string; lat: number; lng: number };
export type StreamEvent =
  | { event: "place"; data: Destination }
  | { event: "summary"; data: Summary }
  | { event: "day"; data: Day }
  | { event: "error"; message: string }
  | { event: "done"; provider: string };
