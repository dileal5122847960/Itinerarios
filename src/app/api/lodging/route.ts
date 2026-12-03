/* POST /api/lodging {lat, lng, radius} → alojamientos cercanos (OpenStreetMap, vía el servidor). */
import { z } from "zod";
import { lodgingNear } from "@/lib/lodging-server";

const Body = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), radius: z.number().int().min(200).max(6000) });
const hits = new Map<string, number[]>();

export async function POST(request: Request) {
  const b = Body.safeParse(await request.json().catch(() => null));
  if (!b.success) return Response.json({ error: "Datos inválidos." }, { status: 400 });
  const ip = (request.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
  const now = Date.now(), list = (hits.get(ip) || []).filter((t) => now - t < 3600_000);
  if (list.length >= 60) return Response.json({ error: "Demasiadas consultas. Probá en un rato." }, { status: 429 });
  list.push(now); hits.set(ip, list); if (hits.size > 5000) hits.clear();
  try {
    return Response.json({ items: await lodgingNear(b.data.lat, b.data.lng, b.data.radius) });
  } catch (err) {
    console.error("lodging:", err);
    return Response.json({ error: "No se pudo consultar." }, { status: 502 });
  }
}
