import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  DollarSign,
  Package,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, formatCOP, ROL_LABELS } from "../services/api";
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

  return (
    <div>
      <div className="card-header" style={{ marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800 }}>Panel Principal — TechStore</h1>
          <p style={{ color: "#475569", fontSize: 13.5 }}>
            Sesión activa: <strong>{usuario.nombre}</strong> ({ROL_LABELS[usuario.rol]})
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={cargarDatos} disabled={cargando}>
          <RefreshCw size={15} />
          Actualizar indicadores
        </button>
      </div>

      {alertas.length > 0 && (
        <div className="alert-banner alert-warning">
          <AlertTriangle size={20} />
          <div style={{ flex: 1 }}>
            <strong>Atención: {alertas.length} producto(s) con stock igual o inferior al mínimo.</strong>{" "}
            Revisa las alertas para gestionar reabastecimiento oportuno.
          </div>
          <Link to="/inventario" className="btn btn-secondary btn-sm">
            Ver alertas <ArrowRight size={14} />
          </Link>
        </div>
      )}

      {usuario.rol === "ADMINISTRADOR" && resumen && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Ingresos por Ventas</div>
                <div className="kpi-value">{formatCOP(resumen.ingresos_totales_ventas)}</div>
                <div className="kpi-sub">{resumen.cantidad_ventas} venta(s) confirmada(s)</div>
              </div>
              <div className="kpi-icon icon-green">
                <DollarSign size={22} />
              </div>
            </div>

            <div className="kpi-card">
              <div>
                <div className="kpi-label">Total Compras</div>
                <div className="kpi-value">{formatCOP(resumen.valor_total_compras)}</div>
                <div className="kpi-sub">{resumen.cantidad_compras} orden(es) registrada(s)</div>
              </div>
              <div className="kpi-icon icon-blue">
                <ShoppingBag size={22} />
              </div>
            </div>

            <div className="kpi-card">
              <div>
                <div className="kpi-label">Utilidad Bruta</div>
                <div className="kpi-value">{formatCOP(resumen.utilidad_bruta)}</div>
                <div className="kpi-sub">
                  Costo vendido: {formatCOP(resumen.costo_productos_vendidos)}
                </div>
              </div>
              <div className="kpi-icon icon-green">
                <TrendingUp size={22} />
              </div>
            </div>

            <div className="kpi-card">
              <div>
                <div className="kpi-label">Catálogo y Alertas</div>
                <div className="kpi-value">
                  {resumen.total_productos_activos} prod. / {unidadesTotales} uds.
                </div>
                <div className="kpi-sub">
                  {resumen.productos_con_stock_bajo} en alerta de stock bajo
                </div>
              </div>
              <div className={`kpi-icon ${resumen.productos_con_stock_bajo > 0 ? "icon-red" : "icon-amber"}`}>
                <Boxes size={22} />
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h2>Productos Más Vendidos</h2>
                <Link to="/reportes" className="btn btn-secondary btn-sm">
                  Reporte completo
                </Link>
              </div>
              {resumen.productos_mas_vendidos.length === 0 ? (
                <div className="empty-state">Aún no se han registrado ventas.</div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Producto</th>
                        <th>Unidades</th>
                        <th>Ingresos</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resumen.productos_mas_vendidos.map((p) => (
                        <tr key={p.id_producto}>
                          <td><strong>{p.codigo}</strong></td>
                          <td>{p.nombre}</td>
                          <td>{p.unidades_vendidas}</td>
                          <td>{formatCOP(p.ingresos_generados)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2>Alertas de Stock Bajo</h2>
                <Link to="/compras" className="btn btn-primary btn-sm">
                  Abastecer compra
                </Link>
              </div>
              {alertas.length === 0 ? (
                <div className="empty-state">
                  Todos los productos activos superan su stock mínimo.
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Producto</th>
                        <th>Stock Actual</th>
                        <th>Mínimo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {alertas.slice(0, 6).map((a) => (
                        <tr key={a.id_producto}>
                          <td><strong>{a.codigo}</strong></td>
                          <td>{a.nombre}</td>
                          <td>
                            <span className="badge badge-danger">{a.stock_actual}</span>
                          </td>
                          <td>{a.stock_minimo}</td>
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

      {usuario.rol === "VENDEDOR" && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Productos Activos</div>
                <div className="kpi-value">{existencias.length}</div>
                <div className="kpi-sub">{unidadesTotales} unidades disponibles</div>
              </div>
              <div className="kpi-icon icon-blue">
                <Package size={22} />
              </div>
            </div>
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Ventas Registradas</div>
                <div className="kpi-value">{ventasRecientes.length}</div>
                <div className="kpi-sub">
                  Total facturado:{" "}
                  {formatCOP(
                    ventasRecientes.reduce((acc, v) => acc + Number(v.total), 0)
                  )}
                </div>
              </div>
              <div className="kpi-icon icon-green">
                <ShoppingCart size={22} />
              </div>
            </div>
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Alertas de Stock</div>
                <div className="kpi-value">{alertas.length}</div>
                <div className="kpi-sub">Verificar existencias antes de facturar</div>
              </div>
              <div className="kpi-icon icon-amber">
                <AlertTriangle size={22} />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2>Accesos Rápidos de Ventas</h2>
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link to="/ventas" className="btn btn-primary">
                <ShoppingCart size={16} /> Registrar Nueva Venta
              </Link>
              <Link to="/catalogo" className="btn btn-secondary">
                Consultar Precios y Existencias
              </Link>
              <Link to="/terceros" className="btn btn-secondary">
                Consultar Clientes
              </Link>
            </div>
          </div>
        </>
      )}

      {usuario.rol === "INVENTARIO" && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Unidades en Bodega</div>
                <div className="kpi-value">{unidadesTotales}</div>
                <div className="kpi-sub">{existencias.length} referencias activas</div>
              </div>
              <div className="kpi-icon icon-blue">
                <Boxes size={22} />
              </div>
            </div>
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Compras Registradas</div>
                <div className="kpi-value">{comprasRecientes.length}</div>
                <div className="kpi-sub">Abastecimiento de inventario</div>
              </div>
              <div className="kpi-icon icon-green">
                <ShoppingBag size={22} />
              </div>
            </div>
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Productos en Stock Bajo</div>
                <div className="kpi-value">{alertas.length}</div>
                <div className="kpi-sub">Requieren reposición prioritaria</div>
              </div>
              <div className="kpi-icon icon-red">
                <AlertTriangle size={22} />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2>Operaciones de Bodega e Inventario</h2>
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link to="/compras" className="btn btn-primary">
                <ShoppingBag size={16} /> Registrar Compra a Proveedor
              </Link>
              <Link to="/inventario" className="btn btn-secondary">
                <Boxes size={16} /> Registrar Movimiento / Ver Alertas
              </Link>
              <Link to="/catalogo" className="btn btn-secondary">
                Consultar Catálogo de Productos
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
