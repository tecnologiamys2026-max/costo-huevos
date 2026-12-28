import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HUEVOSAAM, C.A. · Control Avícola",
  description:
    "Sistema de control de producción y costos por caja de huevos — HUEVOSAAM, C.A. (RIF: J-50836349-3).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
