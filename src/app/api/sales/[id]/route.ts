import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const cajasVendidas = Math.max(0, Number(body.cajasVendidas) || 0);
    const precioPorCaja = Math.max(0, Number(body.precioPorCaja) || 0);
    const totalVenta = cajasVendidas * precioPorCaja;

    const updated = await prisma.saleRecord.update({
      where: { id },
      data: {
        fecha: String(body.fecha),
        cliente: String(body.cliente || "Cliente general").trim(),
        cajasVendidas,
        precioPorCaja,
        totalVenta,
        estadoPago: body.estadoPago === "pendiente" ? "pendiente" : "pagado",
        notas: String(body.notas || "").trim(),
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/sales/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar la venta." },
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
    await prisma.saleRecord.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/sales/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo eliminar la venta." },
      { status: 500 }
    );
  }
}
