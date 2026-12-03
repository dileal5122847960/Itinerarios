import Planner from "@/components/Planner";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:py-10">
      <header className="mb-6 text-center print:hidden">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          <span className="bg-gradient-to-r from-teal-600 to-sky-600 bg-clip-text text-transparent">Itinerarios</span> ✈️
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">Contanos cómo viajás y armamos tu viaje día por día: lugares reales, agrupados por zona, con mapa, clima y plan B.</p>
      </header>
      <Planner />
    </main>
  );
}
