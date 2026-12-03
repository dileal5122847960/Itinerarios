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

/*
 * Esquemas de lo que devuelve la IA. Son TOLERANTES: recortan textos largos, aceptan números
 * escritos como texto, normalizan horas («9.30», «9:30 h») y descartan solo la actividad que
 * esté mal, no el día entero.
 */
const coord = (max: number) => z.coerce.number().min(-max).max(max).optional().catch(undefined);
const txt = (n: number) => z.coerce.string().transform((x) => x.trim().slice(0, n));
const optTxt = (n: number) => txt(n).optional().catch(undefined);
const hhmm = z.coerce.string().transform((x, ctx) => {
  const m = x.match(/(\d{1,2})\s*[:.hH]\s*(\d{2})/) || x.match(/^(\d{1,2})$/);
  const h = m ? Number(m[1]) : NaN, min = m && m[2] ? Number(m[2]) : 0;
  if (!(h >= 0 && h <= 23 && min >= 0 && min <= 59)) { ctx.addIssue({ code: "custom", message: "hora" }); return z.NEVER; }
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
});
/** Lista donde cada elemento se valida por separado y los que fallan se descartan. */
function lenientList<T extends z.ZodType>(item: T, max: number) {
  return z.array(z.unknown()).catch([]).transform((arr) => arr
    .map((x) => item.safeParse(x)).filter((r) => r.success).map((r) => r.data as z.infer<T>).slice(0, max));
}
const withMapQuery = (o: unknown) => {
  if (o && typeof o === "object") {
    const r = o as Record<string, unknown>;
    if ((typeof r.mapQuery !== "string" || r.mapQuery.trim().length < 2) && typeof r.place === "string") return { ...r, mapQuery: r.place };
  }
  return o;
};

/** Otra opción para una actividad (misma zona, otro estilo). */
export const AlternativeSchema = z.preprocess(withMapQuery, z.object({
  place: txt(120).pipe(z.string().min(1)),
  description: txt(300).catch(""),
  cost: optTxt(60), // solo viajes viejos guardados: ya no se muestra
  mapQuery: txt(160).pipe(z.string().min(2)),
  lat: coord(90), lng: coord(180),
}));
export type Alternative = z.infer<typeof AlternativeSchema>;

export const ActivitySchema = z.preprocess(withMapQuery, z.object({
  time: hhmm,
  kind: z.enum(["visita", "comida", "paseo", "noche", "descanso", "excursion", "compras"]).catch("visita"),
  place: txt(120).pipe(z.string().min(1)),
  durationMin: z.coerce.number().transform((n) => Math.round(Math.min(720, Math.max(5, n)))).catch(60),
  description: txt(400).catch(""),
  tip: optTxt(300),
  cost: optTxt(60),
  booking: z.boolean().optional().catch(undefined),
  mapQuery: txt(160).pipe(z.string().min(2)),
  lat: coord(90), lng: coord(180), // aproximadas (de la IA); se verifican con OpenStreetMap
  alternatives: lenientList(AlternativeSchema, 3).optional(),
}));
export type Activity = z.infer<typeof ActivitySchema>;

export const DaySchema = z.object({
  type: z.literal("day"),
  number: z.coerce.number().int().min(1).max(14),
  date: z.string().nullable().optional().catch(null),
  zone: txt(120).catch(""),
  title: txt(140).catch(""),
  rainPlan: txt(400).catch(""),
  activities: lenientList(ActivitySchema, 12).pipe(z.array(z.any()).min(1)),
});
export type Day = Omit<z.infer<typeof DaySchema>, "activities"> & { activities: Activity[] };

export const SummarySchema = z.object({
  type: z.literal("summary"),
  destination: txt(120).pipe(z.string().min(1)),
  country: txt(80).catch(""),
  summary: txt(600).catch(""),
  currency: txt(10).catch(""),
  tips: lenientList(txt(200), 8),
  stay: lenientList(z.object({
    zone: txt(80).pipe(z.string().min(1)),
    why: txt(240).catch(""),
    lat: coord(90), lng: coord(180),
  }), 4).optional(),
});
export type Summary = z.infer<typeof SummarySchema>;
export type Stay = NonNullable<Summary["stay"]>[number];

/** Lo que el servidor le va mandando a la pantalla, línea por línea (NDJSON). */
export type Destination = { label: string; lat: number; lng: number };
export type StreamEvent =
  | { event: "place"; data: Destination }
  | { event: "summary"; data: Summary }
  | { event: "day"; data: Day }
  | { event: "error"; message: string }
  | { event: "done"; provider: string };
