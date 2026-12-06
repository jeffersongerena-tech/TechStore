import React, { useEffect, useState } from "react";
import {
  Boxes,
  DollarSign,
  Eye,
  FileText,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, formatCOP, formatFecha } from "../services/api";
import type { Compra, DetalleCompraIn, Producto, Proveedor } from "../types/api";

function iniciales(nombre: string): string {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || "")
    .join("");
}

export const ComprasPage: React.FC = () => {
  const { usuario } = useAuth();
  const toast = useToast();

  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [compras, setCompras] = useState<Compra[]>([]);
  const [cargando, setCargando] = useState(false);

  // Filtros consulta
  const [busqueda, setBusqueda] = useState("");
  const [filtroProv, setFiltroProv] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");

  // Formulario nueva compra
  const [idProveedor, setIdProveedor] = useState("");
  const [observacion, setObservacion] = useState("");
  const [idProdSel, setIdProdSel] = useState("");
  const [cantidadSel, setCantidadSel] = useState("1");
  const [costoSel, setCostoSel] = useState("");
  const [lineas, setLineas] = useState<DetalleCompraIn[]>([]);
  const [guardando, setGuardando] = useState(false);

  // Modal detalle compra
  const [compraDetalle, setCompraDetalle] = useState<Compra | null>(null);

  const cargarMaestros = async () => {
    try {
      const [provs, prods] = await Promise.all([
        api.listarProveedores({ solo_activos: true }),
        api.listarProductos({ solo_activos: true }),
      ]);
      setProveedores(provs);
      setProductos(prods);
    } catch (err) {
      toast.error("Error cargando datos de compras", err instanceof Error ? err.message : "");
    }
  };

  const cargarCompras = async () => {
    setCargando(true);
    try {
      const list = await api.listarCompras({
        id_proveedor: filtroProv ? Number(filtroProv) : undefined,
        fecha_desde: fechaDesde || undefined,
        fecha_hasta: fechaHasta || undefined,
      });
      setCompras(list);
    } catch (err) {
      toast.error("Error listando compras", err instanceof Error ? err.message : "");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarMaestros();
  }, []);

  useEffect(() => {
    cargarCompras();
  }, [filtroProv, fechaDesde, fechaHasta]);

  const mapaProv = new Map(proveedores.map((p) => [p.id_proveedor, p.nombre]));
  const mapaProd = new Map(productos.map((p) => [p.id_producto, p]));

  const handleProductoChange = (val: string) => {
    setIdProdSel(val);
    const found = productos.find((p) => p.id_producto === Number(val));
    if (found) {
      setCostoSel(String(found.costo_actual));
    }
  };

  const agregarLinea = () => {
    const idP = Number(idProdSel);
    const cant = Number(cantidadSel);
    const costo = Number(costoSel);
    if (!idP) {
      toast.error("Selecciona un producto", "Debes elegir el artículo a abastecer.");
      return;
    }
    if (!Number.isInteger(cant) || cant <= 0) {
      toast.error("Cantidad inválida", "Ingresa una cantidad entera mayor que 0.");
      return;
    }
    if (Number.isNaN(costo) || costo <= 0) {
      toast.error("Costo inválido", "El costo unitario debe ser mayor que 0.");
      return;
    }

    setLineas((prev) => {
      const existe = prev.find((l) => l.id_producto === idP);
      if (existe) {
        return prev.map((l) =>
          l.id_producto === idP
            ? { ...l, cantidad: l.cantidad + cant, costo_unitario: costo }
            : l
        );
      }
      return [...prev, { id_producto: idP, cantidad: cant, costo_unitario: costo }];
    });
    setIdProdSel("");
    setCantidadSel("1");
    setCostoSel("");
  };

  const quitarLinea = (idP: number) => {
    setLineas((prev) => prev.filter((l) => l.id_producto !== idP));
  };

  const totalOrden = lineas.reduce((acc, l) => acc + l.cantidad * l.costo_unitario, 0);

  const confirmarCompra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idProveedor) {
      toast.error("Proveedor obligatorio", "Selecciona el proveedor de la orden de compra.");
      return;
    }
    if (lineas.length === 0) {
      toast.error("Orden vacía", "Agrega al menos un producto a la compra.");
      return;
    }

    setGuardando(true);
    try {
      const creada = await api.registrarCompra({
        id_proveedor: Number(idProveedor),
        observacion: observacion.trim() || undefined,
        detalles: lineas,
      });
      toast.success(
        `Orden OC-${String(creada.id_compra).padStart(4, "0")} registrada`,
        `Total: ${formatCOP(creada.total)} · Existencias incrementadas en bodega.`
      );
      setIdProveedor("");
      setObservacion("");
      setLineas([]);
      await Promise.all([cargarCompras(), cargarMaestros()]);
    } catch (err) {
      toast.error("No se pudo registrar la compra", err instanceof Error ? err.message : "");
    } finally {
      setGuardando(false);
    }
  };

  const comprasFiltradas = compras.filter((c) => {
    if (!busqueda.trim()) return true;
    const q = busqueda.trim().toLowerCase();
    const nomProv = (mapaProv.get(c.id_proveedor) || "").toLowerCase();
    const codOc = `oc-${String(c.id_compra).padStart(4, "0")}`;
    return String(c.id_compra).includes(q) || codOc.includes(q) || nomProv.includes(q);
  });

  const inversionTotal = comprasFiltradas.reduce((acc, c) => acc + Number(c.total), 0);
  const unidadesAbastecidas = comprasFiltradas.reduce(
    (acc, c) => acc + c.detalles.reduce((s, d) => s + d.cantidad, 0),
    0
  );

  return (
    <div>
      <div className="module-hero">
        <div className="module-hero-left">
          <div className="module-hero-icon">
            <ShoppingBag size={26} />
          </div>
          <div>
            <h1>Gestión de Compras y Abastecimiento</h1>
            <p>
              Registra órdenes de entrada desde proveedores autorizados actualizando costos y
              existencias automáticamente en el kardex ({usuario?.rol}).
            </p>
          </div>
        </div>
        <div className="module-hero-actions">
          <button
            type="button"
            className="btn btn-glass"
            onClick={() => {
              cargarCompras();
              cargarMaestros();
            }}
            disabled={cargando}
          >
            <RefreshCw size={15} /> {cargando ? "Sincronizando..." : "Actualizar"}
          </button>
        </div>
      </div>

      {/* KPIs de Compras */}
      <div className="kpi-grid">
        <div className="kpi-card accent-blue">
          <div>
            <div className="kpi-label">Inversión Acumulada</div>
            <div className="kpi-value">{formatCOP(inversionTotal)}</div>
            <div className="kpi-sub">Total órdenes confirmadas</div>
          </div>
          <div className="kpi-icon icon-blue">
            <DollarSign size={23} />
          </div>
        </div>
        <div className="kpi-card accent-green">
          <div>
            <div className="kpi-label">Órdenes Registradas</div>
            <div className="kpi-value">{comprasFiltradas.length}</div>
            <div className="kpi-sub">Entradas de mercancía</div>
          </div>
          <div className="kpi-icon icon-green">
            <FileText size={23} />
          </div>
        </div>
        <div className="kpi-card accent-violet">
          <div>
            <div className="kpi-label">Unidades Ingresadas</div>
            <div className="kpi-value">{unidadesAbastecidas} uds.</div>
            <div className="kpi-sub">Sumadas a inventario físico</div>
          </div>
          <div className="kpi-icon icon-violet">
            <Boxes size={23} />
          </div>
        </div>
      </div>

      {/* Constructor de Orden de Compra */}
      <form onSubmit={confirmarCompra} className="pos-layout">
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h2>
                <ShoppingBag size={19} color="#2563eb" /> Nueva Orden de Compra a Proveedor
              </h2>
              <div className="card-subtitle">
                Al confirmar la compra se incrementa automáticamente el stock disponible y se registra el movimiento ENTRADA.
              </div>
            </div>
          </div>

          <div className="form-grid" style={{ marginBottom: 16 }}>
            <div className="field">
              <label>Proveedor autorizado *</label>
              <select value={idProveedor} onChange={(e) => setIdProveedor(e.target.value)}>
                <option value="">Selecciona proveedor...</option>
                {proveedores.map((pr) => (
                  <option key={pr.id_proveedor} value={pr.id_proveedor}>
                    {pr.nombre} ({pr.documento})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Referencia / Factura proveedor</label>
              <input
                type="text"
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                placeholder="Ej: Remisión #8420 · Abastecimiento mensual..."
              />
            </div>
          </div>

          <div
            style={{
              background: "#f8fafc",
              padding: 16,
              borderRadius: 12,
              border: "1px solid #e2e8f0",
              marginBottom: 16,
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(220px, 2.2fr) minmax(90px, 0.8fr) minmax(140px, 1.1fr) auto",
                gap: 12,
                alignItems: "end",
              }}
            >
              <div className="field">
                <label>Producto a ingresar</label>
                <select value={idProdSel} onChange={(e) => handleProductoChange(e.target.value)}>
                  <option value="">Selecciona producto...</option>
                  {productos.map((p) => (
                    <option key={p.id_producto} value={p.id_producto}>
                      {p.codigo} — {p.nombre} (Stock actual: {p.stock_actual})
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
                <label>Costo unitario ($)</label>
                <input
                  type="number"
                  min={1}
                  step="0.01"
                  value={costoSel}
                  onChange={(e) => setCostoSel(e.target.value)}
                  placeholder="0"
                />
              </div>
              <button type="button" className="btn btn-primary" onClick={agregarLinea}>
                <Plus size={16} /> Añadir
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Cantidad</th>
                  <th>Costo Unitario</th>
                  <th>Subtotal</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {lineas.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="empty-state">
                      Agrega productos a la orden de compra para calcular la entrada a bodega.
                    </td>
                  </tr>
                ) : (
                  lineas.map((l) => {
                    const pr = mapaProd.get(l.id_producto);
                    return (
                      <tr key={l.id_producto}>
                        <td>
                          <span className="code-pill">{pr?.codigo}</span>{" "}
                          <strong style={{ marginLeft: 6 }}>{pr?.nombre}</strong>
                        </td>
                        <td><span className="badge badge-info">+{l.cantidad} uds.</span></td>
                        <td>{formatCOP(l.costo_unitario)}</td>
                        <td><strong>{formatCOP(l.cantidad * l.costo_unitario)}</strong></td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => quitarLinea(l.id_producto)}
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

        <aside className="pos-summary-card">
          <div style={{ fontSize: 11.5, textTransform: "uppercase", letterSpacing: "0.08em", color: "#93c5fd", fontWeight: 700 }}>
            Liquidación de Abastecimiento
          </div>
          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#ffffff", marginTop: 2, marginBottom: 16 }}>
            Resumen Orden de Compra
          </h3>

          <div className="pos-summary-row">
            <span>Proveedor</span>
            <strong style={{ color: "#fff" }}>
              {idProveedor ? mapaProv.get(Number(idProveedor)) || "Seleccionado" : "Sin asignar"}
            </strong>
          </div>
          <div className="pos-summary-row">
            <span>Referencias incluidas</span>
            <strong style={{ color: "#fff" }}>{lineas.length} ítem(s)</strong>
          </div>
          <div className="pos-summary-row" style={{ borderBottom: "none" }}>
            <span>Unidades totales a entrar</span>
            <strong style={{ color: "#6ee7b7" }}>
              +{lineas.reduce((acc, l) => acc + l.cantidad, 0)} uds.
            </strong>
          </div>

          <div className="pos-summary-total">
            <div>
              <div style={{ fontSize: 11.5, textTransform: "uppercase", color: "#6ee7b7", fontWeight: 700 }}>
                Valor Total Orden
              </div>
              <div style={{ fontSize: 24, fontWeight: 800, color: "#ffffff", marginTop: 2 }}>
                {formatCOP(totalOrden)}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={guardando || lineas.length === 0}
            style={{ width: "100%", marginTop: 16, padding: "13px 18px", fontSize: 14.5 }}
          >
            <ShoppingBag size={17} />
            {guardando ? "Registrando entrada..." : "Confirmar Compra e Ingresar Stock"}
          </button>
        </aside>
      </form>

      {/* Historial de Compras */}
      <div className="card">
        <div className="card-header">
          <h2>Historial de Compras ({comprasFiltradas.length})</h2>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Buscar por # orden (OC-0001) o razón social del proveedor..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>

          <select
            className="filter-control"
            value={filtroProv}
            onChange={(e) => setFiltroProv(e.target.value)}
          >
            <option value="">Todos los proveedores</option>
            {proveedores.map((p) => (
              <option key={p.id_proveedor} value={p.id_proveedor}>
                {p.nombre}
              </option>
            ))}
          </select>

          <input
            type="date"
            className="filter-control"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
          />
          <input
            type="date"
            className="filter-control"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
          />
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Orden</th>
                <th>Fecha</th>
                <th>Proveedor</th>
                <th>Ítems</th>
                <th>Estado</th>
                <th>Total Compra</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {comprasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    No se encontraron órdenes de compra con esos filtros.
                  </td>
                </tr>
              ) : (
                comprasFiltradas.map((c) => {
                  const nomProv = mapaProv.get(c.id_proveedor) || `Proveedor #${c.id_proveedor}`;
                  return (
                    <tr key={c.id_compra}>
                      <td>
                        <span className="code-pill">OC-{String(c.id_compra).padStart(4, "0")}</span>
                      </td>
                      <td>{formatFecha(c.fecha)}</td>
                      <td>
                        <div className="entity-cell">
                          <span className="avatar-sm">{iniciales(nomProv)}</span>
                          <strong>{nomProv}</strong>
                        </div>
                      </td>
                      <td>{c.detalles.length} ref.</td>
                      <td>
                        <span className="badge badge-success">{c.estado || "CONFIRMADA"}</span>
                      </td>
                      <td>
                        <strong>{formatCOP(c.total)}</strong>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setCompraDetalle(c)}
                        >
                          <Eye size={14} /> Ver orden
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

      {compraDetalle && (
        <div className="modal-backdrop" onClick={() => setCompraDetalle(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="receipt-banner">
              <div>
                <div style={{ fontSize: 11.5, textTransform: "uppercase", letterSpacing: "0.08em", color: "#93c5fd", fontWeight: 700 }}>
                  TechStore · Comprobante de Entrada a Bodega
                </div>
                <h2 style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>
                  Orden de Compra OC-{String(compraDetalle.id_compra).padStart(4, "0")}
                </h2>
                <div style={{ fontSize: 12.5, color: "#cbd5e1", marginTop: 3 }}>
                  Fecha: {formatFecha(compraDetalle.fecha)} · Proveedor:{" "}
                  <strong>{mapaProv.get(compraDetalle.id_proveedor) || `#${compraDetalle.id_proveedor}`}</strong>
                </div>
              </div>
              <span className="badge badge-success">{compraDetalle.estado}</span>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Cantidad</th>
                    <th>Costo Unitario</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {compraDetalle.detalles.map((d) => {
                    const pr = mapaProd.get(d.id_producto);
                    return (
                      <tr key={d.id_detalle_compra}>
                        <td>
                          {pr ? `${pr.codigo} — ${pr.nombre}` : `Producto #${d.id_producto}`}
                        </td>
                        <td>+{d.cantidad}</td>
                        <td>{formatCOP(d.costo_unitario)}</td>
                        <td><strong>{formatCOP(d.subtotal)}</strong></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 18 }}>
              <div style={{ fontSize: 17, fontWeight: 800, color: "#1d4ed8" }}>
                Total Orden: {formatCOP(compraDetalle.total)}
              </div>
              <button type="button" className="btn btn-primary" onClick={() => setCompraDetalle(null)}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
