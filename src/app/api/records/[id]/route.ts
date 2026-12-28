import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const updated = await prisma.dailyRecord.update({
      where: { id },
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
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/records/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el registro." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.dailyRecord.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/records/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo eliminar el registro." },
      { status: 500 }
    );
  }
}
