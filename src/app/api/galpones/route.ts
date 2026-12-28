import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const DEFAULT_GALPONES = ["Galpón 1", "Galpón 2", "Galpón 3"];

export async function GET() {
  try {
    let list = await prisma.galpon.findMany({
      where: { activo: true },
      orderBy: { createdAt: "asc" },
    });

    if (list.length === 0) {
      for (const nombre of DEFAULT_GALPONES) {
        await prisma.galpon.upsert({
          where: { nombre },
          update: { activo: true },
          create: { nombre, activo: true },
        });
      }
      list = await prisma.galpon.findMany({
        where: { activo: true },
        orderBy: { createdAt: "asc" },
      });
    }

    return NextResponse.json(list.map((g) => g.nombre));
  } catch (error) {
    console.error("GET /api/galpones error:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los galpones." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const nombre = String(body.nombre || "").trim();
    if (!nombre) {
      return NextResponse.json(
        { error: "Nombre de galpón requerido." },
        { status: 400 }
      );
    }

    await prisma.galpon.upsert({
      where: { nombre },
      update: { activo: true },
      create: { nombre, activo: true },
    });

    const list = await prisma.galpon.findMany({
      where: { activo: true },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(list.map((g) => g.nombre), { status: 201 });
  } catch (error) {
    console.error("POST /api/galpones error:", error);
    return NextResponse.json(
      { error: "No se pudo crear el galpón." },
      { status: 500 }
    );
  }
}
