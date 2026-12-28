export type ModoAmortizacion = "manual_diario" | "automatico";

export interface ParametrosGranja {
  huevosPorCaja: number; // A3: 360
  precioAlimentoKg: number; // A4: 0.60
  pagoPersonalPeriodo: number; // A5: 500
  diasPeriodoPersonal: number; // A6: 7
  separadoresPorCaja: number; // A7: 14
  precioBultoSeparadores: number; // A8: 7.50
  unidadesPorBulto: number; // A9: 144
  costoCajaCartonExtra: number; // Opcional por caja (caja/cinta)
  modoAmortizacion: ModoAmortizacion;
  costoGallinaManualDiario: number; // M3: 145
  valorGallinaLista: number; // Ej: 7.00
  valorDescarte: number; // Ej: 3.00
  diasCicloPostura: number; // Ej: 365
}

export interface RegistroDiarioInput {
  id: string;
  fecha: string;
  galpon: string;
  edadSemanas: number;
  aves: number;
  produccionHuevos: number;
  consumoKg: number;
  mortalidad: number;
  costoGallinaDiarioOverride?: number | null;
  notas?: string;
}

export interface ResultadoCalculo {
  porcentajePostura: number;
  gramosPorAve: number;
  kilosPorCaja: number;
  cajasProducidas: number;
  costoGallinaDiarioUsado: number;
  costoAlimentoPorCaja: number;
  costoPersonalPorCaja: number;
  costoEmpaquePorCaja: number;
  costoAmortizacionPorCaja: number;
  costoTotalPorCaja: number;
  costoPorCarton30: number;
  costoPorHuevo: number;
}

export interface RegistroDiarioCompleto extends RegistroDiarioInput {
  resultado: ResultadoCalculo;
}

export const PARAMETROS_DEFAULT: ParametrosGranja = {
  huevosPorCaja: 360,
  precioAlimentoKg: 0.6,
  pagoPersonalPeriodo: 500,
  diasPeriodoPersonal: 7,
  separadoresPorCaja: 14,
  precioBultoSeparadores: 7.5,
  unidadesPorBulto: 144,
  costoCajaCartonExtra: 0,
  modoAmortizacion: "manual_diario",
  costoGallinaManualDiario: 145,
  valorGallinaLista: 7,
  valorDescarte: 3,
  diasCicloPostura: 365,
};

export const REGISTRO_EJEMPLO_EXCEL: RegistroDiarioInput = {
  id: "ejemplo-excel-1",
  fecha: new Date().toISOString().slice(0, 10),
  galpon: "Galpón 1",
  edadSemanas: 26,
  aves: 6599,
  produccionHuevos: 5690,
  consumoKg: 680,
  mortalidad: 0,
  costoGallinaDiarioOverride: null,
  notas: "Registro base según hoja de Excel",
};

