import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const entries = await prisma.supplyEntry.findMany({
      orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json(entries);
  } catch (error) {
    console.error("GET /api/supplies error:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los ingresos de insumos." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const tipo = body.tipo === "empaque" ? "empaque" : "alimento";
    const cantidadPaquetes = Math.max(0, Number(body.cantidadPaquetes) || 0);
    const unidadesPorPaquete = Math.max(
      1,
      Number(body.unidadesPorPaquete) || (tipo === "alimento" ? 40 : 144)
    );
    const totalUnidades = cantidadPaquetes * unidadesPorPaquete;

    const entry = await prisma.supplyEntry.create({
      data: {
        fecha: String(body.fecha),
        tipo,
        cantidadPaquetes,
        unidadesPorPaquete,
        totalUnidades,
        costoTotal: Math.max(0, Number(body.costoTotal) || 0),
        notas: String(body.notas || "").trim(),
      },
    });
    return NextResponse.json(entry, { status: 201 });
  } catch (error) {
    console.error("POST /api/supplies error:", error);
    return NextResponse.json(
      { error: "No se pudo guardar el ingreso de insumo." },
      { status: 500 }
    );
  }
}
