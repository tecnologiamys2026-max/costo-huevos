import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Control Avícola · Costo por Caja de Huevos",
  description:
    "Calculadora y control diario de costos de producción por caja de huevos (Alimento, Empaque, Personal y Amortización).",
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