export function calcularCostoCaja(
  entrada: Pick<
    RegistroDiarioInput,
    "aves" | "produccionHuevos" | "consumoKg" | "costoGallinaDiarioOverride"
  >,
  params: ParametrosGranja
): ResultadoCalculo {
  const aves = Math.max(0, entrada.aves || 0);
  const produccion = Math.max(0, entrada.produccionHuevos || 0);
  const consumoKg = Math.max(0, entrada.consumoKg || 0);
  const huevosPorCaja = Math.max(1, params.huevosPorCaja || 360);

  const porcentajePostura = aves > 0 ? (produccion * 100) / aves : 0;
  const gramosPorAve = aves > 0 ? (consumoKg * 1000) / aves : 0;
  const kilosPorCaja = produccion > 0 ? (consumoKg / produccion) * huevosPorCaja : 0;
  const cajasProducidas = produccion / huevosPorCaja;

  const costoAlimentoPorCaja = kilosPorCaja * Math.max(0, params.precioAlimentoKg || 0);

  const pagoDiarioPersonal =
    params.diasPeriodoPersonal > 0
      ? Math.max(0, params.pagoPersonalPeriodo || 0) / params.diasPeriodoPersonal
      : 0;
  const costoPersonalPorCaja =
    cajasProducidas > 0 ? pagoDiarioPersonal / cajasProducidas : 0;

  const costoSeparadoresPorCaja =
    params.unidadesPorBulto > 0
      ? (Math.max(0, params.precioBultoSeparadores || 0) / params.unidadesPorBulto) *
        Math.max(0, params.separadoresPorCaja || 0)
      : 0;
  const costoEmpaquePorCaja =
    costoSeparadoresPorCaja + Math.max(0, params.costoCajaCartonExtra || 0);

  let costoGallinaDiarioUsado = 0;
  if (
    entrada.costoGallinaDiarioOverride !== undefined &&
    entrada.costoGallinaDiarioOverride !== null &&
    !Number.isNaN(entrada.costoGallinaDiarioOverride)
  ) {
    costoGallinaDiarioUsado = Math.max(0, entrada.costoGallinaDiarioOverride);
  } else if (params.modoAmortizacion === "automatico") {
    const desgastePorAve = Math.max(
      0,
      (params.valorGallinaLista || 0) - (params.valorDescarte || 0)
    );
    const dias = Math.max(1, params.diasCicloPostura || 365);
    costoGallinaDiarioUsado = (desgastePorAve / dias) * aves;
  } else {
    costoGallinaDiarioUsado = Math.max(0, params.costoGallinaManualDiario || 0);
  }

  const costoAmortizacionPorCaja =
    cajasProducidas > 0 ? costoGallinaDiarioUsado / cajasProducidas : 0;

  const costoTotalPorCaja =
    costoAlimentoPorCaja +
    costoPersonalPorCaja +
    costoEmpaquePorCaja +
    costoAmortizacionPorCaja;

  const cartonesPorCaja = huevosPorCaja / 30;
  const costoPorCarton30 =
    cartonesPorCaja > 0 ? costoTotalPorCaja / cartonesPorCaja : 0;
  const costoPorHuevo = costoTotalPorCaja / huevosPorCaja;

  return {
    porcentajePostura,
    gramosPorAve,
    kilosPorCaja,
    cajasProducidas,
    costoGallinaDiarioUsado,
    costoAlimentoPorCaja,
    costoPersonalPorCaja,
    costoEmpaquePorCaja,
    costoAmortizacionPorCaja,
    costoTotalPorCaja,
    costoPorCarton30,
    costoPorHuevo,
  };
}

