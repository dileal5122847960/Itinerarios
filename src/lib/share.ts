/* Compartir: texto prolijo para WhatsApp (o copiar) a partir del itinerario. */
import type { Day, Summary } from "./types";
import { mapsSearchUrl } from "./geo";

const KIND_ICON: Record<string, string> = { visita: "🏛️", comida: "🍽️", paseo: "🚶", noche: "🌙", descanso: "☕", excursion: "🚌", compras: "🛍️" };
export const kindIcon = (k: string) => KIND_ICON[k] || "📍";

export function itineraryText(summary: Summary | null, days: Day[], withLinks = false) {
  const out: string[] = [];
  if (summary) out.push(`✈️ *${summary.destination}*`, summary.summary, "");
  for (const d of days) {
    out.push(`*Día ${d.number}${d.zone ? ` · ${d.zone}` : ""}*${d.title ? ` — ${d.title}` : ""}`);
    for (const a of d.activities) {
      out.push(`${a.time} ${kindIcon(a.kind)} ${a.place}${a.cost ? ` (${a.cost})` : ""}`);
      if (withLinks) out.push(`   ${mapsSearchUrl(a.mapQuery)}`);
    }
    if (d.rainPlan) out.push(`☔ Si llueve: ${d.rainPlan}`);
    out.push("");
  }
  out.push("Armado con Itinerarios");
  return out.join("\n");
}
