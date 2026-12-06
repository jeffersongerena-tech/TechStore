"""
Ejecución automatizada de los 10 Casos de Prueba Funcionales (Actividad 7)
y validación de Seguridad / Roles / Auditoría (Actividad 6) sobre TechStore API.

Ejecutar desde la carpeta backend con (venv) activo:
    python -m app.tests.pruebas_funcionales_actividad7
"""
import asyncio
import json
import os
from decimal import Decimal

os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["REQUIRE_AUTH"] = "true"

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.connection import Base, get_db
from app.database.init_db import seed_default_users
from app.main import app


# Configurar base en memoria limpia para la corrida de los 10 casos
engine_test = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine_test)
Base.metadata.create_all(bind=engine_test)

with TestingSessionLocal() as db_init:
    seed_default_users(db_init)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


async def asgi_request(method: str, path: str, body: dict | None = None, token: str | None = None):
    """Cliente ASGI nativo sin dependencias externas (no requiere httpx)."""
    raw_body = json.dumps(body).encode("utf-8") if body is not None else b""
    headers = [(b"host", b"127.0.0.1:8000")]
    if body is not None:
        headers.append((b"content-type", b"application/json"))
        headers.append((b"content-length", str(len(raw_body)).encode("ascii")))
    if token:
        headers.append((b"authorization", f"Bearer {token}".encode("utf-8")))

    path_only, _, query_str = path.partition("?")
    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": method.upper(),
        "scheme": "http",
        "path": path_only,
        "raw_path": path_only.encode("utf-8"),
        "query_string": query_str.encode("utf-8"),
        "headers": headers,
        "client": ("127.0.0.1", 50000),
        "server": ("127.0.0.1", 8000),
    }

    sent = False
    status_code = 500
    chunks: list[bytes] = []

    async def receive():
        nonlocal sent
        if not sent:
            sent = True
            return {"type": "http.request", "body": raw_body, "more_body": False}
        return {"type": "http.disconnect"}

    async def send(message):
        nonlocal status_code
        if message["type"] == "http.response.start":
            status_code = message["status"]
        elif message["type"] == "http.response.body":
            chunks.append(message.get("body", b""))

    await app(scope, receive, send)
    text = b"".join(chunks).decode("utf-8")
    data = json.loads(text) if text else None
    return status_code, data


