import React, { useEffect, useState } from "react";
import {
  BarChart3,
  DollarSign,
  FileDown,
  FileSearch,
  Lightbulb,
  RefreshCw,
  ShieldAlert,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, formatCOP, formatFecha } from "../services/api";
import type {
  AlertaStock,
  AuditoriaItem,
  Compra,
  ResumenComercial,
  Usuario,
  Venta,
} from "../types/api";
import {
  descargarArchivoPDF,
  generarBytesAuditoriaPDF,
  generarBytesReporteDecisionesPDF,
} from "../utils/pdfReport";

export const ReportesPage: React.FC = () => {
  const { usuario } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState<"comercial" | "auditoria">("comercial");
  const [resumen, setResumen] = useState<ResumenComercial | null>(null);
  const [alertas, setAlertas] = useState<AlertaStock[]>([]);
  const [compras, setCompras] = useState<Compra[]>([]);
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [auditoria, setAuditoria] = useState<AuditoriaItem[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [moduloFiltro, setModuloFiltro] = useState("");
  const [cargando, setCargando] = useState(true);

  const cargarReportes = async () => {
    setCargando(true);
    try {
      const [rep, alrt, comp, vent, aud, usrs] = await Promise.all([
        api.obtenerResumenComercial(),
        api.listarAlertasStockBajo(),
        api.listarCompras(),
        api.listarVentas(),
        api.listarAuditoria({ modulo: moduloFiltro || undefined, limit: 150 }),
        api.listarUsuarios(),
      ]);
      setResumen(rep);
      setAlertas(alrt);
      setCompras(comp);
      setVentas(vent);
      setAuditoria(aud);
      setUsuarios(usrs);
    } catch (err) {
      toast.error("Error cargando reportes", err instanceof Error ? err.message : "");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarReportes();
  }, [moduloFiltro]);

  const mapaUsuarios = new Map(usuarios.map((u) => [u.id_usuario, `${u.nombre} (${u.rol})`]));
  const maxIngresosTop = Math.max(
    1,
    ...(resumen?.productos_mas_vendidos.map((p) => Number(p.ingresos_generados)) || [1])
  );

  const handleDescargarDecisionesPDF = () => {
    if (!resumen) {
      toast.error("Datos aún cargando", "Espera un segundo mientras se sincronizan los indicadores.");
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    const bytes = generarBytesReporteDecisionesPDF({
      resumen,
      alertas,
      ventas,
      compras,
      generadoPor: usuario,
    });
    descargarArchivoPDF(bytes, `Reporte_Toma_Decisiones_TechStore_${stamp}.pdf`);
    toast.success(
      "Informe PDF descargado",
      "Se generó el Informe Gerencial para Toma de Decisiones en formato PDF."
    );
  };

  const handleDescargarAuditoriaPDF = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const bytes = generarBytesAuditoriaPDF({
      auditoria,
      mapaUsuarios,
      moduloFiltro: moduloFiltro || undefined,
      generadoPor: usuario,
    });
    descargarArchivoPDF(bytes, `Bitacora_Auditoria_TechStore_${stamp}.pdf`);
    toast.success("Bitácora PDF descargada", "Se exportó el reporte oficial de auditoría en PDF.");
  };

  const ingresosNum = Number(resumen?.ingresos_totales_ventas || 0);
  const utilidadNum = Number(resumen?.utilidad_bruta || 0);
  const margenPct = ingresosNum > 0 ? ((utilidadNum / ingresosNum) * 100).toFixed(1) : "0.0";
  const prodEstrella = resumen?.productos_mas_vendidos[0];

  return (
    <div>
      <div className="module-hero">
        <div className="module-hero-left">
          <div className="module-hero-icon">
            <BarChart3 size={26} />
          </div>
          <div>
            <h1>Reportes para Toma de Decisiones y Auditoría</h1>
            <p>
              Consolidado ejecutivo de ventas, compras, margen comercial, alertas de reposición y
              exportación directa en PDF para gerencia.
            </p>
          </div>
        </div>
        <div className="module-hero-actions">
          <button
            type="button"
            className="btn btn-success"
            onClick={handleDescargarDecisionesPDF}
            disabled={cargando || !resumen}
          >
            <FileDown size={16} /> Descargar Informe Toma de Decisiones (PDF)
          </button>

          {tab === "auditoria" && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleDescargarAuditoriaPDF}
              disabled={cargando}
            >
              <FileDown size={16} /> Exportar Auditoría (PDF)
            </button>
          )}

          <button type="button" className="btn btn-glass" onClick={cargarReportes} disabled={cargando}>
            <RefreshCw size={15} /> {cargando ? "Actualizando..." : "Actualizar"}
          </button>
        </div>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${tab === "comercial" ? "active" : ""}`}
          onClick={() => setTab("comercial")}
        >
          <BarChart3 size={15} /> Reporte Ejecutivo & Toma de Decisiones
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "auditoria" ? "active" : ""}`}
          onClick={() => setTab("auditoria")}
        >
          <FileSearch size={15} /> Bitácora de Auditoría ({auditoria.length})
        </button>
      </div>

      {tab === "comercial" && resumen && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card accent-green">
              <div>
                <div className="kpi-label">Ventas Confirmadas ({resumen.cantidad_ventas})</div>
                <div className="kpi-value">{formatCOP(resumen.ingresos_totales_ventas)}</div>
                <div className="kpi-sub">Ingresos facturados acumulados</div>
              </div>
              <div className="kpi-icon icon-green">
                <DollarSign size={23} />
              </div>
            </div>

            <div className="kpi-card accent-blue">
              <div>
                <div className="kpi-label">Compras Confirmadas ({resumen.cantidad_compras})</div>
                <div className="kpi-value">{formatCOP(resumen.valor_total_compras)}</div>
                <div className="kpi-sub">Abastecimiento total</div>
              </div>
              <div className="kpi-icon icon-blue">
                <ShoppingBag size={23} />
              </div>
            </div>

            <div className="kpi-card accent-amber">
              <div>
                <div className="kpi-label">Costo Mercancía Vendida</div>
                <div className="kpi-value">{formatCOP(resumen.costo_productos_vendidos)}</div>
                <div className="kpi-sub">Costo directo de artículos facturados</div>
              </div>
              <div className="kpi-icon icon-amber">
                <BarChart3 size={23} />
              </div>
            </div>

            <div className="kpi-card accent-violet">
              <div>
                <div className="kpi-label">Utilidad Bruta ({margenPct}%)</div>
                <div className="kpi-value" style={{ color: "#059669" }}>
                  {formatCOP(resumen.utilidad_bruta)}
                </div>
                <div className="kpi-sub">Rentabilidad comercial bruta</div>
              </div>
              <div className="kpi-icon icon-violet">
                <TrendingUp size={23} />
              </div>
            </div>
          </div>

          {/* Panel Ejecutivo de Toma de Decisiones */}
          <div className="card">
            <div className="card-header">
              <div>
                <h2>
                  <Lightbulb size={19} color="#d97706" /> Síntesis Ejecutiva para Toma de Decisiones
                </h2>
                <div className="card-subtitle">
                  Hallazgos clave calculados automáticamente e incluidos en el documento PDF descargable.
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleDescargarDecisionesPDF}
              >
                <FileDown size={14} /> Descargar PDF Gerencial
              </button>
            </div>

            <div className="grid-3">
              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: "#ecfdf5",
                  border: "1px solid #a7f3d0",
                }}
              >
                <div style={{ fontSize: 11.5, fontWeight: 800, color: "#047857", textTransform: "uppercase" }}>
                  1. Rentabilidad y Margen
                </div>
                <p style={{ fontSize: 13, color: "#064e3b", marginTop: 6 }}>
                  Margen bruto actual del <strong>{margenPct}%</strong> ({formatCOP(utilidadNum)} de
                  utilidad sobre {formatCOP(ingresosNum)} vendidos).{" "}
                  {Number(margenPct) >= 18
                    ? "Desempeño comercial saludable."
                    : "Revisar costos de proveedor o descuentos."}
                </p>
              </div>

              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: "#eff6ff",
                  border: "1px solid #bfdbfe",
                }}
              >
                <div style={{ fontSize: 11.5, fontWeight: 800, color: "#1d4ed8", textTransform: "uppercase" }}>
                  2. Producto de Mayor Demanda
                </div>
                <p style={{ fontSize: 13, color: "#1e3a8a", marginTop: 6 }}>
                  {prodEstrella ? (
                    <>
                      Líder en ingresos: <strong>{prodEstrella.codigo} — {prodEstrella.nombre}</strong>{" "}
                      ({prodEstrella.unidades_vendidas} uds. · {formatCOP(prodEstrella.ingresos_generados)}).
                      Priorizar stock permanente.
                    </>
                  ) : (
                    "Sin ventas registradas aún para identificar producto líder."
                  )}
                </p>
              </div>

              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: alertas.length > 0 ? "#fef2f2" : "#f8fafc",
                  border: `1px solid ${alertas.length > 0 ? "#fecaca" : "#e2e8f0"}`,
                }}
              >
                <div
                  style={{
                    fontSize: 11.5,
                    fontWeight: 800,
                    color: alertas.length > 0 ? "#b91c1c" : "#334155",
                    textTransform: "uppercase",
                  }}
                >
                  3. Decisión de Abastecimiento
                </div>
                <p style={{ fontSize: 13, color: alertas.length > 0 ? "#7f1d1d" : "#475569", marginTop: 6 }}>
                  {alertas.length > 0 ? (
                    <>
                      <strong>{alertas.length} producto(s)</strong> requieren compra urgente (faltante
                      total de{" "}
                      <strong>{alertas.reduce((acc, a) => acc + a.deficit, 0)} unidades</strong> frente
                      al stock mínimo).
                    </>
                  ) : (
                    "100% del catálogo activo supera el stock mínimo. No se requieren compras de urgencia."
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h2>Ranking de Productos Más Vendidos</h2>
                <div className="card-subtitle">
                  Participación de ingresos y unidades despachadas por referencia tecnológica.
                </div>
              </div>
            </div>
            {resumen.productos_mas_vendidos.length === 0 ? (
              <div className="empty-state">No hay ventas registradas todavía.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Posición</th>
                      <th>Código</th>
                      <th>Producto</th>
                      <th>Unidades</th>
                      <th>Participación</th>
                      <th>Ingresos Generados</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumen.productos_mas_vendidos.map((p, idx) => {
                      const pct = Math.round((Number(p.ingresos_generados) / maxIngresosTop) * 100);
                      return (
                        <tr key={p.id_producto}>
                          <td>
                            <span className="badge badge-info">#{idx + 1}</span>
                          </td>
                          <td><span className="code-pill">{p.codigo}</span></td>
                          <td><strong>{p.nombre}</strong></td>
                          <td>{p.unidades_vendidas} uds.</td>
                          <td style={{ minWidth: 160 }}>
                            <div className="progress-track">
                              <div className="progress-fill fill-green" style={{ width: `${pct}%` }} />
                            </div>
                          </td>
                          <td><strong>{formatCOP(p.ingresos_generados)}</strong></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h2>Consolidado Reciente de Ventas ({ventas.length})</h2>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Factura</th>
                      <th>Fecha</th>
                      <th>Ítems</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ventas.slice(0, 8).map((v) => (
                      <tr key={v.id_venta}>
                        <td><span className="code-pill">FAC-{String(v.id_venta).padStart(4, "0")}</span></td>
                        <td>{formatFecha(v.fecha)}</td>
                        <td>{v.detalles.length}</td>
                        <td><strong>{formatCOP(v.total)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h2>Consolidado Reciente de Compras ({compras.length})</h2>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Orden</th>
                      <th>Fecha</th>
                      <th>Ítems</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compras.slice(0, 8).map((c) => (
                      <tr key={c.id_compra}>
                        <td><span className="code-pill">OC-{String(c.id_compra).padStart(4, "0")}</span></td>
                        <td>{formatFecha(c.fecha)}</td>
                        <td>{c.detalles.length}</td>
                        <td><strong>{formatCOP(c.total)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {tab === "auditoria" && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2>
                <ShieldAlert size={18} color="#2563eb" /> Bitácora Inmutable de Auditoría
              </h2>
              <div className="card-subtitle">
                Trazabilidad por usuario, acción, módulo, detalle y marca exacta de fecha y hora.
              </div>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleDescargarAuditoriaPDF}>
              <FileDown size={14} /> Descargar Bitácora PDF
            </button>
          </div>

          <div className="toolbar">
            <select
              className="filter-control"
              value={moduloFiltro}
              onChange={(e) => setModuloFiltro(e.target.value)}
            >
              <option value="">Todos los módulos</option>
              <option value="AUTENTICACION">AUTENTICACION</option>
              <option value="USUARIOS">USUARIOS</option>
              <option value="CATEGORIAS">CATEGORIAS</option>
              <option value="PRODUCTOS">PRODUCTOS</option>
              <option value="PROVEEDORES">PROVEEDORES</option>
              <option value="CLIENTES">CLIENTES</option>
              <option value="COMPRAS">COMPRAS</option>
              <option value="VENTAS">VENTAS</option>
              <option value="INVENTARIO">INVENTARIO</option>
              <option value="SEGURIDAD">SEGURIDAD</option>
            </select>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Evento</th>
                  <th>Fecha y Hora</th>
                  <th>Usuario Responsable</th>
                  <th>Módulo</th>
                  <th>Acción Ejecutada</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {auditoria.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="empty-state">
                      No hay eventos registrados para el módulo seleccionado.
                    </td>
                  </tr>
                ) : (
                  auditoria.map((a) => (
                    <tr key={a.id_auditoria}>
                      <td><span className="code-pill">AUD-{a.id_auditoria}</span></td>
                      <td>{formatFecha(a.fecha)}</td>
                      <td>
                        <strong>
                          {a.id_usuario
                            ? mapaUsuarios.get(a.id_usuario) || `Usuario #${a.id_usuario}`
                            : "Sistema"}
                        </strong>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            a.modulo === "SEGURIDAD"
                              ? "badge-danger"
                              : a.modulo === "VENTAS"
                              ? "badge-success"
                              : "badge-info"
                          }`}
                        >
                          {a.modulo}
                        </span>
                      </td>
                      <td><strong>{a.accion}</strong></td>
                      <td>{a.detalle || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
