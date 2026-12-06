import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  DollarSign,
  Edit3,
  Layers,
  PackageSearch,
  Plus,
  Power,
  Search,
  Tag,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, formatCOP } from "../services/api";
import type { Categoria, Producto } from "../types/api";

export const CatalogoPage: React.FC = () => {
  const { tieneRol } = useAuth();
  const esAdmin = tieneRol("ADMINISTRADOR");
  const toast = useToast();

  const [tab, setTab] = useState<"productos" | "categorias">("productos");
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);

  const [qProd, setQProd] = useState("");
  const [catFiltro, setCatFiltro] = useState<string>("");
  const [soloActivosProd, setSoloActivosProd] = useState<boolean>(false);

  const [qCat, setQCat] = useState("");
  const [soloActivasCat, setSoloActivasCat] = useState<boolean>(false);

  // Modal Categoría
  const [modalCat, setModalCat] = useState(false);
  const [editCat, setEditCat] = useState<Categoria | null>(null);
  const [catNombre, setCatNombre] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catError, setCatError] = useState("");

  // Modal Producto
  const [modalProd, setModalProd] = useState(false);
  const [editProd, setEditProd] = useState<Producto | null>(null);
  const [pCodigo, setPCodigo] = useState("");
  const [pNombre, setPNombre] = useState("");
  const [pDesc, setPDesc] = useState("");
  const [pIdCat, setPIdCat] = useState<string>("");
  const [pPrecio, setPPrecio] = useState<string>("0");
  const [pCosto, setPCosto] = useState<string>("0");
  const [pStockInicial, setPStockInicial] = useState<string>("0");
  const [pStockMin, setPStockMin] = useState<string>("5");
  const [prodError, setProdError] = useState("");

  const cargarTodo = async () => {
    setCargando(true);
    try {
      const [cats, prods] = await Promise.all([
        api.listarCategorias({ solo_activas: soloActivasCat, q: qCat || undefined }),
        api.listarProductos({
          id_categoria: catFiltro ? Number(catFiltro) : undefined,
          solo_activos: soloActivosProd,
          q: qProd || undefined,
        }),
      ]);
      setCategorias(cats);
      setProductos(prods);
    } catch (err) {
      toast.error("Error al consultar catálogo", err instanceof Error ? err.message : "");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarTodo();
  }, [qProd, catFiltro, soloActivosProd, qCat, soloActivasCat]);

  const mapaCategorias = new Map(categorias.map((c) => [c.id_categoria, c.nombre]));

  const abrirNuevaCat = () => {
    setEditCat(null);
    setCatNombre("");
    setCatDesc("");
    setCatError("");
    setModalCat(true);
  };

  const abrirEditarCat = (c: Categoria) => {
    setEditCat(c);
    setCatNombre(c.nombre);
    setCatDesc(c.descripcion || "");
    setCatError("");
    setModalCat(true);
  };

  const guardarCategoria = async (e: React.FormEvent) => {
    e.preventDefault();
    if (catNombre.trim().length < 2) {
      setCatError("El nombre de la categoría es obligatorio (mínimo 2 caracteres).");
      return;
    }
    try {
      if (editCat) {
        await api.actualizarCategoria(editCat.id_categoria, {
          nombre: catNombre.trim(),
          descripcion: catDesc.trim() || null,
        });
        toast.success("Categoría actualizada", `Se actualizó "${catNombre.trim()}".`);
      } else {
        await api.crearCategoria({ nombre: catNombre, descripcion: catDesc });
        toast.success("Categoría registrada", `Se creó "${catNombre.trim()}".`);
      }
      setModalCat(false);
      cargarTodo();
    } catch (err) {
      toast.error("No se pudo guardar la categoría", err instanceof Error ? err.message : "");
    }
  };

  const toggleEstadoCat = async (c: Categoria) => {
    try {
      if (c.activa) {
        await api.desactivarCategoria(c.id_categoria);
        toast.info("Categoría desactivada", `"${c.nombre}" quedó inactiva.`);
      } else {
        await api.actualizarCategoria(c.id_categoria, { activa: true });
        toast.success("Categoría reactivada", `"${c.nombre}" está activa nuevamente.`);
      }
      cargarTodo();
    } catch (err) {
      toast.error("Error al cambiar estado", err instanceof Error ? err.message : "");
    }
  };

  const abrirNuevoProd = () => {
    const primeraActiva = categorias.find((c) => c.activa);
    setEditProd(null);
    setPCodigo("");
    setPNombre("");
    setPDesc("");
    setPIdCat(primeraActiva ? String(primeraActiva.id_categoria) : "");
    setPPrecio("");
    setPCosto("0");
    setPStockInicial("0");
    setPStockMin("3");
    setProdError("");
    setModalProd(true);
  };

  const abrirEditarProd = (p: Producto) => {
    setEditProd(p);
    setPCodigo(p.codigo);
    setPNombre(p.nombre);
    setPDesc(p.descripcion || "");
    setPIdCat(String(p.id_categoria));
    setPPrecio(String(p.precio_venta));
    setPCosto(String(p.costo_actual));
    setPStockInicial(String(p.stock_actual));
    setPStockMin(String(p.stock_minimo));
    setProdError("");
    setModalProd(true);
  };

  const guardarProducto = async (e: React.FormEvent) => {
    e.preventDefault();
    const precio = Number(pPrecio);
    const costo = Number(pCosto);
    const stockIni = Number(pStockInicial);
    const stockMin = Number(pStockMin);

    if (pCodigo.trim().length < 2) {
      setProdError("El código único es obligatorio (mínimo 2 caracteres).");
      return;
    }
    if (pNombre.trim().length < 2) {
      setProdError("El nombre del producto es obligatorio.");
      return;
    }
    if (!pIdCat) {
      setProdError("Debes seleccionar una categoría.");
      return;
    }
    if (Number.isNaN(precio) || precio < 0 || Number.isNaN(costo) || costo < 0) {
      setProdError("El precio de venta y el costo deben ser valores mayores o iguales a 0.");
      return;
    }
    if (stockIni < 0 || stockMin < 0) {
      setProdError("Las cantidades de stock no pueden ser negativas.");
      return;
    }

    try {
      if (editProd) {
        await api.actualizarProducto(editProd.id_producto, {
          codigo: pCodigo.trim().toUpperCase(),
          nombre: pNombre.trim(),
          descripcion: pDesc.trim() || null,
          id_categoria: Number(pIdCat),
          precio_venta: precio,
          costo_actual: costo,
          stock_minimo: stockMin,
        });
        toast.success("Producto actualizado", `${pCodigo.toUpperCase()} — ${pNombre}`);
      } else {
        await api.crearProducto({
          codigo: pCodigo,
          nombre: pNombre,
          descripcion: pDesc,
          id_categoria: Number(pIdCat),
          precio_venta: precio,
          costo_actual: costo,
          stock_actual: stockIni,
          stock_minimo: stockMin,
        });
        toast.success("Producto registrado", `${pCodigo.toUpperCase()} agregado al catálogo.`);
      }
      setModalProd(false);
      cargarTodo();
    } catch (err) {
      toast.error("No se pudo guardar el producto", err instanceof Error ? err.message : "");
    }
  };

  const toggleEstadoProd = async (p: Producto) => {
    try {
      if (p.activo) {
        await api.desactivarProducto(p.id_producto);
        toast.info("Producto desactivado", `${p.codigo} quedó inactivo conservando historial.`);
      } else {
        await api.actualizarProducto(p.id_producto, { activo: true });
        toast.success("Producto reactivado", `${p.codigo} volvió a estar disponible.`);
      }
      cargarTodo();
    } catch (err) {
      toast.error("Error al cambiar estado", err instanceof Error ? err.message : "");
    }
  };

  const valorInventarioCosto = productos
    .filter((p) => p.activo)
    .reduce((acc, p) => acc + Number(p.costo_actual) * p.stock_actual, 0);
  const enAlerta = productos.filter((p) => p.activo && p.stock_bajo).length;
  const totalUnidades = productos.filter((p) => p.activo).reduce((acc, p) => acc + p.stock_actual, 0);

  return (
    <div>
      <div className="module-hero">
        <div className="module-hero-left">
          <div className="module-hero-icon">
            <PackageSearch size={26} />
          </div>
          <div>
            <h1>{esAdmin ? "Gestión de Categorías y Productos" : "Catálogo Comercial de Productos Tecnologicos"}</h1>
            <p>
              {esAdmin
                ? "Administra códigos únicos SKU, estructura de categorías, precios comerciales y niveles mínimos de stock."
                : "Consulta precios vigentes, clasificación y disponibilidad física en tienda en tiempo real."}
            </p>
          </div>
        </div>
        {esAdmin && (
          <div className="module-hero-actions">
            <button type="button" className="btn btn-glass" onClick={abrirNuevaCat}>
              <Tag size={15} /> Nueva Categoría
            </button>
            <button type="button" className="btn btn-primary" onClick={abrirNuevoProd}>
              <Plus size={16} /> Nuevo Producto
            </button>
          </div>
        )}
      </div>

      {/* KPIs del Catálogo */}
      <div className="kpi-grid">
        <div className="kpi-card accent-blue">
          <div>
            <div className="kpi-label">Referencias en Catálogo</div>
            <div className="kpi-value">{productos.length}</div>
            <div className="kpi-sub">{categorias.length} categorías registradas</div>
          </div>
          <div className="kpi-icon icon-blue">
            <Layers size={23} />
          </div>
        </div>

        <div className="kpi-card accent-green">
          <div>
            <div className="kpi-label">Stock Físico Total</div>
            <div className="kpi-value">{totalUnidades} uds.</div>
            <div className="kpi-sub">Disponibles en referencias activas</div>
          </div>
          <div className="kpi-icon icon-green">
            <Boxes size={23} />
          </div>
        </div>

        <div className="kpi-card accent-violet">
          <div>
            <div className="kpi-label">Valorización de Bodega</div>
            <div className="kpi-value">{formatCOP(valorInventarioCosto)}</div>
            <div className="kpi-sub">Calculado sobre costo unitario actual</div>
          </div>
          <div className="kpi-icon icon-violet">
            <DollarSign size={23} />
          </div>
        </div>

        <div className={`kpi-card ${enAlerta > 0 ? "accent-red" : "accent-amber"}`}>
          <div>
            <div className="kpi-label">Alertas de Stock Mínimo</div>
            <div className="kpi-value">{enAlerta}</div>
            <div className="kpi-sub">Productos que requieren reposición</div>
          </div>
          <div className={`kpi-icon ${enAlerta > 0 ? "icon-red" : "icon-amber"}`}>
            <AlertTriangle size={23} />
          </div>
        </div>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${tab === "productos" ? "active" : ""}`}
          onClick={() => setTab("productos")}
        >
          <PackageSearch size={15} /> Productos ({productos.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "categorias" ? "active" : ""}`}
          onClick={() => setTab("categorias")}
        >
          <Tag size={15} /> Categorías ({categorias.length})
        </button>
      </div>

      {tab === "productos" && (
        <div className="card">
          <div className="toolbar">
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Buscar producto por código SKU o nombre..."
                value={qProd}
                onChange={(e) => setQProd(e.target.value)}
              />
            </div>

            <select
              className="filter-control"
              value={catFiltro}
              onChange={(e) => setCatFiltro(e.target.value)}
            >
              <option value="">Todas las categorías</option>
              {categorias.map((c) => (
                <option key={c.id_categoria} value={c.id_categoria}>
                  {c.nombre}
                </option>
              ))}
            </select>

            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={soloActivosProd}
                onChange={(e) => setSoloActivosProd(e.target.checked)}
              />
              Solo activos
            </label>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Código SKU</th>
                  <th>Producto</th>
                  <th>Categoría</th>
                  <th>Costo Unit.</th>
                  <th>Precio Venta</th>
                  <th>Nivel de Stock</th>
                  <th>Estado</th>
                  {esAdmin && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {cargando ? (
                  <tr>
                    <td colSpan={8} className="empty-state">Cargando productos...</td>
                  </tr>
                ) : productos.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="empty-state">No se encontraron productos con esos filtros.</td>
                  </tr>
                ) : (
                  productos.map((p) => {
                    const metaStock = Math.max(p.stock_minimo * 2, 1);
                    const pct = Math.min(100, Math.round((p.stock_actual / metaStock) * 100));
                    return (
                      <tr key={p.id_producto}>
                        <td><span className="code-pill">{p.codigo}</span></td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{p.nombre}</div>
                          {p.descripcion && (
                            <div style={{ fontSize: 12, color: "#64748b" }}>{p.descripcion}</div>
                          )}
                        </td>
                        <td>
                          <span className="badge badge-violet">
                            {mapaCategorias.get(p.id_categoria) || `Cat #${p.id_categoria}`}
                          </span>
                        </td>
                        <td>{formatCOP(p.costo_actual)}</td>
                        <td><strong style={{ color: "#0f172a" }}>{formatCOP(p.precio_venta)}</strong></td>
                        <td style={{ minWidth: 165 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
                            <strong style={{ color: p.stock_bajo ? "#dc2626" : "#059669" }}>
                              {p.stock_actual} uds.
                            </strong>
                            <span style={{ color: "#64748b" }}>mín. {p.stock_minimo}</span>
                          </div>
                          <div className="progress-track">
                            <div
                              className={`progress-fill ${p.stock_bajo ? "fill-red" : "fill-green"}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${p.activo ? "badge-success" : "badge-neutral"}`}>
                            {p.activo ? "Activo" : "Inactivo"}
                          </span>
                        </td>
                        {esAdmin && (
                          <td>
                            <div style={{ display: "flex", gap: 6 }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => abrirEditarProd(p)}
                              >
                                <Edit3 size={13} /> Editar
                              </button>
                              <button
                                type="button"
                                className={`btn btn-sm ${p.activo ? "btn-danger" : "btn-secondary"}`}
                                onClick={() => toggleEstadoProd(p)}
                              >
                                <Power size={13} /> {p.activo ? "Desactivar" : "Activar"}
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "categorias" && (
        <div className="card">
          <div className="toolbar">
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Buscar categoría por nombre..."
                value={qCat}
                onChange={(e) => setQCat(e.target.value)}
              />
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={soloActivasCat}
                onChange={(e) => setSoloActivasCat(e.target.checked)}
              />
              Solo activas
            </label>

            {esAdmin && (
              <button type="button" className="btn btn-primary" onClick={abrirNuevaCat}>
                <Tag size={16} /> Nueva Categoría
              </button>
            )}
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nombre</th>
                  <th>Descripción</th>
                  <th>Estado</th>
                  {esAdmin && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {categorias.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="empty-state">No hay categorías registradas.</td>
                  </tr>
                ) : (
                  categorias.map((c) => (
                    <tr key={c.id_categoria}>
                      <td><span className="code-pill">CAT-{c.id_categoria}</span></td>
                      <td><strong>{c.nombre}</strong></td>
                      <td>{c.descripcion || "—"}</td>
                      <td>
                        <span className={`badge ${c.activa ? "badge-success" : "badge-neutral"}`}>
                          {c.activa ? "Activa" : "Inactiva"}
                        </span>
                      </td>
                      {esAdmin && (
                        <td>
                          <div style={{ display: "flex", gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => abrirEditarCat(c)}
                            >
                              <Edit3 size={14} /> Editar
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm ${c.activa ? "btn-danger" : "btn-secondary"}`}
                              onClick={() => toggleEstadoCat(c)}
                            >
                              <Power size={14} /> {c.activa ? "Desactivar" : "Activar"}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Categoría */}
      {modalCat && (
        <div className="modal-backdrop" onClick={() => setModalCat(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: 14 }}>
              {editCat ? "Editar Categoría" : "Nueva Categoría"}
            </h2>
            <form onSubmit={guardarCategoria} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="field">
                <label>Nombre *</label>
                <input
                  type="text"
                  value={catNombre}
                  onChange={(e) => setCatNombre(e.target.value)}
                  placeholder="Ej: Periféricos Gamer"
                />
              </div>
              <div className="field">
                <label>Descripción</label>
                <textarea
                  rows={3}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Descripción breve de la línea tecnológica..."
                />
              </div>
              {catError && <div className="field-error">{catError}</div>}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalCat(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Producto */}
      {modalProd && (
        <div className="modal-backdrop" onClick={() => setModalProd(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: 14 }}>
              {editProd ? `Editar Producto (${editProd.codigo})` : "Registrar Nuevo Producto"}
            </h2>
            <form onSubmit={guardarProducto} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="form-grid">
                <div className="field">
                  <label>Código Único SKU *</label>
                  <input
                    type="text"
                    value={pCodigo}
                    onChange={(e) => setPCodigo(e.target.value)}
                    placeholder="Ej: TEC-010"
                  />
                </div>
                <div className="field">
                  <label>Categoría *</label>
                  <select value={pIdCat} onChange={(e) => setPIdCat(e.target.value)}>
                    <option value="">Selecciona categoría...</option>
                    {categorias.map((c) => (
                      <option key={c.id_categoria} value={c.id_categoria}>
                        {c.nombre} {c.activa ? "" : "(Inactiva)"}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Nombre del Producto *</label>
                <input
                  type="text"
                  value={pNombre}
                  onChange={(e) => setPNombre(e.target.value)}
                  placeholder="Ej: Monitor IPS 27 pulgadas 144Hz"
                />
              </div>

              <div className="field">
                <label>Descripción</label>
                <textarea
                  rows={2}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  placeholder="Especificaciones principales..."
                />
              </div>

              <div className="form-grid">
                <div className="field">
                  <label>Costo Actual (COP) *</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={pCosto}
                    onChange={(e) => setPCosto(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Precio de Venta (COP) *</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={pPrecio}
                    onChange={(e) => setPPrecio(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-grid">
                {!editProd && (
                  <div className="field">
                    <label>Stock Inicial *</label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={pStockInicial}
                      onChange={(e) => setPStockInicial(e.target.value)}
                    />
                  </div>
                )}
                <div className="field">
                  <label>Stock Mínimo (Alerta) *</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={pStockMin}
                    onChange={(e) => setPStockMin(e.target.value)}
                  />
                </div>
              </div>

              {prodError && <div className="field-error">{prodError}</div>}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalProd(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  {editProd ? "Guardar cambios" : "Registrar producto"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
