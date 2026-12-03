import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Itinerarios — tu viaje día por día",
  description: "Generador de itinerarios de viaje hiper-personalizados: lugares reales agrupados por zona, horarios, mapa, clima y plan B.",
};
export const viewport: Viewport = { themeColor: "#0d9488" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
