import React, { useEffect, useState } from "react";
import { Plus, Power, ShieldCheck, UserCheck, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, formatFecha, ROL_LABELS } from "../services/api";
import type { RolUsuario, Usuario } from "../types/api";

function iniciales(nombre: string): string {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || "")
    .join("");
}

export const UsuariosPage: React.FC = () => {
  const { usuario: actual } = useAuth();
  const toast = useToast();

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [rol, setRol] = useState<RolUsuario>("VENDEDOR");
  const [guardando, setGuardando] = useState(false);

  const cargarUsuarios = async () => {
    try {
      const list = await api.listarUsuarios();
      setUsuarios(list);
    } catch (err) {
      toast.error("Error cargando usuarios", err instanceof Error ? err.message : "");
    }
  };

  useEffect(() => {
    cargarUsuarios();
  }, []);

  const crearNuevoUsuario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nombre.trim().length < 2) {
      toast.error("Nombre inválido", "El nombre debe tener al menos 2 caracteres.");
      return;
    }
    if (!correo.includes("@")) {
      toast.error("Correo inválido", "Ingresa un correo electrónico válido.");
      return;
    }
    if (password.length < 6) {
      toast.error("Contraseña corta", "La contraseña debe tener mínimo 6 caracteres.");
      return;
    }

    setGuardando(true);
    try {
      const u = await api.crearUsuario({
        nombre: nombre.trim(),
        correo: correo.trim(),
        password,
        rol,
      });
      toast.success("Usuario creado", `${u.correo} (${ROL_LABELS[u.rol]})`);
      setNombre("");
      setCorreo("");
      setPassword("");
      setRol("VENDEDOR");
      cargarUsuarios();
    } catch (err) {
      toast.error("No se pudo crear el usuario", err instanceof Error ? err.message : "");
    } finally {
      setGuardando(false);
    }
  };

  const cambiarRol = async (u: Usuario, nuevoRol: RolUsuario) => {
    try {
      await api.actualizarUsuario(u.id_usuario, { rol: nuevoRol });
      toast.success("Rol actualizado", `${u.nombre} ahora es ${ROL_LABELS[nuevoRol]}.`);
      cargarUsuarios();
    } catch (err) {
      toast.error("Error cambiando rol", err instanceof Error ? err.message : "");
    }
  };

  const toggleActivo = async (u: Usuario) => {
    if (u.id_usuario === actual?.id_usuario) {
      toast.error("Acción bloqueada", "No puedes desactivar tu propia sesión actual.");
      return;
    }
    try {
      await api.actualizarUsuario(u.id_usuario, { activo: !u.activo });
      toast.info(
        u.activo ? "Cuenta desactivada" : "Cuenta reactivada",
        `${u.nombre} (${u.correo})`
      );
      cargarUsuarios();
    } catch (err) {
      toast.error("Error actualizando usuario", err instanceof Error ? err.message : "");
    }
  };

  return (
    <div>
      <div className="module-hero">
        <div className="module-hero-left">
          <div className="module-hero-icon">
            <ShieldCheck size={26} />
          </div>
          <div>
            <h1>Usuarios, Perfiles y Control de Acceso (RBAC)</h1>
            <p>
              Administra cuentas corporativas, contraseñas cifradas con bcrypt y asignación de roles
              protegidos mediante validación JWT en el servidor.
            </p>
          </div>
        </div>
      </div>

      {/* Tarjetas de Segregación de Roles */}
      <div className="grid-3" style={{ marginBottom: 22 }}>
        <div className="card" style={{ marginBottom: 0 }}>
          <span className="badge badge-info" style={{ marginBottom: 8 }}>ADMINISTRADOR</span>
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 5 }}>Dirección y Auditoría</h3>
          <p style={{ fontSize: 12.8, color: "#475569" }}>
            Gestiona usuarios, categorías, productos, proveedores y clientes; audita compras,
            facturas de ventas (solo consulta), reportes financieros y bitácora.
          </p>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <span className="badge badge-success" style={{ marginBottom: 8 }}>VENDEDOR</span>
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 5 }}>Facturación Comercial POS</h3>
          <p style={{ fontSize: 12.8, color: "#475569" }}>
            Único perfil autorizado para emitir facturas de venta; consulta productos, existencias,
            alertas de stock y directorio de clientes.
          </p>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <span className="badge badge-warning" style={{ marginBottom: 8 }}>ENCARGADO DE INVENTARIO</span>
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 5 }}>Bodega y Abastecimiento</h3>
          <p style={{ fontSize: 12.8, color: "#475569" }}>
            Registra compras a proveedores, consulta catálogo de productos y administra movimientos
            manuales autorizados en el kardex.
          </p>
        </div>
      </div>

      {/* Crear usuario */}
      <div className="card">
        <div className="card-header">
          <h2>
            <Plus size={18} color="#2563eb" /> Registrar Nuevo Usuario Corporativo
          </h2>
        </div>

        <form onSubmit={crearNuevoUsuario}>
          <div className="form-grid" style={{ alignItems: "end" }}>
            <div className="field">
              <label>Nombre completo *</label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Camilo Torres"
              />
            </div>
            <div className="field">
              <label>Correo electrónico *</label>
              <input
                type="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                placeholder="usuario@techstore.com"
              />
            </div>
            <div className="field">
              <label>Contraseña inicial (mín. 6) *</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            <div className="field">
              <label>Perfil / Rol *</label>
              <select value={rol} onChange={(e) => setRol(e.target.value as RolUsuario)}>
                <option value="ADMINISTRADOR">ADMINISTRADOR</option>
                <option value="VENDEDOR">VENDEDOR</option>
                <option value="INVENTARIO">ENCARGADO DE INVENTARIO</option>
              </select>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={guardando}>
              <UserCheck size={16} />
              {guardando ? "Guardando..." : "Crear usuario"}
            </button>
          </div>
        </form>
      </div>

      {/* Tabla de Usuarios */}
      <div className="card">
        <div className="card-header">
          <h2>
            <Users size={18} color="#2563eb" /> Usuarios Registrados ({usuarios.length})
          </h2>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Colaborador</th>
                <th>Correo Corporativo</th>
                <th>Perfil Asignado</th>
                <th>Fecha Alta</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id_usuario}>
                  <td><span className="code-pill">USR-{u.id_usuario}</span></td>
                  <td>
                    <div className="entity-cell">
                      <span className="avatar-sm">{iniciales(u.nombre)}</span>
                      <strong>{u.nombre}</strong>
                    </div>
                  </td>
                  <td>{u.correo}</td>
                  <td>
                    <select
                      className="filter-control"
                      style={{ padding: "6px 10px" }}
                      value={u.rol}
                      onChange={(e) => cambiarRol(u, e.target.value as RolUsuario)}
                      disabled={u.id_usuario === actual?.id_usuario}
                    >
                      <option value="ADMINISTRADOR">ADMINISTRADOR</option>
                      <option value="VENDEDOR">VENDEDOR</option>
                      <option value="INVENTARIO">ENCARGADO DE INVENTARIO</option>
                    </select>
                  </td>
                  <td>{formatFecha(u.creado_en)}</td>
                  <td>
                    <span className={`badge ${u.activo ? "badge-success" : "badge-danger"}`}>
                      {u.activo ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`btn btn-sm ${u.activo ? "btn-danger" : "btn-secondary"}`}
                      onClick={() => toggleActivo(u)}
                      disabled={u.id_usuario === actual?.id_usuario}
                    >
                      <Power size={14} /> {u.activo ? "Desactivar" : "Activar"}
                    </button>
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
