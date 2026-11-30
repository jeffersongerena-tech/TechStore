import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, getStoredToken, setStoredToken } from "../services/api";
import type { RolUsuario, Usuario } from "../types/api";

interface AuthContextValue {
  usuario: Usuario | null;
  cargando: boolean;
  iniciarSesion: (correo: string, password: string) => Promise<Usuario>;
  cerrarSesion: () => void;
  tieneRol: (...roles: RolUsuario[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState<boolean>(true);

  const cerrarSesion = useCallback(() => {
    setStoredToken(null);
    setUsuario(null);
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setCargando(false);
      return;
    }
    api
      .me()
      .then((u) => setUsuario(u))
      .catch(() => {
        setStoredToken(null);
        setUsuario(null);
      })
      .finally(() => setCargando(false));
  }, []);

  useEffect(() => {
    const handler = () => cerrarSesion();
    window.addEventListener("techstore:unauthorized", handler);
    return () => window.removeEventListener("techstore:unauthorized", handler);
  }, [cerrarSesion]);

  const iniciarSesion = async (correo: string, password: string): Promise<Usuario> => {
    const res = await api.login(correo, password);
    setStoredToken(res.access_token);
    setUsuario(res.usuario);
    return res.usuario;
  };

  const tieneRol = (...roles: RolUsuario[]): boolean => {
    if (!usuario) return false;
    return roles.includes(usuario.rol);
  };

  return (
    <AuthContext.Provider
      value={{ usuario, cargando, iniciarSesion, cerrarSesion, tieneRol }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}
