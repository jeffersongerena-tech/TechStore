import React, { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Cpu,
  LayoutDashboard,
  LogOut,
  PackageSearch,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api, ROL_LABELS } from "../services/api";
import type { RolUsuario } from "../types/api";

interface NavItem {
  to: string;
  label: string;
  section: "operacion" | "control";
  icon: React.ReactNode;
  roles: RolUsuario[];
  badge?: number;
}

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Panel DashBoard",
  "/catalogo": "Catálogo y Productoss",
  "/terceros": "Directorio Comercial",
  "/compras": "Abastecimiento y Compras",
  "/ventas": "Facturación y Ventas",
  "/inventario": "Kardex y Alertas de Stock",
  "/reportes": "Inteligencia Comercial y Auditoría",
  "/usuarios": "Usuarios y Seguridad RBAC",
};

function obtenerIniciales(nombre: string): string {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export const MainLayout: React.FC = () => {
  const { usuario, cerrarSesion } = useAuth();
  const location = useLocation();
  const [alertasCount, setAlertasCount] = useState<number>(0);

  useEffect(() => {
    if (!usuario) return;
    api
      .listarAlertasStockBajo()
      .then((list) => setAlertasCount(list.length))
      .catch(() => {});
  }, [usuario, location.pathname]);

  if (!usuario) return null;

  const navItems: NavItem[] = [
    {
      to: "/dashboard",
      label: "Dashboard",
      section: "operacion",
      icon: <LayoutDashboard size={18} />,
      roles: ["ADMINISTRADOR", "VENDEDOR", "INVENTARIO"],
    },
    {
      to: "/catalogo",
      label: usuario.rol === "ADMINISTRADOR" ? "Categorías y Productos" : "Catálogo y Productos",
      section: "operacion",
      icon: <PackageSearch size={18} />,
      roles: ["ADMINISTRADOR", "VENDEDOR", "INVENTARIO"],
    },
    {
      to: "/terceros",
      label:
        usuario.rol === "VENDEDOR"
          ? "Clientes"
          : usuario.rol === "INVENTARIO"
          ? "Directorio de Proveedores"
          : "Proveedores y Clientes",
      section: "operacion",
      icon: <Users size={18} />,
      roles: ["ADMINISTRADOR", "VENDEDOR", "INVENTARIO"],
    },
    {
      to: "/compras",
      label: usuario.rol === "ADMINISTRADOR" ? "Compras y Abastecimiento" : "Registrar Compras",
      section: "operacion",
      icon: <ShoppingBag size={18} />,
      roles: ["ADMINISTRADOR", "INVENTARIO"],
    },
    {
      to: "/ventas",
      label: usuario.rol === "VENDEDOR" ? "Facturacion y Ventas" : "Consulta de Ventas",
      section: "operacion",
      icon: <ShoppingCart size={18} />,
      roles: ["ADMINISTRADOR", "VENDEDOR"],
    },
    {
      to: "/inventario",
      label: "Inventario y Alertas",
      section: "operacion",
      icon: <Boxes size={18} />,
      roles: ["ADMINISTRADOR", "VENDEDOR", "INVENTARIO"],
      badge: alertasCount > 0 ? alertasCount : undefined,
    },
    {
      to: "/reportes",
      label: "Reportes y Auditoría",
      section: "control",
      icon: <BarChart3 size={18} />,
      roles: ["ADMINISTRADOR"],
    },
    {
      to: "/usuarios",
      label: "Usuarios y Seguridad",
      section: "control",
      icon: <ShieldCheck size={18} />,
      roles: ["ADMINISTRADOR"],
    },
  ];

  const visiblesOperacion = navItems.filter(
    (item) => item.section === "operacion" && item.roles.includes(usuario.rol)
  );
  const visiblesControl = navItems.filter(
    (item) => item.section === "control" && item.roles.includes(usuario.rol)
  );

  const fechaHoy = new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date());

  const currentSectionTitle = ROUTE_TITLES[location.pathname] || "Módulo Operativo";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-logo">
            <Cpu size={23} />
          </div>
          <div>
            <div className="brand-title">TechStore</div>
            <div className="brand-sub">Suite Comercial & Inventario</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Operación Comercial</div>
          {visiblesOperacion.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
            </NavLink>
          ))}

          {visiblesControl.length > 0 && (
            <>
              <div className="nav-section-label" style={{ marginTop: 10 }}>
                Gerencia y Control
              </div>
              {visiblesControl.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-card">
            <div className="user-avatar">{obtenerIniciales(usuario.nombre)}</div>
            <div className="user-chip">
              <div className="user-chip-name">{usuario.nombre}</div>
              <div className="user-chip-email">{usuario.correo}</div>
              <span className={`role-pill role-${usuario.rol}`}>
                {ROL_LABELS[usuario.rol] || usuario.rol}
              </span>
            </div>
          </div>

          <button type="button" className="btn-logout" onClick={cerrarSesion}>
            <LogOut size={15} />
            Cerrar sesión segura
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-breadcrumb">
            <span>TechStore ERP</span>
            <ChevronRight size={14} />
            <strong>{currentSectionTitle}</strong>
          </div>

          <div className="topbar-actions">
            <span className="topbar-chip">
              <Calendar size={14} color="#64748b" />
              {fechaHoy}
            </span>

            <Link
              to="/inventario"
              className={`topbar-chip ${alertasCount > 0 ? "chip-alert" : "chip-ok"}`}
            >
              {alertasCount > 0 ? (
                <>
                  <AlertTriangle size={14} />
                  {alertasCount} alerta{alertasCount === 1 ? "" : "s"} de stock
                </>
              ) : (
                <>
                  <CheckCircle2 size={14} />
                  Inventario óptimo
                </>
              )}
            </Link>

            <span className="topbar-chip chip-shield">
              <ShieldCheck size={14} />
              RBAC: {ROL_LABELS[usuario.rol] || usuario.rol}
            </span>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
