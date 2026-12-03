/*
 * Modo de prueba: responde un itinerario de ejemplo (Lisboa) sin llamar a ninguna IA.
 * Sirve para desarrollar y probar sin gastar cupo ni necesitar clave. Se activa con
 * AI_PROVIDER=mock o cuando no hay GEMINI_API_KEY.
 */
import type { AIProvider } from "./index";

const SAMPLE = [
  { type: "summary", destination: "Lisboa, Portugal", country: "Portugal",
    summary: "Ruta de ejemplo agrupada por barrios: miradores, tranvía 28, pasteles de nata y fado. (Modo de prueba: sin IA real.)",
    tips: ["Comprá la tarjeta Viva Viagem para metro y tranvías.", "Usá calzado cómodo: hay muchas subidas."],
    stay: [
      { zone: "Baixa / Chiado", why: "Céntrico y plano, a pie de casi todo y con metro.", lat: 38.7105, lng: -9.1400 },
      { zone: "Alfama", why: "Encanto de barrio antiguo y fado; tiene cuestas.", lat: 38.7118, lng: -9.1300 },
      { zone: "Príncipe Real", why: "Tranquilo, con cafés y miradores, cerca del Barrio Alto.", lat: 38.7167, lng: -9.1480 },
    ] },
  { type: "day", number: 1, zone: "Baixa y Alfama", title: "El Lisboa clásico", rainPlan: "Museo Nacional del Azulejo y almuerzo en el Mercado da Ribeira.",
    activities: [
      { time: "09:30", kind: "visita", place: "Castillo de San Jorge", durationMin: 120, description: "Murallas y vistas de toda la ciudad.", tip: "Comprá la entrada online para evitar la fila.", booking: true, mapQuery: "Castelo de São Jorge, Lisboa", lat: 38.7139, lng: -9.1335,
        alternatives: [{ place: "Miradouro da Graça", description: "Mirador gratuito con vista al castillo y al río.", mapQuery: "Miradouro da Graça, Lisboa", lat: 38.7163, lng: -9.1313 },
          { place: "Museo de Artes Decorativas", description: "Palacio con azulejos y muebles antiguos, bajo techo.", mapQuery: "Museu de Artes Decorativas Portuguesas, Lisboa", lat: 38.7118, lng: -9.1308 }] },
      { time: "12:00", kind: "paseo", place: "Mirador de Santa Luzia", durationMin: 30, description: "Uno de los miradores más lindos sobre Alfama y el río.", mapQuery: "Miradouro de Santa Luzia, Lisboa", lat: 38.7118, lng: -9.1301 },
      { time: "13:00", kind: "comida", place: "Taberna da Rua das Flores", durationMin: 75, description: "Cocina portuguesa de mercado, platos para compartir.", tip: "No toman reservas: llegá temprano.", mapQuery: "Taberna da Rua das Flores, Lisboa", lat: 38.7105, lng: -9.1428 },
      { time: "15:30", kind: "paseo", place: "Praça do Comércio", durationMin: 60, description: "La gran plaza junto al Tajo y el Arco da Rua Augusta.", mapQuery: "Praça do Comércio, Lisboa", lat: 38.7075, lng: -9.1364 },
      { time: "20:30", kind: "noche", place: "Casa de fado en Alfama", durationMin: 120, description: "Cena con fado en vivo en el barrio más antiguo.", tip: "Reservá con anticipación.", booking: true, mapQuery: "Clube de Fado, Lisboa", lat: 38.7105, lng: -9.1290 },
    ] },
  { type: "day", number: 2, zone: "Belém", title: "Descubrimientos y pasteles", rainPlan: "Museo de los Coches y el MAAT (cubierto).",
    activities: [
      { time: "09:30", kind: "visita", place: "Monasterio de los Jerónimos", durationMin: 90, description: "Obra maestra del estilo manuelino.", tip: "Llegá a la apertura: después hay mucha fila.", booking: true, mapQuery: "Mosteiro dos Jerónimos, Lisboa" },
      { time: "11:15", kind: "comida", place: "Pastéis de Belém", durationMin: 30, description: "Los pasteles de nata originales desde 1837.", mapQuery: "Pastéis de Belém, Lisboa" },
      { time: "12:00", kind: "visita", place: "Torre de Belém", durationMin: 60, description: "Símbolo de la era de los descubrimientos, junto al río.", mapQuery: "Torre de Belém, Lisboa" },
      { time: "16:00", kind: "paseo", place: "LX Factory", durationMin: 120, description: "Antigua fábrica con librerías, diseño y cafés.", mapQuery: "LX Factory, Lisboa" },
    ] },
];

export function mockProvider(): AIProvider {
  return {
    name: "mock",
    async *stream({ prompt }) {
      const days = Number(/Cantidad de días: (\d+)/.exec(prompt)?.[1] || 2);
      const picked = SAMPLE.filter((x) => x.type === "summary" || (x as { number: number }).number <= days);
      // MOCK_STYLE=messy: imita respuestas desprolijas de una IA real (para probar el lector tolerante)
      const lines = process.env.MOCK_STYLE === "messy"
        ? ["```json\n", ...picked.map((x, i) => {
            if (x.type !== "day") return JSON.stringify(x, null, 2) + ",\n";
            const acts = (x.activities as Record<string, unknown>[]).map((a, j) => j === 0 ? { ...a, time: "9.30 h", durationMin: "90" } : j === 1 ? { kind: "paseo" } : a);
            return JSON.stringify({ ...x, number: String(x.number), activities: acts }, null, i % 2 ? 2 : 0) + "\n";
          }), "```\n"]
        : picked.map((x) => JSON.stringify(x) + "\n");
      for (const line of lines) {
        // En trozos, como una IA real
        for (let i = 0; i < line.length; i += 120) {
          await new Promise((r) => setTimeout(r, 40));
          yield line.slice(i, i + 120);
        }
      }
    },
  };
}
