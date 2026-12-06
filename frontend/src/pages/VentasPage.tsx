import React, { useEffect, useState } from "react";
import {
  DollarSign,
  Eye,
  FileText,
  Minus,
  Percent,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, formatCOP, formatFecha } from "../services/api";
import type { Cliente, DetalleVentaIn, Producto, Venta } from "../types/api";

function iniciales(nombre: string): string {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || "")
    .join("");
}

export const VentasPage: React.FC = () => {
  const { usuario } = useAuth();
  const toast = useToast();

  // REGLA ESTRICTA DEL INSTRUCTOR: Solo VENDEDOR puede crear ventas; ADMINISTRADOR solo consulta
  const puedeRegistrarVenta = usuario?.rol === "VENDEDOR";

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [cargando, setCargando] = useState(false);

  // Filtros consulta
  const [busqueda, setBusqueda] = useState("");
  const [filtroCli, setFiltroCli] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");

  // Formulario nueva venta (exclusivo VENDEDOR)
  const [idCliente, setIdCliente] = useState("");
  const [descuentoAdicional, setDescuentoAdicional] = useState("0");
  const [porcentajeImpuesto, setPorcentajeImpuesto] = useState("0");
  const [observacion, setObservacion] = useState("");

  const [idProdSel, setIdProdSel] = useState("");
  const [cantidadSel, setCantidadSel] = useState("1");
  const [descuentoLineaSel, setDescuentoLineaSel] = useState("0");
  const [lineas, setLineas] = useState<DetalleVentaIn[]>([]);
  const [guardando, setGuardando] = useState(false);

  // Modal detalle venta
  const [ventaDetalle, setVentaDetalle] = useState<Venta | null>(null);

  const cargarMaestros = async () => {
    try {
      const [clis, prods] = await Promise.all([
        api.listarClientes({ solo_activos: true }),
        api.listarProductos({ solo_activos: true }),
      ]);
      setClientes(clis);
      setProductos(prods);
    } catch (err) {
      toast.error("Error cargando maestros de ventas", err instanceof Error ? err.message : "");
    }
  };

  const cargarVentas = async () => {
    setCargando(true);
    try {
      const list = await api.listarVentas({
        id_cliente: filtroCli ? Number(filtroCli) : undefined,
        fecha_desde: fechaDesde || undefined,
        fecha_hasta: fechaHasta || undefined,
      });
      setVentas(list);
    } catch (err) {
      toast.error("Error listando ventas", err instanceof Error ? err.message : "");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarMaestros();
  }, []);

  useEffect(() => {
    cargarVentas();
  }, [filtroCli, fechaDesde, fechaHasta]);

  const mapaCli = new Map(clientes.map((c) => [c.id_cliente, c.nombre]));
  const mapaProd = new Map(productos.map((p) => [p.id_producto, p]));

  const agregarLinea = () => {
    const idP = Number(idProdSel);
    const cant = Number(cantidadSel);
    const desc = Number(descuentoLineaSel || "0");
    if (!idP) {
      toast.error("Selecciona un producto", "Elige el artículo que deseas facturar.");
      return;
    }
    if (!Number.isInteger(cant) || cant <= 0) {
      toast.error("Cantidad inválida", "La cantidad debe ser un entero positivo.");
      return;
    }
    if (Number.isNaN(desc) || desc < 0) {
      toast.error("Descuento inválido", "El descuento no puede ser negativo.");
      return;
    }

    const prod = mapaProd.get(idP);
    if (!prod) return;

    const existente = lineas.find((l) => l.id_producto === idP);
    const nuevaCantidadTotal = (existente?.cantidad || 0) + cant;

    if (nuevaCantidadTotal > prod.stock_actual) {
      toast.info(
        `Atención: Stock disponible = ${prod.stock_actual} uds.`,
        "Si confirmas más unidades de las existentes, el Backend rechazará la venta con ROLLBACK."
      );
    }

    if (existente) {
      setLineas((prev) =>
        prev.map((l) =>
          l.id_producto === idP
            ? {
                ...l,
                cantidad: l.cantidad + cant,
                descuento: (l.descuento || 0) + desc,
              }
            : l
        )
      );
    } else {
      setLineas((prev) => [
        ...prev,
        {
          id_producto: idP,
          cantidad: cant,
          precio_unitario: Number(prod.precio_venta),
          descuento: desc,
        },
      ]);
    }
    setIdProdSel("");
    setCantidadSel("1");
    setDescuentoLineaSel("0");
  };

  const cambiarCantidadLinea = (idProd: number, delta: number) => {
    setLineas((prev) =>
      prev
        .map((l) => (l.id_producto === idProd ? { ...l, cantidad: l.cantidad + delta } : l))
        .filter((l) => l.cantidad > 0)
    );
  };

  const quitarLinea = (idP: number) => {
    setLineas((prev) => prev.filter((l) => l.id_producto !== idP));
  };

  // Cálculos POS en tiempo real
  const subtotalBruto = lineas.reduce(
    (acc, l) => acc + (l.precio_unitario ?? 0) * l.cantidad,
    0
  );
  const descuentoLineas = lineas.reduce((acc, l) => acc + (l.descuento ?? 0), 0);
  const descAdic = Math.max(0, Number(descuentoAdicional) || 0);
  const baseGravable = Math.max(0, subtotalBruto - descuentoLineas - descAdic);
  const pctIva = Math.max(0, Number(porcentajeImpuesto) || 0);
  const valorImpuesto = (baseGravable * pctIva) / 100;
  const totalEstimado = baseGravable + valorImpuesto;

  const registrarVenta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idCliente) {
      toast.error("Cliente obligatorio", "Selecciona el cliente antes de emitir la factura.");
      return;
    }
    if (lineas.length === 0) {
      toast.error("Carrito vacío", "Agrega al menos un producto a la factura.");
      return;
    }

    setGuardando(true);
    try {
      const creada = await api.registrarVenta({
        id_cliente: Number(idCliente),
        descuento_adicional: descAdic,
        porcentaje_impuesto: pctIva,
        observacion: observacion.trim() || undefined,
        detalles: lineas,
      });
      toast.success(
        `Factura #${creada.id_venta} emitida exitosamente`,
        `Total cobrado: ${formatCOP(creada.total)} · Existencias descontadas y auditadas.`
      );
      setIdCliente("");
      setDescuentoAdicional("0");
      setPorcentajeImpuesto("0");
      setObservacion("");
      setLineas([]);
      await Promise.all([cargarVentas(), cargarMaestros()]);
    } catch (err) {
      toast.error(
        "Venta rechazada por el servidor",
        err instanceof Error ? err.message : "Error inesperado"
      );
    } finally {
      setGuardando(false);
    }
  };

  // Filtro local complementario por texto (#factura o nombre cliente)
  const ventasFiltradas = ventas.filter((v) => {
    if (!busqueda.trim()) return true;
    const q = busqueda.trim().toLowerCase();
    const nomCli = (mapaCli.get(v.id_cliente) || "").toLowerCase();
    const numFac = `fac-${String(v.id_venta).padStart(4, "0")}`;
    return (
      String(v.id_venta).includes(q) ||
      numFac.includes(q) ||
      nomCli.includes(q)
    );
  });

  // Indicadores resumen sobre las ventas consultadas
  const totalFacturado = ventasFiltradas.reduce((acc, v) => acc + Number(v.total), 0);
  const totalImpuestos = ventasFiltradas.reduce((acc, v) => acc + Number(v.impuesto), 0);
  const totalDescuentos = ventasFiltradas.reduce((acc, v) => acc + Number(v.descuento), 0);
  const ticketPromedio =
    ventasFiltradas.length > 0 ? totalFacturado / ventasFiltradas.length : 0;

  return (
    <div>
      {/* Hero Cabecera del Módulo */}
      <div className="module-hero">
        <div className="module-hero-left">
          <div className="module-hero-icon">
            <ShoppingCart size={26} />
          </div>
          <div>
            <h1>
              {puedeRegistrarVenta
                ? "Facturacion y Venta"
                : "Supervisión y Consulta de Ventas"}
            </h1>
            <p>
              {puedeRegistrarVenta
                ? "Emite facturas comerciales validando existencias en tiempo real con protección transaccional ROLLBACK."
                : "Consulta ejecutiva de facturas emitidas, recaudos, descuentos e impuestos registrados por el equipo comercial."}
            </p>
          </div>
        </div>
        <div className="module-hero-actions">
          <button
            type="button"
            className="btn btn-glass"
            onClick={() => {
              cargarVentas();
              cargarMaestros();
            }}
            disabled={cargando}
          >
            <RefreshCw size={15} />
            {cargando ? "Actualizando..." : "Actualizar historial"}
          </button>
        </div>
      </div>

      {/* KPIs Comerciales de Ventas */}
      <div className="kpi-grid">
        <div className="kpi-card accent-green">
          <div>
            <div className="kpi-label">Recaudo Total Facturado</div>
            <div className="kpi-value">{formatCOP(totalFacturado)}</div>
            <div className="kpi-sub">Ingresos netos confirmados</div>
          </div>
          <div className="kpi-icon icon-green">
            <DollarSign size={23} />
          </div>
        </div>

        <div className="kpi-card accent-blue">
          <div>
            <div className="kpi-label">Facturas Emitidas</div>
            <div className="kpi-value">{ventasFiltradas.length}</div>
            <div className="kpi-sub">Comprobantes registrados</div>
          </div>
          <div className="kpi-icon icon-blue">
            <Receipt size={23} />
          </div>
        </div>

        <div className="kpi-card accent-violet">
          <div>
            <div className="kpi-label">Ticket Promedio</div>
            <div className="kpi-value">{formatCOP(ticketPromedio)}</div>
            <div className="kpi-sub">Promedio por operación</div>
          </div>
          <div className="kpi-icon icon-violet">
            <FileText size={23} />
          </div>
        </div>

        <div className="kpi-card accent-amber">
          <div>
            <div className="kpi-label">IVA / Descuentos</div>
            <div className="kpi-value">{formatCOP(totalImpuestos)}</div>
            <div className="kpi-sub">Descuentos otorgados: {formatCOP(totalDescuentos)}</div>
          </div>
          <div className="kpi-icon icon-amber">
            <Percent size={23} />
          </div>
        </div>
      </div>


      {/* =========================================================
          TERMINAL POS (SOLO VISIBLE Y AUTORIZADO PARA ROL VENDEDOR)
         ========================================================= */}
      {puedeRegistrarVenta && (
        <form onSubmit={registrarVenta} className="pos-layout">
          {/* Columna izquierda: Selección de cliente, productos y carrito */}
          <div className="card" style={{ marginBottom: 0 }}>
            <div className="card-header">
              <div>
                <h2>
                  <ShoppingCart size={19} color="#2563eb" /> Nueva Factura de Venta
                </h2>
                <div className="card-subtitle">
                  Selecciona el cliente titular y agrega los artículos tecnológicos al carrito.
                </div>
              </div>
              <span className="badge badge-success">Terminal Vendedor Activa</span>
            </div>

            <div className="form-grid" style={{ marginBottom: 18 }}>
              <div className="field">
                <label>Cliente titular *</label>
                <select value={idCliente} onChange={(e) => setIdCliente(e.target.value)}>
                  <option value="">Selecciona cliente...</option>
                  {clientes.map((c) => (
                    <option key={c.id_cliente} value={c.id_cliente}>
                      {c.nombre} ({c.documento})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Nota / Medio de pago</label>
                <input
                  type="text"
                  value={observacion}
                  onChange={(e) => setObservacion(e.target.value)}
                  placeholder="Ej: Pago tarjeta / Transferencia / Mostrador..."
                />
              </div>
            </div>

            {/* Selector para agregar ítems */}
            <div
              style={{
                background: "linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)",
                padding: 16,
                borderRadius: 13,
                border: "1px solid #e2e8f0",
                marginBottom: 18,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  color: "#475569",
                  marginBottom: 10,
                }}
              >
                Agregar artículo al carrito
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(220px, 2.2fr) minmax(90px, 0.7fr) minmax(130px, 1fr) auto",
                  gap: 12,
                  alignItems: "end",
                }}
              >
                <div className="field">
                  <label>Producto en catálogo</label>
                  <select value={idProdSel} onChange={(e) => setIdProdSel(e.target.value)}>
                    <option value="">Selecciona producto...</option>
                    {productos.map((p) => (
                      <option key={p.id_producto} value={p.id_producto}>
                        {p.codigo} — {p.nombre} · {formatCOP(p.precio_venta)} (Stock: {p.stock_actual})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Cantidad</label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={cantidadSel}
                    onChange={(e) => setCantidadSel(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Descuento línea ($)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={descuentoLineaSel}
                    onChange={(e) => setDescuentoLineaSel(e.target.value)}
                  />
                </div>
                <button type="button" className="btn btn-primary" onClick={agregarLinea}>
                  <Plus size={16} /> Añadir
                </button>
              </div>
            </div>

            {/* Tabla Carrito */}
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Artículo</th>
                    <th>Precio Unit.</th>
                    <th>Cantidad</th>
                    <th>Desc. Línea</th>
                    <th>Subtotal Neto</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {lineas.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="empty-state">
                        El carrito está vacío. Selecciona un producto arriba y pulsa{" "}
                        <strong>Añadir</strong>.
                      </td>
                    </tr>
                  ) : (
                    lineas.map((l) => {
                      const pr = mapaProd.get(l.id_producto);
                      const neto = (l.precio_unitario ?? 0) * l.cantidad - (l.descuento ?? 0);
                      return (
                        <tr key={l.id_producto}>
                          <td>
                            <span className="code-pill">{pr?.codigo}</span>
                            <div style={{ fontWeight: 600, marginTop: 3 }}>{pr?.nombre}</div>
                          </td>
                          <td>{formatCOP(l.precio_unitario ?? 0)}</td>
                          <td>
                            <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ padding: "4px 7px" }}
                                onClick={() => cambiarCantidadLinea(l.id_producto, -1)}
                              >
                                <Minus size={12} />
                              </button>
                              <strong style={{ minWidth: 22, textAlign: "center" }}>{l.cantidad}</strong>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ padding: "4px 7px" }}
                                onClick={() => cambiarCantidadLinea(l.id_producto, 1)}
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                          </td>
                          <td>{formatCOP(l.descuento ?? 0)}</td>
                          <td>
                            <strong>{formatCOP(neto)}</strong>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => quitarLinea(l.id_producto)}
                              title="Quitar ítem"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Columna derecha: Ticket / Liquidación POS */}
          <aside className="pos-summary-card">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 11.5, textTransform: "uppercase", letterSpacing: "0.08em", color: "#93c5fd", fontWeight: 700 }}>
                  Resumen de Liquidación
                </div>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: "#ffffff", marginTop: 2 }}>
                  Ticket de Factura
                </h3>
              </div>
              <Receipt size={24} color="#60a5fa" />
            </div>

            <div style={{ display: "grid", gap: 12, marginBottom: 16 }}>
              <div className="field">
                <label style={{ color: "#cbd5e1" }}>Descuento global adicional (COP)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={descuentoAdicional}
                  onChange={(e) => setDescuentoAdicional(e.target.value)}
                  style={{ background: "rgba(15, 23, 42, 0.7)", borderColor: "rgba(148,163,184,0.3)", color: "#fff" }}
                />
              </div>
              <div className="field">
                <label style={{ color: "#cbd5e1" }}>Tarifa Impuesto / IVA (%)</label>
                <select
                  value={porcentajeImpuesto}
                  onChange={(e) => setPorcentajeImpuesto(e.target.value)}
                  style={{ background: "rgba(15, 23, 42, 0.7)", borderColor: "rgba(148,163,184,0.3)", color: "#fff" }}
                >
                  <option value="0">0 % — Exento / Sin IVA</option>
                  <option value="5">5 % — Tarifa diferencial</option>
                  <option value="19">19 % — IVA General Colombia</option>
                </select>
              </div>
            </div>

            <div className="pos-summary-row">
              <span>Cliente seleccionado</span>
              <strong style={{ color: "#fff" }}>
                {idCliente ? mapaCli.get(Number(idCliente)) || "Seleccionado" : "Sin asignar"}
              </strong>
            </div>
            <div className="pos-summary-row">
              <span>Artículos en carrito</span>
              <strong style={{ color: "#fff" }}>
                {lineas.reduce((a, b) => a + b.cantidad, 0)} unidad(es)
              </strong>
            </div>
            <div className="pos-summary-row">
              <span>Subtotal bruto</span>
              <strong style={{ color: "#fff" }}>{formatCOP(subtotalBruto)}</strong>
            </div>
            <div className="pos-summary-row">
              <span>Descuentos aplicados</span>
              <strong style={{ color: "#fca5a5" }}>-{formatCOP(descuentoLineas + descAdic)}</strong>
            </div>
            <div className="pos-summary-row" style={{ borderBottom: "none" }}>
              <span>Impuesto ({pctIva}%)</span>
              <strong style={{ color: "#93c5fd" }}>{formatCOP(valorImpuesto)}</strong>
            </div>

            <div className="pos-summary-total">
              <div>
                <div style={{ fontSize: 11.5, textTransform: "uppercase", color: "#6ee7b7", fontWeight: 700 }}>
                  Total Neto a Pagar
                </div>
                <div style={{ fontSize: 25, fontWeight: 800, color: "#ffffff", marginTop: 2 }}>
                  {formatCOP(totalEstimado)}
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-success"
              disabled={guardando || lineas.length === 0}
              style={{ width: "100%", marginTop: 16, padding: "13px 18px", fontSize: 14.5 }}
            >
              <ShoppingCart size={17} />
              {guardando ? "Procesando factura..." : "Confirmar y Emitir Factura"}
            </button>
          </aside>
        </form>
      )}

      {/* =========================================================
          HISTORIAL Y AUDITORÍA DE VENTAS (ADMIN + VENDEDOR)
         ========================================================= */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2>
              <Receipt size={19} color="#2563eb" /> Historial de Facturas Emitidas ({ventasFiltradas.length})
            </h2>
            <div className="card-subtitle">
              Filtra comprobantes por número de factura, cliente o rango de fechas.
            </div>
          </div>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Buscar por # factura (ej. FAC-0004) o nombre del cliente..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>

          <select
            className="filter-control"
            value={filtroCli}
            onChange={(e) => setFiltroCli(e.target.value)}
          >
            <option value="">Todos los clientes</option>
            {clientes.map((c) => (
              <option key={c.id_cliente} value={c.id_cliente}>
                {c.nombre}
              </option>
            ))}
          </select>

          <input
            type="date"
            className="filter-control"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
            title="Fecha desde"
          />
          <input
            type="date"
            className="filter-control"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            title="Fecha hasta"
          />
          {(busqueda || filtroCli || fechaDesde || fechaHasta) && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setBusqueda("");
                setFiltroCli("");
                setFechaDesde("");
                setFechaHasta("");
              }}
            >
              Limpiar filtros
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Comprobante</th>
                <th>Fecha y Hora</th>
                <th>Cliente</th>
                <th>Estado</th>
                <th>Subtotal</th>
                <th>Descuento</th>
                <th>Impuesto</th>
                <th>Total Pagado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {ventasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={9} className="empty-state">
                    No se encontraron facturas registradas para los criterios seleccionados.
                  </td>
                </tr>
              ) : (
                ventasFiltradas.map((v) => {
                  const nombreCliente = mapaCli.get(v.id_cliente) || `Cliente #${v.id_cliente}`;
                  return (
                    <tr key={v.id_venta}>
                      <td>
                        <span className="code-pill">
                          FAC-{String(v.id_venta).padStart(4, "0")}
                        </span>
                      </td>
                      <td>{formatFecha(v.fecha)}</td>
                      <td>
                        <div className="entity-cell">
                          <span className="avatar-sm">{iniciales(nombreCliente)}</span>
                          <strong>{nombreCliente}</strong>
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-success">{v.estado || "CONFIRMADA"}</span>
                      </td>
                      <td>{formatCOP(v.subtotal)}</td>
                      <td>{formatCOP(v.descuento)}</td>
                      <td>{formatCOP(v.impuesto)}</td>
                      <td>
                        <strong style={{ color: "#059669", fontSize: 14.2 }}>
                          {formatCOP(v.total)}
                        </strong>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setVentaDetalle(v)}
                        >
                          <Eye size={14} /> Ver factura
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Comprobante de Factura */}
      {ventaDetalle && (
        <div className="modal-backdrop" onClick={() => setVentaDetalle(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="receipt-banner">
              <div>
                <div style={{ fontSize: 11.5, textTransform: "uppercase", letterSpacing: "0.08em", color: "#93c5fd", fontWeight: 700 }}>
                  TechStore · Comprobante Comercial
                </div>
                <h2 style={{ fontSize: 21, fontWeight: 800, marginTop: 2 }}>
                  Factura FAC-{String(ventaDetalle.id_venta).padStart(4, "0")}
                </h2>
                <div style={{ fontSize: 12.5, color: "#cbd5e1", marginTop: 3 }}>
                  Emitida: {formatFecha(ventaDetalle.fecha)} · Cliente:{" "}
                  <strong>
                    {mapaCli.get(ventaDetalle.id_cliente) || `Cliente #${ventaDetalle.id_cliente}`}
                  </strong>
                </div>
              </div>
              <span className="badge badge-success">{ventaDetalle.estado || "CONFIRMADA"}</span>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Cant.</th>
                    <th>Precio Unit.</th>
                    <th>Descuento</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {ventaDetalle.detalles.map((d) => {
                    const pr = mapaProd.get(d.id_producto);
                    return (
                      <tr key={d.id_detalle_venta}>
                        <td>
                          {pr ? (
                            <>
                              <span className="code-pill">{pr.codigo}</span>{" "}
                              <strong style={{ marginLeft: 6 }}>{pr.nombre}</strong>
                            </>
                          ) : (
                            `Producto #${d.id_producto}`
                          )}
                        </td>
                        <td>{d.cantidad}</td>
                        <td>{formatCOP(d.precio_unitario)}</td>
                        <td>{formatCOP(d.descuento)}</td>
                        <td>
                          <strong>{formatCOP(d.subtotal)}</strong>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div
              style={{
                marginTop: 18,
                padding: "14px 18px",
                borderRadius: 12,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <div style={{ fontSize: 13.2, color: "#475569" }}>
                Subtotal: <strong>{formatCOP(ventaDetalle.subtotal)}</strong> · Descuento:{" "}
                <strong>{formatCOP(ventaDetalle.descuento)}</strong> · Impuesto:{" "}
                <strong>{formatCOP(ventaDetalle.impuesto)}</strong>
              </div>
              <div style={{ fontSize: 18, fontWeight: 800, color: "#059669" }}>
                Total: {formatCOP(ventaDetalle.total)}
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 18 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setVentaDetalle(null)}
              >
                Cerrar comprobante
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
