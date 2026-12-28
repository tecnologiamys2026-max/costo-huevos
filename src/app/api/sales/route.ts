import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const sales = await prisma.saleRecord.findMany({
      orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json(sales);
  } catch (error) {
    console.error("GET /api/sales error:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar las ventas." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const cajasVendidas = Math.max(0, Number(body.cajasVendidas) || 0);
    const precioPorCaja = Math.max(0, Number(body.precioPorCaja) || 0);
    const totalVenta = cajasVendidas * precioPorCaja;
    const clienteNombre = String(body.cliente || "Cliente general").trim();

    await prisma.client.upsert({
      where: { nombre: clienteNombre },
      update: {},
      create: { nombre: clienteNombre },
    });

    const sale = await prisma.saleRecord.create({
      data: {
        fecha: String(body.fecha),
        cliente: clienteNombre,
        cajasVendidas,
        precioPorCaja,
        totalVenta,
        estadoPago: body.estadoPago === "pendiente" ? "pendiente" : "pagado",
        notas: String(body.notas || "").trim(),
      },
    });
    return NextResponse.json(sale, { status: 201 });
  } catch (error) {
    console.error("POST /api/sales error:", error);
    return NextResponse.json(
      { error: "No se pudo guardar la venta." },
      { status: 500 }
    );
  }
}
