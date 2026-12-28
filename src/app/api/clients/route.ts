import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    let clients = await prisma.client.findMany({
      orderBy: { nombre: "asc" },
    });

    if (clients.length === 0) {
      const sales = await prisma.saleRecord.findMany({
        select: { cliente: true },
        distinct: ["cliente"],
      });
      for (const s of sales) {
        const nombre = s.cliente.trim();
        if (nombre) {
          await prisma.client.upsert({
            where: { nombre },
            update: {},
            create: { nombre },
          });
        }
      }
      clients = await prisma.client.findMany({
        orderBy: { nombre: "asc" },
      });
    }

    return NextResponse.json(clients);
  } catch (error) {
    console.error("GET /api/clients error:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los clientes." },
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
        { error: "El nombre del cliente es obligatorio." },
        { status: 400 }
      );
    }

    const client = await prisma.client.upsert({
      where: { nombre },
      update: {
        telefono: String(body.telefono || "").trim(),
        notas: String(body.notas || "").trim(),
      },
      create: {
        nombre,
        telefono: String(body.telefono || "").trim(),
        notas: String(body.notas || "").trim(),
      },
    });

    return NextResponse.json(client, { status: 201 });
  } catch (error) {
    console.error("POST /api/clients error:", error);
    return NextResponse.json(
      { error: "No se pudo guardar el cliente." },
      { status: 500 }
    );
  }
}
