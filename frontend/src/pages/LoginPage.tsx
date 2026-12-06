import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  Boxes,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  ShoppingCart,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { ROL_LABELS } from "../services/api";

export const LoginPage: React.FC = () => {
  const { usuario, iniciarSesion } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [verPassword, setVerPassword] = useState(false);
  const [errores, setErrores] = useState<{ correo?: string; password?: string }>({});
  const [enviando, setEnviando] = useState(false);

  if (usuario) {
    return <Navigate to="/dashboard" replace />;
  }

  const validar = (): boolean => {
    const next: { correo?: string; password?: string } = {};
    if (!correo.trim() || !correo.includes("@")) {
      next.correo = "Ingresa un correo electrónico corporativo válido.";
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
        `Sesión iniciada con perfil ${ROL_LABELS[user.rol] || user.rol}.`
      );
      navigate("/dashboard", { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al iniciar sesión.";
      toast.error("No se pudo iniciar sesión", msg);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="login-screen">
      {/* Panel izquierdo corporativo */}
      <section className="login-showcase">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 13 }}>
            <div className="brand-logo" style={{ width: 48, height: 48 }}>
              <Cpu size={26} />
            </div>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em" }}>
                TechStore ERP
              </div>
              <div style={{ fontSize: 12.5, color: "#93c5fd", fontWeight: 600 }}>
                Plataforma Integral de Gestión Comercial e Inventario
              </div>
            </div>
          </div>

          <div style={{ marginTop: 46, maxWidth: 520 }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "5px 12px",
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 700,
                background: "rgba(59, 130, 246, 0.18)",
                border: "1px solid rgba(96, 165, 250, 0.35)",
                color: "#bfdbfe",
                marginBottom: 16,
              }}
            >
              <span className="status-dot dot-green" /> Arquitectura Segura JWT · Transacciones ACID
            </span>
            <h2
              style={{
                fontSize: 34,
                fontWeight: 800,
                lineHeight: 1.18,
                letterSpacing: "-0.03em",
                color: "#ffffff",
              }}
            >
              Control total de inventario, facturación y auditoría en tiempo real.
            </h2>
            <p style={{ marginTop: 14, fontSize: 14.5, color: "#cbd5e1", lineHeight: 1.65 }}>
              Administra productos tecnológicos, abastecimiento de proveedores, ventas en mostrador y
              reportes financieros bajo segregación estricta de funciones por perfil.
            </p>
          </div>

          <div className="login-feature-grid" style={{ maxWidth: 520 }}>
            <div className="login-feature-item">
              <div className="login-feature-icon">
                <Boxes size={20} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Kardex Automatizado y Alertas</div>
                <div style={{ fontSize: 12.5, color: "#94a3b8", marginTop: 2 }}>
                  Actualización instantánea de existencias en compras y ventas con monitoreo de stock mínimo.
                </div>
              </div>
            </div>

            <div className="login-feature-item">
              <div className="login-feature-icon">
                <ShoppingCart size={20} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Facturación POS con Validación Atómica</div>
                <div style={{ fontSize: 12.5, color: "#94a3b8", marginTop: 2 }}>
                  Prevención automática de sobreventa mediante ROLLBACK transaccional en base de datos.
                </div>
              </div>
            </div>

            <div className="login-feature-item">
              <div className="login-feature-icon">
                <ShieldCheck size={20} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Seguridad RBAC y Bitácora de Auditoría</div>
                <div style={{ fontSize: 12.5, color: "#94a3b8", marginTop: 2 }}>
                  Permisos validados en servidor por rol y trazabilidad completa de operaciones críticas.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ fontSize: 12, color: "#64748b", display: "flex", justifyContent: "space-between" }}>
          <span>© 2026 TechStore · Gestión Comercial</span>
          <span>FastAPI + React TypeScript + MariaDB</span>
        </div>
      </section>

      {/* Panel derecho formulario de acceso */}
      <section className="login-form-pane">
        <div className="login-card">
          <div style={{ marginBottom: 26 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                background: "linear-gradient(135deg, #2563eb, #4f46e5)",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 16,
                boxShadow: "0 10px 22px rgba(37, 99, 235, 0.3)",
              }}
            >
              <Lock size={22} />
            </div>
            <h1 style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em", color: "#0f172a" }}>
              Iniciar sesión
            </h1>
            <p style={{ fontSize: 13.5, color: "#64748b", marginTop: 4 }}>
              Ingresa tus credenciales corporativas para acceder a los módulos autorizados.
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div className="field">
              <label htmlFor="login-correo">
                <Mail size={13} style={{ verticalAlign: "middle", marginRight: 6, color: "#2563eb" }} />
                Correo electrónico
              </label>
              <input
                id="login-correo"
                type="email"
                placeholder="usuario@techstore.com"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                autoComplete="username"
              />
              {errores.correo && <span className="field-error">{errores.correo}</span>}
            </div>

            <div className="field">
              <label htmlFor="login-password">
                <Lock size={13} style={{ verticalAlign: "middle", marginRight: 6, color: "#2563eb" }} />
                Contraseña
              </label>
              <div style={{ position: "relative" }}>
                <input
                  id="login-password"
                  type={verPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  style={{ width: "100%", paddingRight: 42 }}
                />
                <button
                  type="button"
                  onClick={() => setVerPassword((v) => !v)}
                  title={verPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  style={{
                    position: "absolute",
                    right: 10,
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: "none",
                    color: "#64748b",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  {verPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {errores.password && <span className="field-error">{errores.password}</span>}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={enviando}
              style={{ marginTop: 6, padding: "12px 18px", fontSize: 14.5 }}
            >
              <KeyRound size={17} />
              {enviando ? "Verificando credenciales..." : "Acceder al Sistema"}
            </button>
          </form>

          <div
            style={{
              marginTop: 24,
              paddingTop: 16,
              borderTop: "1px solid #f1f5f9",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
              fontSize: 12,
              color: "#64748b",
            }}
          >
            <ShieldCheck size={15} color="#2563eb" />
            Sesión protegida con autenticación Bearer JWT y cifrado bcrypt
          </div>
        </div>
      </section>
    </div>
  );
};
