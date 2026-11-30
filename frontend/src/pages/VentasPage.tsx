import React, { useEffect, useState } from "react";
import { Eye, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { useToast } from "../context/ToastContext";
import { api, formatCOP, formatFecha } from "../services/api";
import type { Cliente, DetalleVentaIn, Producto, Venta } from "../types/api";

export const VentasPage: React.FC = () => {
  const toast = useToast();

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [ventas, setVentas] = useState<Venta[]>([]);

  // Filtros
  const [filtroCli, setFiltroCli] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");

  // Nueva venta
  const [idCliente, setIdCliente] = useState("");
  const [porcentajeIva, setPorcentajeIva] = useState("0");
  const [descuentoGlobal, setDescuentoGlobal] = useState("0");
  const [observacion, setObservacion] = useState("");

  const [idProdSel, setIdProdSel] = useState("");
  const [cantidadSel, setCantidadSel] = useState("1");
  const [descuentoLineaSel, setDescuentoLineaSel] = useState("0");
  const [lineas, setLineas] = useState<DetalleVentaIn[]>([]);
  const [guardando, setGuardando] = useState(false);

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
      toast.error("Error cargando catálogo o clientes", err instanceof Error ? err.message : "");
    }
  };

  const cargarVentas = async () => {
    try {
      const list = await api.listarVentas({
        id_cliente: filtroCli ? Number(filtroCli) : undefined,
        fecha_desde: fechaDesde || undefined,
        fecha_hasta: fechaHasta || undefined,
      });
      setVentas(list);
    } catch (err) {
      toast.error("Error consultando ventas", err instanceof Error ? err.message : "");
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
    const descL = Number(descuentoLineaSel || "0");
    const prod = mapaProd.get(idP);

    if (!prod) {
      toast.error("Selecciona un producto", "Elige un producto activo del listado.");
      return;
    }
    if (!Number.isInteger(cant) || cant <= 0) {
      toast.error("Cantidad inválida", "La cantidad vendida debe ser un entero mayor que 0.");
      return;
    }
    if (cant > prod.stock_actual) {
      toast.error(
        "Stock insuficiente",
        `Solo hay ${prod.stock_actual} unidad(es) disponibles de "${prod.nombre}".`
      );
      return;
    }
    const precioU = Number(prod.precio_venta);
    if (Number.isNaN(descL) || descL < 0 || descL > precioU * cant) {
      toast.error("Descuento inválido", "El descuento no puede ser negativo ni superar el subtotal de la línea.");
      return;
    }
    if (lineas.some((l) => l.id_producto === idP)) {
      toast.error(
        "Producto ya agregado",
        "Ese producto ya hace parte del carrito. Quítalo primero si deseas ajustar la cantidad."
      );
      return;
    }

    setLineas((prev) => [
      ...prev,
      {
        id_producto: idP,
        cantidad: cant,
        precio_unitario: precioU,
        descuento: descL,
      },
    ]);
    setIdProdSel("");
    setCantidadSel("1");
    setDescuentoLineaSel("0");
  };

  const quitarLinea = (idP: number) => {
    setLineas((prev) => prev.filter((l) => l.id_producto !== idP));
  };

  const subtotalBruto = lineas.reduce(
    (acc, l) => acc + (l.precio_unitario ?? 0) * l.cantidad,
    0
  );
  const descuentoLineas = lineas.reduce((acc, l) => acc + (l.descuento ?? 0), 0);
  const descAdic = Math.max(0, Number(descuentoGlobal || 0));
  const baseGravable = Math.max(0, subtotalBruto - descuentoLineas - descAdic);
  const ivaPct = Math.max(0, Number(porcentajeIva || 0));
  const valorImpuesto = baseGravable * (ivaPct / 100);
  const totalEstimado = baseGravable + valorImpuesto;

  const registrarVenta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idCliente) {
      toast.error("Cliente obligatorio", "Selecciona el cliente que realiza la compra.");
      return;
    }
    if (lineas.length === 0) {
      toast.error("Venta sin productos", "Agrega al menos un producto al detalle de la venta.");
      return;
    }

    setGuardando(true);
    try {
      const creada = await api.registrarVenta({
        id_cliente: Number(idCliente),
        descuento_adicional: descAdic,
        porcentaje_impuesto: ivaPct,
        observacion: observacion || null,
        detalles: lineas,
      });
      toast.success(
        `Venta #${creada.id_venta} confirmada`,
        `Total cobrado: ${formatCOP(creada.total)} — Inventario descontado correctamente.`
      );
      setLineas([]);
      setDescuentoGlobal("0");
      setObservacion("");
      await Promise.all([cargarMaestros(), cargarVentas()]);
    } catch (err) {
      toast.error("Venta rechazada (ROLLBACK aplicado)", err instanceof Error ? err.message : "");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ fontSize: 21, fontWeight: 800 }}>Registro y Consulta de Ventas</h1>
          <p style={{ color: "#475569", fontSize: 13.5 }}>
            Valida stock disponible antes de vender y ejecuta ROLLBACK automático si falta inventario en cualquier ítem.
          </p>
        </div>
      </div>

      {/* Nueva Venta */}
      <div className="card">
        <div className="card-header">
          <h2>
            <ShoppingCart size={18} /> Facturar Nueva Venta
          </h2>
        </div>

        <form onSubmit={registrarVenta}>
          <div className="form-grid" style={{ marginBottom: 16 }}>
            <div className="field">
              <label>Cliente *</label>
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
              <label>Descuento adicional (COP)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={descuentoGlobal}
                onChange={(e) => setDescuentoGlobal(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Impuesto / IVA (%)</label>
              <select value={porcentajeIva} onChange={(e) => setPorcentajeIva(e.target.value)}>
                <option value="0">0 % (Exento / Sin IVA)</option>
                <option value="5">5 %</option>
                <option value="19">19 % (IVA General)</option>
              </select>
            </div>
            <div className="field">
              <label>Observación</label>
              <input
                type="text"
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                placeholder="Mostrador / Pago electrónico..."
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
                <label>Producto disponible</label>
                <select value={idProdSel} onChange={(e) => setIdProdSel(e.target.value)}>
                  <option value="">Selecciona producto...</option>
                  {productos.map((p) => (
                    <option
                      key={p.id_producto}
                      value={p.id_producto}
                      disabled={p.stock_actual <= 0}
                    >
                      {p.codigo} — {p.nombre} | {formatCOP(p.precio_venta)} (Stock: {p.stock_actual})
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
                <label>Descuento línea (COP)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={descuentoLineaSel}
                  onChange={(e) => setDescuentoLineaSel(e.target.value)}
                />
              </div>
              <div>
                <button type="button" className="btn btn-secondary" onClick={agregarLinea}>
                  <Plus size={16} /> Agregar producto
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
                    <th>Precio Unit.</th>
                    <th>Descuento</th>
                    <th>Subtotal Neto</th>
                    <th>Quitar</th>
                  </tr>
                </thead>
                <tbody>
                  {lineas.map((l) => {
                    const pr = mapaProd.get(l.id_producto);
                    const neto = (l.precio_unitario ?? 0) * l.cantidad - (l.descuento ?? 0);
                    return (
                      <tr key={l.id_producto}>
                        <td>
                          <strong>{pr?.codigo}</strong> — {pr?.nombre}
                        </td>
                        <td>{l.cantidad}</td>
                        <td>{formatCOP(l.precio_unitario ?? 0)}</td>
                        <td>{formatCOP(l.descuento ?? 0)}</td>
                        <td><strong>{formatCOP(neto)}</strong></td>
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

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div style={{ fontSize: 13.5, color: "#475569" }}>
              Subtotal: <strong>{formatCOP(subtotalBruto)}</strong> | Descuentos:{" "}
              <strong>{formatCOP(descuentoLineas + descAdic)}</strong> | Impuesto:{" "}
              <strong>{formatCOP(valorImpuesto)}</strong> |{" "}
              <span style={{ fontSize: 17, fontWeight: 800, color: "#059669" }}>
                Total a Pagar: {formatCOP(totalEstimado)}
              </span>
            </div>
            <button type="submit" className="btn btn-success" disabled={guardando}>
              {guardando ? "Registrando venta..." : "Confirmar Venta"}
            </button>
          </div>
        </form>
      </div>

      {/* Historial de Ventas */}
      <div className="card">
        <div className="card-header">
          <h2>Historial de Ventas ({ventas.length})</h2>
        </div>

        <div className="toolbar">
          <select
            value={filtroCli}
            onChange={(e) => setFiltroCli(e.target.value)}
            style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #cbd5e1" }}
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
          {(filtroCli || fechaDesde || fechaHasta) && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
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
                <th>ID Venta</th>
                <th>Fecha</th>
                <th>Cliente</th>
                <th>Subtotal</th>
                <th>Descuento</th>
                <th>Impuesto</th>
                <th>Total</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {ventas.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty-state">No hay ventas registradas para estos filtros.</td>
                </tr>
              ) : (
                ventas.map((v) => (
                  <tr key={v.id_venta}>
                    <td><strong>#{v.id_venta}</strong></td>
                    <td>{formatFecha(v.fecha)}</td>
                    <td>{mapaCli.get(v.id_cliente) || `Cliente #${v.id_cliente}`}</td>
                    <td>{formatCOP(v.subtotal)}</td>
                    <td>{formatCOP(v.descuento)}</td>
                    <td>{formatCOP(v.impuesto)}</td>
                    <td><strong>{formatCOP(v.total)}</strong></td>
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {ventaDetalle && (
        <div className="modal-backdrop" onClick={() => setVentaDetalle(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: 6 }}>Detalle de Venta #{ventaDetalle.id_venta}</h2>
            <p style={{ color: "#475569", fontSize: 13, marginBottom: 14 }}>
              Fecha: {formatFecha(ventaDetalle.fecha)} | Cliente:{" "}
              <strong>
                {mapaCli.get(ventaDetalle.id_cliente) || `#${ventaDetalle.id_cliente}`}
              </strong>
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Cantidad</th>
                    <th>Precio Unitario</th>
                    <th>Descuento</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {ventaDetalle.detalles.map((d) => {
                    const pr = mapaProd.get(d.id_producto);
                    return (
                      <tr key={d.id_detalle_venta}>
                        <td>{pr ? `${pr.codigo} — ${pr.nombre}` : `Producto #${d.id_producto}`}</td>
                        <td>{d.cantidad}</td>
                        <td>{formatCOP(d.precio_unitario)}</td>
                        <td>{formatCOP(d.descuento)}</td>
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
              <div>
                Subtotal: {formatCOP(ventaDetalle.subtotal)} | Desc:{" "}
                {formatCOP(ventaDetalle.descuento)} | Imp: {formatCOP(ventaDetalle.impuesto)} |{" "}
                <strong>Total: {formatCOP(ventaDetalle.total)}</strong>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setVentaDetalle(null)}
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
