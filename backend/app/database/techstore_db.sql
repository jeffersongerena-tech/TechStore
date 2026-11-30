
CREATE DATABASE IF NOT EXISTS techstore_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
USE techstore_db;



CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre           VARCHAR(100) NOT NULL,
    correo           VARCHAR(150) NOT NULL,
    password_hash    VARCHAR(255) NOT NULL,
    rol              VARCHAR(25) NOT NULL,
    activo           BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_usuarios_correo UNIQUE (correo),
    CONSTRAINT ck_usuarios_rol
        CHECK (rol IN ('ADMINISTRADOR', 'VENDEDOR', 'INVENTARIO'))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS categorias (
    id_categoria INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre       VARCHAR(80) NOT NULL,
    descripcion  VARCHAR(255) NULL,
    activa       BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_categorias_nombre UNIQUE (nombre)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS proveedores (
    id_proveedor INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre       VARCHAR(120) NOT NULL,
    documento    VARCHAR(30) NOT NULL,
    telefono     VARCHAR(30) NULL,
    correo       VARCHAR(150) NULL,
    direccion    VARCHAR(200) NULL,
    activo       BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_proveedores_documento UNIQUE (documento),
    CONSTRAINT uq_proveedores_correo UNIQUE (correo)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS clientes (
    id_cliente INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre     VARCHAR(120) NOT NULL,
    documento  VARCHAR(30) NOT NULL,
    telefono   VARCHAR(30) NULL,
    correo     VARCHAR(150) NULL,
    activo     BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_clientes_documento UNIQUE (documento),
    CONSTRAINT uq_clientes_correo UNIQUE (correo)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS productos (
    id_producto   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    codigo        VARCHAR(30) NOT NULL,
    nombre        VARCHAR(120) NOT NULL,
    descripcion   VARCHAR(255) NULL,
    id_categoria  INT UNSIGNED NOT NULL,
    precio_venta  DECIMAL(12,2) NOT NULL,
    costo_actual  DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    stock_actual  INT UNSIGNED NOT NULL DEFAULT 0,
    stock_minimo  INT UNSIGNED NOT NULL DEFAULT 0,
    activo        BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_productos_codigo UNIQUE (codigo),
    CONSTRAINT ck_productos_precio CHECK (precio_venta >= 0),
    CONSTRAINT ck_productos_costo CHECK (costo_actual >= 0),
    CONSTRAINT fk_productos_categoria
        FOREIGN KEY (id_categoria) REFERENCES categorias(id_categoria)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    INDEX ix_productos_categoria (id_categoria),
    INDEX ix_productos_alerta_stock (activo, stock_actual, stock_minimo)
) ENGINE=InnoDB;

-- ============================================================
-- 2. COMPRAS: encabezado y detalle (1:N)
-- ============================================================

CREATE TABLE IF NOT EXISTS compras (
    id_compra     BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_proveedor  INT UNSIGNED NOT NULL,
    id_usuario    INT UNSIGNED NOT NULL,
    fecha         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    total         DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    estado        VARCHAR(20) NOT NULL DEFAULT 'CONFIRMADA',
    CONSTRAINT ck_compras_total CHECK (total >= 0),
    CONSTRAINT ck_compras_estado
        CHECK (estado IN ('CONFIRMADA', 'ANULADA')),
    CONSTRAINT fk_compras_proveedor
        FOREIGN KEY (id_proveedor) REFERENCES proveedores(id_proveedor)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_compras_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    INDEX ix_compras_proveedor_fecha (id_proveedor, fecha),
    INDEX ix_compras_usuario (id_usuario),
    INDEX ix_compras_fecha (fecha)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS detalle_compras (
    id_detalle_compra BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_compra         BIGINT UNSIGNED NOT NULL,
    id_producto       INT UNSIGNED NOT NULL,
    cantidad          INT UNSIGNED NOT NULL,
    costo_unitario    DECIMAL(12,2) NOT NULL,
    subtotal          DECIMAL(14,2) NOT NULL,
    CONSTRAINT ck_detalle_compras_cantidad CHECK (cantidad > 0),
    CONSTRAINT ck_detalle_compras_costo CHECK (costo_unitario >= 0),
    CONSTRAINT ck_detalle_compras_subtotal CHECK (subtotal >= 0),
    CONSTRAINT fk_detalle_compras_compra
        FOREIGN KEY (id_compra) REFERENCES compras(id_compra)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_detalle_compras_producto
        FOREIGN KEY (id_producto) REFERENCES productos(id_producto)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT uq_detalle_compras_producto UNIQUE (id_compra, id_producto),
    INDEX ix_detalle_compras_producto (id_producto)
) ENGINE=InnoDB;

-- ============================================================
-- 3. VENTAS: encabezado y detalle (1:N)
-- ============================================================

CREATE TABLE IF NOT EXISTS ventas (
    id_venta    BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_cliente  INT UNSIGNED NOT NULL,
    id_usuario  INT UNSIGNED NOT NULL,
    fecha       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    subtotal    DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    descuento   DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    impuesto    DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    total       DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    estado      VARCHAR(20) NOT NULL DEFAULT 'CONFIRMADA',
    CONSTRAINT ck_ventas_subtotal CHECK (subtotal >= 0),
    CONSTRAINT ck_ventas_descuento CHECK (descuento >= 0),
    CONSTRAINT ck_ventas_impuesto CHECK (impuesto >= 0),
    CONSTRAINT ck_ventas_total CHECK (total >= 0),
    CONSTRAINT ck_ventas_estado
        CHECK (estado IN ('CONFIRMADA', 'ANULADA')),
    CONSTRAINT fk_ventas_cliente
        FOREIGN KEY (id_cliente) REFERENCES clientes(id_cliente)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_ventas_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    INDEX ix_ventas_cliente_fecha (id_cliente, fecha),
    INDEX ix_ventas_usuario (id_usuario),
    INDEX ix_ventas_fecha (fecha)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS detalle_ventas (
    id_detalle_venta BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_venta         BIGINT UNSIGNED NOT NULL,
    id_producto      INT UNSIGNED NOT NULL,
    cantidad         INT UNSIGNED NOT NULL,
    precio_unitario  DECIMAL(12,2) NOT NULL,
    descuento        DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    subtotal         DECIMAL(14,2) NOT NULL,
    CONSTRAINT ck_detalle_ventas_cantidad CHECK (cantidad > 0),
    CONSTRAINT ck_detalle_ventas_precio CHECK (precio_unitario >= 0),
    CONSTRAINT ck_detalle_ventas_descuento CHECK (descuento >= 0),
    CONSTRAINT ck_detalle_ventas_subtotal CHECK (subtotal >= 0),
    CONSTRAINT fk_detalle_ventas_venta
        FOREIGN KEY (id_venta) REFERENCES ventas(id_venta)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_detalle_ventas_producto
        FOREIGN KEY (id_producto) REFERENCES productos(id_producto)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT uq_detalle_ventas_producto UNIQUE (id_venta, id_producto),
    INDEX ix_detalle_ventas_producto (id_producto)
) ENGINE=InnoDB;

-- ============================================================
-- 4. TRAZABILIDAD DE INVENTARIO Y AUDITORÍA
-- ============================================================

CREATE TABLE IF NOT EXISTS movimientos_inventario (
    id_movimiento BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_producto   INT UNSIGNED NOT NULL,
    id_usuario    INT UNSIGNED NULL,
    id_compra     BIGINT UNSIGNED NULL,
    id_venta      BIGINT UNSIGNED NULL,
    tipo          ENUM('ENTRADA', 'SALIDA', 'AJUSTE') NOT NULL,
    cantidad      INT UNSIGNED NOT NULL,
    fecha         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    observacion   VARCHAR(255) NULL,
    CONSTRAINT fk_movimientos_producto
        FOREIGN KEY (id_producto) REFERENCES productos(id_producto)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_movimientos_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_movimientos_compra
        FOREIGN KEY (id_compra) REFERENCES compras(id_compra)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_movimientos_venta
        FOREIGN KEY (id_venta) REFERENCES ventas(id_venta)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    INDEX ix_movimientos_producto_fecha (id_producto, fecha),
    INDEX ix_movimientos_fecha (fecha),
    INDEX ix_movimientos_compra (id_compra),
    INDEX ix_movimientos_venta (id_venta)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auditoria (
    id_auditoria BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario   INT UNSIGNED NULL,
    accion       VARCHAR(50) NOT NULL,
    modulo       VARCHAR(50) NOT NULL,
    detalle      VARCHAR(500) NULL,
    fecha        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_auditoria_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
        ON UPDATE CASCADE ON DELETE SET NULL,
    INDEX ix_auditoria_fecha (fecha),
    INDEX ix_auditoria_modulo_fecha (modulo, fecha)
) ENGINE=InnoDB;
