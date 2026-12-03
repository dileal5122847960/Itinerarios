/* Portada: título, dibujo de paisaje con avión y lo que hace la app. */
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${small ? "text-xl" : "text-2xl"}`}>
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-teal-500 to-sky-600 text-lg text-white shadow-md shadow-teal-600/30">✈</span>
      <span className="bg-gradient-to-r from-teal-700 to-sky-700 bg-clip-text text-transparent dark:from-teal-300 dark:to-sky-300">Itinerarios</span>
    </span>
  );
}

function Landscape() {
  return (
    <svg viewBox="0 0 400 220" className="mx-auto w-full max-w-md drop-shadow-xl lg:max-w-none" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#38bdf8" /><stop offset=".6" stopColor="#fbcfe8" /><stop offset="1" stopColor="#fed7aa" /></linearGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2dd4bf" /><stop offset="1" stopColor="#0f766e" /></linearGradient>
        <clipPath id="r"><rect width="400" height="220" rx="28" /></clipPath>
      </defs>
      <g clipPath="url(#r)">
        <rect width="400" height="220" fill="url(#sky)" />
        <circle cx="300" cy="120" r="38" fill="#fde68a" opacity=".95" />
        <path d="M0 150 L70 85 L120 130 L180 70 L250 140 L300 105 L400 160 V220 H0Z" fill="#0d9488" opacity=".55" />
        <path d="M0 165 L60 125 L130 160 L210 115 L290 165 L350 140 L400 170 V220 H0Z" fill="#115e59" opacity=".75" />
        <rect y="178" width="400" height="42" fill="url(#sea)" />
        <path d="M20 195 h40 M90 205 h55 M190 192 h35 M260 206 h50 M330 196 h40" stroke="#ccfbf1" strokeWidth="3" strokeLinecap="round" opacity=".7" />
        <path d="M40 70 C 120 20, 200 30, 255 60" fill="none" stroke="#fff" strokeWidth="2.5" strokeDasharray="6 7" opacity=".9" />
        <g className="plane-float"><text x="250" y="70" fontSize="34">✈️</text></g>
        <g fill="#fff" opacity=".9"><circle cx="95" cy="45" r="10" /><circle cx="110" cy="40" r="13" /><circle cx="126" cy="46" r="9" /></g>
        <g>
          <circle cx="78" cy="118" r="11" fill="#e11d48" stroke="#fff" strokeWidth="3" /><text x="74" y="123" fontSize="12" fill="#fff" fontWeight="700">1</text>
          <circle cx="190" cy="96" r="11" fill="#f59e0b" stroke="#fff" strokeWidth="3" /><text x="186" y="101" fontSize="12" fill="#fff" fontWeight="700">2</text>
          <circle cx="252" cy="150" r="11" fill="#7c3aed" stroke="#fff" strokeWidth="3" /><text x="248" y="155" fontSize="12" fill="#fff" fontWeight="700">3</text>
          <path d="M86 116 Q140 80 180 96 M198 102 Q235 120 244 142" fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="4 5" />
        </g>
      </g>
    </svg>
  );
}

const FEATURES = [
  ["📍", "Lugares reales", "Verificados en el mapa, no inventados."],
  ["🧭", "Agrupados por zona", "Sin cruzar la ciudad de punta a punta."],
  ["☔", "Clima y plan B", "Si llueve, una alternativa bajo techo."],
  ["💬", "Listo para compartir", "WhatsApp o PDF en un toque."],
];

export default function Hero() {
  return (
    <section className="space-y-6">
      <Logo />
      <div className="space-y-3">
        <h1 className="text-4xl font-black leading-[1.05] tracking-tight text-slate-900 sm:text-5xl dark:text-white">
          Tu viaje,{" "}
          <span className="bg-gradient-to-r from-teal-600 via-sky-600 to-orange-500 bg-clip-text text-transparent">hecho a tu medida</span>
        </h1>
        <p className="text-lg text-slate-600 dark:text-slate-300">Contanos cómo viajás y te armamos un itinerario día por día, con horarios, mapa y consejos de quien conoce el lugar.</p>
      </div>
      <Landscape />
      <ul className="hidden gap-3 sm:grid sm:grid-cols-2">
        {FEATURES.map(([icon, title, text]) => (
          <li key={title} className="flex gap-3 rounded-2xl bg-white/60 p-3 shadow-sm ring-1 ring-white/70 backdrop-blur dark:bg-slate-800/50 dark:ring-slate-700">
            <span className="text-2xl">{icon}</span>
            <span><b className="block text-sm text-slate-900 dark:text-white">{title}</b><span className="text-sm text-slate-600 dark:text-slate-300">{text}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}
