import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  BarChart3,
  Boxes,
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
  icon: React.ReactNode;
  roles: RolUsuario[];
  badge?: number;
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
      icon: <LayoutDashboard size={18} />,
      roles: ["ADMINISTRADOR", "VENDEDOR", "INVENTARIO"],
    },
    {
      to: "/catalogo",
      label: usuario.rol === "ADMINISTRADOR" ? "Categorías y Productos" : "Catálogo y Existencias",
      icon: <PackageSearch size={18} />,
      roles: ["ADMINISTRADOR", "VENDEDOR", "INVENTARIO"],
    },
    {
      to: "/terceros",
      label:
        usuario.rol === "VENDEDOR"
          ? "Consulta de Clientes"
          : usuario.rol === "INVENTARIO"
          ? "Consulta de Proveedores"
          : "Proveedores y Clientes",
      icon: <Users size={18} />,
      roles: ["ADMINISTRADOR", "VENDEDOR", "INVENTARIO"],
    },
    {
      to: "/compras",
      label: "Compras",
      icon: <ShoppingBag size={18} />,
      roles: ["ADMINISTRADOR", "INVENTARIO"],
    },
    {
      to: "/ventas",
      label: "Ventas",
      icon: <ShoppingCart size={18} />,
      roles: ["ADMINISTRADOR", "VENDEDOR"],
    },
    {
      to: "/inventario",
      label: "Inventario y Alertas",
      icon: <Boxes size={18} />,
      roles: ["ADMINISTRADOR", "VENDEDOR", "INVENTARIO"],
      badge: alertasCount > 0 ? alertasCount : undefined,
    },
    {
      to: "/reportes",
      label: "Reportes y Auditoría",
      icon: <BarChart3 size={18} />,
      roles: ["ADMINISTRADOR"],
    },
    {
      to: "/usuarios",
      label: "Usuarios y Seguridad",
      icon: <ShieldCheck size={18} />,
      roles: ["ADMINISTRADOR"],
    },
  ];

  const visibles = navItems.filter((item) => item.roles.includes(usuario.rol));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-logo">
            <Cpu size={22} />
          </div>
          <div>
            <div className="brand-title">TechStore</div>
            <div className="brand-sub">Sistema Comercial ADSO</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Módulos Autorizados</div>
          {visibles.map((item) => (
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
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-chip-name">{usuario.nombre}</div>
            <div className="user-chip-email">{usuario.correo}</div>
            <span className={`role-pill role-${usuario.rol}`}>
              {ROL_LABELS[usuario.rol]}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: "100%" }}
            onClick={cerrarSesion}
          >
            <LogOut size={15} />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="main-area">
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
