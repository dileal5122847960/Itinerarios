/* Textos de las opciones del formulario (español; más adelante, los otros idiomas). */
export const TRAVELER_LABELS = { solo: "🧍 Solo", pareja: "💑 En pareja", familia: "👨‍👩‍👧 En familia", amigos: "👯 Con amigos" } as const;
export const PACE_LABELS = { relajado: "🐢 Relajado", equilibrado: "🚶 Equilibrado", intenso: "🏃 Intenso" } as const;
export const PACE_HINTS = { relajado: "2–3 actividades por día", equilibrado: "3–5 por día", intenso: "5 o más por día" } as const;
export const BUDGET_LABELS = { economico: "💵 Económico", medio: "💳 Medio", premium: "💎 Premium" } as const;
export const SCHEDULE_LABELS = { madrugador: "🌅 Madrugador", normal: "🕘 Normal", noctambulo: "🌙 Noctámbulo" } as const;
export const INTEREST_LABELS: Record<string, string> = {
  gastronomia: "🍷 Gastronomía", museos: "🖼️ Museos", historia: "🏰 Historia", naturaleza: "🌿 Naturaleza", playa: "🏖️ Playa",
  "vida-nocturna": "🍸 Vida nocturna", compras: "🛍️ Compras", arte: "🎨 Arte", arquitectura: "🏛️ Arquitectura", fotografia: "📷 Fotografía",
  aventura: "🧗 Aventura", relax: "🧖 Relax", "joyas-ocultas": "💎 Joyas ocultas", mercados: "🧺 Mercados", musica: "🎶 Música en vivo",
};
export const RESTRICTION_LABELS: Record<string, string> = {
  "sin-tacc": "🌾 Sin TACC", vegetariano: "🥦 Vegetariano", vegano: "🌱 Vegano", "movilidad-reducida": "♿ Movilidad reducida",
  mascota: "🐶 Con mascota", "sin-alcohol": "🚫🍺 Sin alcohol",
};
export const LOADING_MESSAGES = [
  "Buscando los mejores lugares para tu perfil…", "Agrupando atracciones por barrio…", "Ordenando el recorrido para no cruzar la ciudad…",
  "Acomodando horarios de comidas a las costumbres locales…", "Armando un plan B por si llueve…", "Sumando consejos de viajeros locales…",
];
