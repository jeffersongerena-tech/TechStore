export type RolUsuario = "ADMINISTRADOR" | "VENDEDOR" | "INVENTARIO";

export interface Usuario {
  id_usuario: number;
  nombre: string;
  correo: string;
  rol: RolUsuario;
  activo: boolean;
  creado_en: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  usuario: Usuario;
}

export interface Categoria {
  id_categoria: number;
  nombre: string;
  descripcion: string | null;
  activa: boolean;
}

export interface Producto {
  id_producto: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  id_categoria: number;
  precio_venta: string | number;
  costo_actual: string | number;
  stock_actual: number;
  stock_minimo: number;
  stock_bajo: boolean;
  activo: boolean;
  creado_en: string;
}

export interface ExistenciaProducto {
  id_producto: number;
  codigo: string;
  nombre: string;
  stock_actual: number;
  stock_minimo: number;
  stock_bajo: boolean;
  unidades_faltantes: number;
  activo: boolean;
}

export interface Proveedor {
  id_proveedor: number;
  nombre: string;
  documento: string;
  telefono: string | null;
  correo: string | null;
  direccion: string | null;
  activo: boolean;
}

export interface Cliente {
  id_cliente: number;
  nombre: string;
  documento: string;
  telefono: string | null;
  correo: string | null;
  activo: boolean;
}

export interface DetalleCompraIn {
  id_producto: number;
  cantidad: number;
  costo_unitario: number;
}

export interface DetalleCompraOut {
  id_detalle_compra: number;
  id_producto: number;
  cantidad: number;
  costo_unitario: string | number;
  subtotal: string | number;
}

export interface Compra {
  id_compra: number;
  id_proveedor: number;
  id_usuario: number;
  fecha: string;
  total: string | number;
  estado: string;
  detalles: DetalleCompraOut[];
}

export interface DetalleVentaIn {
  id_producto: number;
  cantidad: number;
  precio_unitario?: number;
  descuento?: number;
}

export interface DetalleVentaOut {
  id_detalle_venta: number;
  id_producto: number;
  cantidad: number;
  precio_unitario: string | number;
  descuento: string | number;
  subtotal: string | number;
}

export interface Venta {
  id_venta: number;
  id_cliente: number;
  id_usuario: number;
  fecha: string;
  subtotal: string | number;
  descuento: string | number;
  impuesto: string | number;
  total: string | number;
  estado: string;
  detalles: DetalleVentaOut[];
}

export interface MovimientoInventario {
  id_movimiento: number;
  id_producto: number;
  id_usuario: number | null;
  id_compra: number | null;
  id_venta: number | null;
  tipo: "ENTRADA" | "SALIDA" | "AJUSTE";
  cantidad: number;
  fecha: string;
  observacion: string | null;
}

export interface AlertaStock {
  id_producto: number;
  codigo: string;
  nombre: string;
  stock_actual: number;
  stock_minimo: number;
  deficit: number;
}

export interface ProductoMasVendido {
  id_producto: number;
  codigo: string;
  nombre: string;
  unidades_vendidas: number;
  ingresos_generados: string | number;
}

export interface ResumenComercial {
  total_productos_activos: number;
  productos_con_stock_bajo: number;
  cantidad_compras: number;
  valor_total_compras: string | number;
  cantidad_ventas: number;
  ingresos_totales_ventas: string | number;
  costo_productos_vendidos: string | number;
  utilidad_bruta: string | number;
  productos_mas_vendidos: ProductoMasVendido[];
}

export interface AuditoriaItem {
  id_auditoria: number;
  id_usuario: number | null;
  accion: string;
  modulo: string;
  detalle: string | null;
  fecha: string;
}
