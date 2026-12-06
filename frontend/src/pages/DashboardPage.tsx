import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Boxes,
  DollarSign,
  LayoutDashboard,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, formatCOP, formatFecha, ROL_LABELS } from "../services/api";
import type {
  AlertaStock,
  Compra,
  ExistenciaProducto,
  ResumenComercial,
  Venta,
} from "../types/api";

export const DashboardPage: React.FC = () => {
  const { usuario } = useAuth();
  const toast = useToast();

  const [cargando, setCargando] = useState(true);
  const [resumen, setResumen] = useState<ResumenComercial | null>(null);
  const [alertas, setAlertas] = useState<AlertaStock[]>([]);
  const [existencias, setExistencias] = useState<ExistenciaProducto[]>([]);
  const [ventasRecientes, setVentasRecientes] = useState<Venta[]>([]);
  const [comprasRecientes, setComprasRecientes] = useState<Compra[]>([]);

  const cargarDatos = async () => {
    if (!usuario) return;
    setCargando(true);
    try {
      const [alertasRes, existenciasRes] = await Promise.all([
        api.listarAlertasStockBajo(),
        api.listarExistencias(true),
      ]);
      setAlertas(alertasRes);
      setExistencias(existenciasRes);

      if (usuario.rol === "ADMINISTRADOR") {
        const rep = await api.obtenerResumenComercial();
        setResumen(rep);
      } else if (usuario.rol === "VENDEDOR") {
        const ventas = await api.listarVentas();
        setVentasRecientes(ventas);
      } else if (usuario.rol === "INVENTARIO") {
        const compras = await api.listarCompras();
        setComprasRecientes(compras);
      }
    } catch (err) {
      toast.error(
        "Error cargando indicadores",
        err instanceof Error ? err.message : "Error inesperado"
      );
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, [usuario?.id_usuario]);

  if (!usuario) return null;

  const unidadesTotales = existencias.reduce((acc, p) => acc + p.stock_actual, 0);

  const ingresosNum = Number(resumen?.ingresos_totales_ventas || 0);
  const comprasNum = Number(resumen?.valor_total_compras || 0);
  const costoVendidoNum = Number(resumen?.costo_productos_vendidos || 0);
  const utilidadNum = Number(resumen?.utilidad_bruta || 0);
  const maxFinanciero = Math.max(ingresosNum, comprasNum, costoVendidoNum, 1);
  const margenBrutoPct = ingresosNum > 0 ? Math.max(0, Math.round((utilidadNum / ingresosNum) * 100)) : 0;

  return (
    <div>
      {/* Hero Ejecutivo */}
      <div className="module-hero">
        <div className="module-hero-left">
          <div className="module-hero-icon">
            <LayoutDashboard size={26} />
          </div>
          <div>
            <h1>Hola, {usuario.nombre}</h1>
            <p>
              Bienvenido al centro de operaciones de TechStore · Perfil activo:{" "}
              <strong style={{ color: "#93c5fd" }}>{ROL_LABELS[usuario.rol]}</strong>. Monitorea el
              estado del inventario y la actividad comercial en tiempo real.
            </p>
          </div>
        </div>
        <div className="module-hero-actions">
          {usuario.rol === "VENDEDOR" && (
            <Link to="/ventas" className="btn btn-success">
              <ShoppingCart size={16} /> Ir a Facturacion y ventas
            </Link>
          )}
          {usuario.rol === "INVENTARIO" && (
            <Link to="/compras" className="btn btn-primary">
              <ShoppingBag size={16} /> Registrar Compra
            </Link>
          )}
          {usuario.rol === "ADMINISTRADOR" && (
            <Link to="/reportes" className="btn btn-primary">
              <BarChart3 size={16} /> Ver Auditoría y Reportes
            </Link>
          )}
          <button type="button" className="btn btn-glass" onClick={cargarDatos} disabled={cargando}>
            <RefreshCw size={15} />
            {cargando ? "Actualizando..." : "Sincronizar"}
          </button>
        </div>
      </div>

      {alertas.length > 0 && (
        <div className="alert-banner alert-warning">
          <AlertTriangle size={20} />
          <div style={{ flex: 1 }}>
            <strong>Alerta preventiva de abastecimiento:</strong> Existen{" "}
            <strong>{alertas.length} referencia(s)</strong> con existencias iguales o inferiores al
            stock mínimo configurado.
          </div>
          <Link to="/inventario" className="btn btn-secondary btn-sm">
            Revisar inventario <ArrowRight size={14} />
          </Link>
        </div>
      )}

      {/* =======================================================
          VISTA ADMINISTRADOR
         ======================================================= */}
      {usuario.rol === "ADMINISTRADOR" && resumen && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card accent-green">
              <div>
                <div className="kpi-label">Ingresos por Ventas</div>
                <div className="kpi-value">{formatCOP(resumen.ingresos_totales_ventas)}</div>
                <div className="kpi-sub">
                  <span className="badge badge-success">{resumen.cantidad_ventas} facturas</span>
                  confirmadas
                </div>
              </div>
              <div className="kpi-icon icon-green">
                <DollarSign size={23} />
              </div>
            </div>

            <div className="kpi-card accent-blue">
              <div>
                <div className="kpi-label">Inversión en Compras</div>
                <div className="kpi-value">{formatCOP(resumen.valor_total_compras)}</div>
                <div className="kpi-sub">
                  <span className="badge badge-info">{resumen.cantidad_compras} órdenes</span>a
                  proveedores
                </div>
              </div>
              <div className="kpi-icon icon-blue">
                <ShoppingBag size={23} />
              </div>
            </div>

            <div className="kpi-card accent-violet">
              <div>
                <div className="kpi-label">Utilidad Bruta Estimada</div>
                <div className="kpi-value">{formatCOP(resumen.utilidad_bruta)}</div>
                <div className="kpi-sub">
                  Margen comercial: <strong>{margenBrutoPct}%</strong> sobre ventas
                </div>
              </div>
              <div className="kpi-icon icon-violet">
                <TrendingUp size={23} />
              </div>
            </div>

            <div className={`kpi-card ${resumen.productos_con_stock_bajo > 0 ? "accent-red" : "accent-amber"}`}>
              <div>
                <div className="kpi-label">Bodega y Catálogo Activo</div>
                <div className="kpi-value">
                  {unidadesTotales} uds.
                </div>
                <div className="kpi-sub">
                  {resumen.total_productos_activos} referencias ·{" "}
                  <strong style={{ color: resumen.productos_con_stock_bajo > 0 ? "#dc2626" : "#059669" }}>
                    {resumen.productos_con_stock_bajo} en alerta
                  </strong>
                </div>
              </div>
              <div className={`kpi-icon ${resumen.productos_con_stock_bajo > 0 ? "icon-red" : "icon-amber"}`}>
                <Boxes size={23} />
              </div>
            </div>
          </div>

          {/* Gráfica comparativa financiera + Accesos gerenciales */}
          <div className="grid-2" style={{ marginBottom: 22 }}>
            <div className="card" style={{ marginBottom: 0 }}>
              <div className="card-header">
                <div>
                  <h2>
                    <BarChart3 size={18} color="#2563eb" /> Balance Financiero Comparativo
                  </h2>
                  <div className="card-subtitle">
                    Relación entre ingresos facturados, costo de mercancía vendida e inversión en compras.
                  </div>
                </div>
                <span className="badge badge-info">Margen {margenBrutoPct}%</span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 8 }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
                    <span style={{ fontWeight: 600 }}>Ingresos por Ventas</span>
                    <strong>{formatCOP(ingresosNum)}</strong>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill fill-green"
                      style={{ width: `${Math.min(100, Math.round((ingresosNum / maxFinanciero) * 100))}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
                    <span style={{ fontWeight: 600 }}>Compras de Abastecimiento</span>
                    <strong>{formatCOP(comprasNum)}</strong>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill fill-blue"
                      style={{ width: `${Math.min(100, Math.round((comprasNum / maxFinanciero) * 100))}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
                    <span style={{ fontWeight: 600 }}>Costo de Productos Vendidos (CMV)</span>
                    <strong>{formatCOP(costoVendidoNum)}</strong>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill fill-amber"
                      style={{ width: `${Math.min(100, Math.round((costoVendidoNum / maxFinanciero) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="card" style={{ marginBottom: 0 }}>
              <div className="card-header">
                <div>
                  <h2>
                    <ShieldCheck size={18} color="#4f46e5" /> Centro de Administración
                  </h2>
                  <div className="card-subtitle">
                    Gestión maestra del negocio y supervisión de operaciones auditadas.
                  </div>
                </div>
              </div>

              <div className="grid-2" style={{ gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
                <Link to="/catalogo" className="btn btn-secondary" style={{ justifyContent: "flex-start", padding: "13px 14px" }}>
                  <Package size={17} color="#2563eb" /> Gestionar Productos
                </Link>
                <Link to="/terceros" className="btn btn-secondary" style={{ justifyContent: "flex-start", padding: "13px 14px" }}>
                  <Users size={17} color="#4f46e5" /> Clientes y Proveedores
                </Link>
                <Link to="/ventas" className="btn btn-secondary" style={{ justifyContent: "flex-start", padding: "13px 14px" }}>
                  <ShoppingCart size={17} color="#059669" /> Auditar Facturas Ventas
                </Link>
                <Link to="/usuarios" className="btn btn-secondary" style={{ justifyContent: "flex-start", padding: "13px 14px" }}>
                  <ShieldCheck size={17} color="#d97706" /> Usuarios y Roles RBAC
                </Link>
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h2>Productos Líderes en Ventas</h2>
                <Link to="/reportes" className="btn btn-secondary btn-sm">
                  Reporte detallado <ArrowRight size={13} />
                </Link>
              </div>
              {resumen.productos_mas_vendidos.length === 0 ? (
                <div className="empty-state">Aún no se han registrado ventas confirmadas.</div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Producto</th>
                        <th>Unidades</th>
                        <th>Ingresos Generados</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resumen.productos_mas_vendidos.map((p) => (
                        <tr key={p.id_producto}>
                          <td><span className="code-pill">{p.codigo}</span></td>
                          <td><strong>{p.nombre}</strong></td>
                          <td><span className="badge badge-info">{p.unidades_vendidas} uds.</span></td>
                          <td><strong>{formatCOP(p.ingresos_generados)}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2>Monitor de Stock Crítico</h2>
                <Link to="/inventario" className="btn btn-secondary btn-sm">
                  Ver kardex <ArrowRight size={13} />
                </Link>
              </div>
              {alertas.length === 0 ? (
                <div className="empty-state">
                  Todos los productos activos superan su umbral de stock mínimo.
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Producto</th>
                        <th>Nivel Actual</th>
                        <th>Déficit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {alertas.slice(0, 6).map((a) => (
                        <tr key={a.id_producto}>
                          <td><span className="code-pill">{a.codigo}</span></td>
                          <td><strong>{a.nombre}</strong></td>
                          <td>
                            <span className="badge badge-danger">
                              {a.stock_actual} / mín. {a.stock_minimo}
                            </span>
                          </td>
                          <td><strong style={{ color: "#dc2626" }}>-{a.deficit} uds.</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* =======================================================
          VISTA VENDEDOR
         ======================================================= */}
      {usuario.rol === "VENDEDOR" && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card accent-green">
              <div>
                <div className="kpi-label">Facturación Acumulada</div>
                <div className="kpi-value">
                  {formatCOP(ventasRecientes.reduce((acc, v) => acc + Number(v.total), 0))}
                </div>
                <div className="kpi-sub">{ventasRecientes.length} factura(s) emitida(s)</div>
              </div>
              <div className="kpi-icon icon-green">
                <ShoppingCart size={23} />
              </div>
            </div>

            <div className="kpi-card accent-blue">
              <div>
                <div className="kpi-label">Catálogo Disponible</div>
                <div className="kpi-value">{existencias.length} prod.</div>
                <div className="kpi-sub">{unidadesTotales} unidades totales en tienda</div>
              </div>
              <div className="kpi-icon icon-blue">
                <Package size={23} />
              </div>
            </div>

            <div className="kpi-card accent-amber">
              <div>
                <div className="kpi-label">Referencias con Stock Bajo</div>
                <div className="kpi-value">{alertas.length}</div>
                <div className="kpi-sub">Verificar disponibilidad antes de cotizar</div>
              </div>
              <div className="kpi-icon icon-amber">
                <AlertTriangle size={23} />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2>Últimas Facturas Registradas</h2>
              <Link to="/ventas" className="btn btn-primary btn-sm">
                <ShoppingCart size={14} /> Nueva Venta
              </Link>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Factura</th>
                    <th>Fecha</th>
                    <th>Ítems</th>
                    <th>Subtotal</th>
                    <th>Impuesto</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {ventasRecientes.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="empty-state">Aún no se han registrado ventas.</td>
                    </tr>
                  ) : (
                    ventasRecientes.slice(0, 6).map((v) => (
                      <tr key={v.id_venta}>
                        <td><span className="code-pill">FAC-{String(v.id_venta).padStart(4, "0")}</span></td>
                        <td>{formatFecha(v.fecha)}</td>
                        <td>{v.detalles.length} línea(s)</td>
                        <td>{formatCOP(v.subtotal)}</td>
                        <td>{formatCOP(v.impuesto)}</td>
                        <td><strong>{formatCOP(v.total)}</strong></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* =======================================================
          VISTA ENCARGADO DE INVENTARIO
         ======================================================= */}
      {usuario.rol === "INVENTARIO" && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card accent-blue">
              <div>
                <div className="kpi-label">Unidades en Bodega</div>
                <div className="kpi-value">{unidadesTotales} uds.</div>
                <div className="kpi-sub">{existencias.length} referencias activas</div>
              </div>
              <div className="kpi-icon icon-blue">
                <Boxes size={23} />
              </div>
            </div>
            <div className="kpi-card accent-green">
              <div>
                <div className="kpi-label">Órdenes de Compra</div>
                <div className="kpi-value">{comprasRecientes.length}</div>
                <div className="kpi-sub">
                  Total abastecido:{" "}
                  {formatCOP(comprasRecientes.reduce((acc, c) => acc + Number(c.total), 0))}
                </div>
              </div>
              <div className="kpi-icon icon-green">
                <ShoppingBag size={23} />
              </div>
            </div>
            <div className="kpi-card accent-red">
              <div>
                <div className="kpi-label">Alertas de Reposición</div>
                <div className="kpi-value">{alertas.length}</div>
                <div className="kpi-sub">Productos por debajo del mínimo</div>
              </div>
              <div className="kpi-icon icon-red">
                <AlertTriangle size={23} />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2>Operaciones Rápidas de Bodega</h2>
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link to="/compras" className="btn btn-primary">
                <ShoppingBag size={16} /> Registrar Compra a Proveedor
              </Link>
              <Link to="/inventario" className="btn btn-secondary">
                <Boxes size={16} /> Movimientos de Kardex y Alertas
              </Link>
              <Link to="/catalogo" className="btn btn-secondary">
                <Package size={16} /> Consultar Catálogo
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
