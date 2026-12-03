/*
 * Búsqueda de alojamiento: arma enlaces a Booking, Airbnb y Google Hoteles con la zona, las
 * fechas y la cantidad de personas del viaje. No hay convenio ni API: solo abre la búsqueda.
 * (Más adelante se pueden cambiar por enlaces de afiliado sin tocar el resto.)
 */
export type StayTrip = { startDate?: string; days: number; travelers: string; kidsAges?: string };

function addDays(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Entrada el primer día y salida el último (mínimo una noche). */
export function stayDates(t: StayTrip) {
  if (!t.startDate) return null;
  return { checkin: t.startDate, checkout: addDays(t.startDate, Math.max(1, t.days - 1)) };
}

export function guests(t: StayTrip) {
  const kids = t.travelers === "familia" ? (t.kidsAges || "").match(/\d{1,2}/g)?.map(Number).filter((n) => n < 18) ?? [] : [];
  const adults = t.travelers === "solo" ? 1 : t.travelers === "amigos" ? 4 : 2;
  return { adults, kids };
}

export function stayLinks(zone: string, city: string, t: StayTrip) {
  const where = zone ? `${zone}, ${city}` : city;
  const d = stayDates(t), g = guests(t);
  const booking = new URLSearchParams({ ss: where, group_adults: String(g.adults), group_children: String(g.kids.length), no_rooms: "1" });
  if (d) { booking.set("checkin", d.checkin); booking.set("checkout", d.checkout); }
  g.kids.forEach((a) => booking.append("age", String(a)));
  const airbnb = new URLSearchParams({ adults: String(g.adults) });
  if (g.kids.length) airbnb.set("children", String(g.kids.length));
  if (d) { airbnb.set("checkin", d.checkin); airbnb.set("checkout", d.checkout); }
  return {
    booking: `https://www.booking.com/searchresults.html?${booking}`,
    airbnb: `https://www.airbnb.com/s/${encodeURIComponent(where)}/homes?${airbnb}`,
    google: `https://www.google.com/travel/search?q=${encodeURIComponent(`hoteles en ${where}`)}`,
  };
}
