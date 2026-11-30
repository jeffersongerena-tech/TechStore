# TechStore Frontend — Actividades 5 y 6 (React + TypeScript + Vite)

Interfaz web desacoplada construida con **React 18 + TypeScript + Vite**, integrada con el backend FastAPI de **TechStore** mediante tokens **JWT** y control de roles **RBAC** (`ADMINISTRADOR`, `VENDEDOR`, `INVENTARIO`).

## Requisitos previos
- Tener **Node.js 18+** instalado (`node -v` y `npm -v`).
- Tener corriendo MySQL en XAMPP y el backend FastAPI en `http://127.0.0.1:8000`.

## Comandos para ejecutar el Frontend
```powershell
cd C:\xampp\htdocs\TechStore\frontend
npm install
npm run dev
```
Abre en el navegador: **`http://localhost:5173`**

## Usuarios semilla de prueba (Actividad 6)
| Perfil | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@techstore.com` | `Admin123*` |
| Vendedor | `vendedor@techstore.com` | `Vendedor123*` |
| Encargado de Inventario | `inventario@techstore.com` | `Inventario123*` |
