import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Boxes,
  CheckCircle2,
  History,
  RefreshCw,
} from "lucide-react";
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

  const [filtroProdMov, setFiltroProdMov] = useState("");
  const [filtroTipoMov, setFiltroTipoMov] = useState("");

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
      toast.error("Cantidad inválida", "La cantidad debe ser un entero positivo.");
      return;
    }
    if (obsAjuste.trim().length < 3) {
      toast.error(
        "Justificación obligatoria",
        "Escribe el motivo o acta del ajuste (mínimo 3 caracteres)."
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
        `Movimiento ${tipoAjuste} aplicado`,
        `Existencias actualizadas y trazabilidad registrada en kardex.`
      );
      setIdProdAjuste("");
      setCantAjuste("1");
      setObsAjuste("");
      cargarInventario();
    } catch (err) {
      toast.error("Movimiento rechazado", err instanceof Error ? err.message : "");
    } finally {
      setEnviando(false);
    }
  };

  const totalUnidades = existencias.reduce((acc, e) => acc + e.stock_actual, 0);

  return (
    <div>
      <div className="module-hero">
        <div className="module-hero-left">
          <div className="module-hero-icon">
            <Boxes size={26} />
          </div>
          <div>
            <h1>Control de Inventario, Kardex y Alertas</h1>
            <p>
              Supervisa existencias físicas en tiempo real, alertas de reposición prioritaria y
              movimientos autorizados de bodega.
            </p>
          </div>
        </div>
        <div className="module-hero-actions">
          <button type="button" className="btn btn-glass" onClick={cargarInventario}>
            <RefreshCw size={15} /> Sincronizar bodega
          </button>
        </div>
      </div>

      {/* KPIs Inventario */}
      <div className="kpi-grid">
        <div className="kpi-card accent-blue">
          <div>
            <div className="kpi-label">Unidades Físicas Totales</div>
            <div className="kpi-value">{totalUnidades} uds.</div>
            <div className="kpi-sub">{existencias.length} referencias activas</div>
          </div>
          <div className="kpi-icon icon-blue">
            <Boxes size={23} />
          </div>
        </div>
        <div className={`kpi-card ${alertas.length > 0 ? "accent-red" : "accent-green"}`}>
          <div>
            <div className="kpi-label">Alertas de Stock Bajo</div>
            <div className="kpi-value">{alertas.length}</div>
            <div className="kpi-sub">Referencias con stock {"<="} mínimo</div>
          </div>
          <div className={`kpi-icon ${alertas.length > 0 ? "icon-red" : "icon-green"}`}>
            {alertas.length > 0 ? <AlertTriangle size={23} /> : <CheckCircle2 size={23} />}
          </div>
        </div>
        {puedeGestionarKardex && (
          <div className="kpi-card accent-violet">
            <div>
              <div className="kpi-label">Movimientos en Kardex</div>
              <div className="kpi-value">{movimientos.length}</div>
              <div className="kpi-sub">Entradas, salidas y ajustes</div>
            </div>
            <div className="kpi-icon icon-violet">
              <History size={23} />
            </div>
          </div>
        )}
      </div>

      <div className="grid-2">
        {/* Alertas */}
        <div className="card">
          <div className="card-header">
            <h2>
              <AlertTriangle size={18} color="#d97706" /> Productos con Stock Bajo ({alertas.length})
            </h2>
          </div>
          {alertas.length === 0 ? (
            <div className="empty-state">
              Excelente: todas las referencias activas superan su stock mínimo.
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Producto</th>
                    <th>Actual</th>
                    <th>Mínimo</th>
                    <th>Faltante</th>
                  </tr>
                </thead>
                <tbody>
                  {alertas.map((a) => (
                    <tr key={a.id_producto}>
                      <td><span className="code-pill">{a.codigo}</span></td>
                      <td><strong>{a.nombre}</strong></td>
                      <td><span className="badge badge-danger">{a.stock_actual} uds.</span></td>
                      <td>{a.stock_minimo} uds.</td>
                      <td><strong style={{ color: "#dc2626" }}>+{a.deficit} uds.</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Estado general de existencias */}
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
                  <th>Nivel de Bodega</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {existencias.map((e) => {
                  const pct = Math.min(100, Math.round((e.stock_actual / Math.max(e.stock_minimo * 2, 1)) * 100));
                  return (
                    <tr key={e.id_producto}>
                      <td><span className="code-pill">{e.codigo}</span></td>
                      <td><strong>{e.nombre}</strong></td>
                      <td style={{ minWidth: 150 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
                          <strong>{e.stock_actual} uds.</strong>
                          <span style={{ color: "#64748b" }}>mín. {e.stock_minimo}</span>
                        </div>
                        <div className="progress-track">
                          <div
                            className={`progress-fill ${e.stock_bajo ? "fill-red" : "fill-green"}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${e.stock_bajo ? "badge-danger" : "badge-success"}`}>
                          {e.stock_bajo ? "Stock Bajo" : "Óptimo"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Formulario Ajuste Manual + Kardex */}
      {puedeGestionarKardex && (
        <>
          <div className="card">
            <div className="card-header">
              <div>
                <h2>Registrar Movimiento Manual Autorizado</h2>
                <div className="card-subtitle">
                  Ajustes físicos de entrada o salida por conteo cíclico, avería o reposición interna.
                </div>
              </div>
            </div>
            <form onSubmit={registrarAjuste}>
              <div className="form-grid" style={{ alignItems: "end" }}>
                <div className="field">
                  <label>Producto *</label>
                  <select value={idProdAjuste} onChange={(e) => setIdProdAjuste(e.target.value)}>
                    <option value="">Selecciona producto...</option>
                    {existencias.map((p) => (
                      <option key={p.id_producto} value={p.id_producto}>
                        {p.codigo} — {p.nombre} (Stock: {p.stock_actual})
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
                    <option value="ENTRADA">ENTRADA (+ Incrementa stock)</option>
                    <option value="SALIDA">SALIDA (- Descuenta stock)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Cantidad *</label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={cantAjuste}
                    onChange={(e) => setCantAjuste(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Justificación / Soporte *</label>
                  <input
                    type="text"
                    placeholder="Ej: Conteo físico bodega norte..."
                    value={obsAjuste}
                    onChange={(e) => setObsAjuste(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
                <button type="submit" className="btn btn-primary" disabled={enviando}>
                  {enviando ? "Procesando..." : "Aplicar Movimiento"}
                </button>
              </div>
            </form>
          </div>

          <div className="card">
            <div className="card-header">
              <h2>Kardex de Movimientos ({movimientos.length})</h2>
            </div>

            <div className="toolbar">
              <select
                className="filter-control"
                value={filtroProdMov}
                onChange={(e) => setFiltroProdMov(e.target.value)}
              >
                <option value="">Todos los productos</option>
                {existencias.map((p) => (
                  <option key={p.id_producto} value={p.id_producto}>
                    {p.codigo} — {p.nombre}
                  </option>
                ))}
              </select>

              <select
                className="filter-control"
                value={filtroTipoMov}
                onChange={(e) => setFiltroTipoMov(e.target.value)}
              >
                <option value="">Todos los tipos</option>
                <option value="ENTRADA">ENTRADA</option>
                <option value="SALIDA">SALIDA</option>
                <option value="AJUSTE">AJUSTE</option>
              </select>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Fecha</th>
                    <th>Producto</th>
                    <th>Tipo</th>
                    <th>Cantidad</th>
                    <th>Origen / Observación</th>
                  </tr>
                </thead>
                <tbody>
                  {movimientos.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="empty-state">No hay movimientos registrados.</td>
                    </tr>
                  ) : (
                    movimientos.map((m) => {
                      const pr = mapaProd.get(m.id_producto);
                      return (
                        <tr key={m.id_movimiento}>
                          <td><span className="code-pill">MOV-{m.id_movimiento}</span></td>
                          <td>{formatFecha(m.fecha)}</td>
                          <td>
                            {pr ? `${pr.codigo} — ${pr.nombre}` : `Producto #${m.id_producto}`}
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                m.tipo === "ENTRADA"
                                  ? "badge-success"
                                  : m.tipo === "SALIDA"
                                  ? "badge-danger"
                                  : "badge-warning"
                              }`}
                            >
                              {m.tipo === "ENTRADA" ? (
                                <ArrowUpCircle size={13} />
                              ) : (
                                <ArrowDownCircle size={13} />
                              )}
                              {m.tipo}
                            </span>
                          </td>
                          <td><strong>{m.cantidad} uds.</strong></td>
                          <td>{m.observacion || "—"}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
