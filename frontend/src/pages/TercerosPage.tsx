import React, { useEffect, useState } from "react";
import { Building2, Edit3, Plus, Power, Search, UserCheck, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";
import type { Cliente, Proveedor } from "../types/api";

function iniciales(nombre: string): string {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || "")
    .join("");
}

export const TercerosPage: React.FC = () => {
  const { usuario } = useAuth();
  const toast = useToast();

  const esAdmin = usuario?.rol === "ADMINISTRADOR";
  const puedeVerProveedores = usuario?.rol === "ADMINISTRADOR" || usuario?.rol === "INVENTARIO";
  const puedeVerClientes = usuario?.rol === "ADMINISTRADOR" || usuario?.rol === "VENDEDOR";

  const [tab, setTab] = useState<"proveedores" | "clientes">(
    puedeVerProveedores ? "proveedores" : "clientes"
  );

  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [qProv, setQProv] = useState("");
  const [qCli, setQCli] = useState("");

  // Modal Proveedor
  const [modalProv, setModalProv] = useState(false);
  const [editProv, setEditProv] = useState<Proveedor | null>(null);
  const [prNombre, setPrNombre] = useState("");
  const [prDoc, setPrDoc] = useState("");
  const [prTel, setPrTel] = useState("");
  const [prCorreo, setPrCorreo] = useState("");
  const [prDir, setPrDir] = useState("");
  const [prError, setPrError] = useState("");

  // Modal Cliente
  const [modalCli, setModalCli] = useState(false);
  const [editCli, setEditCli] = useState<Cliente | null>(null);
  const [clNombre, setClNombre] = useState("");
  const [clDoc, setClDoc] = useState("");
  const [clTel, setClTel] = useState("");
  const [clCorreo, setClCorreo] = useState("");
  const [clError, setClError] = useState("");

  const cargarProveedores = async () => {
    if (!puedeVerProveedores) return;
    try {
      const data = await api.listarProveedores({ q: qProv || undefined });
      setProveedores(data);
    } catch (err) {
      toast.error("Error consultando proveedores", err instanceof Error ? err.message : "");
    }
  };

  const cargarClientes = async () => {
    if (!puedeVerClientes) return;
    try {
      const data = await api.listarClientes({ q: qCli || undefined });
      setClientes(data);
    } catch (err) {
      toast.error("Error consultando clientes", err instanceof Error ? err.message : "");
    }
  };

  useEffect(() => {
    cargarProveedores();
  }, [qProv, puedeVerProveedores]);

  useEffect(() => {
    cargarClientes();
  }, [qCli, puedeVerClientes]);

  const abrirNuevoProv = () => {
    setEditProv(null);
    setPrNombre("");
    setPrDoc("");
    setPrTel("");
    setPrCorreo("");
    setPrDir("");
    setPrError("");
    setModalProv(true);
  };

  const abrirEditarProv = (p: Proveedor) => {
    setEditProv(p);
    setPrNombre(p.nombre);
    setPrDoc(p.documento);
    setPrTel(p.telefono || "");
    setPrCorreo(p.correo || "");
    setPrDir(p.direccion || "");
    setPrError("");
    setModalProv(true);
  };

  const guardarProveedor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (prNombre.trim().length < 2 || prDoc.trim().length < 3) {
      setPrError("El nombre y el NIT/documento son obligatorios.");
      return;
    }
    try {
      if (editProv) {
        await api.actualizarProveedor(editProv.id_proveedor, {
          nombre: prNombre.trim(),
          documento: prDoc.trim(),
          telefono: prTel.trim() || null,
          correo: prCorreo.trim() || null,
          direccion: prDir.trim() || null,
        });
        toast.success("Proveedor actualizado", prNombre);
      } else {
        await api.crearProveedor({
          nombre: prNombre,
          documento: prDoc,
          telefono: prTel,
          correo: prCorreo,
          direccion: prDir,
        });
        toast.success("Proveedor registrado", prNombre);
      }
      setModalProv(false);
      cargarProveedores();
    } catch (err) {
      toast.error("No se pudo guardar proveedor", err instanceof Error ? err.message : "");
    }
  };

  const toggleActivoProv = async (p: Proveedor) => {
    try {
      await api.actualizarProveedor(p.id_proveedor, { activo: !p.activo });
      toast.info(p.activo ? "Proveedor desactivado" : "Proveedor reactivado", p.nombre);
      cargarProveedores();
    } catch (err) {
      toast.error("Error cambiando estado", err instanceof Error ? err.message : "");
    }
  };

  const abrirNuevoCli = () => {
    setEditCli(null);
    setClNombre("");
    setClDoc("");
    setClTel("");
    setClCorreo("");
    setClError("");
    setModalCli(true);
  };

  const abrirEditarCli = (c: Cliente) => {
    setEditCli(c);
    setClNombre(c.nombre);
    setClDoc(c.documento);
    setClTel(c.telefono || "");
    setClCorreo(c.correo || "");
    setClError("");
    setModalCli(true);
  };

  const guardarCliente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clNombre.trim().length < 2 || clDoc.trim().length < 3) {
      setClError("El nombre completo y el documento son obligatorios.");
      return;
    }
    try {
      if (editCli) {
        await api.actualizarCliente(editCli.id_cliente, {
          nombre: clNombre.trim(),
          documento: clDoc.trim(),
          telefono: clTel.trim() || null,
          correo: clCorreo.trim() || null,
        });
        toast.success("Cliente actualizado", clNombre);
      } else {
        await api.crearCliente({
          nombre: clNombre,
          documento: clDoc,
          telefono: clTel,
          correo: clCorreo,
        });
        toast.success("Cliente registrado", clNombre);
      }
      setModalCli(false);
      cargarClientes();
    } catch (err) {
      toast.error("No se pudo guardar cliente", err instanceof Error ? err.message : "");
    }
  };

  const toggleActivoCli = async (c: Cliente) => {
    try {
      await api.actualizarCliente(c.id_cliente, { activo: !c.activo });
      toast.info(c.activo ? "Cliente desactivado" : "Cliente reactivado", c.nombre);
      cargarClientes();
    } catch (err) {
      toast.error("Error cambiando estado", err instanceof Error ? err.message : "");
    }
  };

  return (
    <div>
      <div className="module-hero">
        <div className="module-hero-left">
          <div className="module-hero-icon">
            <Users size={26} />
          </div>
          <div>
            <h1>
              {esAdmin
                ? "Directorio de Proveedores y Clientes"
                : puedeVerClientes
                ? "Directorio Comercial de Clientes"
                : "Directorio de Proveedores Autorizados"}
            </h1>
            <p>
              {esAdmin
                ? "Gestiona los aliados de abastecimiento y la cartera de clientes para facturación comercial."
                : "Consulta información de contacto e identificación fiscal según los permisos de tu rol."}
            </p>
          </div>
        </div>
        {esAdmin && (
          <div className="module-hero-actions">
            <button type="button" className="btn btn-glass" onClick={abrirNuevoProv}>
              <Building2 size={15} /> Nuevo Proveedor
            </button>
            <button type="button" className="btn btn-primary" onClick={abrirNuevoCli}>
              <Plus size={16} /> Nuevo Cliente
            </button>
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        {puedeVerProveedores && (
          <div className="kpi-card accent-blue">
            <div>
              <div className="kpi-label">Proveedores Registrados</div>
              <div className="kpi-value">{proveedores.length}</div>
              <div className="kpi-sub">
                {proveedores.filter((p) => p.activo).length} activos para compras
              </div>
            </div>
            <div className="kpi-icon icon-blue">
              <Building2 size={23} />
            </div>
          </div>
        )}
        {puedeVerClientes && (
          <div className="kpi-card accent-green">
            <div>
              <div className="kpi-label">Clientes en Cartera</div>
              <div className="kpi-value">{clientes.length}</div>
              <div className="kpi-sub">
                {clientes.filter((c) => c.activo).length} habilitados para facturación
              </div>
            </div>
            <div className="kpi-icon icon-green">
              <UserCheck size={23} />
            </div>
          </div>
        )}
      </div>

      {puedeVerProveedores && puedeVerClientes && (
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === "proveedores" ? "active" : ""}`}
            onClick={() => setTab("proveedores")}
          >
            <Building2 size={15} /> Proveedores ({proveedores.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === "clientes" ? "active" : ""}`}
            onClick={() => setTab("clientes")}
          >
            <Users size={15} /> Clientes ({clientes.length})
          </button>
        </div>
      )}

      {tab === "proveedores" && puedeVerProveedores && (
        <div className="card">
          <div className="toolbar">
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Buscar proveedor por NIT o razón social..."
                value={qProv}
                onChange={(e) => setQProv(e.target.value)}
              />
            </div>
            {esAdmin && (
              <button type="button" className="btn btn-primary" onClick={abrirNuevoProv}>
                <Plus size={16} /> Nuevo Proveedor
              </button>
            )}
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>NIT / Documento</th>
                  <th>Razón Social</th>
                  <th>Teléfono</th>
                  <th>Correo</th>
                  <th>Dirección</th>
                  <th>Estado</th>
                  {esAdmin && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {proveedores.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-state">No se encontraron proveedores.</td>
                  </tr>
                ) : (
                  proveedores.map((p) => (
                    <tr key={p.id_proveedor}>
                      <td><span className="code-pill">{p.documento}</span></td>
                      <td>
                        <div className="entity-cell">
                          <span className="avatar-sm">{iniciales(p.nombre)}</span>
                          <strong>{p.nombre}</strong>
                        </div>
                      </td>
                      <td>{p.telefono || "—"}</td>
                      <td>{p.correo || "—"}</td>
                      <td>{p.direccion || "—"}</td>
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
                              onClick={() => abrirEditarProv(p)}
                            >
                              <Edit3 size={14} /> Editar
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm ${p.activo ? "btn-danger" : "btn-secondary"}`}
                              onClick={() => toggleActivoProv(p)}
                            >
                              <Power size={14} /> {p.activo ? "Desactivar" : "Activar"}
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

      {tab === "clientes" && puedeVerClientes && (
        <div className="card">
          <div className="toolbar">
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Buscar cliente por documento o nombre..."
                value={qCli}
                onChange={(e) => setQCli(e.target.value)}
              />
            </div>
            {esAdmin && (
              <button type="button" className="btn btn-primary" onClick={abrirNuevoCli}>
                <Plus size={16} /> Nuevo Cliente
              </button>
            )}
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Documento</th>
                  <th>Nombre Completo</th>
                  <th>Teléfono</th>
                  <th>Correo</th>
                  <th>Estado</th>
                  {esAdmin && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {clientes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="empty-state">No se encontraron clientes.</td>
                  </tr>
                ) : (
                  clientes.map((c) => (
                    <tr key={c.id_cliente}>
                      <td><span className="code-pill">{c.documento}</span></td>
                      <td>
                        <div className="entity-cell">
                          <span className="avatar-sm">{iniciales(c.nombre)}</span>
                          <strong>{c.nombre}</strong>
                        </div>
                      </td>
                      <td>{c.telefono || "—"}</td>
                      <td>{c.correo || "—"}</td>
                      <td>
                        <span className={`badge ${c.activo ? "badge-success" : "badge-neutral"}`}>
                          {c.activo ? "Activo" : "Inactivo"}
                        </span>
                      </td>
                      {esAdmin && (
                        <td>
                          <div style={{ display: "flex", gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => abrirEditarCli(c)}
                            >
                              <Edit3 size={14} /> Editar
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm ${c.activo ? "btn-danger" : "btn-secondary"}`}
                              onClick={() => toggleActivoCli(c)}
                            >
                              <Power size={14} /> {c.activo ? "Desactivar" : "Activar"}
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

      {modalProv && (
        <div className="modal-backdrop" onClick={() => setModalProv(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: 14 }}>
              {editProv ? "Editar Proveedor" : "Registrar Proveedor"}
            </h2>
            <form onSubmit={guardarProveedor} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="form-grid">
                <div className="field">
                  <label>NIT / Documento *</label>
                  <input
                    type="text"
                    value={prDoc}
                    onChange={(e) => setPrDoc(e.target.value)}
                    placeholder="Ej: NIT-900100001"
                  />
                </div>
                <div className="field">
                  <label>Razón social / Nombre *</label>
                  <input
                    type="text"
                    value={prNombre}
                    onChange={(e) => setPrNombre(e.target.value)}
                    placeholder="Ej: Distribuciones Andinas"
                  />
                </div>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Teléfono</label>
                  <input type="text" value={prTel} onChange={(e) => setPrTel(e.target.value)} />
                </div>
                <div className="field">
                  <label>Correo electrónico</label>
                  <input type="email" value={prCorreo} onChange={(e) => setPrCorreo(e.target.value)} />
                </div>
              </div>
              <div className="field">
                <label>Dirección</label>
                <input type="text" value={prDir} onChange={(e) => setPrDir(e.target.value)} />
              </div>
              {prError && <div className="field-error">{prError}</div>}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalProv(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">Guardar proveedor</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalCli && (
        <div className="modal-backdrop" onClick={() => setModalCli(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: 14 }}>
              {editCli ? "Editar Cliente" : "Registrar Cliente"}
            </h2>
            <form onSubmit={guardarCliente} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="form-grid">
                <div className="field">
                  <label>Documento *</label>
                  <input
                    type="text"
                    value={clDoc}
                    onChange={(e) => setClDoc(e.target.value)}
                    placeholder="Ej: CC-10000001"
                  />
                </div>
                <div className="field">
                  <label>Nombre completo *</label>
                  <input
                    type="text"
                    value={clNombre}
                    onChange={(e) => setClNombre(e.target.value)}
                    placeholder="Ej: Laura Gómez"
                  />
                </div>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Teléfono</label>
                  <input type="text" value={clTel} onChange={(e) => setClTel(e.target.value)} />
                </div>
                <div className="field">
                  <label>Correo electrónico</label>
                  <input type="email" value={clCorreo} onChange={(e) => setClCorreo(e.target.value)} />
                </div>
              </div>
              {clError && <div className="field-error">{clError}</div>}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalCli(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">Guardar cliente</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