export function exportarRegistrosCSV(registros: RegistroDiarioCompleto[]): string {
  const headers = [
    "Fecha",
    "Galpón",
    "Edad (sem)",
    "Aves",
    "Producción (huevos)",
    "% Postura",
    "Consumo (kg)",
    "Gr/Ave",
    "Kg/Caja",
    "Mortalidad",
    "Cajas Prod.",
    "Costo Gallina Diario ($)",
    "Alimento/Caja ($)",
    "Personal/Caja ($)",
    "Empaque/Caja ($)",
    "Amortización/Caja ($)",
    "TOTAL/Caja ($)",
    "Costo Cartón 30 ($)",
    "Notas",
  ];

  const rows = registros.map((r) => [
    r.fecha,
    `"${(r.galpon || "").replace(/"/g, '""')}"`,
    r.edadSemanas,
    r.aves,
    r.produccionHuevos,
    r.resultado.porcentajePostura.toFixed(2),
    r.consumoKg,
    r.resultado.gramosPorAve.toFixed(2),
    r.resultado.kilosPorCaja.toFixed(2),
    r.mortalidad,
    r.resultado.cajasProducidas.toFixed(2),
    r.resultado.costoGallinaDiarioUsado.toFixed(2),
    r.resultado.costoAlimentoPorCaja.toFixed(2),
    r.resultado.costoPersonalPorCaja.toFixed(2),
    r.resultado.costoEmpaquePorCaja.toFixed(2),
    r.resultado.costoAmortizacionPorCaja.toFixed(2),
    r.resultado.costoTotalPorCaja.toFixed(2),
    r.resultado.costoPorCarton30.toFixed(2),
    `"${(r.notas || "").replace(/"/g, '""')}"`,
  ]);

  return [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
}

export interface ConsolidadoDiaGranja {
  fecha: string;
  galpones: string[];
  totalAves: number;
  totalProduccion: number;
  totalConsumoKg: number;
  totalMortalidad: number;
  resultado: ResultadoCalculo;
}

export function consolidarGranjaPorFecha(
  registros: RegistroDiarioInput[],
  params: ParametrosGranja
): ConsolidadoDiaGranja[] {
  const porFecha = new Map<string, RegistroDiarioInput[]>();
  for (const r of registros) {
    const lista = porFecha.get(r.fecha) ?? [];
    lista.push(r);
    porFecha.set(r.fecha, lista);
  }

  const resultado: ConsolidadoDiaGranja[] = [];
  for (const [fecha, items] of porFecha.entries()) {
    const totalAves = items.reduce((acc, r) => acc + (r.aves || 0), 0);
    const totalProduccion = items.reduce(
      (acc, r) => acc + (r.produccionHuevos || 0),
      0
    );
    const totalConsumoKg = items.reduce(
      (acc, r) => acc + (r.consumoKg || 0),
      0
    );
    const totalMortalidad = items.reduce(
      (acc, r) => acc + (r.mortalidad || 0),
      0
    );

    const sumaCostoGallinaDiario = items.reduce((acc, r) => {
      const resIndividual = calcularCostoCaja(r, params);
      return acc + resIndividual.costoGallinaDiarioUsado;
    }, 0);

    const resGlobal = calcularCostoCaja(
      {
        aves: totalAves,
        produccionHuevos: totalProduccion,
        consumoKg: totalConsumoKg,
        costoGallinaDiarioOverride: sumaCostoGallinaDiario,
      },
      params
    );

    const galponesUnicos = Array.from(
      new Set(items.map((i) => i.galpon.trim()).filter(Boolean))
    );

    resultado.push({
      fecha,
      galpones: galponesUnicos,
      totalAves,
      totalProduccion,
      totalConsumoKg,
      totalMortalidad,
      resultado: resGlobal,
    });
  }

  return resultado.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export type PeriodoResumen = "semana" | "mes" | "lote";

export interface ResumenPeriodoItem {
  clave: string;
  etiqueta: string;
  fechaInicio: string;
  fechaFin: string;
  diasRegistrados: number;
  avesPromedio: number;
  totalProduccion: number;
  totalCajas: number;
  totalConsumoKg: number;
  totalMortalidad: number;
  porcentajePostura: number;
  gramosPorAve: number;
  kilosPorCaja: number;
  costoAlimentoPorCaja: number;
  costoPersonalPorCaja: number;
  costoEmpaquePorCaja: number;
  costoAmortizacionPorCaja: number;
  costoTotalPorCaja: number;
  costoTotalAcumulado: number;
}

function getIsoWeekKey(fechaStr: string): string {
  const parts = fechaStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return fechaStr;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${date.getUTCFullYear()}-S${String(weekNo).padStart(2, "0")}`;
}

export function agruparPorPeriodo(
  registros: RegistroDiarioInput[],
  params: ParametrosGranja,
  periodo: PeriodoResumen,
  filtroGalpon = "TODOS"
): ResumenPeriodoItem[] {
  const filtrados =
    filtroGalpon === "TODOS"
      ? registros
      : registros.filter((r) => r.galpon === filtroGalpon);

  if (filtrados.length === 0) return [];

  const diarios = consolidarGranjaPorFecha(filtrados, params);
  const grupos = new Map<string, ConsolidadoDiaGranja[]>();

  for (const d of diarios) {
    let key = "LOTE";
    if (periodo === "semana") key = getIsoWeekKey(d.fecha);
    else if (periodo === "mes") key = d.fecha.slice(0, 7);
    const list = grupos.get(key) ?? [];
    list.push(d);
    grupos.set(key, list);
  }

  const huevosPorCaja = Math.max(1, params.huevosPorCaja || 360);
  const pagoDiarioPersonal =
    params.diasPeriodoPersonal > 0
      ? Math.max(0, params.pagoPersonalPeriodo || 0) /
        params.diasPeriodoPersonal
      : 0;
  const costoEmpaquePorCaja =
    (params.unidadesPorBulto > 0
      ? (Math.max(0, params.precioBultoSeparadores || 0) /
          params.unidadesPorBulto) *
        Math.max(0, params.separadoresPorCaja || 0)
      : 0) + Math.max(0, params.costoCajaCartonExtra || 0);

  const items: ResumenPeriodoItem[] = [];

  for (const [clave, dias] of grupos.entries()) {
    const ordenados = [...dias].sort((a, b) => a.fecha.localeCompare(b.fecha));
    const diasRegistrados = ordenados.length;
    const sumaAvesDiarias = ordenados.reduce((acc, d) => acc + d.totalAves, 0);
    const avesPromedio =
      diasRegistrados > 0 ? sumaAvesDiarias / diasRegistrados : 0;
    const totalProduccion = ordenados.reduce(
      (acc, d) => acc + d.totalProduccion,
      0
    );
    const totalConsumoKg = ordenados.reduce(
      (acc, d) => acc + d.totalConsumoKg,
      0
    );
    const totalMortalidad = ordenados.reduce(
      (acc, d) => acc + d.totalMortalidad,
      0
    );
    const totalCajas = totalProduccion / huevosPorCaja;

    const porcentajePostura =
      sumaAvesDiarias > 0 ? (totalProduccion * 100) / sumaAvesDiarias : 0;
    const gramosPorAve =
      sumaAvesDiarias > 0 ? (totalConsumoKg * 1000) / sumaAvesDiarias : 0;
    const kilosPorCaja =
      totalProduccion > 0 ? (totalConsumoKg / totalProduccion) * huevosPorCaja : 0;

    const costoAlimentoTotal =
      totalConsumoKg * Math.max(0, params.precioAlimentoKg || 0);
    const costoPersonalTotal = diasRegistrados * pagoDiarioPersonal;
    const costoEmpaqueTotal = totalCajas * costoEmpaquePorCaja;
    const costoAmortizacionTotal = ordenados.reduce(
      (acc, d) => acc + d.resultado.costoGallinaDiarioUsado,
      0
    );

    const costoTotalAcumulado =
      costoAlimentoTotal +
      costoPersonalTotal +
      costoEmpaqueTotal +
      costoAmortizacionTotal;

    const costoAlimentoPorCaja =
      totalCajas > 0 ? costoAlimentoTotal / totalCajas : 0;
    const costoPersonalPorCaja =
      totalCajas > 0 ? costoPersonalTotal / totalCajas : 0;
    const costoAmortizacionPorCaja =
      totalCajas > 0 ? costoAmortizacionTotal / totalCajas : 0;
    const costoTotalPorCaja =
      totalCajas > 0 ? costoTotalAcumulado / totalCajas : 0;

    const fechaInicio = ordenados[0].fecha;
    const fechaFin = ordenados[ordenados.length - 1].fecha;

    let etiqueta = clave;
    if (periodo === "lote") {
      etiqueta =
        filtroGalpon === "TODOS"
          ? "Lote Completo (Toda la Granja)"
          : `Lote Completo (${filtroGalpon})`;
    } else if (periodo === "semana") {
      etiqueta = `Semana ${clave.split("-")[1]} (${fechaInicio} al ${fechaFin})`;
    } else if (periodo === "mes") {
      etiqueta = `Mes ${clave}`;
    }

    items.push({
      clave,
      etiqueta,
      fechaInicio,
      fechaFin,
      diasRegistrados,
      avesPromedio,
      totalProduccion,
      totalCajas,
      totalConsumoKg,
      totalMortalidad,
      porcentajePostura,
      gramosPorAve,
      kilosPorCaja,
      costoAlimentoPorCaja,
      costoPersonalPorCaja,
      costoEmpaquePorCaja: totalCajas > 0 ? costoEmpaquePorCaja : 0,
      costoAmortizacionPorCaja,
      costoTotalPorCaja,
      costoTotalAcumulado,
    });
  }

  return items.sort((a, b) => b.fechaFin.localeCompare(a.fechaFin));
}
