/* Logo y franja de ventajas (debajo del carrusel). */
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${small ? "text-xl" : "text-2xl"}`}>
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-lg text-[var(--head)] shadow-lg shadow-black/20">✈</span>
      <span className="text-white drop-shadow">Itinerarios</span>
    </span>
  );
}

const FEATURES = [
  ["📍", "Lugares reales", "Verificados en el mapa"],
  ["🧭", "Agrupados por zona", "Sin cruzar la ciudad"],
  ["☔", "Clima y plan B", "Por si llueve"],
  ["💬", "Para compartir", "WhatsApp o PDF"],
];

export function Features() {
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {FEATURES.map(([icon, title, text]) => (
        <li key={title} className="flex items-center gap-3 rounded-2xl bg-white/15 p-3 shadow-lg shadow-black/10 ring-1 ring-white/25 backdrop-blur">
          <span className="text-2xl">{icon}</span>
          <span><b className="block text-sm text-white">{title}</b><span className="text-xs text-white/80 sm:text-sm">{text}</span></span>
        </li>
      ))}
    </ul>
  );
}