async def ejecutar_matriz_actividad_7():
    print("=" * 82)
    print(" TECHSTORE — EJECUCIÓN DE PRUEBAS FUNCIONALES Y SEGURIDAD (ACTIVIDAD 6 Y 7)")
    print("=" * 82)

    # Login inicial de los 3 perfiles
    st_adm, login_adm = await asgi_request(
        "POST", "/api/v1/auth/login", {"correo": "admin@techstore.com", "password": "Admin123*"}
    )
    assert st_adm == 200
    tok_admin = login_adm["access_token"]

    st_inv, login_inv = await asgi_request(
        "POST", "/api/v1/auth/login", {"correo": "inventario@techstore.com", "password": "Inventario123*"}
    )
    assert st_inv == 200
    tok_inv = login_inv["access_token"]

    # Preparar datos maestros base (Categoría, Proveedor, Cliente) como Administrador
    _, cat = await asgi_request(
        "POST",
        "/api/v1/categorias",
        {"nombre": "Computadores", "descripcion": "Portátiles y equipos"},
        tok_admin,
    )
    _, prov = await asgi_request(
        "POST",
        "/api/v1/proveedores",
        {"nombre": "Distribuciones Andinas", "documento": "NIT-900100001", "telefono": "6015551001"},
        tok_admin,
    )
    _, cli = await asgi_request(
        "POST",
        "/api/v1/clientes",
        {"nombre": "Laura Gómez", "documento": "CC-10000001", "telefono": "3001110001"},
        tok_admin,
    )

    resultados = []

    # ------------------------------------------------------------------
    # CASO 1: Registrar un producto válido -> Producto almacenado
    # ------------------------------------------------------------------
    st1, r1 = await asgi_request(
        "POST",
        "/api/v1/productos",
        {
            "codigo": "TEC-LAP-001",
            "nombre": "Portátil TechBook 14",
            "descripcion": "Portátil corporativo 14 pulgadas",
            "id_categoria": cat["id_categoria"],
            "precio_venta": 2500000,
            "costo_actual": 2000000,
            "stock_actual": 2,
            "stock_minimo": 5,
        },
        tok_admin,
    )
    assert st1 == 201 and r1["codigo"] == "TEC-LAP-001"
    id_prod = r1["id_producto"]
    resultados.append((1, "Registrar un producto válido", f"HTTP {st1} — Producto ID #{id_prod} ('{r1['codigo']}') almacenado con stock_actual={r1['stock_actual']}.", "APROBADO"))

    # ------------------------------------------------------------------
    # CASO 2: Registrar un código de producto repetido -> Rechazado con mensaje claro
    # ------------------------------------------------------------------
    st2, r2 = await asgi_request(
        "POST",
        "/api/v1/productos",
        {
            "codigo": "TEC-LAP-001",
            "nombre": "Portátil Duplicado",
            "id_categoria": cat["id_categoria"],
            "precio_venta": 2400000,
            "costo_actual": 1900000,
            "stock_actual": 1,
            "stock_minimo": 2,
        },
        tok_admin,
    )
    assert st2 == 409 and "ya se encuentra registrado" in r2["detail"]
    resultados.append((2, "Registrar un código de producto repetido", f"HTTP {st2} — Rechazado: \"{r2['detail']}\"", "APROBADO"))

    # ------------------------------------------------------------------
    # CASO 3: Registrar una compra -> Existencias incrementadas
    # ------------------------------------------------------------------
    st3, r3 = await asgi_request(
        "POST",
        "/api/v1/compras",
        {
            "id_proveedor": prov["id_proveedor"],
            "observacion": "Compra abastecimiento prueba funcional",
            "detalles": [{"id_producto": id_prod, "cantidad": 6, "costo_unitario": 2000000}],
        },
        tok_inv,
    )
    _, ex_post_compra = await asgi_request("GET", f"/api/v1/productos/{id_prod}/existencias", token=tok_inv)
    assert st3 == 201 and ex_post_compra["stock_actual"] == 8  # 2 iniciales + 6 compradas = 8
    resultados.append((3, "Registrar una compra", f"HTTP {st3} — Compra #{r3['id_compra']} por ${r3['total']}; stock incrementó de 2 a {ex_post_compra['stock_actual']} uds.", "APROBADO"))

    # ------------------------------------------------------------------
    # CASO 7: Ingresar con rol vendedor -> Acceso limitado a funciones autorizadas
    # ------------------------------------------------------------------
    st7, r7 = await asgi_request(
        "POST", "/api/v1/auth/login", {"correo": "vendedor@techstore.com", "password": "Vendedor123*"}
    )
    tok_vend = r7["access_token"]
    st7_prod, _ = await asgi_request("GET", "/api/v1/productos", token=tok_vend)
    st7_cli, _ = await asgi_request("GET", "/api/v1/clientes", token=tok_vend)
    assert st7 == 200 and r7["usuario"]["rol"] == "VENDEDOR" and st7_prod == 200 and st7_cli == 200

    # ------------------------------------------------------------------
    # CASO 4: Registrar una venta -> Existencias descontadas
    # ------------------------------------------------------------------
    st4, r4 = await asgi_request(
        "POST",
        "/api/v1/ventas",
        {
            "id_cliente": cli["id_cliente"],
            "porcentaje_impuesto": 0,
            "detalles": [{"id_producto": id_prod, "cantidad": 4}],
        },
        tok_vend,
    )
    _, ex_post_venta = await asgi_request("GET", f"/api/v1/productos/{id_prod}/existencias", token=tok_vend)
    assert st4 == 201 and ex_post_venta["stock_actual"] == 4  # 8 - 4 vendidas = 4 (<= stock_minimo 5)
    resultados.append((4, "Registrar una venta", f"HTTP {st4} — Venta #{r4['id_venta']} por ${r4['total']}; stock descontado de 8 a {ex_post_venta['stock_actual']} uds.", "APROBADO"))

    # ------------------------------------------------------------------
    # CASO 5: Vender más unidades de las disponibles -> Rechazado sin modificar inventario
    # ------------------------------------------------------------------
    st5, r5 = await asgi_request(
        "POST",
        "/api/v1/ventas",
        {
            "id_cliente": cli["id_cliente"],
            "detalles": [{"id_producto": id_prod, "cantidad": 25}],  # Solo hay 4
        },
        tok_vend,
    )
    _, ex_post_fallo = await asgi_request("GET", f"/api/v1/productos/{id_prod}/existencias", token=tok_vend)
    assert st5 == 400 and ex_post_fallo["stock_actual"] == 4
    resultados.append((5, "Vender más unidades de las disponibles", f"HTTP {st5} — Rechazado (ROLLBACK): \"{r5['detail']}\". Stock permaneció intacto en {ex_post_fallo['stock_actual']} uds.", "APROBADO"))

    # ------------------------------------------------------------------
    # CASO 6: Consultar productos con stock bajo -> Muestra productos que cumplen condición
    # ------------------------------------------------------------------
    st6, r6 = await asgi_request("GET", "/api/v1/inventario/alertas-stock-bajo", token=tok_admin)
    assert st6 == 200 and len(r6) == 1 and r6[0]["codigo"] == "TEC-LAP-001"
    resultados.append((6, "Consultar productos con stock bajo", f"HTTP {st6} — Detectado '{r6[0]['codigo']}' con stock_actual={r6[0]['stock_actual']} <= stock_minimo={r6[0]['stock_minimo']} (déficit={r6[0]['deficit']}).", "APROBADO"))

    # Registrar resultado Caso 7 en orden numérico
    resultados.append((7, "Ingresar con rol vendedor", f"HTTP {st7} — Token JWT emitido con rol='{r7['usuario']['rol']}'; consulta catálogo ({st7_prod}) y clientes ({st7_cli}) habilitada.", "APROBADO"))

    # ------------------------------------------------------------------
    # CASO 8: Intentar ejecutar una operación no autorizada -> Backend rechaza la solicitud
    # ------------------------------------------------------------------
    st8_sin_token, _ = await asgi_request("GET", "/api/v1/usuarios")
    st8_rol, r8_rol = await asgi_request(
        "POST",
        "/api/v1/productos",
        {
            "codigo": "NO-AUTO-01",
            "nombre": "Intento Vendedor",
            "id_categoria": cat["id_categoria"],
            "precio_venta": 10000,
            "costo_actual": 5000,
        },
        tok_vend,
    )
    assert st8_sin_token == 401 and st8_rol == 403
    resultados.append((8, "Intentar ejecutar una operación no autorizada", f"Sin token -> HTTP {st8_sin_token}; Vendedor intentando crear producto -> HTTP {st8_rol}: \"{r8_rol['detail']}\"", "APROBADO"))

    # ------------------------------------------------------------------
    # CASO 9: Registrar una venta -> Se genera el registro de auditoría
    # ------------------------------------------------------------------
    st9, r9 = await asgi_request("GET", "/api/v1/reportes/auditoria?modulo=VENTAS", token=tok_admin)
    assert st9 == 200 and len(r9) >= 1 and r9[0]["accion"] == "REGISTRAR_VENTA"
    ev = r9[0]
    resultados.append((9, "Registrar una venta (registro de auditoría)", f"HTTP {st9} — Auditoría #{ev['id_auditoria']} registrada: usuario={ev['id_usuario']}, modulo={ev['modulo']}, accion={ev['accion']}, fecha={ev['fecha']}.", "APROBADO"))

    # ------------------------------------------------------------------
    # CASO 10: Consultar reporte de ventas -> Datos consistentes con ventas registradas
    # ------------------------------------------------------------------
    st10, r10 = await asgi_request("GET", "/api/v1/reportes/resumen", token=tok_admin)
    assert (
        st10 == 200
        and r10["cantidad_ventas"] == 1
        and Decimal(str(r10["ingresos_totales_ventas"])) == Decimal("10000000.00")
        and Decimal(str(r10["utilidad_bruta"])) == Decimal("2000000.00")
    )
    resultados.append((10, "Consultar reporte de ventas", f"HTTP {st10} — Consistente: cantidad_ventas={r10['cantidad_ventas']}, ingresos=${r10['ingresos_totales_ventas']}, utilidad_bruta=${r10['utilidad_bruta']}, top_1='{r10['productos_mas_vendidos'][0]['codigo']}' (4 uds.).", "APROBADO"))

    resultados.sort(key=lambda x: x[0])
    for num, nombre, evidencia, estado in resultados:
        print(f"[CASO {num:02d}] {estado} | {nombre}")
        print(f"          Evidencia: {evidencia}")
    print("=" * 82)
    print(f" RESULTADO FINAL: {len(resultados)}/10 CASOS FUNCIONALES APROBADOS SIN ERRORES")
    print("=" * 82)


if __name__ == "__main__":
    asyncio.run(ejecutar_matriz_actividad_7())
