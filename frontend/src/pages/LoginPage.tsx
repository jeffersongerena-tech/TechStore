import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Cpu, KeyRound, Lock, Mail } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { ROL_LABELS } from "../services/api";

export const LoginPage: React.FC = () => {
  const { usuario, iniciarSesion } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [errores, setErrores] = useState<{ correo?: string; password?: string }>({});
  const [enviando, setEnviando] = useState(false);

  if (usuario) {
    return <Navigate to="/dashboard" replace />;
  }

  const validar = (): boolean => {
    const next: { correo?: string; password?: string } = {};
    if (!correo.trim() || !correo.includes("@")) {
      next.correo = "Ingresa un correo electrónico válido.";
    }
    if (!password || password.length < 4) {
      next.password = "La contraseña debe tener al menos 4 caracteres.";
    }
    setErrores(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validar()) return;
    setEnviando(true);
    try {
      const user = await iniciarSesion(correo, password);
      toast.success(
        `¡Bienvenido, ${user.nombre}!`,
        `Sesión iniciada con perfil ${ROL_LABELS[user.rol]}.`
      );
      navigate("/dashboard", { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al iniciar sesión.";
      toast.error("No se pudo iniciar sesión", msg);
    } finally {
      setEnviando(false);
    }
  };

  const cargarCuentaDemo = (emailDemo: string, passDemo: string) => {
    setCorreo(emailDemo);
    setPassword(passDemo);
    setErrores({});
  };

  return (
    <div className="login-screen">
      <div className="login-card">
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
          <div className="brand-logo" style={{ width: 46, height: 46 }}>
            <Cpu size={25} />
          </div>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800 }}>TechStore</h1>
            <p style={{ fontSize: 13, color: "#64748b" }}>
              Control de Inventario, Compras, Ventas y Seguridad JWT
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="field">
            <label htmlFor="login-correo">
              <Mail size={13} style={{ verticalAlign: "middle", marginRight: 5 }} />
              Correo electrónico
            </label>
            <input
              id="login-correo"
              type="email"
              placeholder="ejemplo@techstore.com"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              autoComplete="username"
            />
            {errores.correo && <span className="field-error">{errores.correo}</span>}
          </div>

          <div className="field">
            <label htmlFor="login-password">
              <Lock size={13} style={{ verticalAlign: "middle", marginRight: 5 }} />
              Contraseña
            </label>
            <input
              id="login-password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
            {errores.password && <span className="field-error">{errores.password}</span>}
          </div>

          <button type="submit" className="btn btn-primary" disabled={enviando} style={{ marginTop: 4 }}>
            <KeyRound size={16} />
            {enviando ? "Autenticando..." : "Iniciar sesión"}
          </button>
        </form>

        <div className="demo-accounts">
          <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase" }}>
            Perfiles de prueba (Actividad 6 — clic para autocompletar)
          </div>
          <div className="demo-btn-grid">
            <button
              type="button"
              className="demo-account-btn"
              onClick={() => cargarCuentaDemo("admin@techstore.com", "Admin123*")}
            >
              <div>
                <strong>Administrador</strong>
                <div style={{ fontSize: 12, color: "#64748b" }}>admin@techstore.com</div>
              </div>
              <span className="badge badge-info">Acceso Total</span>
            </button>

            <button
              type="button"
              className="demo-account-btn"
              onClick={() => cargarCuentaDemo("vendedor@techstore.com", "Vendedor123*")}
            >
              <div>
                <strong>Vendedor</strong>
                <div style={{ fontSize: 12, color: "#64748b" }}>vendedor@techstore.com</div>
              </div>
              <span className="badge badge-success">Ventas y Clientes</span>
            </button>

            <button
              type="button"
              className="demo-account-btn"
              onClick={() => cargarCuentaDemo("inventario@techstore.com", "Inventario123*")}
            >
              <div>
                <strong>Encargado de Inventario</strong>
                <div style={{ fontSize: 12, color: "#64748b" }}>inventario@techstore.com</div>
              </div>
              <span className="badge badge-warning">Compras y Kardex</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
