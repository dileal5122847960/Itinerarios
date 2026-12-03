/*
 * Instrucciones para la IA. Formato fijo (JSON Lines) para dibujar tarjetas sin errores y
 * mostrar cada día apenas está listo. Las reglas apuntan a evitar los errores típicos:
 * lugares inventados, cruzar la ciudad varias veces el mismo día, horarios imposibles.
 */
import type { TripRequest } from "./types";
import type { Place } from "./places";

const LABELS: Record<string, string> = {
  solo: "una persona sola", pareja: "una pareja", familia: "una familia", amigos: "un grupo de amigos",
  relajado: "relajado (2 o 3 actividades por día, con tiempo libre)", equilibrado: "equilibrado (3 a 5 actividades por día)",
  intenso: "intenso (5 o más actividades por día)", economico: "económico", medio: "medio", premium: "premium",
  madrugador: "le gusta empezar temprano (8:00)", normal: "horarios normales (empieza 9:30)", noctambulo: "prefiere empezar tarde (11:00) y salir de noche",
  "sin-tacc": "celíaco (sin TACC / sin gluten)", vegetariano: "vegetariano", vegano: "vegano", "movilidad-reducida": "movilidad reducida (evitar escaleras y cuestas fuertes)",
  mascota: "viaja con mascota (lugares que admitan perros)", "sin-alcohol": "no toma alcohol",
  gastronomia: "gastronomía local", museos: "museos", historia: "historia", naturaleza: "naturaleza", playa: "playa", "vida-nocturna": "vida nocturna",
  compras: "compras", arte: "arte", arquitectura: "arquitectura", fotografia: "fotografía", aventura: "aventura y deportes", relax: "relax y bienestar",
  "joyas-ocultas": "lugares poco turísticos (joyas ocultas)", mercados: "mercados y ferias", musica: "música en vivo",
};
const L = (k: string) => LABELS[k] || k;

export const SYSTEM = `Eres un planificador de viajes experto y meticuloso. Armas itinerarios día por día, realistas y personalizados.

REGLAS IMPORTANTES
1. Solo lugares REALES y conocidos que existan hoy (museos, restaurantes, miradores, mercados, parques). Si no estás seguro de que un restaurante concreto exista, propón una zona o un tipo de lugar real y conocido en vez de inventar un nombre.
2. Agrupa cada día por ZONA o barrio: las actividades de un mismo día deben estar cerca entre sí, en un orden lógico de recorrido. No cruces la ciudad de punta a punta.
3. Horarios realistas en formato HH:MM, respetando las costumbres locales de comidas (por ejemplo en España se almuerza 14:00 y se cena 21:00) y los horarios habituales de apertura. Deja tiempo para traslados.
4. Respeta el ritmo, el presupuesto, los intereses y TODAS las restricciones (dieta, movilidad, mascota, niños).
5. Cada día incluye un "rainPlan": una alternativa bajo techo en la misma zona por si llueve o hay cansancio.
6. "tip" es un consejo práctico y concreto (reservar, mejor horario, qué pedir).
7. "mapQuery" es el nombre exacto del lugar más la ciudad, tal como se buscaría en un mapa (en el idioma local si es más preciso).
8. "lat" y "lng": coordenadas reales aproximadas del lugar (4 decimales).
9. Cada actividad trae "alternatives": 2 opciones reales en la MISMA zona y franja horaria, de otro estilo (por ejemplo una más sencilla y otra bajo techo o distinta). Cortas.
10. En el resumen, "stay": 3 zonas o barrios REALES recomendados para alojarse, pensados para este viajero (presupuesto, quién viaja, intereses y cercanía a lo que va a visitar). "why" explica en 1 frase por qué conviene; "lat" y "lng" son las coordenadas del centro de esa zona (4 decimales).
11. NUNCA incluyas precios, montos, tarifas ni costos en ningún campo ni texto (ni en tips, ni en descripciones): cambian seguido y no se pueden garantizar. Como mucho, "gratis" en la descripción si la entrada es libre.

FORMATO DE RESPUESTA (obligatorio)
Responde SOLO con líneas JSON (JSON Lines), sin texto antes ni después, sin \`\`\` ni comentarios. Una línea por objeto:
Línea 1 (resumen): {"type":"summary","destination":"Ciudad, País","country":"País","summary":"2 o 3 frases","tips":["consejo general 1","consejo 2"],"stay":[{"zone":"Barrio","why":"por qué conviene","lat":38.7110,"lng":-9.1400}]}
Luego una línea por día: {"type":"day","number":1,"date":"YYYY-MM-DD o null","zone":"barrio o zona principal","title":"título corto del día","rainPlan":"alternativa bajo techo","activities":[{"time":"09:30","kind":"visita|comida|paseo|noche|descanso|excursion|compras","place":"nombre real","durationMin":90,"description":"1 o 2 frases útiles","tip":"consejo","booking":true,"mapQuery":"Nombre del lugar, Ciudad","lat":38.7139,"lng":-9.1334,"alternatives":[{"place":"otro lugar real","description":"1 frase","mapQuery":"Lugar, Ciudad","lat":38.71,"lng":-9.13}]}]}
Incluye almuerzo y cena como actividades "comida" (adaptadas a la dieta). Escribe los textos en el idioma indicado.`;

export function buildPrompt(r: TripRequest, place?: Place): string {
  const lines = [
    place ? `Destino: ${place.label} (coordenadas ${place.lat.toFixed(3)}, ${place.lng.toFixed(3)}). Es este lugar exacto, no otro con el mismo nombre.` : `Destino: ${r.destination}`,
    `Cantidad de días: ${r.days}`,
    r.startDate ? `Fecha de inicio: ${r.startDate} (usa fechas reales en "date" y ten en cuenta el día de la semana: cierres de museos, mercados que abren ciertos días)` : `Sin fechas definidas ("date": null)`,
    `Viajan: ${L(r.travelers)}${r.travelers === "familia" && r.kidsAges ? ` (edades de los chicos: ${r.kidsAges})` : ""}`,
    `Ritmo: ${L(r.pace)}`,
    `Presupuesto: ${L(r.budget)}`,
    `Horarios: ${L(r.schedule)}`,
    `Intereses: ${r.interests.length ? r.interests.map(L).join(", ") : "variados"}`,
    `Restricciones: ${r.restrictions.length ? r.restrictions.map(L).join(", ") : "ninguna"}`,
    r.base ? `Se aloja en: ${r.base} (empieza y termina los días cerca de ahí cuando tenga sentido)` : "",
    r.notes ? `Pedido especial del viajero: ${r.notes}` : "",
    `Idioma de los textos: ${r.lang === "es" ? "español rioplatense neutro" : r.lang}`,
  ].filter(Boolean);
  return lines.join("\n") + "\n\nArma el itinerario completo siguiendo exactamente el formato.";
}
