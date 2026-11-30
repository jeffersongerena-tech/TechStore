import type {
  AlertaStock,
  AuditoriaItem,
  Categoria,
  Cliente,
  Compra,
  DetalleCompraIn,
  DetalleVentaIn,
  ExistenciaProducto,
  MovimientoInventario,
  Producto,
  Proveedor,
  ResumenComercial,
  RolUsuario,
  TokenResponse,
  Usuario,
  Venta,
} from "../types/api";

const BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const API_PREFIX = `${BASE_URL}/api/v1`;
const TOKEN_KEY = "techstore_jwt_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  campos?: Array<{ campo: string; mensaje: string }>;

  constructor(
    message: string,
    status: number,
    campos?: Array<{ campo: string; mensaje: string }>
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.campos = campos;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      "No fue posible conectar con el servidor Backend (FastAPI en puerto 8000). Verifica que uvicorn y MySQL en XAMPP estén activos.",
      0
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && path !== "/auth/login") {
      setStoredToken(null);
      window.dispatchEvent(new CustomEvent("techstore:unauthorized"));
    }
    let msg =
      (data && typeof data.detail === "string" && data.detail) ||
      `Error HTTP ${response.status}`;
    if (data && Array.isArray(data.errores) && data.errores.length > 0) {
      const detalleCampos = data.errores
        .map((e: { campo: string; mensaje: string }) => `${e.campo}: ${e.mensaje}`)
        .join(" | ");
      msg = `${msg} (${detalleCampos})`;
    }
    throw new ApiError(msg, response.status, data?.errores);
  }

  return data as T;
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") {
      qs.set(k, String(v));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export const formatCOP = (val: string | number | null | undefined): string => {
  const num = Number(val ?? 0);
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
};

export const formatFecha = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
};

export const ROL_LABELS: Record<RolUsuario, string> = {
  ADMINISTRADOR: "Administrador",
  VENDEDOR: "Vendedor",
  INVENTARIO: "Encargado de Inventario",
};

