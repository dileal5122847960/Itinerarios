# Itinerarios — notas del proyecto

Generador de **itinerarios de viaje hiper-personalizados**. El dueño habla **español (Argentina, GMT-3)**: responder siempre
en español. Es el segundo proyecto del dueño (el primero, ChamuFlac, está en pausa en `dileal5122847960/chat-irc`).

@AGENTS.md

## Decisiones del dueño (03-12-2026)
- Stack: **Next.js 16 (App Router) + React 19 + Tailwind 4 + TypeScript**. Ojo: esta versión de Next es nueva
  (leer `node_modules/next/dist/docs/` antes de usar APIs). `cacheComponents` activo: nada de `Date`/`Math.random` al
  renderizar en el servidor (va en `useEffect`).
- **IA gratuita para empezar y cambiable después**: `src/lib/ai/` (interfaz `AIProvider`). Hoy: Gemini (Google AI Studio,
  `GEMINI_API_KEY`, modelo `GEMINI_MODEL`, por defecto `gemini-flash-lite-latest`) y `mock` (ejemplo sin IA, para probar).
  Cupo gratis incierto (20–500 pedidos/día según modelo): **un solo pedido por itinerario**.
- Reutilizar lo que ya hay del dueño: Supabase (cuentas, datos, captcha Turnstile), Vercel, Firebase, GitHub Actions,
  Capacitor/Electron para apps. Vercel Hobby no permite uso comercial (al cobrar: Pro o Cloudflare).

## Cómo funciona
- `POST /api/itinerary` (`src/app/api/itinerary/route.ts`): valida con zod (`src/lib/types.ts`), límite por IP en memoria,
  pide a la IA **JSON Lines** (1 línea resumen + 1 por día, `src/lib/prompt.ts`) y reenvía al navegador en **NDJSON**
  a medida que llega cada día.
- Navegador (`src/components/`): `Planner` (flujo, guarda el último viaje en localStorage), `TripForm`, `ItineraryView`
  (pestañas por día, tarjetas con horario, traslado estimado, consejo, Google Maps, plan B resaltado si llueve, compartir
  WhatsApp/copiar/PDF por impresión), `DayMap` (Leaflet + OpenStreetMap, solo en el navegador).
- Datos gratis en el navegador (`src/lib/geo.ts`, `weather.ts`): destino con Open-Meteo Geocoding; lugares con Photon
  (OpenStreetMap; «⚠️ sin verificar» si no existe); clima Open-Meteo (pronóstico ≤16 días); traslados por distancia.

## Forma de trabajar
- `npm run dev` / `npm run build` / `npm run lint`. Probar con `AI_PROVIDER=mock` (el entorno de Claude no llega a Google,
  OpenStreetMap ni Open-Meteo: el mapa y el clima solo se ven en la web publicada o en la PC del dueño).
- Secretos solo en Vercel (Environment Variables) o `.env.local` (ignorado por git). Nunca en el código ni en el chat.
- Commits con autor `Claude <noreply@anthropic.com>`. Publicar en `main` solo con el «sí» explícito del dueño.

## Próximas etapas (propuestas)
1. Publicar en Vercel con la clave de Gemini; probar con destinos reales.
2. Editar por partes («cambiá esta actividad», «rehacé el día 2»), cuentas y viajes guardados (Supabase), calendario .ics.
3. Viajes en grupo con votación, enlaces públicos con vista previa (SEO), afiliados, app Android con modo sin conexión.
4. Idiomas (es, en, pt, fr, it), plan premium y cobro.

## Decisiones del dueño (03-12-2026)

- **Sin precios**: la IA no muestra costos (no son exactos ni actualizados; en Argentina estaban mal). Regla 11 del prompt.
  `cost` queda en el esquema solo para viajes viejos guardados, pero no se muestra.
- **Alojamiento dentro de la página, sin enlaces a sitios ajenos**: la IA recomienda 3 zonas (`summary.stay`: zone, why, lat, lng);
  `LodgingModal` (ventana propia, portal en body) lista hoteles/hostels/casas/departamentos/moteles reales de
  OpenStreetMap (`src/lib/lodging.ts`, Overpass, sin precios ni disponibilidad) con filtros y mapa. Para precios y reservas
  haría falta un proveedor con convenio (Booking/Expedia/Hotelbeds): cambiar solo `lodging.ts`.
- **Sin enlaces a sitios ajenos** (solo queda compartir por WhatsApp): «📍 Ver en el mapa» marca el lugar en el mapa de la
  pantalla (`MapFocus` en DayMap; alternativas incluidas; «↩ Ver todo el día»). Mapas con atribución «© OpenStreetMap» en texto.
- **Colores (03-12-2026):** paleta A «Océano y coral» elegida por el dueño: fondo azul marino, encabezados `--head`,
  UN solo acento coral `--accent` (botones, selecciones, horas), tarjetas claras. Todo con variables en `globals.css`
  (hay paletas B y C de reserva con `<html data-palette="b|c">`). No volver a mezclar muchos colores.

## Cuentas y «Mis viajes» (03-12-2026)

- **Mismo Supabase que ChamuFlac** (`whvunvvspnbhwddesjqz`); todo lo de Itinerarios con prefijo `itin_`. Cliente en
  `src/lib/supabase.ts` (storageKey `itinerarios-auth`, PKCE). El trigger de ChamuFlac no crea perfil sin `nick`, así que
  entrar con Google desde Itinerarios no toca ChamuFlac (y la misma cuenta sirve en los dos).
- Solo **Google** por ahora: el ingreso con correo pasa por el captcha Turnstile de ChamuFlac (clave por dominio).
- Migración `supabase/migrations/0001_viajes.sql`: `itin_trips` (RLS por dueño, 300 por cuenta, ~400 KB), ya con `share_id`
  / `is_public` e `itin_shared_trip()` para el enlace público. Supabase → Auth → URL Configuration: Redirect URLs debe
  incluir `https://itinerarios-pied.vercel.app/**` y `http://localhost:3000/**`.
- Guardado automático al terminar de generar y al cambiar (alternativas); al ingresar se guarda el viaje en pantalla.
- Orden pedido por el dueño: 1) cuentas ✔ 2) enlace para compartir 3) editar el itinerario 4) varias ciudades.

## ⏸ Pausa del 03-12-2026 (para retomar)

- **Publicado en main** (0f72321): carrusel Commons, sin precios, alojamiento propio (OpenStreetMap vía `/api/lodging`),
  colores océano y coral, «Ver en el mapa», lector tolerante de la IA, lista de destinos completa.
- **En la rama `base`, SIN publicar** (f3291e0): cuentas con Google + «Mis viajes». Antes de publicar, el dueño debe:
  1) ejecutar `supabase/migrations/0001_viajes.sql` en Supabase → SQL Editor;
  2) agregar en Auth → URL Configuration → Redirect URLs: `https://itinerarios-pied.vercel.app/**` y `http://localhost:3000/**`
     (sin cambiar la Site URL, que es la de ChamuFlac).
  Después: probar la tabla real, pedir «sí, publica en main».
- **Siguiente:** 2) enlace para compartir (página `/v/<share_id>` con vista previa; usa `itin_shared_trip`), 3) editar el
  itinerario, 4) varias ciudades.
- **Pendiente de respuesta del dueño:** ¿sacar también el enlace de compartir por WhatsApp? Confirmar en la web publicada
  Bariloche (alojamiento con datos reales, zonas bien ubicadas) y que no vuelva el error «(código: FORMATO)».
