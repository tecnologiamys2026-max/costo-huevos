import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const records = await prisma.dailyRecord.findMany({
      orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json(records);
  } catch (error) {
    console.error("GET /api/records error:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los registros." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const record = await prisma.dailyRecord.create({
      data: {
        fecha: String(body.fecha),
        galpon: String(body.galpon || "Galpón 1").trim(),
        edadSemanas: Number(body.edadSemanas) || 0,
        aves: Number(body.aves) || 0,
        produccionHuevos: Number(body.produccionHuevos) || 0,
        huevosFosa: Number(body.huevosFosa) || 0,
        consumoKg: Number(body.consumoKg) || 0,
        mortalidad: Number(body.mortalidad) || 0,
        otrosGastosDia: Number(body.otrosGastosDia) || 0,
        costoGallinaDiarioOverride:
          body.costoGallinaDiarioOverride !== null &&
          body.costoGallinaDiarioOverride !== undefined &&
          body.costoGallinaDiarioOverride !== ""
            ? Number(body.costoGallinaDiarioOverride)
            : null,
        notas: String(body.notas || "").trim(),
      },
    });
    return NextResponse.json(record, { status: 201 });
  } catch (error) {
    console.error("POST /api/records error:", error);
    return NextResponse.json(
      { error: "No se pudo guardar el registro." },
      { status: 500 }
    );
  }
}