export const api = {
  // Autenticación y Usuarios
  login: (correo: string, password: string) =>
    request<TokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ correo: correo.trim(), password }),
    }),

  me: () => request<Usuario>("/auth/me"),

  listarUsuarios: () => request<Usuario[]>("/usuarios"),

  crearUsuario: (payload: {
    nombre: string;
    correo: string;
    password: string;
    rol: RolUsuario;
  }) =>
    request<Usuario>("/usuarios", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  actualizarUsuario: (
    id_usuario: number,
    payload: { nombre?: string; rol?: RolUsuario; activo?: boolean }
  ) =>
    request<Usuario>(`/usuarios/${id_usuario}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  // Categorías
  listarCategorias: (params?: { solo_activas?: boolean; q?: string }) =>
    request<Categoria[]>(`/categorias${buildQuery(params || {})}`),

  crearCategoria: (payload: { nombre: string; descripcion?: string | null }) =>
    request<Categoria>("/categorias", {
      method: "POST",
      body: JSON.stringify({
        nombre: payload.nombre.trim(),
        descripcion: payload.descripcion?.trim() || null,
      }),
    }),

  actualizarCategoria: (
    id_categoria: number,
    payload: { nombre?: string; descripcion?: string | null; activa?: boolean }
  ) =>
    request<Categoria>(`/categorias/${id_categoria}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  desactivarCategoria: (id_categoria: number) =>
    request<Categoria>(`/categorias/${id_categoria}/desactivar`, {
      method: "PATCH",
    }),

  // Productos
  listarProductos: (params?: {
    id_categoria?: number;
    solo_activos?: boolean;
    q?: string;
  }) => request<Producto[]>(`/productos${buildQuery(params || {})}`),

  listarExistencias: (solo_activos = true) =>
    request<ExistenciaProducto[]>(
      `/productos/existencias/resumen${buildQuery({ solo_activos })}`
    ),

  crearProducto: (payload: {
    codigo: string;
    nombre: string;
    descripcion?: string | null;
    id_categoria: number;
    precio_venta: number;
    costo_actual: number;
    stock_actual: number;
    stock_minimo: number;
  }) =>
    request<Producto>("/productos", {
      method: "POST",
      body: JSON.stringify({
        ...payload,
        codigo: payload.codigo.trim().toUpperCase(),
        nombre: payload.nombre.trim(),
        descripcion: payload.descripcion?.trim() || null,
      }),
    }),

  actualizarProducto: (
    id_producto: number,
    payload: {
      codigo?: string;
      nombre?: string;
      descripcion?: string | null;
      id_categoria?: number;
      precio_venta?: number;
      costo_actual?: number;
      stock_minimo?: number;
      activo?: boolean;
    }
  ) =>
    request<Producto>(`/productos/${id_producto}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  desactivarProducto: (id_producto: number) =>
    request<Producto>(`/productos/${id_producto}/desactivar`, {
      method: "PATCH",
    }),

  // Proveedores y Clientes
  listarProveedores: (params?: { solo_activos?: boolean; q?: string }) =>
    request<Proveedor[]>(`/proveedores${buildQuery(params || {})}`),

  crearProveedor: (payload: {
    nombre: string;
    documento: string;
    telefono?: string | null;
    correo?: string | null;
    direccion?: string | null;
  }) =>
    request<Proveedor>("/proveedores", {
      method: "POST",
      body: JSON.stringify({
        nombre: payload.nombre.trim(),
        documento: payload.documento.trim(),
        telefono: payload.telefono?.trim() || null,
        correo: payload.correo?.trim() || null,
        direccion: payload.direccion?.trim() || null,
      }),
    }),

  actualizarProveedor: (
    id_proveedor: number,
    payload: {
      nombre?: string;
      documento?: string;
      telefono?: string | null;
      correo?: string | null;
      direccion?: string | null;
      activo?: boolean;
    }
  ) =>
    request<Proveedor>(`/proveedores/${id_proveedor}`, {
      method: "PUT",
      body: JSON.stringify({
        ...payload,
        telefono: payload.telefono?.trim() || null,
        correo: payload.correo?.trim() || null,
        direccion: payload.direccion?.trim() || null,
      }),
    }),

  listarClientes: (params?: { solo_activos?: boolean; q?: string }) =>
    request<Cliente[]>(`/clientes${buildQuery(params || {})}`),

  crearCliente: (payload: {
    nombre: string;
    documento: string;
    telefono?: string | null;
    correo?: string | null;
  }) =>
    request<Cliente>("/clientes", {
      method: "POST",
      body: JSON.stringify({
        nombre: payload.nombre.trim(),
        documento: payload.documento.trim(),
        telefono: payload.telefono?.trim() || null,
        correo: payload.correo?.trim() || null,
      }),
    }),

  actualizarCliente: (
    id_cliente: number,
    payload: {
      nombre?: string;
      documento?: string;
      telefono?: string | null;
      correo?: string | null;
      activo?: boolean;
    }
  ) =>
    request<Cliente>(`/clientes/${id_cliente}`, {
      method: "PUT",
      body: JSON.stringify({
        ...payload,
        telefono: payload.telefono?.trim() || null,
        correo: payload.correo?.trim() || null,
      }),
    }),

  // Compras
  listarCompras: (params?: {
    id_proveedor?: number;
    fecha_desde?: string;
    fecha_hasta?: string;
  }) => request<Compra[]>(`/compras${buildQuery(params || {})}`),

  registrarCompra: (payload: {
    id_proveedor: number;
    observacion?: string | null;
    detalles: DetalleCompraIn[];
  }) =>
    request<Compra>("/compras", {
      method: "POST",
      body: JSON.stringify({
        id_proveedor: payload.id_proveedor,
        observacion: payload.observacion?.trim() || null,
        detalles: payload.detalles,
      }),
    }),

  // Ventas
  listarVentas: (params?: {
    id_cliente?: number;
    fecha_desde?: string;
    fecha_hasta?: string;
  }) => request<Venta[]>(`/ventas${buildQuery(params || {})}`),

  registrarVenta: (payload: {
    id_cliente: number;
    descuento_adicional?: number;
    porcentaje_impuesto?: number;
    observacion?: string | null;
    detalles: DetalleVentaIn[];
  }) =>
    request<Venta>("/ventas", {
      method: "POST",
      body: JSON.stringify({
        id_cliente: payload.id_cliente,
        descuento_adicional: payload.descuento_adicional ?? 0,
        porcentaje_impuesto: payload.porcentaje_impuesto ?? 0,
        observacion: payload.observacion?.trim() || null,
        detalles: payload.detalles,
      }),
    }),

  // Inventario y Alertas
  listarMovimientos: (params?: { id_producto?: number; tipo?: string }) =>
    request<MovimientoInventario[]>(`/inventario/movimientos${buildQuery(params || {})}`),

  registrarMovimiento: (payload: {
    id_producto: number;
    tipo: "ENTRADA" | "SALIDA";
    cantidad: number;
    observacion: string;
  }) =>
    request<MovimientoInventario>("/inventario/movimientos", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listarAlertasStockBajo: () =>
    request<AlertaStock[]>("/inventario/alertas-stock-bajo"),

  // Reportes y Auditoría
  obtenerResumenComercial: () => request<ResumenComercial>("/reportes/resumen"),

  listarAuditoria: (params?: { modulo?: string; limit?: number }) =>
    request<AuditoriaItem[]>(`/reportes/auditoria${buildQuery(params || {})}`),
};
