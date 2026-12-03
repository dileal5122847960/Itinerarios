/*
 * POST /api/itinerary — genera el itinerario y lo envía por partes (NDJSON):
 * primero el resumen y después cada día, apenas la IA lo termina. Cada parte se valida.
 * Límite simple por IP (en memoria) para cuidar el cupo de la IA; más adelante, por cuenta.
 */
import { TripRequestSchema, SummarySchema, DaySchema, type StreamEvent } from "@/lib/types";
import { getProvider, AIError } from "@/lib/ai";
import { SYSTEM, buildPrompt } from "@/lib/prompt";
import { verifyDestination } from "@/lib/places";
import { JsonObjects } from "@/lib/jsonstream";

const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = Number(process.env.RATE_LIMIT_PER_HOUR || 6);
const hits = new Map<string, number[]>();

function allowed(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_WINDOW) { hits.set(ip, list); return false; }
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear(); // que no crezca sin límite
  return true;
}

/** Lee un objeto de la IA como resumen o día (tolera comas finales sueltas). */
function parseObject(raw: string): StreamEvent | null {
  let obj: unknown;
  try { obj = JSON.parse(raw); } catch {
    try { obj = JSON.parse(raw.replace(/,\s*([}\]])/g, "$1")); } catch { return null; }
  }
  const s = SummarySchema.safeParse(obj);
  if (s.success) return { event: "summary", data: s.data };
  const d = DaySchema.safeParse(obj);
  if (d.success) return { event: "day", data: d.data };
  return null;
}

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Solicitud inválida." }, { status: 400 }); }
  const parsed = TripRequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Revisá los datos del viaje.", details: parsed.error.issues.slice(0, 5) }, { status: 400 });

  const ip = (request.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
  if (!allowed(ip)) return Response.json({ error: "Llegaste al límite de itinerarios por hora. Probá de nuevo más tarde." }, { status: 429 });

  // El destino tiene que existir (sin esto, la IA inventa uno). No se gasta cupo de la IA.
  const place = await verifyDestination(parsed.data.destination, parsed.data.lang);
  if (place === null) return Response.json({ error: `No encontramos «${parsed.data.destination}». Escribí una ciudad, región o país y elegilo de la lista.` }, { status: 422 });

  const provider = getProvider();
  const enc = new TextEncoder();
  const ctrl = new AbortController();
  request.signal?.addEventListener("abort", () => ctrl.abort());

  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: StreamEvent) => controller.enqueue(enc.encode(JSON.stringify(e) + "\n"));
      // Primero, el destino verificado: centra el mapa y sirve para el clima
      if (place) send({ event: "place", data: { label: place.label, lat: place.lat, lng: place.lng } });
      try {
        let days = 0, summary = false;
        // Si la IA responde algo que no se puede leer, se reintenta una vez sola
        for (let attempt = 1; attempt <= 2 && !days; attempt++) {
          const reader = new JsonObjects();
          const seen = new Set<number>();
          let raw = "";
          const handle = (txt: string) => {
            const e = parseObject(txt);
            if (!e) return;
            if (e.event === "summary") { if (summary) return; summary = true; }
            if (e.event === "day") { if (seen.has(e.data.number)) return; seen.add(e.data.number); days++; }
            send(e);
          };
          for await (const chunk of provider.stream({ system: SYSTEM, prompt: buildPrompt(parsed.data, place || undefined), signal: ctrl.signal })) {
            if (raw.length < 3000) raw += chunk;
            for (const o of reader.push(chunk)) handle(o);
          }
          if (!days) console.error(`itinerary: intento ${attempt} sin días válidos. Inicio de la respuesta:`, raw.slice(0, 1500));
        }
        if (!days) send({ event: "error", message: "La IA no devolvió un itinerario válido. Probá de nuevo. (código: FORMATO)" });
        send({ event: "done", provider: provider.name });
      } catch (err) {
        const code = err instanceof AIError ? err.code : "UNKNOWN";
        const msg = {
          QUOTA: "Se agotó el cupo gratuito de la IA por ahora. Probá más tarde.",
          NO_KEY: "Falta configurar la clave de la IA en el servidor (GEMINI_API_KEY).",
          BAD_KEY: "La clave de la IA no es válida o no tiene permiso. Revisá GEMINI_API_KEY.",
          NO_MODEL: "Ningún modelo de IA disponible para esta clave. Revisá GEMINI_MODEL.",
          UPSTREAM: "La IA no respondió bien. Probá de nuevo en un momento.",
          UNKNOWN: "No se pudo generar el itinerario. Probá de nuevo en un momento.",
        }[code] + ` (código: ${code})`;
        console.error("itinerary:", err);
        send({ event: "error", message: msg });
      } finally {
        controller.close();
      }
    },
    cancel() { ctrl.abort(); },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
