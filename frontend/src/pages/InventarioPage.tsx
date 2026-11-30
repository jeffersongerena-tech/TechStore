import React, { useEffect, useState } from "react";
import { AlertTriangle, ArrowDownCircle, ArrowUpCircle, Boxes, RefreshCw } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, formatFecha } from "../services/api";
import type { AlertaStock, ExistenciaProducto, MovimientoInventario } from "../types/api";

export const InventarioPage: React.FC = () => {
  const { tieneRol } = useAuth();
  const puedeGestionarKardex = tieneRol("ADMINISTRADOR", "INVENTARIO");
  const toast = useToast();

  const [alertas, setAlertas] = useState<AlertaStock[]>([]);
  const [existencias, setExistencias] = useState<ExistenciaProducto[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoInventario[]>([]);

  // Filtros Kardex
  const [filtroProdMov, setFiltroProdMov] = useState("");
  const [filtroTipoMov, setFiltroTipoMov] = useState("");

  // Formulario ajuste manual
  const [idProdAjuste, setIdProdAjuste] = useState("");
  const [tipoAjuste, setTipoAjuste] = useState<"ENTRADA" | "SALIDA">("ENTRADA");
  const [cantAjuste, setCantAjuste] = useState("1");
  const [obsAjuste, setObsAjuste] = useState("");
  const [enviando, setEnviando] = useState(false);

  const cargarInventario = async () => {
    try {
      const [alRes, exRes] = await Promise.all([
        api.listarAlertasStockBajo(),
        api.listarExistencias(true),
      ]);
      setAlertas(alRes);
      setExistencias(exRes);

      if (puedeGestionarKardex) {
        const movs = await api.listarMovimientos({
          id_producto: filtroProdMov ? Number(filtroProdMov) : undefined,
          tipo: filtroTipoMov || undefined,
        });
        setMovimientos(movs);
      }
    } catch (err) {
      toast.error("Error cargando inventario", err instanceof Error ? err.message : "");
    }
  };

  useEffect(() => {
    cargarInventario();
  }, [filtroProdMov, filtroTipoMov, puedeGestionarKardex]);

  const mapaProd = new Map(existencias.map((p) => [p.id_producto, p]));

  const registrarAjuste = async (e: React.FormEvent) => {
    e.preventDefault();
    const idP = Number(idProdAjuste);
    const cant = Number(cantAjuste);
    if (!idP) {
      toast.error("Producto obligatorio", "Selecciona el producto a ajustar.");
      return;
    }
    if (!Number.isInteger(cant) || cant <= 0) {
      toast.error("Cantidad inválida", "La cantidad del movimiento debe ser un entero mayor que 0.");
      return;
    }
    if (obsAjuste.trim().length < 3) {
      toast.error(
        "Observación obligatoria",
        "Escribe el motivo o soporte del ajuste (mínimo 3 caracteres)."
      );
      return;
    }

    setEnviando(true);
    try {
      await api.registrarMovimiento({
        id_producto: idP,
        tipo: tipoAjuste,
        cantidad: cant,
        observacion: obsAjuste.trim(),
      });
      toast.success(
        `Movimiento de ${tipoAjuste} registrado`,
        "Las existencias y el kardex se actualizaron correctamente."
      );
      setCantAjuste("1");
      setObsAjuste("");
      cargarInventario();
    } catch (err) {
      toast.error("No se pudo registrar el movimiento", err instanceof Error ? err.message : "");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ fontSize: 21, fontWeight: 800 }}>Control de Inventario y Alertas</h1>
          <p style={{ color: "#475569", fontSize: 13.5 }}>
            Monitoreo de productos con stock bajo, saldos disponibles y kardex de entradas y salidas.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={cargarInventario}>
          <RefreshCw size={15} /> Refrescar saldos
        </button>
      </div>

      {/* Alertas de Stock Bajo */}
      <div className="card">
        <div className="card-header">
          <h2 style={{ color: alertas.length > 0 ? "#dc2626" : "#059669" }}>
            <AlertTriangle size={18} /> Alertas Activas de Stock Bajo ({alertas.length})
          </h2>
        </div>

        {alertas.length === 0 ? (
          <div className="empty-state">
            Excelente: ningún producto activo está en o por debajo de su stock mínimo.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Producto</th>
                  <th>Stock Actual</th>
                  <th>Stock Mínimo</th>
                  <th>Déficit / Faltante</th>
                </tr>
              </thead>
              <tbody>
                {alertas.map((a) => (
                  <tr key={a.id_producto}>
                    <td><strong>{a.codigo}</strong></td>
                    <td>{a.nombre}</td>
                    <td>
                      <span className="badge badge-danger">{a.stock_actual} uds.</span>
                    </td>
                    <td>{a.stock_minimo} uds.</td>
                    <td>
                      <strong>
                        {a.deficit > 0 ? `Faltan ${a.deficit} uds.` : "En el límite mínimo"}
                      </strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Formulario de Movimiento Manual (Admin e Inventario) */}
      {puedeGestionarKardex && (
        <div className="card">
          <div className="card-header">
            <h2>
              <Boxes size={18} /> Registrar Movimiento Manual de Inventario
            </h2>
          </div>

          <form onSubmit={registrarAjuste}>
            <div className="form-grid" style={{ alignItems: "end" }}>
              <div className="field">
                <label>Producto *</label>
                <select value={idProdAjuste} onChange={(e) => setIdProdAjuste(e.target.value)}>
                  <option value="">Selecciona producto...</option>
                  {existencias.map((p) => (
                    <option key={p.id_producto} value={p.id_producto}>
                      {p.codigo} — {p.nombre} (Actual: {p.stock_actual})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Tipo de Movimiento *</label>
                <select
                  value={tipoAjuste}
                  onChange={(e) => setTipoAjuste(e.target.value as "ENTRADA" | "SALIDA")}
                >
                  <option value="ENTRADA">ENTRADA (+ suma stock)</option>
                  <option value="SALIDA">SALIDA (- descuenta stock)</option>
                </select>
              </div>
              <div className="field">
                <label>Cantidad (&gt; 0) *</label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={cantAjuste}
                  onChange={(e) => setCantAjuste(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Motivo / Observación *</label>
                <input
                  type="text"
                  value={obsAjuste}
                  onChange={(e) => setObsAjuste(e.target.value)}
                  placeholder="Ej: Conteo físico / Garantía..."
                />
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
              <button type="submit" className="btn btn-primary" disabled={enviando}>
                {enviando ? "Aplicando..." : "Registrar movimiento en Kardex"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Kardex de Movimientos (Admin e Inventario) */}
      {puedeGestionarKardex && (
        <div className="card">
          <div className="card-header">
            <h2>Kardex de Movimientos ({movimientos.length})</h2>
          </div>

          <div className="toolbar">
            <select
              value={filtroProdMov}
              onChange={(e) => setFiltroProdMov(e.target.value)}
              style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #cbd5e1" }}
            >
              <option value="">Todos los productos</option>
              {existencias.map((p) => (
                <option key={p.id_producto} value={p.id_producto}>
                  {p.codigo} — {p.nombre}
                </option>
              ))}
            </select>

            <select
              value={filtroTipoMov}
              onChange={(e) => setFiltroTipoMov(e.target.value)}
              style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #cbd5e1" }}
            >
              <option value="">Todos los tipos</option>
              <option value="ENTRADA">ENTRADA</option>
              <option value="SALIDA">SALIDA</option>
            </select>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID Mov.</th>
                  <th>Fecha</th>
                  <th>Producto</th>
                  <th>Tipo</th>
                  <th>Cantidad</th>
                  <th>Origen</th>
                  <th>Observación</th>
                </tr>
              </thead>
              <tbody>
                {movimientos.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-state">Sin movimientos registrados.</td>
                  </tr>
                ) : (
                  movimientos.map((m) => {
                    const pr = mapaProd.get(m.id_producto);
                    return (
                      <tr key={m.id_movimiento}>
                        <td>#{m.id_movimiento}</td>
                        <td>{formatFecha(m.fecha)}</td>
                        <td>{pr ? `${pr.codigo} — ${pr.nombre}` : `Producto #${m.id_producto}`}</td>
                        <td>
                          {m.tipo === "ENTRADA" ? (
                            <span className="badge badge-success">
                              <ArrowUpCircle size={13} /> ENTRADA
                            </span>
                          ) : (
                            <span className="badge badge-danger">
                              <ArrowDownCircle size={13} /> {m.tipo}
                            </span>
                          )}
                        </td>
                        <td><strong>{m.cantidad}</strong></td>
                        <td>
                          {m.id_compra
                            ? `Compra #${m.id_compra}`
                            : m.id_venta
                            ? `Venta #${m.id_venta}`
                            : "Ajuste manual"}
                        </td>
                        <td>{m.observacion || "—"}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Existencias Generales */}
      <div className="card">
        <div className="card-header">
          <h2>Resumen General de Existencias ({existencias.length})</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Código</th>
                <th>Producto</th>
                <th>Stock Actual</th>
                <th>Stock Mínimo</th>
                <th>Estado Stock</th>
              </tr>
            </thead>
            <tbody>
              {existencias.map((e) => (
                <tr key={e.id_producto}>
                  <td><strong>{e.codigo}</strong></td>
                  <td>{e.nombre}</td>
                  <td><strong>{e.stock_actual}</strong></td>
                  <td>{e.stock_minimo}</td>
                  <td>
                    <span className={`badge ${e.stock_bajo ? "badge-danger" : "badge-success"}`}>
                      {e.stock_bajo ? "Stock Bajo" : "Óptimo"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
