import React, { useEffect, useState } from "react";
import { Plus, Power, ShieldCheck, UserCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, formatFecha, ROL_LABELS } from "../services/api";
import type { RolUsuario, Usuario } from "../types/api";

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
      <div className="card-header">
        <div>
          <h1 style={{ fontSize: 21, fontWeight: 800 }}>Usuarios, Roles y Control de Acceso</h1>
          <p style={{ color: "#475569", fontSize: 13.5 }}>
            Gestión de perfiles validados con JWT tanto en Frontend como en Backend.
          </p>
        </div>
      </div>

      {/* Matriz resumen de permisos Actividad 6 */}
      <div className="alert-banner alert-info">
        <ShieldCheck size={20} />
        <div>
          <strong>Matriz de Autorización Activa en Servidor:</strong>{" "}
          <strong>ADMINISTRADOR</strong> (gestión total, reportes y auditoría) ·{" "}
          <strong>VENDEDOR</strong> (consulta catálogo/clientes y registra ventas) ·{" "}
          <strong>INVENTARIO</strong> (consulta catálogo/proveedores, registra compras y administra movimientos).
        </div>
      </div>

      {/* Crear usuario */}
      <div className="card">
        <div className="card-header">
          <h2>
            <Plus size={18} /> Registrar Nuevo Usuario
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
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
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
          <h2>Usuarios Registrados ({usuarios.length})</h2>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Perfil Asignado</th>
                <th>Creado en</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id_usuario}>
                  <td>#{u.id_usuario}</td>
                  <td><strong>{u.nombre}</strong></td>
                  <td>{u.correo}</td>
                  <td>
                    <select
                      value={u.rol}
                      onChange={(e) => cambiarRol(u, e.target.value as RolUsuario)}
                      disabled={u.id_usuario === actual?.id_usuario}
                      style={{ padding: "5px 9px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                    >
                      <option value="ADMINISTRADOR">ADMINISTRADOR</option>
                      <option value="VENDEDOR">VENDEDOR</option>
                      <option value="INVENTARIO">INVENTARIO</option>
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
