"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Calculator,
  ClipboardList,
  Download,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  agruparPorPeriodo,
  calcularCostoCaja,
  ClientInput,
  consolidarGranjaPorFecha,
  exportarRegistrosCSV,
  exportarVentasCSV,
  GastoExtraFormula,
  PARAMETROS_DEFAULT,
  ParametrosGranja,
  parseGastosExtras,
  RegistroDiarioCompleto,
  RegistroDiarioInput,
  SaleRecordInput,
  SupplyEntryInput,
  TipoGastoExtra,
} from "@/lib/eggCalculator";

const GALPONES_DEFAULT = ["Galpón 1", "Galpón 2", "Galpón 3"];

type TabType =
  | "calculadora"
  | "historial"
  | "ventas"
  | "insumos"
  | "parametros";

function formatUSD(value: number, decimals = 2): string {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export default function HomePage() {
  const [tab, setTab] = useState<TabType>("calculadora");
  const [hydrated, setHydrated] = useState(false);

  const [params, setParams] = useState<ParametrosGranja>(PARAMETROS_DEFAULT);
  const [registros, setRegistros] = useState<RegistroDiarioInput[]>([]);
  const [galpones, setGalpones] = useState<string[]>(GALPONES_DEFAULT);
  const [nuevoGalponNombre, setNuevoGalponNombre] = useState<string>("");
  const [vistaHistorial, setVistaHistorial] = useState<
    "granja" | "semana" | "mes" | "lote" | "galpon"
  >("granja");
  const [guardando, setGuardando] = useState(false);
  const [errorDb, setErrorDb] = useState<string | null>(null);

  // Form state
  const [editId, setEditId] = useState<string | null>(null);
  const [fecha, setFecha] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [galpon, setGalpon] = useState<string>("Galpón 1");
  const [edadSemanas, setEdadSemanas] = useState<string>("26");
  const [aves, setAves] = useState<string>("6599");
  const [produccionHuevos, setProduccionHuevos] = useState<string>("5690");
  const [huevosFosa, setHuevosFosa] = useState<string>("0");
  const [consumoKg, setConsumoKg] = useState<string>("680");
  const [mortalidad, setMortalidad] = useState<string>("0");
  const [otrosGastosDia, setOtrosGastosDia] = useState<string>("0");
  const [costoGallinaOverride, setCostoGallinaOverride] = useState<string>("");
  const [notas, setNotas] = useState<string>("");
  const [precioVentaCaja, setPrecioVentaCaja] = useState<string>("");
  const [filtroGalpon, setFiltroGalpon] = useState<string>("TODOS");
  const [mensajeGuardado, setMensajeGuardado] = useState<string | null>(null);

  // Extra custom formulas form state
  const [nuevoGastoNombre, setNuevoGastoNombre] = useState<string>("");
  const [nuevoGastoMonto, setNuevoGastoMonto] = useState<string>("");
  const [nuevoGastoTipo, setNuevoGastoTipo] =
    useState<TipoGastoExtra>("diario_granja");
  const [nuevoGastoDias, setNuevoGastoDias] = useState<string>("7");

  // Sales & inventory state
  const [ventas, setVentas] = useState<SaleRecordInput[]>([]);
  const [editVentaId, setEditVentaId] = useState<string | null>(null);
  const [ventaFecha, setVentaFecha] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [ventaCliente, setVentaCliente] = useState<string>("");
  const [ventaCajas, setVentaCajas] = useState<string>("");
  const [ventaPrecio, setVentaPrecio] = useState<string>("");
  const [ventaEstado, setVentaEstado] = useState<"pagado" | "pendiente">(
    "pagado"
  );
  const [ventaNotas, setVentaNotas] = useState<string>("");
  const [filtroMesVenta, setFiltroMesVenta] = useState<string>(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [guardandoVenta, setGuardandoVenta] = useState(false);
  const [vistaVentas, setVistaVentas] = useState<"ventas" | "clientes">(
    "ventas"
  );
  const [modoClienteVenta, setModoClienteVenta] = useState<
    "registrado" | "nuevo"
  >("nuevo");
  const [clientes, setClientes] = useState<ClientInput[]>([]);
  const [editClienteId, setEditClienteId] = useState<string | null>(null);
  const [clienteNombre, setClienteNombre] = useState<string>("");
  const [clienteTelefono, setClienteTelefono] = useState<string>("");
  const [clienteNotas, setClienteNotas] = useState<string>("");
  const [guardandoCliente, setGuardandoCliente] = useState(false);

  // Supplies (Alimento y Empaque) state
  const [insumos, setInsumos] = useState<SupplyEntryInput[]>([]);
  const [insumoFecha, setInsumoFecha] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [insumoTipo, setInsumoTipo] = useState<"alimento" | "empaque">(
    "alimento"
  );
  const [insumoPaquetes, setInsumoPaquetes] = useState<string>("");
  const [insumoUnidadesPorPaquete, setInsumoUnidadesPorPaquete] =
    useState<string>("40");
  const [insumoCosto, setInsumoCosto] = useState<string>("");
  const [insumoNotas, setInsumoNotas] = useState<string>("");
  const [guardandoInsumo, setGuardandoInsumo] = useState(false);

  // Load initial data from PostgreSQL API
  useEffect(() => {
    let cancelled = false;
    async function cargarTodo() {
      try {
        const [resCfg, resGalp, resRec, resSales, resClients, resSupplies] =
          await Promise.all([
            fetch("/api/config"),
            fetch("/api/galpones"),
            fetch("/api/records"),
            fetch("/api/sales"),
            fetch("/api/clients"),
            fetch("/api/supplies"),
          ]);

        if (
          !resCfg.ok ||
          !resGalp.ok ||
          !resRec.ok ||
          !resSales.ok ||
          !resClients.ok ||
          !resSupplies.ok
        ) {
          throw new Error("No se pudo conectar con la base de datos.");
        }

        const [
          cfgData,
          galpData,
          recData,
          salesData,
          clientsData,
          suppliesData,
        ] = await Promise.all([
          resCfg.json(),
          resGalp.json(),
          resRec.json(),
          resSales.json(),
          resClients.json(),
          resSupplies.json(),
        ]);

        if (cancelled) return;
        setParams({ ...PARAMETROS_DEFAULT, ...cfgData });
        if (Array.isArray(galpData) && galpData.length > 0) {
          setGalpones(galpData);
        }
        if (Array.isArray(recData)) {
          setRegistros(recData);
        }
        if (Array.isArray(salesData)) {
          setVentas(salesData);
        }
        if (Array.isArray(clientsData)) {
          setClientes(clientsData);
          if (clientsData.length > 0) {
            setModoClienteVenta("registrado");
            setVentaCliente(clientsData[0].nombre);
          }
        }
        if (Array.isArray(suppliesData)) {
          setInsumos(suppliesData);
        }
        setErrorDb(null);
      } catch (err) {
        if (!cancelled) {
          setErrorDb(
            err instanceof Error
              ? err.message
              : "Error conectando con PostgreSQL"
          );
        }
      } finally {
        if (!cancelled) setHydrated(true);
      }
    }
    cargarTodo();
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced save of params to PostgreSQL
  useEffect(() => {
    if (!hydrated || errorDb) return;
    const timer = setTimeout(() => {
      fetch("/api/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      }).catch(() => {});
    }, 500);
    return () => clearTimeout(timer);
  }, [params, hydrated, errorDb]);

  // Live preview calculation
  const preview = useMemo(() => {
    const overrideNum =
      costoGallinaOverride.trim() !== ""
        ? Number(costoGallinaOverride)
        : null;
    return calcularCostoCaja(
      {
        aves: Number(aves) || 0,
        produccionHuevos: Number(produccionHuevos) || 0,
        huevosFosa: Number(huevosFosa) || 0,
        consumoKg: Number(consumoKg) || 0,
        otrosGastosDia: Number(otrosGastosDia) || 0,
        costoGallinaDiarioOverride: overrideNum,
      },
      params
    );
  }, [
    aves,
    produccionHuevos,
    huevosFosa,
    consumoKg,
    otrosGastosDia,
    costoGallinaOverride,
    params,
  ]);

  // Enrich saved records with current parameters
  const registrosCompletos: RegistroDiarioCompleto[] = useMemo(() => {
    return [...registros]
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
      .map((r) => ({
        ...r,
        resultado: calcularCostoCaja(r, params),
      }));
  }, [registros, params]);

  const galponesUnicos = useMemo(() => {
    const set = new Set([
      ...galpones,
      ...registros.map((r) => r.galpon.trim()).filter(Boolean),
    ]);
    return Array.from(set);
  }, [galpones, registros]);

  const consolidadoGranja = useMemo(
    () => consolidarGranjaPorFecha(registros, params),
    [registros, params]
  );

  const estadoGalpones = useMemo(() => {
    const huevosPorCaja = Math.max(1, params.huevosPorCaja || 360);
    const metaSemanas = Math.max(52, Math.round((params.diasCicloPostura || 728) / 7));

    return galponesUnicos.map((nombre) => {
      const delGalpon = [...registros]
        .filter((r) => r.galpon === nombre)
        .sort((a, b) => b.fecha.localeCompare(a.fecha));
      const ultimo = delGalpon[0];
      const avesActuales = ultimo
        ? Math.max(0, ultimo.aves - (ultimo.mortalidad || 0))
        : 0;
      const edadActual = ultimo ? ultimo.edadSemanas : 0;
      const cajasAcumuladas =
        delGalpon.reduce((acc, r) => acc + (r.produccionHuevos || 0), 0) /
        huevosPorCaja;
      const semanasRestantes = Math.max(0, metaSemanas - edadActual);

      let fechaSalidaAprox = "";
      if (ultimo && ultimo.fecha) {
        const base = new Date(ultimo.fecha + "T12:00:00");
        if (!Number.isNaN(base.getTime())) {
          base.setDate(base.getDate() + semanasRestantes * 7);
          fechaSalidaAprox = base.toISOString().slice(0, 10);
        }
      }

      return {
        nombre,
        tieneDatos: Boolean(ultimo),
        ultimaFecha: ultimo?.fecha || "",
        avesActuales,
        edadActual,
        cajasAcumuladas,
        semanasRestantes,
        metaSemanas,
        fechaSalidaAprox,
      };
    });
  }, [galponesUnicos, registros, params]);

  function seleccionarGalpon(nombreGalpon: string) {
    setGalpon(nombreGalpon);
    if (editId) return;
    const ultimoDeEseGalpon = [...registros]
      .filter((r) => r.galpon === nombreGalpon)
      .sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
    if (ultimoDeEseGalpon) {
      const avesRestantes = Math.max(
        0,
        ultimoDeEseGalpon.aves - (ultimoDeEseGalpon.mortalidad || 0)
      );
      setAves(String(avesRestantes));
      setEdadSemanas(String(ultimoDeEseGalpon.edadSemanas));
    } else {
      setAves("");
      setProduccionHuevos("");
      setHuevosFosa("0");
      setConsumoKg("");
      setMortalidad("0");
    }
  }

  async function agregarGalpon() {
    const limpio = nuevoGalponNombre.trim();
    if (!limpio) return;
    if (!galpones.includes(limpio)) {
      setGalpones((prev) => [...prev, limpio]);
      try {
        await fetch("/api/galpones", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nombre: limpio }),
        });
      } catch {
        // Ignore network error
      }
    }
    seleccionarGalpon(limpio);
    setNuevoGalponNombre("");
  }

  const resumenesPeriodo = useMemo(() => {
    if (
      vistaHistorial !== "semana" &&
      vistaHistorial !== "mes" &&
      vistaHistorial !== "lote"
    ) {
      return [];
    }
    return agruparPorPeriodo(registros, params, vistaHistorial, filtroGalpon);
  }, [registros, params, vistaHistorial, filtroGalpon]);

  const registrosFiltrados = useMemo(() => {
    if (filtroGalpon === "TODOS") return registrosCompletos;
    return registrosCompletos.filter((r) => r.galpon === filtroGalpon);
  }, [registrosCompletos, filtroGalpon]);

  const resumenHistorial = useMemo(() => {
    const acumulado = agruparPorPeriodo(
      registros,
      params,
      "lote",
      filtroGalpon
    )[0];
    if (!acumulado) {
      return {
        totalCajas: 0,
        promedioCostoCaja: 0,
        promedioPostura: 0,
        totalMortalidad: 0,
      };
    }
    return {
      totalCajas: acumulado.totalCajas,
      promedioCostoCaja: acumulado.costoTotalPorCaja,
      promedioPostura: acumulado.porcentajePostura,
      totalMortalidad: acumulado.totalMortalidad,
    };
  }, [registros, params, filtroGalpon]);

  function mostrarAviso(texto: string) {
    setMensajeGuardado(texto);
    setTimeout(() => setMensajeGuardado(null), 3000);
  }

  async function handleGuardarRegistro(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    const overrideNum =
      costoGallinaOverride.trim() !== ""
        ? Number(costoGallinaOverride)
        : null;

    const payload = {
      fecha,
      galpon: galpon.trim() || "Galpón 1",
      edadSemanas: Number(edadSemanas) || 0,
      aves: Number(aves) || 0,
      produccionHuevos: Number(produccionHuevos) || 0,
      huevosFosa: Number(huevosFosa) || 0,
      consumoKg: Number(consumoKg) || 0,
      mortalidad: Number(mortalidad) || 0,
      otrosGastosDia: Number(otrosGastosDia) || 0,
      costoGallinaDiarioOverride: overrideNum,
      notas: notas.trim(),
    };

    try {
      if (editId) {
        const res = await fetch(`/api/records/${editId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Error al actualizar en base de datos");
        const updated: RegistroDiarioInput = await res.json();
        setRegistros((prev) =>
          prev.map((r) => (r.id === editId ? updated : r))
        );
        setEditId(null);
        mostrarAviso("Registro actualizado en la base de datos");
      } else {
        const res = await fetch("/api/records", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Error al guardar en base de datos");
        const created: RegistroDiarioInput = await res.json();
        setRegistros((prev) => [created, ...prev]);
        const avesRestantes = Math.max(0, created.aves - created.mortalidad);
        setAves(String(avesRestantes));
        setHuevosFosa("0");
        setMortalidad("0");
        setOtrosGastosDia("0");
        setNotas("");
        mostrarAviso("Registro guardado en la nube");
      }
    } catch (err) {
      mostrarAviso(
        err instanceof Error ? err.message : "No se pudo guardar el registro"
      );
    } finally {
      setGuardando(false);
    }
  }

  function handleEditar(reg: RegistroDiarioInput) {
    setEditId(reg.id);
    setFecha(reg.fecha);
    setGalpon(reg.galpon);
    setEdadSemanas(String(reg.edadSemanas));
    setAves(String(reg.aves));
    setProduccionHuevos(String(reg.produccionHuevos));
    setHuevosFosa(String(reg.huevosFosa || 0));
    setConsumoKg(String(reg.consumoKg));
    setMortalidad(String(reg.mortalidad));
    setOtrosGastosDia(String(reg.otrosGastosDia || 0));
    setCostoGallinaOverride(
      reg.costoGallinaDiarioOverride !== null &&
        reg.costoGallinaDiarioOverride !== undefined
        ? String(reg.costoGallinaDiarioOverride)
        : ""
    );
    setNotas(reg.notas || "");
    setTab("calculadora");
  }

  async function handleEliminar(id: string) {
    if (
      typeof window !== "undefined" &&
      !window.confirm("¿Seguro que deseas borrar este registro del día?")
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/records/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Error al eliminar");
      setRegistros((prev) => prev.filter((r) => r.id !== id));
      if (editId === id) setEditId(null);
      mostrarAviso("Registro eliminado");
    } catch {
      mostrarAviso("No se pudo eliminar el registro");
    }
  }

  function handleDescargarCSV() {
    const csv = exportarRegistrosCSV(registrosFiltrados);
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `costos-huevos-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const ventaNum = Number(precioVentaCaja) || 0;
  const gananciaPorCaja =
    ventaNum > 0 ? ventaNum - preview.costoTotalPorCaja : null;
  const gananciaDia =
    gananciaPorCaja !== null
      ? gananciaPorCaja * preview.cajasProducidas
      : null;

  // Sales & inventory memos & handlers
  const costoPromedioGlobalCaja = useMemo(() => {
    const lote = agruparPorPeriodo(registros, params, "lote", "TODOS")[0];
    return lote ? lote.costoTotalPorCaja : 0;
  }, [registros, params]);

  const resumenMensualMap = useMemo(() => {
    const lista = agruparPorPeriodo(registros, params, "mes", "TODOS");
    const map = new Map<string, (typeof lista)[number]>();
    for (const item of lista) {
      map.set(item.clave, item);
    }
    return map;
  }, [registros, params]);

  const totalCajasProducidasGlobal = useMemo(() => {
    const huevosPorCaja = Math.max(1, params.huevosPorCaja || 360);
    return (
      registros.reduce((acc, r) => acc + (r.produccionHuevos || 0), 0) /
      huevosPorCaja
    );
  }, [registros, params.huevosPorCaja]);

  const totalCajasVendidasGlobal = useMemo(
    () => ventas.reduce((acc, v) => acc + (v.cajasVendidas || 0), 0),
    [ventas]
  );

  const inventarioCajas = totalCajasProducidasGlobal - totalCajasVendidasGlobal;

  const mesesVentasUnicos = useMemo(() => {
    const mesActual = new Date().toISOString().slice(0, 7);
    const set = new Set<string>([
      mesActual,
      ...ventas.map((v) => v.fecha.slice(0, 7)).filter(Boolean),
      ...registros.map((r) => r.fecha.slice(0, 7)).filter(Boolean),
    ]);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [ventas, registros]);

  const cajasProducidasPeriodo = useMemo(() => {
    if (filtroMesVenta === "TODOS") return totalCajasProducidasGlobal;
    return resumenMensualMap.get(filtroMesVenta)?.totalCajas ?? 0;
  }, [filtroMesVenta, totalCajasProducidasGlobal, resumenMensualMap]);

  const costoBasePeriodo = useMemo(() => {
    if (filtroMesVenta === "TODOS") return costoPromedioGlobalCaja;
    return (
      resumenMensualMap.get(filtroMesVenta)?.costoTotalPorCaja ??
      costoPromedioGlobalCaja
    );
  }, [filtroMesVenta, resumenMensualMap, costoPromedioGlobalCaja]);

  const clientesFrecuentes = useMemo(() => {
    const set = new Set(ventas.map((v) => v.cliente.trim()).filter(Boolean));
    return Array.from(set);
  }, [ventas]);

  const ventasFiltradas = useMemo(() => {
    const ordenadas = [...ventas].sort((a, b) =>
      b.fecha.localeCompare(a.fecha)
    );
    if (filtroMesVenta === "TODOS") return ordenadas;
    return ordenadas.filter((v) => v.fecha.startsWith(filtroMesVenta));
  }, [ventas, filtroMesVenta]);

  const resumenVentas = useMemo(() => {
    const cajas = ventasFiltradas.reduce(
      (acc, v) => acc + (v.cajasVendidas || 0),
      0
    );
    const totalUsd = ventasFiltradas.reduce(
      (acc, v) => acc + (v.totalVenta || 0),
      0
    );
    const porCobrarUsd = ventasFiltradas
      .filter((v) => v.estadoPago === "pendiente")
      .reduce((acc, v) => acc + (v.totalVenta || 0), 0);
    const costoEstimado = ventasFiltradas.reduce((acc, v) => {
      const mesVenta = v.fecha.slice(0, 7);
      const costoMes =
        resumenMensualMap.get(mesVenta)?.costoTotalPorCaja ??
        costoPromedioGlobalCaja;
      return acc + (v.cajasVendidas || 0) * costoMes;
    }, 0);
    const gananciaEstimada = totalUsd - costoEstimado;
    return { cajas, totalUsd, porCobrarUsd, gananciaEstimada };
  }, [ventasFiltradas, resumenMensualMap, costoPromedioGlobalCaja]);

  async function handleGuardarVenta(e: React.FormEvent) {
    e.preventDefault();
    setGuardandoVenta(true);
    const payload = {
      fecha: ventaFecha,
      cliente: ventaCliente.trim() || "Cliente general",
      cajasVendidas: Number(ventaCajas) || 0,
      precioPorCaja: Number(ventaPrecio) || 0,
      estadoPago: ventaEstado,
      notas: ventaNotas.trim(),
    };

    try {
      if (editVentaId) {
        const res = await fetch(`/api/sales/${editVentaId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Error al actualizar venta");
        const updated: SaleRecordInput = await res.json();
        setVentas((prev) =>
          prev.map((v) => (v.id === editVentaId ? updated : v))
        );
        setEditVentaId(null);
        mostrarAviso("Venta actualizada en la nube");
      } else {
        const res = await fetch("/api/sales", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Error al guardar venta");
        const created: SaleRecordInput = await res.json();
        setVentas((prev) => [created, ...prev]);
        // Refresh client list if a new client was just used
        if (
          !clientes.some(
            (c) => c.nombre.toLowerCase() === created.cliente.toLowerCase()
          )
        ) {
          fetch("/api/clients")
            .then((r) => (r.ok ? r.json() : null))
            .then((list) => {
              if (Array.isArray(list)) setClientes(list);
            })
            .catch(() => {});
        }
        setModoClienteVenta("registrado");
        setVentaCliente(created.cliente);
        setVentaCajas("");
        setVentaNotas("");
        mostrarAviso("Venta registrada e inventario actualizado");
      }
    } catch (err) {
      mostrarAviso(
        err instanceof Error ? err.message : "No se pudo guardar la venta"
      );
    } finally {
      setGuardandoVenta(false);
    }
  }

  async function handleGuardarCliente(e: React.FormEvent) {
    e.preventDefault();
    setGuardandoCliente(true);
    const payload = {
      nombre: clienteNombre.trim(),
      telefono: clienteTelefono.trim(),
      notas: clienteNotas.trim(),
    };
    try {
      if (editClienteId) {
        const res = await fetch(`/api/clients/${editClienteId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("No se pudo actualizar el cliente");
        const updated: ClientInput = await res.json();
        setClientes((prev) =>
          prev
            .map((c) => (c.id === editClienteId ? updated : c))
            .sort((a, b) => a.nombre.localeCompare(b.nombre))
        );
        setEditClienteId(null);
        mostrarAviso("Cliente actualizado");
      } else {
        const res = await fetch("/api/clients", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("No se pudo guardar el cliente");
        const created: ClientInput = await res.json();
        setClientes((prev) => {
          const filtered = prev.filter((c) => c.id !== created.id);
          return [...filtered, created].sort((a, b) =>
            a.nombre.localeCompare(b.nombre)
          );
        });
        setVentaCliente(created.nombre);
        setModoClienteVenta("registrado");
        mostrarAviso("Cliente guardado en tu cartera");
      }
      setClienteNombre("");
      setClienteTelefono("");
      setClienteNotas("");
    } catch (err) {
      mostrarAviso(
        err instanceof Error ? err.message : "Error guardando cliente"
      );
    } finally {
      setGuardandoCliente(false);
    }
  }

  function handleEditarCliente(c: ClientInput) {
    setEditClienteId(c.id);
    setClienteNombre(c.nombre);
    setClienteTelefono(c.telefono || "");
    setClienteNotas(c.notas || "");
  }

  async function handleEliminarCliente(id: string) {
    if (
      typeof window !== "undefined" &&
      !window.confirm("¿Seguro que deseas borrar este cliente de la lista?")
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/clients/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Error al borrar cliente");
      setClientes((prev) => prev.filter((c) => c.id !== id));
      if (editClienteId === id) setEditClienteId(null);
      mostrarAviso("Cliente eliminado");
    } catch {
      mostrarAviso("No se pudo eliminar el cliente");
    }
  }

  function handleEditarVenta(v: SaleRecordInput) {
    setEditVentaId(v.id);
    setVentaFecha(v.fecha);
    setVentaCliente(v.cliente);
    setVentaCajas(String(v.cajasVendidas));
    setVentaPrecio(String(v.precioPorCaja));
    setVentaEstado(v.estadoPago === "pendiente" ? "pendiente" : "pagado");
    setVentaNotas(v.notas || "");
  }

  async function handleEliminarVenta(id: string) {
    if (
      typeof window !== "undefined" &&
      !window.confirm("¿Seguro que deseas borrar esta venta?")
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/sales/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Error al borrar");
      setVentas((prev) => prev.filter((v) => v.id !== id));
      if (editVentaId === id) setEditVentaId(null);
      mostrarAviso("Venta eliminada");
    } catch {
      mostrarAviso("No se pudo eliminar la venta");
    }
  }

  function handleDescargarVentasCSV() {
    const csv = exportarVentasCSV(ventasFiltradas, costoPromedioGlobalCaja);
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ventas-huevosaam-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Supplies inventory calculations (Alimento kg & Empaque separadores)
  const inventarioInsumos = useMemo(() => {
    const alimentoCompradoKg = insumos
      .filter((i) => i.tipo === "alimento")
      .reduce((acc, i) => acc + (i.totalUnidades || 0), 0);
    const alimentoConsumidoKg = registros.reduce(
      (acc, r) => acc + (r.consumoKg || 0),
      0
    );
    const alimentoDisponibleKg = alimentoCompradoKg - alimentoConsumidoKg;
    const alimentoSacosEquiv = alimentoDisponibleKg / 40;

    // Average daily farm feed consumption across logged dates
    const fechasUnicas = new Set(registros.map((r) => r.fecha).filter(Boolean));
    const consumoDiarioProm =
      fechasUnicas.size > 0 ? alimentoConsumidoKg / fechasUnicas.size : 0;
    const diasAlimentoRestante =
      consumoDiarioProm > 0 && alimentoDisponibleKg > 0
        ? alimentoDisponibleKg / consumoDiarioProm
        : 0;

    const empaqueCompradoUnid = insumos
      .filter((i) => i.tipo === "empaque")
      .reduce((acc, i) => acc + (i.totalUnidades || 0), 0);
    const sepPorCaja = Math.max(0, params.separadoresPorCaja || 14);
    const unidPorBulto = Math.max(1, params.unidadesPorBulto || 144);
    const empaqueConsumidoUnid = totalCajasProducidasGlobal * sepPorCaja;
    const empaqueDisponibleUnid = empaqueCompradoUnid - empaqueConsumidoUnid;
    const empaqueBultosEquiv = empaqueDisponibleUnid / unidPorBulto;
    const cajasPosiblesEmpacar =
      sepPorCaja > 0 && empaqueDisponibleUnid > 0
        ? empaqueDisponibleUnid / sepPorCaja
        : 0;

    return {
      alimentoCompradoKg,
      alimentoConsumidoKg,
      alimentoDisponibleKg,
      alimentoSacosEquiv,
      diasAlimentoRestante,
      empaqueCompradoUnid,
      empaqueConsumidoUnid,
      empaqueDisponibleUnid,
      empaqueBultosEquiv,
      cajasPosiblesEmpacar,
    };
  }, [
    insumos,
    registros,
    totalCajasProducidasGlobal,
    params.separadoresPorCaja,
    params.unidadesPorBulto,
  ]);

  async function handleGuardarInsumo(e: React.FormEvent) {
    e.preventDefault();
    setGuardandoInsumo(true);
    try {
      const res = await fetch("/api/supplies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fecha: insumoFecha,
          tipo: insumoTipo,
          cantidadPaquetes: Number(insumoPaquetes) || 0,
          unidadesPorPaquete: Number(insumoUnidadesPorPaquete) || 40,
          costoTotal: Number(insumoCosto) || 0,
          notas: insumoNotas.trim(),
        }),
      });
      if (!res.ok) throw new Error("No se pudo guardar el ingreso");
      const created: SupplyEntryInput = await res.json();
      setInsumos((prev) => [created, ...prev]);
      setInsumoPaquetes("");
      setInsumoCosto("");
      setInsumoNotas("");
      mostrarAviso(
        insumoTipo === "alimento"
          ? "Entrada de alimento agregada al inventario"
          : "Entrada de empaque agregada al inventario"
      );
    } catch (err) {
      mostrarAviso(
        err instanceof Error ? err.message : "Error al guardar insumo"
      );
    } finally {
      setGuardandoInsumo(false);
    }
  }

  async function handleEliminarInsumo(id: string) {
    if (
      typeof window !== "undefined" &&
      !window.confirm("¿Seguro que deseas borrar esta entrada de inventario?")
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/supplies/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Error al eliminar");
      setInsumos((prev) => prev.filter((i) => i.id !== id));
      mostrarAviso("Entrada eliminada");
    } catch {
      mostrarAviso("No se pudo eliminar la entrada");
    }
  }

  return (
    <div className="min-h-screen bg-[#faf7f2] text-[#1f1b16] pb-12">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-amber-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/logo-huevosaam.jpg"
              alt="HUEVOSAAM, C.A."
              className="h-12 w-12 shrink-0 rounded-full object-cover shadow-xs ring-2 ring-amber-400"
            />
            <div>
              <h1 className="text-base font-extrabold leading-tight text-stone-900 sm:text-lg">
                HUEVOSAAM, C.A. · Control Avícola
              </h1>
              <p className="text-[11px] font-medium text-stone-500">
                Del Campo a Tu Mesa · RIF: J-50836349-3
              </p>
            </div>
          </div>

          {/* Nav Tabs */}
          <nav className="grid grid-cols-5 gap-1 rounded-xl bg-stone-100 p-1">
            <button
              type="button"
              onClick={() => setTab("calculadora")}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition sm:flex-row sm:gap-1.5 sm:px-2.5 sm:py-2 sm:text-xs ${
                tab === "calculadora"
                  ? "bg-white text-amber-700 shadow-sm"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <Calculator className="h-4 w-4 shrink-0" />
              <span>Cálculo</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("historial")}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition sm:flex-row sm:gap-1.5 sm:px-2.5 sm:py-2 sm:text-xs ${
                tab === "historial"
                  ? "bg-white text-amber-700 shadow-sm"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <ClipboardList className="h-4 w-4 shrink-0" />
              <span>Historial</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("ventas")}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition sm:flex-row sm:gap-1.5 sm:px-2.5 sm:py-2 sm:text-xs ${
                tab === "ventas"
                  ? "bg-white text-amber-700 shadow-sm"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
              <span>Ventas</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("insumos")}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition sm:flex-row sm:gap-1.5 sm:px-2.5 sm:py-2 sm:text-xs ${
                tab === "insumos"
                  ? "bg-white text-amber-700 shadow-sm"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <Package className="h-4 w-4 shrink-0" />
              <span>Insumos</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("parametros")}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition sm:flex-row sm:gap-1.5 sm:px-2.5 sm:py-2 sm:text-xs ${
                tab === "parametros"
                  ? "bg-white text-amber-700 shadow-sm"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <Settings className="h-4 w-4 shrink-0" />
              <span>Precios</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 pt-5">
        {errorDb && (
          <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            Atención: {errorDb}. Verifica que la base de datos PostgreSQL (
            <code>DATABASE_URL</code>) esté configurada en Vercel.
          </div>
        )}
        {mensajeGuardado && (
          <div className="mb-4 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
            {mensajeGuardado}
          </div>
        )}

        {/* TAB 1: CALCULADORA */}
        {tab === "calculadora" && (
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Form */}
            <form
              onSubmit={handleGuardarRegistro}
              className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-7"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-stone-900">
                  {editId ? "Editar registro diario" : "Datos del día"}
                </h2>
                {editId && (
                  <button
                    type="button"
                    onClick={() => setEditId(null)}
                    className="text-xs font-medium text-stone-500 underline hover:text-stone-800"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

              {/* Selector rápido de Galpón */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                  Selecciona el Galpón
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {galponesUnicos.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => seleccionarGalpon(g)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        galpon === g
                          ? "bg-amber-600 text-white shadow-xs"
                          : "border border-stone-300 bg-stone-50 text-stone-700 hover:bg-stone-100"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={nuevoGalponNombre}
                      onChange={(e) => setNuevoGalponNombre(e.target.value)}
                      placeholder="+ Otro galpón"
                      className="w-28 rounded-xl border border-stone-300 px-2.5 py-1.5 text-xs focus:border-amber-500 focus:outline-none"
                    />
                    {nuevoGalponNombre.trim() && (
                      <button
                        type="button"
                        onClick={agregarGalpon}
                        className="rounded-xl bg-stone-800 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-stone-900"
                      >
                        Añadir
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    required
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Edad (semanas)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={edadSemanas}
                    onChange={(e) => setEdadSemanas(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Cantidad de Aves
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={aves}
                    onChange={(e) => setAves(e.target.value)}
                    required
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-medium focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Mortalidad (hoy)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={mortalidad}
                    onChange={(e) => setMortalidad(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-medium focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Huevos Buenos (venta)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={produccionHuevos}
                    onChange={(e) => setProduccionHuevos(e.target.value)}
                    required
                    className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2 text-sm font-semibold text-stone-900 focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Fosa / Quebrados{" "}
                    <span className="font-normal text-stone-400">
                      (solo % postura)
                    </span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={huevosFosa}
                    onChange={(e) => setHuevosFosa(e.target.value)}
                    className="w-full rounded-xl border border-rose-200 bg-rose-50/30 px-3 py-2 text-sm font-semibold text-stone-900 focus:border-rose-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Consumo Alimento (kg)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={consumoKg}
                    onChange={(e) => setConsumoKg(e.target.value)}
                    required
                    className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2 text-sm font-semibold text-stone-900 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Costo gallina diario ($){" "}
                    <span className="font-normal text-stone-400">
                      (opcional, si varía hoy)
                    </span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={costoGallinaOverride}
                    onChange={(e) => setCostoGallinaOverride(e.target.value)}
                    placeholder={`Por defecto: ${formatUSD(
                      preview.costoGallinaDiarioUsado
                    )}`}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Precio venta caja ($){" "}
                    <span className="font-normal text-stone-400">
                      (para ver ganancia)
                    </span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={precioVentaCaja}
                    onChange={(e) => setPrecioVentaCaja(e.target.value)}
                    placeholder="Ej: 48.00"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Otros gastos hoy ($){" "}
                    <span className="font-normal text-stone-400">
                      (medicina/vitamina puntual)
                    </span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={otrosGastosDia}
                    onChange={(e) => setOtrosGastosDia(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Notas (opcional)
                  </label>
                  <input
                    type="text"
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    placeholder="Ej: Cambio de lote de alimento, vitamina..."
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={guardando}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-amber-700 active:scale-[0.99] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>
                  {guardando
                    ? "Guardando..."
                    : editId
                    ? "Actualizar registro"
                    : "Guardar registro del día"}
                </span>
              </button>
            </form>

            {/* Live Result Card */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-2xl border border-amber-300 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                      Costo total por caja ({params.huevosPorCaja} huevos)
                    </p>
                    <p className="mt-1 text-4xl font-extrabold tracking-tight text-stone-900">
                      {formatUSD(preview.costoTotalPorCaja)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-100 px-2.5 py-1.5 text-right">
                    <p className="text-[11px] font-medium text-amber-800">
                      Cajas producidas
                    </p>
                    <p className="text-base font-bold text-amber-950">
                      {preview.cajasProducidas.toFixed(2)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-3 border-t border-amber-200/70 pt-3 text-xs text-stone-600">
                  <span>
                    Cartón (30h):{" "}
                    <strong className="text-stone-900">
                      {formatUSD(preview.costoPorCarton30)}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Por huevo:{" "}
                    <strong className="text-stone-900">
                      {formatUSD(preview.costoPorHuevo, 3)}
                    </strong>
                  </span>
                </div>

                {/* Desglose de los 4 rubros */}
                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 shadow-xs ring-1 ring-stone-200/70">
                    <div>
                      <p className="text-xs font-semibold text-stone-700">
                        1. Alimento
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {preview.kilosPorCaja.toFixed(2)} kg/caja ×{" "}
                        {formatUSD(params.precioAlimentoKg)}/kg
                      </p>
                    </div>
                    <span className="text-sm font-bold text-stone-900">
                      {formatUSD(preview.costoAlimentoPorCaja)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 shadow-xs ring-1 ring-stone-200/70">
                    <div>
                      <p className="text-xs font-semibold text-stone-700">
                        2. Amortización Gallina
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {formatUSD(preview.costoGallinaDiarioUsado)}/día ÷{" "}
                        {preview.cajasProducidas.toFixed(2)} cajas
                      </p>
                    </div>
                    <span className="text-sm font-bold text-stone-900">
                      {formatUSD(preview.costoAmortizacionPorCaja)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 shadow-xs ring-1 ring-stone-200/70">
                    <div>
                      <p className="text-xs font-semibold text-stone-700">
                        3. Personal
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {formatUSD(
                          params.diasPeriodoPersonal > 0
                            ? params.pagoPersonalPeriodo /
                                params.diasPeriodoPersonal
                            : 0
                        )}
                        /día ÷ {preview.cajasProducidas.toFixed(2)} cajas
                      </p>
                    </div>
                    <span className="text-sm font-bold text-stone-900">
                      {formatUSD(preview.costoPersonalPorCaja)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 shadow-xs ring-1 ring-stone-200/70">
                    <div>
                      <p className="text-xs font-semibold text-stone-700">
                        4. Material de Empaque
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {params.separadoresPorCaja} separadores/caja
                        {params.costoCajaCartonExtra > 0
                          ? ` + ${formatUSD(params.costoCajaCartonExtra)} caja`
                          : ""}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-stone-900">
                      {formatUSD(preview.costoEmpaquePorCaja)}
                    </span>
                  </div>

                  {preview.costoExtrasPorCaja > 0 && (
                    <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 shadow-xs ring-1 ring-stone-200/70">
                      <div>
                        <p className="text-xs font-semibold text-stone-700">
                          5. Otros / Medicinas / Extras
                        </p>
                        <p className="text-[11px] text-stone-500">
                          Fórmulas extras + gastos de hoy
                        </p>
                      </div>
                      <span className="text-sm font-bold text-stone-900">
                        {formatUSD(preview.costoExtrasPorCaja)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Technical KPIs */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-stone-200 bg-white p-3 text-center">
                  <p className="text-[11px] font-medium text-stone-500">
                    % Postura
                  </p>
                  <p className="mt-0.5 text-lg font-bold text-stone-900">
                    {preview.porcentajePostura.toFixed(1)}%
                  </p>
                  {Number(huevosFosa) > 0 && (
                    <p className="text-[10px] text-rose-600">
                      Fosa: {huevosFosa} ({preview.porcentajeFosa.toFixed(1)}%)
                    </p>
                  )}
                </div>
                <div className="rounded-xl border border-stone-200 bg-white p-3 text-center">
                  <p className="text-[11px] font-medium text-stone-500">
                    Gr / Ave
                  </p>
                  <p className="mt-0.5 text-lg font-bold text-stone-900">
                    {preview.gramosPorAve.toFixed(1)} g
                  </p>
                </div>
                <div className="rounded-xl border border-stone-200 bg-white p-3 text-center">
                  <p className="text-[11px] font-medium text-stone-500">
                    Kg / Caja
                  </p>
                  <p className="mt-0.5 text-lg font-bold text-stone-900">
                    {preview.kilosPorCaja.toFixed(2)}
                  </p>
                </div>
              </div>

              {/* Profit preview if sale price entered */}
              {gananciaPorCaja !== null && gananciaDia !== null && (
                <div
                  className={`rounded-2xl border p-4 ${
                    gananciaPorCaja >= 0
                      ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                      : "border-rose-200 bg-rose-50 text-rose-950"
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
                    <TrendingUp className="h-4 w-4" />
                    <span>Margen estimado de venta</span>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between">
                    <div>
                      <p className="text-xs opacity-80">Ganancia por caja</p>
                      <p className="text-xl font-extrabold">
                        {formatUSD(gananciaPorCaja)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs opacity-80">Ganancia del día</p>
                      <p className="text-xl font-extrabold">
                        {formatUSD(gananciaDia)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: HISTORIAL */}
        {tab === "historial" && (
          <div className="space-y-4">
            {/* Estado de cada galpón (edad y fecha de salida) */}
            <div className="grid gap-3 sm:grid-cols-3">
              {estadoGalpones.map((g) => (
                <div
                  key={g.nombre}
                  className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-stone-900">
                      {g.nombre}
                    </span>
                    {g.tieneDatos ? (
                      <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                        Sem {g.edadActual}
                      </span>
                    ) : (
                      <span className="rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] text-stone-500">
                        Sin datos
                      </span>
                    )}
                  </div>
                  {g.tieneDatos ? (
                    <div className="mt-2 space-y-1 text-xs text-stone-600">
                      <div className="flex justify-between">
                        <span>Aves actuales:</span>
                        <strong className="text-stone-900">
                          {g.avesActuales.toLocaleString("en-US")}
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Cajas acumuladas:</span>
                        <strong className="text-stone-900">
                          {g.cajasAcumuladas.toFixed(1)}
                        </strong>
                      </div>
                      <div className="flex justify-between border-t border-stone-100 pt-1">
                        <span>Para descarte ({g.metaSemanas}s):</span>
                        <strong className="text-amber-700">
                          {g.semanasRestantes} sem ({g.fechaSalidaAprox})
                        </strong>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-stone-400">
                      Registra un día en Cálculo para ver su seguimiento.
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Summary */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-stone-200 bg-white p-3.5">
                <p className="text-xs text-stone-500">Promedio Costo / Caja</p>
                <p className="mt-1 text-xl font-bold text-stone-900">
                  {formatUSD(resumenHistorial.promedioCostoCaja)}
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-white p-3.5">
                <p className="text-xs text-stone-500">Total Cajas</p>
                <p className="mt-1 text-xl font-bold text-stone-900">
                  {resumenHistorial.totalCajas.toFixed(2)}
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-white p-3.5">
                <p className="text-xs text-stone-500">Promedio % Postura</p>
                <p className="mt-1 text-xl font-bold text-stone-900">
                  {resumenHistorial.promedioPostura.toFixed(1)}%
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-white p-3.5">
                <p className="text-xs text-stone-500">Mortalidad Total</p>
                <p className="mt-1 text-xl font-bold text-stone-900">
                  {resumenHistorial.totalMortalidad} aves
                </p>
              </div>
            </div>

            {/* View toggle + Filter + Export */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap gap-1 rounded-xl bg-stone-100 p-1">
                  <button
                    type="button"
                    onClick={() => setVistaHistorial("granja")}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      vistaHistorial === "granja"
                        ? "bg-white text-amber-700 shadow-xs"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    Por Día (Granja)
                  </button>
                  <button
                    type="button"
                    onClick={() => setVistaHistorial("semana")}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      vistaHistorial === "semana"
                        ? "bg-white text-amber-700 shadow-xs"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    Por Semana
                  </button>
                  <button
                    type="button"
                    onClick={() => setVistaHistorial("mes")}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      vistaHistorial === "mes"
                        ? "bg-white text-amber-700 shadow-xs"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    Por Mes
                  </button>
                  <button
                    type="button"
                    onClick={() => setVistaHistorial("lote")}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      vistaHistorial === "lote"
                        ? "bg-white text-amber-700 shadow-xs"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    Lote Completo
                  </button>
                  <button
                    type="button"
                    onClick={() => setVistaHistorial("galpon")}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      vistaHistorial === "galpon"
                        ? "bg-white text-amber-700 shadow-xs"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    Editar / Detalle Galpón
                  </button>
                </div>

                {vistaHistorial !== "granja" && (
                  <select
                    value={filtroGalpon}
                    onChange={(e) => setFiltroGalpon(e.target.value)}
                    className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium focus:border-amber-500 focus:outline-none"
                  >
                    <option value="TODOS">Todos los galpones</option>
                    {galponesUnicos.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <button
                type="button"
                onClick={handleDescargarCSV}
                disabled={registrosFiltrados.length === 0}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-40"
              >
                <Download className="h-4 w-4" />
                <span>Exportar Excel (CSV)</span>
              </button>
            </div>

            {/* Records list */}
            {vistaHistorial === "semana" ||
            vistaHistorial === "mes" ||
            vistaHistorial === "lote" ? (
              resumenesPeriodo.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
                  No hay registros guardados para agrupar todavía.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-amber-200 bg-white shadow-sm">
                  <div className="border-b border-amber-100 bg-amber-50/70 px-4 py-2.5 text-xs font-semibold text-amber-900">
                    Resumen acumulado{" "}
                    {vistaHistorial === "semana"
                      ? "semanal"
                      : vistaHistorial === "mes"
                      ? "mensual"
                      : "de todo el lote (hasta 2 años)"}{" "}
                    {filtroGalpon === "TODOS"
                      ? "· Toda la Granja"
                      : `· ${filtroGalpon}`}
                  </div>
                  <table className="w-full min-w-[820px] text-left text-xs">
                    <thead className="border-b border-stone-200 bg-stone-50 text-[11px] font-bold uppercase text-stone-600">
                      <tr>
                        <th className="px-3 py-3">Período / Días</th>
                        <th className="px-3 py-3">Aves Prom. / Mort.</th>
                        <th className="px-3 py-3">Producción Acum.</th>
                        <th className="px-3 py-3">Alimento</th>
                        <th className="px-3 py-3">Personal</th>
                        <th className="px-3 py-3">Empaque</th>
                        <th className="px-3 py-3">Gallina</th>
                        <th className="px-3 py-3 text-amber-800">
                          Prom. Costo / Caja
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {resumenesPeriodo.map((p) => (
                        <tr key={p.clave} className="hover:bg-amber-50/30">
                          <td className="px-3 py-3">
                            <div className="font-bold text-stone-900">
                              {p.etiqueta}
                            </div>
                            <div className="text-[11px] text-stone-500">
                              {p.diasRegistrados} día(s) • {p.fechaInicio} al{" "}
                              {p.fechaFin}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium">
                              {Math.round(p.avesPromedio)} aves
                            </div>
                            {p.totalMortalidad > 0 && (
                              <div className="text-[11px] text-rose-600">
                                -{p.totalMortalidad} mort. acum.
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-semibold">
                              {p.totalCajas.toFixed(2)} cajas
                            </div>
                            <div className="text-[11px] text-stone-500">
                              {p.totalProduccion.toLocaleString("en-US")} b
                              {p.totalFosa > 0
                                ? ` + ${p.totalFosa.toLocaleString("en-US")} fosa`
                                : ""}{" "}
                              ({p.porcentajePostura.toFixed(1)}%)
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium">
                              {formatUSD(p.costoAlimentoPorCaja)}
                            </div>
                            <div className="text-[11px] text-stone-500">
                              {p.kilosPorCaja.toFixed(1)} kg/c
                            </div>
                          </td>
                          <td className="px-3 py-3 font-medium">
                            {formatUSD(p.costoPersonalPorCaja)}
                          </td>
                          <td className="px-3 py-3 font-medium">
                            {formatUSD(p.costoEmpaquePorCaja)}
                          </td>
                          <td className="px-3 py-3 font-medium">
                            {formatUSD(p.costoAmortizacionPorCaja)}
                          </td>
                          <td className="px-3 py-3">
                            <span className="inline-block rounded-lg bg-amber-100 px-2 py-1 text-sm font-extrabold text-amber-900">
                              {formatUSD(p.costoTotalPorCaja)}
                            </span>
                            <div className="mt-0.5 text-[10px] text-stone-500">
                              Gasto total: {formatUSD(p.costoTotalAcumulado)}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : vistaHistorial === "granja" ? (
              consolidadoGranja.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
                  No hay registros guardados todavía. Agrega tus galpones en la
                  pestaña Cálculo.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-amber-200 bg-white shadow-sm">
                  <div className="border-b border-amber-100 bg-amber-50/70 px-4 py-2.5 text-xs font-semibold text-amber-900">
                    Consolidado diario de toda la granja (suma todos los galpones registrados en la misma fecha y divide el personal entre el total de cajas de la granja)
                  </div>
                  <table className="w-full min-w-[780px] text-left text-xs">
                    <thead className="border-b border-stone-200 bg-stone-50 text-[11px] font-bold uppercase text-stone-600">
                      <tr>
                        <th className="px-3 py-3">Fecha / Galpones</th>
                        <th className="px-3 py-3">Total Aves</th>
                        <th className="px-3 py-3">Producción Total</th>
                        <th className="px-3 py-3">Alimento</th>
                        <th className="px-3 py-3">Personal</th>
                        <th className="px-3 py-3">Empaque</th>
                        <th className="px-3 py-3">Gallina</th>
                        <th className="px-3 py-3 text-amber-800">
                          Costo Real / Caja
                        </th>
                        <th className="px-3 py-3 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {consolidadoGranja.map((d) => (
                        <tr key={d.fecha} className="hover:bg-amber-50/30">
                          <td className="px-3 py-3">
                            <div className="font-bold text-stone-900">
                              {d.fecha}
                            </div>
                            <div className="text-[11px] text-stone-500">
                              {d.galpones.length} galpón(es):{" "}
                              {d.galpones.join(", ")}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium">{d.totalAves}</div>
                            {d.totalMortalidad > 0 && (
                              <div className="text-[11px] text-rose-600">
                                -{d.totalMortalidad} mort.
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-semibold">
                              {d.resultado.cajasProducidas.toFixed(2)} cajas
                            </div>
                            <div className="text-[11px] text-stone-500">
                              {d.totalProduccion} b
                              {d.totalFosa > 0 ? ` + ${d.totalFosa} fosa` : ""} (
                              {d.resultado.porcentajePostura.toFixed(1)}%)
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium">
                              {formatUSD(d.resultado.costoAlimentoPorCaja)}
                            </div>
                            <div className="text-[11px] text-stone-500">
                              {d.resultado.kilosPorCaja.toFixed(1)} kg/c
                            </div>
                          </td>
                          <td className="px-3 py-3 font-medium">
                            {formatUSD(d.resultado.costoPersonalPorCaja)}
                          </td>
                          <td className="px-3 py-3 font-medium">
                            {formatUSD(d.resultado.costoEmpaquePorCaja)}
                          </td>
                          <td className="px-3 py-3 font-medium">
                            {formatUSD(d.resultado.costoAmortizacionPorCaja)}
                          </td>
                          <td className="px-3 py-3">
                            <span className="inline-block rounded-lg bg-amber-100 px-2 py-1 text-sm font-extrabold text-amber-900">
                              {formatUSD(d.resultado.costoTotalPorCaja)}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setVistaHistorial("galpon")}
                              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50"
                            >
                              Editar / Borrar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : registrosFiltrados.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
                No hay registros guardados todavía. Agrega el primero en la
                pestaña Cálculo.
              </div>
            ) : (
              <>
                {/* Vista tarjetas para teléfono (botones Editar / Borrar siempre visibles) */}
                <div className="space-y-3 sm:hidden">
                  {registrosFiltrados.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-stone-900">
                            {r.fecha} · {r.galpon}
                          </div>
                          <div className="text-xs text-stone-500">
                            Sem {r.edadSemanas} • {r.aves} aves
                            {r.mortalidad > 0 ? ` (-${r.mortalidad} mort.)` : ""}
                            {(r.huevosFosa || 0) > 0
                              ? ` • ${r.huevosFosa} fosa`
                              : ""}
                          </div>
                        </div>
                        <span className="rounded-xl bg-amber-100 px-2.5 py-1 text-sm font-extrabold text-amber-900">
                          {formatUSD(r.resultado.costoTotalPorCaja)}/caja
                        </span>
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-xl bg-stone-50 p-2.5 text-xs text-stone-600">
                        <div>
                          Prod.:{" "}
                          <strong className="text-stone-900">
                            {r.resultado.cajasProducidas.toFixed(2)} cajas
                          </strong>{" "}
                          ({r.resultado.porcentajePostura.toFixed(1)}%)
                        </div>
                        <div>
                          Alimento:{" "}
                          <strong className="text-stone-900">
                            {formatUSD(r.resultado.costoAlimentoPorCaja)}
                          </strong>
                        </div>
                        <div>
                          Personal:{" "}
                          <strong className="text-stone-900">
                            {formatUSD(r.resultado.costoPersonalPorCaja)}
                          </strong>
                        </div>
                        <div>
                          Gallina + Emp.:{" "}
                          <strong className="text-stone-900">
                            {formatUSD(
                              r.resultado.costoAmortizacionPorCaja +
                                r.resultado.costoEmpaquePorCaja
                            )}
                          </strong>
                        </div>
                      </div>

                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleEditar(r)}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEliminar(r.id)}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Borrar</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Vista tabla para computadora */}
                <div className="hidden overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm sm:block">
                  <table className="w-full min-w-[780px] text-left text-xs">
                    <thead className="border-b border-stone-200 bg-stone-50 text-[11px] font-bold uppercase text-stone-600">
                      <tr>
                        <th className="px-3 py-3">Fecha / Galpón</th>
                        <th className="px-3 py-3">Aves</th>
                        <th className="px-3 py-3">Prod. (% / Cajas)</th>
                        <th className="px-3 py-3">Alimento</th>
                        <th className="px-3 py-3">Personal</th>
                        <th className="px-3 py-3">Empaque</th>
                        <th className="px-3 py-3">Gallina</th>
                        <th className="px-3 py-3 text-amber-800">Total/Caja</th>
                        <th className="px-3 py-3 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {registrosFiltrados.map((r) => (
                        <tr key={r.id} className="hover:bg-amber-50/30">
                          <td className="px-3 py-3">
                            <div className="font-bold text-stone-900">
                              {r.fecha}
                            </div>
                            <div className="text-[11px] text-stone-500">
                              {r.galpon} • Sem {r.edadSemanas}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium">{r.aves}</div>
                            {r.mortalidad > 0 && (
                              <div className="text-[11px] text-rose-600">
                                -{r.mortalidad} mort.
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-semibold">
                              {r.resultado.cajasProducidas.toFixed(2)} cajas
                            </div>
                            <div className="text-[11px] text-stone-500">
                              {r.produccionHuevos} b
                              {(r.huevosFosa || 0) > 0
                                ? ` + ${r.huevosFosa} fosa`
                                : ""}{" "}
                              ({r.resultado.porcentajePostura.toFixed(1)}%)
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium">
                              {formatUSD(r.resultado.costoAlimentoPorCaja)}
                            </div>
                            <div className="text-[11px] text-stone-500">
                              {r.resultado.kilosPorCaja.toFixed(1)} kg/c
                            </div>
                          </td>
                          <td className="px-3 py-3 font-medium">
                            {formatUSD(r.resultado.costoPersonalPorCaja)}
                          </td>
                          <td className="px-3 py-3 font-medium">
                            {formatUSD(r.resultado.costoEmpaquePorCaja)}
                          </td>
                          <td className="px-3 py-3 font-medium">
                            {formatUSD(r.resultado.costoAmortizacionPorCaja)}
                          </td>
                          <td className="px-3 py-3">
                            <span className="inline-block rounded-lg bg-amber-100 px-2 py-1 text-sm font-extrabold text-amber-900">
                              {formatUSD(r.resultado.costoTotalPorCaja)}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right">
                            <div className="flex justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => handleEditar(r)}
                                title="Editar"
                                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEliminar(r.id)}
                                title="Eliminar"
                                className="rounded-lg p-1.5 text-stone-500 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB VENTAS E INVENTARIO */}
        {tab === "ventas" && (
          <div className="space-y-4">
            {/* Selector principal de Mes */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-3 shadow-xs">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-stone-700">
                  Período de resumen:
                </span>
                <select
                  value={filtroMesVenta}
                  onChange={(e) => setFiltroMesVenta(e.target.value)}
                  className="rounded-xl border border-amber-300 bg-amber-50/50 px-3 py-1.5 text-xs font-bold text-stone-900 focus:border-amber-500 focus:outline-none"
                >
                  {mesesVentasUnicos.map((m) => (
                    <option key={m} value={m}>
                      Mes {m}
                    </option>
                  ))}
                  <option value="TODOS">Todo el historial</option>
                </select>
              </div>
              <span className="text-[11px] text-stone-500">
                Costo aplicado:{" "}
                <strong className="text-stone-800">
                  {formatUSD(costoBasePeriodo)}/caja
                </strong>{" "}
                ({filtroMesVenta === "TODOS" ? "promedio general" : `real de ${filtroMesVenta}`})
              </span>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                <p className="text-xs font-medium text-amber-800">
                  Inventario en Almacén
                </p>
                <p className="mt-1 text-2xl font-extrabold text-stone-900">
                  {inventarioCajas.toFixed(2)}{" "}
                  <span className="text-xs font-semibold text-stone-600">
                    cajas
                  </span>
                </p>
                <p className="text-[10px] text-amber-700">
                  Stock físico acumulado hoy
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-white p-3.5">
                <p className="text-xs text-stone-500">
                  Vendidas ({filtroMesVenta === "TODOS" ? "Total" : filtroMesVenta})
                </p>
                <p className="mt-1 text-2xl font-extrabold text-stone-900">
                  {resumenVentas.cajas.toFixed(2)}
                </p>
                <p className="text-[10px] text-stone-500">
                  Producidas: {cajasProducidasPeriodo.toFixed(2)} cajas
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-white p-3.5">
                <p className="text-xs text-stone-500">Total Vendido</p>
                <p className="mt-1 text-2xl font-extrabold text-stone-900">
                  {formatUSD(resumenVentas.totalUsd)}
                </p>
                {resumenVentas.porCobrarUsd > 0 && (
                  <p className="text-[11px] font-semibold text-rose-600">
                    Por cobrar: {formatUSD(resumenVentas.porCobrarUsd)}
                  </p>
                )}
              </div>
              <div
                className={`rounded-xl border p-3.5 ${
                  resumenVentas.cajas === 0
                    ? "border-stone-200 bg-white"
                    : resumenVentas.gananciaEstimada >= 0
                    ? "border-emerald-200 bg-emerald-50/70"
                    : "border-rose-300 bg-rose-50/80"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <p
                    className={`text-xs font-medium ${
                      resumenVentas.cajas === 0
                        ? "text-stone-500"
                        : resumenVentas.gananciaEstimada >= 0
                        ? "text-emerald-800"
                        : "text-rose-800"
                    }`}
                  >
                    Ganancia Neta Est.
                  </p>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      resumenVentas.cajas === 0
                        ? "bg-stone-100 text-stone-600"
                        : resumenVentas.gananciaEstimada >= 0
                        ? "bg-emerald-200/80 text-emerald-900"
                        : "bg-rose-200/80 text-rose-900"
                    }`}
                  >
                    {resumenVentas.cajas === 0
                      ? "Sin ventas"
                      : resumenVentas.gananciaEstimada >= 0
                      ? "En verde"
                      : "En rojo"}
                  </span>
                </div>
                <p
                  className={`mt-1 text-2xl font-extrabold ${
                    resumenVentas.cajas === 0
                      ? "text-stone-900"
                      : resumenVentas.gananciaEstimada >= 0
                      ? "text-emerald-950"
                      : "text-rose-950"
                  }`}
                >
                  {formatUSD(resumenVentas.gananciaEstimada)}
                </p>
                <p
                  className={`text-[10px] ${
                    resumenVentas.cajas === 0
                      ? "text-stone-500"
                      : resumenVentas.gananciaEstimada >= 0
                      ? "text-emerald-700"
                      : "text-rose-700"
                  }`}
                >
                  Base costo: {formatUSD(costoBasePeriodo)}/caja
                </p>
              </div>
            </div>

            {/* Sub-tabs Ventas vs Cartera de Clientes */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex gap-1 rounded-xl bg-stone-200/70 p-1">
                <button
                  type="button"
                  onClick={() => setVistaVentas("ventas")}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    vistaVentas === "ventas"
                      ? "bg-white text-amber-700 shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>Registrar y Ventas ({ventas.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVistaVentas("clientes")}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    vistaVentas === "clientes"
                      ? "bg-white text-amber-700 shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Cartera de Clientes ({clientes.length})</span>
                </button>
              </div>
            </div>

            {vistaVentas === "clientes" ? (
              <div className="space-y-4">
                <form
                  onSubmit={handleGuardarCliente}
                  className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-stone-900">
                      {editClienteId ? "Editar cliente" : "Agregar nuevo cliente"}
                    </h2>
                    {editClienteId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditClienteId(null);
                          setClienteNombre("");
                          setClienteTelefono("");
                          setClienteNotas("");
                        }}
                        className="text-xs font-medium text-stone-500 underline"
                      >
                        Cancelar edición
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-stone-600">
                        Nombre / Bodega *
                      </label>
                      <input
                        type="text"
                        value={clienteNombre}
                        onChange={(e) => setClienteNombre(e.target.value)}
                        placeholder="Ej: Bodega La Esquina"
                        required
                        className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-stone-600">
                        Teléfono (opcional)
                      </label>
                      <input
                        type="text"
                        value={clienteTelefono}
                        onChange={(e) => setClienteTelefono(e.target.value)}
                        placeholder="Ej: 0414-0000000"
                        className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-stone-600">
                        Dirección / Notas (opcional)
                      </label>
                      <input
                        type="text"
                        value={clienteNotas}
                        onChange={(e) => setClienteNotas(e.target.value)}
                        placeholder="Ej: Sector Centro"
                        className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={guardandoCliente}
                    className="flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    <span>
                      {guardandoCliente
                        ? "Guardando..."
                        : editClienteId
                        ? "Actualizar cliente"
                        : "Guardar cliente"}
                    </span>
                  </button>
                </form>

                {clientes.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
                    No hay clientes registrados todavía. Agrega uno arriba o
                    registra una venta.
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {clientes.map((c) => {
                      const ventasDeEste = ventas.filter(
                        (v) =>
                          v.cliente.toLowerCase() === c.nombre.toLowerCase()
                      );
                      const cajasC = ventasDeEste.reduce(
                        (acc, v) => acc + v.cajasVendidas,
                        0
                      );
                      const totalC = ventasDeEste.reduce(
                        (acc, v) => acc + v.totalVenta,
                        0
                      );
                      const pendienteC = ventasDeEste
                        .filter((v) => v.estadoPago === "pendiente")
                        .reduce((acc, v) => acc + v.totalVenta, 0);

                      return (
                        <div
                          key={c.id}
                          className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-bold text-stone-900">
                                {c.nombre}
                              </h3>
                              {(c.telefono || c.notas) && (
                                <p className="text-xs text-stone-500">
                                  {c.telefono ? `Tel: ${c.telefono}` : ""}
                                  {c.telefono && c.notas ? " • " : ""}
                                  {c.notas || ""}
                                </p>
                              )}
                            </div>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => handleEditarCliente(c)}
                                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                                title="Editar cliente"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEliminarCliente(c.id)}
                                className="rounded-lg p-1.5 text-stone-500 hover:bg-rose-50 hover:text-rose-600"
                                title="Borrar cliente"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                          <div className="mt-2.5 flex flex-wrap gap-3 border-t border-stone-100 pt-2 text-xs text-stone-600">
                            <span>
                              Comprado:{" "}
                              <strong className="text-stone-900">
                                {cajasC.toFixed(1)} cajas ({formatUSD(totalC)})
                              </strong>
                            </span>
                            {pendienteC > 0 && (
                              <span className="font-semibold text-rose-600">
                                Debe: {formatUSD(pendienteC)}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <>
            {/* Form Registrar Venta */}
            <form
              onSubmit={handleGuardarVenta}
              className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-stone-900">
                  {editVentaId ? "Editar venta" : "Registrar nueva venta"}
                </h2>
                {editVentaId && (
                  <button
                    type="button"
                    onClick={() => setEditVentaId(null)}
                    className="text-xs font-medium text-stone-500 underline"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={ventaFecha}
                    onChange={(e) => setVentaFecha(e.target.value)}
                    required
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-stone-600">
                      Cliente
                    </label>
                    <div className="inline-flex gap-1 rounded-lg bg-stone-100 p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setModoClienteVenta("registrado");
                          if (clientes.length > 0 && !ventaCliente) {
                            setVentaCliente(clientes[0].nombre);
                          }
                        }}
                        className={`rounded-md px-2 py-0.5 font-semibold ${
                          modoClienteVenta === "registrado"
                            ? "bg-white text-amber-700 shadow-xs"
                            : "text-stone-600"
                        }`}
                      >
                        Cliente registrado ({clientes.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setModoClienteVenta("nuevo");
                          setVentaCliente("");
                        }}
                        className={`rounded-md px-2 py-0.5 font-semibold ${
                          modoClienteVenta === "nuevo"
                            ? "bg-white text-amber-700 shadow-xs"
                            : "text-stone-600"
                        }`}
                      >
                        + Nuevo cliente
                      </button>
                    </div>
                  </div>
                  {modoClienteVenta === "registrado" && clientes.length > 0 ? (
                    <select
                      value={ventaCliente}
                      onChange={(e) => setVentaCliente(e.target.value)}
                      required
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-medium"
                    >
                      <option value="">Selecciona un cliente...</option>
                      {clientes.map((c) => (
                        <option key={c.id} value={c.nombre}>
                          {c.nombre}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={ventaCliente}
                      onChange={(e) => setVentaCliente(e.target.value)}
                      placeholder="Escribe el nombre del cliente nuevo (se guarda automático)"
                      required
                      className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Cajas vendidas
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={ventaCajas}
                    onChange={(e) => setVentaCajas(e.target.value)}
                    placeholder="Ej: 10"
                    required
                    className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Precio por caja ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={ventaPrecio}
                    onChange={(e) => setVentaPrecio(e.target.value)}
                    placeholder="Ej: 52.00"
                    required
                    className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Estado de pago
                  </label>
                  <select
                    value={ventaEstado}
                    onChange={(e) =>
                      setVentaEstado(
                        e.target.value === "pendiente" ? "pendiente" : "pagado"
                      )
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  >
                    <option value="pagado">Pagado</option>
                    <option value="pendiente">Pendiente (crédito)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Total Venta ($)
                  </label>
                  <div className="flex h-[38px] items-center rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm font-extrabold text-stone-900">
                    {formatUSD(
                      (Number(ventaCajas) || 0) * (Number(ventaPrecio) || 0)
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Notas (opcional)
                  </label>
                  <input
                    type="text"
                    value={ventaNotas}
                    onChange={(e) => setVentaNotas(e.target.value)}
                    placeholder="Ej: Pago móvil, transferencia, entrega en..."
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={guardandoVenta}
                  className="flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>
                    {guardandoVenta
                      ? "Guardando..."
                      : editVentaId
                      ? "Actualizar venta"
                      : "Guardar venta"}
                  </span>
                </button>
              </div>
            </form>

            {/* Filtro por mes + Exportar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-stone-600">
                  Filtrar por Mes:
                </label>
                <select
                  value={filtroMesVenta}
                  onChange={(e) => setFiltroMesVenta(e.target.value)}
                  className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium"
                >
                  <option value="TODOS">Todos los meses</option>
                  {mesesVentasUnicos.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleDescargarVentasCSV}
                disabled={ventasFiltradas.length === 0}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-40"
              >
                <Download className="h-4 w-4" />
                <span>Exportar Ventas (CSV)</span>
              </button>
            </div>

            {/* Lista de ventas */}
            {ventasFiltradas.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
                No hay ventas registradas todavía. Registra la primera arriba.
              </div>
            ) : (
              <>
                <div className="space-y-3 sm:hidden">
                  {ventasFiltradas.map((v) => {
                    const costoMesV =
                      resumenMensualMap.get(v.fecha.slice(0, 7))
                        ?.costoTotalPorCaja ?? costoPromedioGlobalCaja;
                    const gananciaV = v.totalVenta - v.cajasVendidas * costoMesV;
                    return (
                      <div
                        key={v.id}
                        className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-stone-900">
                              {v.cliente}
                            </div>
                            <div className="text-xs text-stone-500">
                              {v.fecha} • {v.cajasVendidas.toFixed(2)} cajas ×{" "}
                              {formatUSD(v.precioPorCaja)}
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="rounded-lg bg-amber-100 px-2 py-1 text-sm font-extrabold text-amber-900">
                              {formatUSD(v.totalVenta)}
                            </span>
                            <div className="mt-1 text-[11px] font-semibold">
                              {v.estadoPago === "pendiente" ? (
                                <span className="text-rose-600">
                                  Pendiente
                                </span>
                              ) : (
                                <span className="text-emerald-700">Pagado</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="mt-2 text-xs text-stone-600">
                          Ganancia est.:{" "}
                          <strong
                            className={
                              gananciaV >= 0
                                ? "text-emerald-700"
                                : "text-rose-600"
                            }
                          >
                            {formatUSD(gananciaV)}
                          </strong>
                        </div>
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleEditarVenta(v)}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white py-2 text-xs font-bold text-stone-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEliminarVenta(v.id)}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-bold text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Borrar</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="hidden overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm sm:block">
                  <table className="w-full min-w-[740px] text-left text-xs">
                    <thead className="border-b border-stone-200 bg-stone-50 text-[11px] font-bold uppercase text-stone-600">
                      <tr>
                        <th className="px-3 py-3">Fecha / Cliente</th>
                        <th className="px-3 py-3">Cajas</th>
                        <th className="px-3 py-3">Precio/Caja</th>
                        <th className="px-3 py-3">Total Venta</th>
                        <th className="px-3 py-3">Ganancia Est.</th>
                        <th className="px-3 py-3">Estado</th>
                        <th className="px-3 py-3 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {ventasFiltradas.map((v) => {
                        const costoMesV =
                          resumenMensualMap.get(v.fecha.slice(0, 7))
                            ?.costoTotalPorCaja ?? costoPromedioGlobalCaja;
                        const gananciaV =
                          v.totalVenta - v.cajasVendidas * costoMesV;
                        return (
                          <tr key={v.id} className="hover:bg-amber-50/30">
                            <td className="px-3 py-3">
                              <div className="font-bold text-stone-900">
                                {v.cliente}
                              </div>
                              <div className="text-[11px] text-stone-500">
                                {v.fecha}
                                {v.notas ? ` • ${v.notas}` : ""}
                              </div>
                            </td>
                            <td className="px-3 py-3 font-semibold">
                              {v.cajasVendidas.toFixed(2)}
                            </td>
                            <td className="px-3 py-3">
                              {formatUSD(v.precioPorCaja)}
                            </td>
                            <td className="px-3 py-3 font-bold text-stone-900">
                              {formatUSD(v.totalVenta)}
                            </td>
                            <td className="px-3 py-3 font-bold">
                              <span
                                className={
                                  gananciaV >= 0
                                    ? "text-emerald-700"
                                    : "text-rose-600"
                                }
                              >
                                {formatUSD(gananciaV)}
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              {v.estadoPago === "pendiente" ? (
                                <span className="rounded-lg bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                                  Pendiente
                                </span>
                              ) : (
                                <span className="rounded-lg bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                                  Pagado
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-3 text-right">
                              <div className="flex justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleEditarVenta(v)}
                                  className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                                  title="Editar"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleEliminarVenta(v.id)}
                                  className="rounded-lg p-1.5 text-stone-500 hover:bg-rose-50 hover:text-rose-600"
                                  title="Borrar"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
              </>
            )}
          </div>
        )}

        {/* TAB INSUMOS (ALIMENTO Y EMPAQUE) */}
        {tab === "insumos" && (
          <div className="space-y-4">
            {/* Tarjetas de Inventario en Vivo */}
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Alimento */}
              <div
                className={`rounded-2xl border p-4 shadow-xs ${
                  inventarioInsumos.alimentoDisponibleKg < 0
                    ? "border-rose-200 bg-rose-50/50"
                    : "border-amber-200 bg-gradient-to-br from-amber-50/80 to-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800">
                    Inventario de Alimento
                  </h3>
                  {inventarioInsumos.diasAlimentoRestante > 0 && (
                    <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                      ~{Math.floor(inventarioInsumos.diasAlimentoRestante)} días
                      restantes
                    </span>
                  )}
                </div>
                <p className="mt-2 text-3xl font-extrabold text-stone-900">
                  {inventarioInsumos.alimentoDisponibleKg.toLocaleString(
                    "en-US",
                    { maximumFractionDigits: 1 }
                  )}{" "}
                  <span className="text-sm font-semibold text-stone-600">
                    kg
                  </span>
                </p>
                <p className="text-xs font-semibold text-stone-600">
                  Equivale a{" "}
                  {inventarioInsumos.alimentoSacosEquiv.toFixed(1)} sacos (de
                  40 kg)
                </p>
                <div className="mt-3 flex justify-between border-t border-amber-200/60 pt-2 text-[11px] text-stone-500">
                  <span>
                    Comprado:{" "}
                    <strong className="text-stone-800">
                      {inventarioInsumos.alimentoCompradoKg.toLocaleString(
                        "en-US"
                      )}{" "}
                      kg
                    </strong>
                  </span>
                  <span>
                    Consumido en galpones:{" "}
                    <strong className="text-stone-800">
                      {inventarioInsumos.alimentoConsumidoKg.toLocaleString(
                        "en-US"
                      )}{" "}
                      kg
                    </strong>
                  </span>
                </div>
              </div>

              {/* Material de Empaque */}
              <div
                className={`rounded-2xl border p-4 shadow-xs ${
                  inventarioInsumos.empaqueDisponibleUnid < 0
                    ? "border-rose-200 bg-rose-50/50"
                    : "border-emerald-200 bg-gradient-to-br from-emerald-50/60 to-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                    Material de Empaque (Separadores)
                  </h3>
                  {inventarioInsumos.cajasPosiblesEmpacar > 0 && (
                    <span className="rounded-lg bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                      Alcanza para ~
                      {Math.floor(inventarioInsumos.cajasPosiblesEmpacar)} cajas
                    </span>
                  )}
                </div>
                <p className="mt-2 text-3xl font-extrabold text-stone-900">
                  {Math.round(
                    inventarioInsumos.empaqueDisponibleUnid
                  ).toLocaleString("en-US")}{" "}
                  <span className="text-sm font-semibold text-stone-600">
                    unid.
                  </span>
                </p>
                <p className="text-xs font-semibold text-stone-600">
                  Equivale a {inventarioInsumos.empaqueBultosEquiv.toFixed(1)}{" "}
                  bultos (de {params.unidadesPorBulto} unid.)
                </p>
                <div className="mt-3 flex justify-between border-t border-emerald-200/60 pt-2 text-[11px] text-stone-500">
                  <span>
                    Comprado:{" "}
                    <strong className="text-stone-800">
                      {Math.round(
                        inventarioInsumos.empaqueCompradoUnid
                      ).toLocaleString("en-US")}{" "}
                      unid.
                    </strong>
                  </span>
                  <span>
                    Usado ({params.separadoresPorCaja}/caja):{" "}
                    <strong className="text-stone-800">
                      {Math.round(
                        inventarioInsumos.empaqueConsumidoUnid
                      ).toLocaleString("en-US")}{" "}
                      unid.
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Formulario de entrada / compra */}
            <form
              onSubmit={handleGuardarInsumo}
              className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <h2 className="text-base font-bold text-stone-900">
                Registrar entrada / compra de insumo
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={insumoFecha}
                    onChange={(e) => setInsumoFecha(e.target.value)}
                    required
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Tipo de Insumo
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setInsumoTipo("alimento");
                        setInsumoUnidadesPorPaquete("40");
                      }}
                      className={`rounded-lg py-2 text-xs font-bold transition ${
                        insumoTipo === "alimento"
                          ? "bg-white text-amber-700 shadow-xs"
                          : "text-stone-600"
                      }`}
                    >
                      Alimento (Sacos → Kg)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInsumoTipo("empaque");
                        setInsumoUnidadesPorPaquete(
                          String(params.unidadesPorBulto || 144)
                        );
                      }}
                      className={`rounded-lg py-2 text-xs font-bold transition ${
                        insumoTipo === "empaque"
                          ? "bg-white text-emerald-700 shadow-xs"
                          : "text-stone-600"
                      }`}
                    >
                      Empaque (Bultos → Unid.)
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    {insumoTipo === "alimento"
                      ? "Cantidad de sacos"
                      : "Cantidad de bultos"}
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={insumoPaquetes}
                    onChange={(e) => setInsumoPaquetes(e.target.value)}
                    placeholder={insumoTipo === "alimento" ? "Ej: 1000" : "Ej: 10"}
                    required
                    className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    {insumoTipo === "alimento"
                      ? "Kg por saco"
                      : "Unid. por bulto"}
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={insumoUnidadesPorPaquete}
                    onChange={(e) => setInsumoUnidadesPorPaquete(e.target.value)}
                    required
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Total que ingresa
                  </label>
                  <div className="flex h-[38px] items-center rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm font-extrabold text-stone-900">
                    {(
                      (Number(insumoPaquetes) || 0) *
                      (Number(insumoUnidadesPorPaquete) || 0)
                    ).toLocaleString("en-US")}{" "}
                    {insumoTipo === "alimento" ? "kg" : "unid."}
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Costo total ($) <span className="font-normal">(opc.)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={insumoCosto}
                    onChange={(e) => setInsumoCosto(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Notas / Proveedor (opcional)
                  </label>
                  <input
                    type="text"
                    value={insumoNotas}
                    onChange={(e) => setInsumoNotas(e.target.value)}
                    placeholder="Ej: Gandola #2, Proveedor..."
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={guardandoInsumo}
                  className="flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>
                    {guardandoInsumo ? "Guardando..." : "Registrar entrada"}
                  </span>
                </button>
              </div>
            </form>

            {/* Historial de entradas de insumos */}
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <h3 className="mb-3 text-sm font-bold text-stone-900">
                Historial de entradas de Alimento y Empaque ({insumos.length})
              </h3>
              {insumos.length === 0 ? (
                <p className="py-4 text-center text-xs text-stone-500">
                  No has registrado compras de alimento o empaque todavía.
                </p>
              ) : (
                <div className="space-y-2">
                  {insumos.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-stone-100 bg-stone-50/70 px-3 py-2.5 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                              item.tipo === "alimento"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {item.tipo === "alimento" ? "Alimento" : "Empaque"}
                          </span>
                          <span className="font-bold text-stone-900">
                            {item.totalUnidades.toLocaleString("en-US")}{" "}
                            {item.tipo === "alimento" ? "kg" : "unid."}
                          </span>
                          <span className="text-stone-500">
                            ({item.cantidadPaquetes}{" "}
                            {item.tipo === "alimento" ? "sacos" : "bultos"} ×{" "}
                            {item.unidadesPorPaquete})
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-stone-500">
                          {item.fecha}
                          {item.costoTotal > 0
                            ? ` • Costo: ${formatUSD(item.costoTotal)}`
                            : ""}
                          {item.notas ? ` • ${item.notas}` : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleEliminarInsumo(item.id)}
                        className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Eliminar"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: PARÁMETROS */}
        {tab === "parametros" && (
          <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-stone-900">
                  Precios y Parámetros de la Granja (USD)
                </h2>
                <p className="text-xs text-stone-500">
                  Se guardan automáticamente en la base de datos en la nube. Al
                  cambiarlos se actualiza el cálculo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setParams(PARAMETROS_DEFAULT);
                  mostrarAviso("Parámetros restaurados a valores base");
                }}
                className="flex items-center gap-1.5 rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restaurar base</span>
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* General y Alimento */}
              <div className="space-y-3 rounded-xl border border-stone-200 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  Caja y Alimento
                </h3>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Huevos por caja
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={params.huevosPorCaja}
                    onChange={(e) =>
                      setParams({
                        ...params,
                        huevosPorCaja: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Precio del alimento ($ por kg)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={params.precioAlimentoKg}
                    onChange={(e) =>
                      setParams({
                        ...params,
                        precioAlimentoKg: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Personal */}
              <div className="space-y-3 rounded-xl border border-stone-200 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  Personal (Mano de Obra)
                </h3>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Pago total del personal ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={params.pagoPersonalPeriodo}
                    onChange={(e) =>
                      setParams({
                        ...params,
                        pagoPersonalPeriodo: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Días que cubre ese pago (ej: 7 o 15)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={params.diasPeriodoPersonal}
                    onChange={(e) =>
                      setParams({
                        ...params,
                        diasPeriodoPersonal: Number(e.target.value) || 1,
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Empaque */}
              <div className="space-y-3 rounded-xl border border-stone-200 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  Material de Empaque
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600">
                      Precio bulto ($)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={params.precioBultoSeparadores}
                      onChange={(e) =>
                        setParams({
                          ...params,
                          precioBultoSeparadores: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600">
                      Unid. por bulto
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={params.unidadesPorBulto}
                      onChange={(e) =>
                        setParams({
                          ...params,
                          unidadesPorBulto: Number(e.target.value) || 1,
                        })
                      }
                      className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600">
                      Separadores / caja
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={params.separadoresPorCaja}
                      onChange={(e) =>
                        setParams({
                          ...params,
                          separadoresPorCaja: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600">
                      Caja/cinta extra ($)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={params.costoCajaCartonExtra}
                      onChange={(e) =>
                        setParams({
                          ...params,
                          costoCajaCartonExtra: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Amortización de la gallina */}
              <div className="space-y-3 rounded-xl border border-stone-200 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  Amortización de la Gallina
                </h3>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1">
                  <button
                    type="button"
                    onClick={() =>
                      setParams({ ...params, modoAmortizacion: "manual_diario" })
                    }
                    className={`rounded-lg px-2 py-1.5 text-xs font-semibold ${
                      params.modoAmortizacion === "manual_diario"
                        ? "bg-white text-amber-700 shadow-xs"
                        : "text-stone-600"
                    }`}
                  >
                    Monto fijo diario
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setParams({ ...params, modoAmortizacion: "automatico" })
                    }
                    className={`rounded-lg px-2 py-1.5 text-xs font-semibold ${
                      params.modoAmortizacion === "automatico"
                        ? "bg-white text-amber-700 shadow-xs"
                        : "text-stone-600"
                    }`}
                  >
                    Auto por ave
                  </button>
                </div>

                {params.modoAmortizacion === "manual_diario" ? (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600">
                      Costo gallina diario del galpón ($)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={params.costoGallinaManualDiario}
                      onChange={(e) =>
                        setParams({
                          ...params,
                          costoGallinaManualDiario:
                            Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-stone-600">
                        Gallina ($)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={params.valorGallinaLista}
                        onChange={(e) =>
                          setParams({
                            ...params,
                            valorGallinaLista: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded-xl border border-stone-300 px-2.5 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-stone-600">
                        Descarte ($)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={params.valorDescarte}
                        onChange={(e) =>
                          setParams({
                            ...params,
                            valorDescarte: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded-xl border border-stone-300 px-2.5 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-stone-600">
                        Días ciclo
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={params.diasCicloPostura}
                        onChange={(e) =>
                          setParams({
                            ...params,
                            diasCicloPostura: Number(e.target.value) || 365,
                          })
                        }
                        className="w-full rounded-xl border border-stone-300 px-2.5 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Gastos Extras / Fórmulas Personalizadas */}
            <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/30 p-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  Gastos Extras / Fórmulas Personalizadas (Medicinas, Luz, Flete, etc.)
                </h3>
                <p className="text-[11px] text-stone-500">
                  Agrega cualquier gasto adicional que quieras incluir automáticamente en el costo por caja.
                </p>
              </div>

              {parseGastosExtras(params.gastosExtrasJson).length > 0 && (
                <div className="space-y-2">
                  {parseGastosExtras(params.gastosExtrasJson).map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-bold text-stone-900">
                          {g.nombre}
                        </span>{" "}
                        <span className="text-stone-500">
                          · {formatUSD(g.monto)}{" "}
                          {g.tipo === "por_caja"
                            ? "por cada caja"
                            : g.tipo === "por_periodo"
                            ? `cada ${g.diasPeriodo || 7} días`
                            : "diarios (toda la granja)"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const actuales = parseGastosExtras(
                            params.gastosExtrasJson
                          ).filter((item) => item.id !== g.id);
                          setParams({
                            ...params,
                            gastosExtrasJson: JSON.stringify(actuales),
                          });
                        }}
                        className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
                        title="Eliminar gasto"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  value={nuevoGastoNombre}
                  onChange={(e) => setNuevoGastoNombre(e.target.value)}
                  placeholder="Nombre (ej: Medicinas / Luz)"
                  className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs sm:col-span-4"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={nuevoGastoMonto}
                  onChange={(e) => setNuevoGastoMonto(e.target.value)}
                  placeholder="Monto ($)"
                  className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs sm:col-span-2"
                />
                <select
                  value={nuevoGastoTipo}
                  onChange={(e) =>
                    setNuevoGastoTipo(e.target.value as TipoGastoExtra)
                  }
                  className="rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs sm:col-span-3"
                >
                  <option value="diario_granja">Diario ($/día)</option>
                  <option value="por_periodo">Cada X días</option>
                  <option value="por_caja">Por caja ($/caja)</option>
                </select>
                {nuevoGastoTipo === "por_periodo" && (
                  <input
                    type="number"
                    min="1"
                    value={nuevoGastoDias}
                    onChange={(e) => setNuevoGastoDias(e.target.value)}
                    placeholder="Días"
                    className="rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs sm:col-span-1"
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    const nombre = nuevoGastoNombre.trim();
                    const monto = Number(nuevoGastoMonto) || 0;
                    if (!nombre || monto <= 0) return;
                    const nuevo: GastoExtraFormula = {
                      id: `extra-${Date.now()}`,
                      nombre,
                      monto,
                      tipo: nuevoGastoTipo,
                      diasPeriodo:
                        nuevoGastoTipo === "por_periodo"
                          ? Math.max(1, Number(nuevoGastoDias) || 7)
                          : undefined,
                    };
                    const actuales = parseGastosExtras(params.gastosExtrasJson);
                    setParams({
                      ...params,
                      gastosExtrasJson: JSON.stringify([...actuales, nuevo]),
                    });
                    setNuevoGastoNombre("");
                    setNuevoGastoMonto("");
                    mostrarAviso("Fórmula extra agregada");
                  }}
                  className={`flex items-center justify-center gap-1 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700 ${
                    nuevoGastoTipo === "por_periodo"
                      ? "sm:col-span-2"
                      : "sm:col-span-3"
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Agregar</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
