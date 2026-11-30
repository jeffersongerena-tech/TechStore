import React, { useEffect, useState } from "react";
import { Eye, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useToast } from "../context/ToastContext";
import { api, formatCOP, formatFecha } from "../services/api";
import type { Compra, DetalleCompraIn, Producto, Proveedor } from "../types/api";

export const ComprasPage: React.FC = () => {
  const toast = useToast();

  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [compras, setCompras] = useState<Compra[]>([]);

  // Filtros consulta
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
    try {
      const list = await api.listarCompras({
        id_proveedor: filtroProv ? Number(filtroProv) : undefined,
        fecha_desde: fechaDesde || undefined,
        fecha_hasta: fechaHasta || undefined,
      });
      setCompras(list);
    } catch (err) {
      toast.error("Error listando compras", err instanceof Error ? err.message : "");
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
      toast.error("Selecciona un producto", "Debes elegir un producto activo para agregarlo.");
      return;
    }
    if (!Number.isInteger(cant) || cant <= 0) {
      toast.error("Cantidad inválida", "La cantidad comprada debe ser un entero mayor que 0.");
      return;
    }
    if (Number.isNaN(costo) || costo < 0) {
      toast.error("Costo inválido", "El costo unitario debe ser mayor o igual a 0.");
      return;
    }
    if (lineas.some((l) => l.id_producto === idP)) {
      toast.error(
        "Producto ya incluido",
        "Ese producto ya está en el detalle de la compra. Elimínalo si deseas cambiar su cantidad."
      );
      return;
    }

    setLineas((prev) => [...prev, { id_producto: idP, cantidad: cant, costo_unitario: costo }]);
    setIdProdSel("");
    setCantidadSel("1");
    setCostoSel("");
  };

  const quitarLinea = (idP: number) => {
    setLineas((prev) => prev.filter((l) => l.id_producto !== idP));
  };

  const totalOrden = lineas.reduce((acc, l) => acc + l.cantidad * l.costo_unitario, 0);

  const registrarCompra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idProveedor) {
      toast.error("Proveedor obligatorio", "Selecciona el proveedor de la compra.");
      return;
    }
    if (lineas.length === 0) {
      toast.error("Detalle vacío", "Agrega al menos un producto a la orden de compra.");
      return;
    }
    setGuardando(true);
    try {
      const nueva = await api.registrarCompra({
        id_proveedor: Number(idProveedor),
        observacion: observacion || null,
        detalles: lineas,
      });
      toast.success(
        `Compra #${nueva.id_compra} registrada`,
        `Total: ${formatCOP(nueva.total)} — El stock se incrementó automáticamente.`
      );
      setLineas([]);
      setObservacion("");
      await Promise.all([cargarMaestros(), cargarCompras()]);
    } catch (err) {
      toast.error("Error al registrar compra", err instanceof Error ? err.message : "");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ fontSize: 21, fontWeight: 800 }}>Registro y Consulta de Compras</h1>
          <p style={{ color: "#475569", fontSize: 13.5 }}>
            Toda compra confirmada incrementa existencias, actualiza el costo actual y registra kardex en una transacción ACID.
          </p>
        </div>
      </div>

      {/* Formulario Nueva Compra */}
      <div className="card">
        <div className="card-header">
          <h2>
            <ShoppingBag size={18} /> Nueva Orden de Compra
          </h2>
        </div>

        <form onSubmit={registrarCompra}>
          <div className="form-grid" style={{ marginBottom: 16 }}>
            <div className="field">
              <label>Proveedor *</label>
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
              <label>Observación / Soporte</label>
              <input
                type="text"
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                placeholder="Ej: Factura proveedor F-2045 / Reposición mensual"
              />
            </div>
          </div>

          <div
            style={{
              background: "#f8fafc",
              padding: 14,
              borderRadius: 10,
              border: "1px solid #e2e8f0",
              marginBottom: 16,
            }}
          >
            <div className="form-grid" style={{ alignItems: "end" }}>
              <div className="field">
                <label>Producto a ingresar</label>
                <select value={idProdSel} onChange={(e) => handleProductoChange(e.target.value)}>
                  <option value="">Selecciona producto...</option>
                  {productos.map((p) => (
                    <option key={p.id_producto} value={p.id_producto}>
                      {p.codigo} — {p.nombre} (Stock: {p.stock_actual})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Cantidad (&gt; 0)</label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={cantidadSel}
                  onChange={(e) => setCantidadSel(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Costo unitario (COP)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={costoSel}
                  onChange={(e) => setCostoSel(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div>
                <button type="button" className="btn btn-secondary" onClick={agregarLinea}>
                  <Plus size={16} /> Agregar ítem
                </button>
              </div>
            </div>
          </div>

          {lineas.length > 0 && (
            <div className="table-wrap" style={{ marginBottom: 16 }}>
              <table>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Cantidad</th>
                    <th>Costo Unitario</th>
                    <th>Subtotal</th>
                    <th>Quitar</th>
                  </tr>
                </thead>
                <tbody>
                  {lineas.map((l) => {
                    const pr = mapaProd.get(l.id_producto);
                    return (
                      <tr key={l.id_producto}>
                        <td>
                          <strong>{pr?.codigo}</strong> — {pr?.nombre}
                        </td>
                        <td>{l.cantidad}</td>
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
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 17, fontWeight: 800 }}>
              Total Compra: <span style={{ color: "#2563eb" }}>{formatCOP(totalOrden)}</span>
            </div>
            <button type="submit" className="btn btn-primary" disabled={guardando}>
              {guardando ? "Procesando transacción..." : "Confirmar y Registrar Compra"}
            </button>
          </div>
        </form>
      </div>

      {/* Historial de Compras */}
      <div className="card">
        <div className="card-header">
          <h2>Historial de Compras ({compras.length})</h2>
        </div>

        <div className="toolbar">
          <select
            value={filtroProv}
            onChange={(e) => setFiltroProv(e.target.value)}
            style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #cbd5e1" }}
          >
            <option value="">Todos los proveedores</option>
            {proveedores.map((pr) => (
              <option key={pr.id_proveedor} value={pr.id_proveedor}>
                {pr.nombre}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
            style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #cbd5e1" }}
            title="Fecha desde"
          />
          <input
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #cbd5e1" }}
            title="Fecha hasta"
          />
          {(filtroProv || fechaDesde || fechaHasta) && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setFiltroProv("");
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
                <th>ID Compra</th>
                <th>Fecha</th>
                <th>Proveedor</th>
                <th>Ítems</th>
                <th>Total</th>
                <th>Estado</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {compras.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state">No hay compras registradas para esos criterios.</td>
                </tr>
              ) : (
                compras.map((c) => (
                  <tr key={c.id_compra}>
                    <td><strong>#{c.id_compra}</strong></td>
                    <td>{formatFecha(c.fecha)}</td>
                    <td>{mapaProv.get(c.id_proveedor) || `Proveedor #${c.id_proveedor}`}</td>
                    <td>{c.detalles.length} línea(s)</td>
                    <td><strong>{formatCOP(c.total)}</strong></td>
                    <td>
                      <span className="badge badge-success">{c.estado}</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setCompraDetalle(c)}
                      >
                        <Eye size={14} /> Ver detalle
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {compraDetalle && (
        <div className="modal-backdrop" onClick={() => setCompraDetalle(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: 6 }}>Detalle de Compra #{compraDetalle.id_compra}</h2>
            <p style={{ color: "#475569", fontSize: 13, marginBottom: 14 }}>
              Fecha: {formatFecha(compraDetalle.fecha)} | Proveedor:{" "}
              <strong>
                {mapaProv.get(compraDetalle.id_proveedor) || `#${compraDetalle.id_proveedor}`}
              </strong>
            </p>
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
                        <td>{pr ? `${pr.codigo} — ${pr.nombre}` : `Producto #${d.id_producto}`}</td>
                        <td>{d.cantidad}</td>
                        <td>{formatCOP(d.costo_unitario)}</td>
                        <td><strong>{formatCOP(d.subtotal)}</strong></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: 16,
              }}
            >
              <strong>Total: {formatCOP(compraDetalle.total)}</strong>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setCompraDetalle(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
