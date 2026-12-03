# Itinerarios ✈️

Generador de itinerarios de viaje hiper-personalizados: contás cómo viajás (quiénes, ritmo, presupuesto, intereses,
restricciones) y arma tu viaje día por día, con lugares reales agrupados por zona, horarios, mapa, clima y plan B.

## Para correrlo
```bash
npm install
cp .env.example .env.local   # y completar GEMINI_API_KEY (o AI_PROVIDER=mock para probar sin IA)
npm run dev
```
Abrí http://localhost:3000.

## Tecnología
Next.js 16 · React 19 · Tailwind 4 · Leaflet + OpenStreetMap · Open-Meteo · IA intercambiable (`src/lib/ai/`).
