import React, { useEffect, useState } from "react";
import { BarChart3, FileSearch, RefreshCw } from "lucide-react";
import { useToast } from "../context/ToastContext";
import { api, formatCOP, formatFecha } from "../services/api";
import type { AuditoriaItem, Compra, ResumenComercial, Usuario, Venta } from "../types/api";

export const ReportesPage: React.FC = () => {
  const toast = useToast();

  const [tab, setTab] = useState<"comercial" | "auditoria">("comercial");
  const [resumen, setResumen] = useState<ResumenComercial | null>(null);
  const [compras, setCompras] = useState<Compra[]>([]);
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [auditoria, setAuditoria] = useState<AuditoriaItem[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [moduloFiltro, setModuloFiltro] = useState("");
  const [cargando, setCargando] = useState(true);

  const cargarReportes = async () => {
    setCargando(true);
    try {
      const [rep, comp, vent, aud, usrs] = await Promise.all([
        api.obtenerResumenComercial(),
        api.listarCompras(),
        api.listarVentas(),
        api.listarAuditoria({ modulo: moduloFiltro || undefined, limit: 150 }),
        api.listarUsuarios(),
      ]);
      setResumen(rep);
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

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ fontSize: 21, fontWeight: 800 }}>Reportes Comerciales y Auditoría</h1>
          <p style={{ color: "#475569", fontSize: 13.5 }}>
            Balance de compras, ventas, productos más vendidos y trazabilidad completa de seguridad 
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={cargarReportes} disabled={cargando}>
          <RefreshCw size={15} /> Actualizar
        </button>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${tab === "comercial" ? "active" : ""}`}
          onClick={() => setTab("comercial")}
        >
          <BarChart3 size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
          Reportes de Compras, Ventas y Top Productos
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "auditoria" ? "active" : ""}`}
          onClick={() => setTab("auditoria")}
        >
          <FileSearch size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
          Bitácora de Auditoría ({auditoria.length})
        </button>
      </div>

      {tab === "comercial" && resumen && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Ventas Confirmadas ({resumen.cantidad_ventas})</div>
                <div className="kpi-value">{formatCOP(resumen.ingresos_totales_ventas)}</div>
              </div>
            </div>
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Compras Confirmadas ({resumen.cantidad_compras})</div>
                <div className="kpi-value">{formatCOP(resumen.valor_total_compras)}</div>
              </div>
            </div>
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Costo Mercancía Vendida</div>
                <div className="kpi-value">{formatCOP(resumen.costo_productos_vendidos)}</div>
              </div>
            </div>
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Utilidad Bruta Estimada</div>
                <div className="kpi-value" style={{ color: "#059669" }}>
                  {formatCOP(resumen.utilidad_bruta)}
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2>Ranking de Productos Más Vendidos</h2>
            </div>
            {resumen.productos_mas_vendidos.length === 0 ? (
              <div className="empty-state">No hay ventas registradas todavía.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Código</th>
                      <th>Producto</th>
                      <th>Unidades Vendidas</th>
                      <th>Ingresos Generados</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumen.productos_mas_vendidos.map((p, idx) => (
                      <tr key={p.id_producto}>
                        <td><strong>{idx + 1}</strong></td>
                        <td>{p.codigo}</td>
                        <td><strong>{p.nombre}</strong></td>
                        <td>{p.unidades_vendidas} uds.</td>
                        <td><strong>{formatCOP(p.ingresos_generados)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h2>Últimas Ventas ({ventas.length})</h2>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Fecha</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ventas.slice(0, 8).map((v) => (
                      <tr key={v.id_venta}>
                        <td>#{v.id_venta}</td>
                        <td>{formatFecha(v.fecha)}</td>
                        <td><strong>{formatCOP(v.total)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h2>Últimas Compras ({compras.length})</h2>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Fecha</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compras.slice(0, 8).map((c) => (
                      <tr key={c.id_compra}>
                        <td>#{c.id_compra}</td>
                        <td>{formatFecha(c.fecha)}</td>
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
          <div className="toolbar">
            <select
              value={moduloFiltro}
              onChange={(e) => setModuloFiltro(e.target.value)}
              style={{ padding: "9px 12px", borderRadius: 8, border: "1px solid #cbd5e1" }}
            >
              <option value="">Todos los módulos auditados</option>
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
                  <th>ID</th>
                  <th>Fecha y Hora</th>
                  <th>Usuario</th>
                  <th>Módulo</th>
                  <th>Acción</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {auditoria.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="empty-state">No hay eventos en la bitácora para ese módulo.</td>
                  </tr>
                ) : (
                  auditoria.map((a) => (
                    <tr key={a.id_auditoria}>
                      <td>#{a.id_auditoria}</td>
                      <td>{formatFecha(a.fecha)}</td>
                      <td>
                        {a.id_usuario
                          ? mapaUsuarios.get(a.id_usuario) || `Usuario #${a.id_usuario}`
                          : "Sistema"}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            a.modulo === "SEGURIDAD" ? "badge-danger" : "badge-info"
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
