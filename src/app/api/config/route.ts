import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PARAMETROS_DEFAULT } from "@/lib/eggCalculator";

export async function GET() {
  try {
    let config = await prisma.farmConfig.findUnique({ where: { id: 1 } });
    if (!config) {
      config = await prisma.farmConfig.create({
        data: { id: 1, ...PARAMETROS_DEFAULT },
      });
    }
    return NextResponse.json(config);
  } catch (error) {
    console.error("GET /api/config error:", error);
    return NextResponse.json(
      { error: "No se pudo leer la configuración de la base de datos." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const config = await prisma.farmConfig.upsert({
      where: { id: 1 },
      update: {
        huevosPorCaja: Number(body.huevosPorCaja) || 360,
        precioAlimentoKg: Number(body.precioAlimentoKg) || 0,
        pagoPersonalPeriodo: Number(body.pagoPersonalPeriodo) || 0,
        diasPeriodoPersonal: Math.max(1, Number(body.diasPeriodoPersonal) || 7),
        separadoresPorCaja: Number(body.separadoresPorCaja) || 0,
        precioBultoSeparadores: Number(body.precioBultoSeparadores) || 0,
        unidadesPorBulto: Math.max(1, Number(body.unidadesPorBulto) || 144),
        costoCajaCartonExtra: Number(body.costoCajaCartonExtra) || 0,
        modoAmortizacion:
          body.modoAmortizacion === "automatico"
            ? "automatico"
            : "manual_diario",
        costoGallinaManualDiario: Number(body.costoGallinaManualDiario) || 0,
        valorGallinaLista: Number(body.valorGallinaLista) || 0,
        valorDescarte: Number(body.valorDescarte) || 0,
        diasCicloPostura: Math.max(1, Number(body.diasCicloPostura) || 365),
        gastosExtrasJson:
          typeof body.gastosExtrasJson === "string"
            ? body.gastosExtrasJson
            : JSON.stringify(Array.isArray(body.gastosExtras) ? body.gastosExtras : []),
      },
      create: {
        id: 1,
        ...PARAMETROS_DEFAULT,
        gastosExtrasJson: "[]",
      },
    });
    return NextResponse.json(config);
  } catch (error) {
    console.error("PUT /api/config error:", error);
    return NextResponse.json(
      { error: "No se pudo guardar la configuración." },
      { status: 500 }
    );
  }
}
