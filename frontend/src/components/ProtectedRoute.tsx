import React from "react";
import { Navigate, Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { ROL_LABELS } from "../services/api";
import type { RolUsuario } from "../types/api";

interface Props {
  children: React.ReactNode;
  allowedRoles?: RolUsuario[];
}

export const ProtectedRoute: React.FC<Props> = ({ children, allowedRoles }) => {
  const { usuario, cargando } = useAuth();

  if (cargando) {
    return (
      <div className="empty-state" style={{ paddingTop: "120px" }}>
        Verificando sesión segura...
      </div>
    );
  }

  if (!usuario) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(usuario.rol)) {
    return (
      <div className="card" style={{ maxWidth: 560, margin: "40px auto", textAlign: "center" }}>
        <ShieldAlert size={44} color="#dc2626" style={{ marginBottom: 10 }} />
        <h2 style={{ justifyContent: "center", marginBottom: 8 }}>Acceso restringido por perfil</h2>
        <p style={{ color: "#475569", marginBottom: 16 }}>
          Tu cuenta actual tiene el rol <strong>{ROL_LABELS[usuario.rol]}</strong> y no cuenta con
          permisos para acceder a este módulo. Además, el servidor Backend valida cada petición JWT.
        </p>
        <Link to="/dashboard" className="btn btn-primary">
          Volver al Dashboard
        </Link>
      </div>
    );
  }

  return <>{children}</>;
};
