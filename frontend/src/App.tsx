import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { MainLayout } from "./components/MainLayout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { CatalogoPage } from "./pages/CatalogoPage";
import { TercerosPage } from "./pages/TercerosPage";
import { ComprasPage } from "./pages/ComprasPage";
import { VentasPage } from "./pages/VentasPage";
import { InventarioPage } from "./pages/InventarioPage";
import { ReportesPage } from "./pages/ReportesPage";
import { UsuariosPage } from "./pages/UsuariosPage";

export const App: React.FC = () => {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <MainLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="catalogo" element={<CatalogoPage />} />
              <Route path="terceros" element={<TercerosPage />} />

              <Route
                path="compras"
                element={
                  <ProtectedRoute allowedRoles={["ADMINISTRADOR", "INVENTARIO"]}>
                    <ComprasPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="ventas"
                element={
                  <ProtectedRoute allowedRoles={["ADMINISTRADOR", "VENDEDOR"]}>
                    <VentasPage />
                  </ProtectedRoute>
                }
              />

              <Route path="inventario" element={<InventarioPage />} />

              <Route
                path="reportes"
                element={
                  <ProtectedRoute allowedRoles={["ADMINISTRADOR"]}>
                    <ReportesPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="usuarios"
                element={
                  <ProtectedRoute allowedRoles={["ADMINISTRADOR"]}>
                    <UsuariosPage />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
};

export default App;
