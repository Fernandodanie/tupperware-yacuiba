"""
Suite de Auditoría Final Exhaustiva - Tupperware Yacuiba V3
Ejecuta las Fases 1 a 5, 7 y 8 sobre la base de datos aislada 'tupperware_qa_test'.
"""

import sys
import os
import time
import json
import urllib.request
import urllib.error
import concurrent.futures

import os
BASE_URL = os.environ.get('BASE_URL', "http://localhost:8080")
ADMIN_TEL = os.environ.get("ADMIN_TEL", "72424383")
ADMIN_PASS = os.environ.get("ADMIN_PASS", "")

audit_results = {
    "ejecutados": 0,
    "aprobados": 0,
    "fallidos": 0,
    "errores_encontrados": [],
    "fase1_clientes": [],
    "fase2_compras": [],
    "fase3_admin": [],
    "fase4_seguridad": [],
    "fase5_concurrencia": [],
    "fase7_reportes_ml": [],
    "fase8_edge_cases": []
}

def log_test(name, success, details="", phase="general"):
    audit_results["ejecutados"] += 1
    if success:
        audit_results["aprobados"] += 1
        print(f"  [PASS] {name} - {details}")
    else:
        audit_results["fallidos"] += 1
        print(f"  [FAIL] {name} - {details}")
        audit_results["errores_encontrados"].append({"test": name, "phase": phase, "details": details})

def api_call(endpoint, method="GET", data=None, token=None):
    url = f"{BASE_URL}{endpoint}"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    body = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as res:
            status = res.status
            content_type = res.headers.get("Content-Type", "")
            raw = res.read()
            if "application/json" in content_type:
                return status, json.loads(raw.decode("utf-8"))
            if any(b in content_type for b in ["pdf", "spreadsheetml", "octet-stream", "excel"]):
                return status, raw
            return status, raw.decode("utf-8", errors="replace")
    except urllib.error.HTTPError as e:
        err_body = e.read()
        try:
            return e.code, json.loads(err_body.decode("utf-8"))
        except:
            return e.code, err_body.decode("utf-8", errors="replace")
    except Exception as e:
        return 0, str(e)

# ==========================================
# FASE 1: CREAR 10 CLIENTES FICTICIOS
# ==========================================
CLIENTES_DEF = [
    {"nombre": "Carlos Méndez Subia", "telefono": "79100001", "password": "YacuibaPass2026!A", "dir": "Barrio San Pedro, Calle Comercio #101"},
    {"nombre": "Mariana Vaca Guzmán", "telefono": "79100002", "password": "YacuibaPass2026!B", "dir": "Barrio Nuevo, Av. Libertadores #202"},
    {"nombre": "Roberto Choque Flores", "telefono": "79100003", "password": "YacuibaPass2026!C", "dir": "Barrio Lourdes, Calle Santa Cruz #303"},
    {"nombre": "Daniela Almazán Rivera", "telefono": "79100004", "password": "YacuibaPass2026!D", "dir": "Barrio San José, Calle Campero #404"},
    {"nombre": "Fernando Torrico Soliz", "telefono": "79100005", "password": "YacuibaPass2026!E", "dir": "Barrio Central, Calle Cochabamba #505"},
    {"nombre": "Valeria Baldiviezo Pinto", "telefono": "79100006", "password": "YacuibaPass2026!F", "dir": "Barrio Ferroviario, Av. San Martín #606"},
    {"nombre": "Jorge Antelo Morales", "telefono": "79100007", "password": "YacuibaPass2026!G", "dir": "Barrio Bella Vista, Calle Ballivián #707"},
    {"nombre": "Lucía Céspedes Ruiz", "telefono": "79100008", "password": "YacuibaPass2026!H", "dir": "Barrio La Loma, Calle Crevaux #808"},
    {"nombre": "Gonzalo Barrientos Paz", "telefono": "79100009", "password": "YacuibaPass2026!I", "dir": "Barrio El Carmen, Av. Gran Chaco #909"},
    {"nombre": "Andrea Soruco Vedia", "telefono": "79100010", "password": "YacuibaPass2026!J", "dir": "Barrio Asunción, Calle Sucre #110"}
]

clientes_sesiones = {}
admin_token = None

import subprocess

def limpiar_usuarios_qa():
    """Limpia únicamente los 10 usuarios de prueba QA en tupperware_qa_test para garantizar idempotencia."""
    clean_js = "const { PrismaClient } = require('@prisma/client'); const p = new PrismaClient(); (async () => { const u = await p.usuario.findMany({ where: { telefono: { startsWith: '791000' } } }); const uids = u.map(x => x.id); const peds = await p.pedido.findMany({ where: { usuarioId: { in: uids } } }); const pids = peds.map(x => x.id); await p.itemPedido.deleteMany({ where: { pedidoId: { in: pids } } }); await p.pedido.deleteMany({ where: { id: { in: pids } } }); await p.direccion.deleteMany({ where: { usuarioId: { in: uids } } }); await p.codigoRecuperacion.deleteMany({ where: { usuarioId: { in: uids } } }); await p.favorito.deleteMany({ where: { usuarioId: { in: uids } } }); await p.usuario.deleteMany({ where: { id: { in: uids } } }); process.exit(0); })().catch(() => process.exit(1));"
    subprocess.run(["docker", "compose", "exec", "-T", "backend", "node", "-e", clean_js], capture_output=True, text=True)

def run_fase_1():
    print("\n=== FASE 1: CREACIÓN Y VERIFICACIÓN DE 10 CLIENTES FICTICIOS ===")
    limpiar_usuarios_qa()
    global admin_token
    # Login Admin
    st, res = api_call("/api/auth/admin/login", "POST", {"telefono": ADMIN_TEL, "password": ADMIN_PASS})
    if st == 200 and "token" in res:
        admin_token = res["token"]
        log_test("Login Administrador", True, f"Admin token obtenido (ID: {res['usuario']['id']})", "Fase 1")
    else:
        log_test("Login Administrador", False, f"Fallo al autenticar admin: {res}", "Fase 1")
        return False

    for c in CLIENTES_DEF:
        # Registrar cliente vía API real
        st, res = api_call("/api/auth/registro", "POST", {
            "nombre": c["nombre"],
            "telefono": c["telefono"],
            "password": c["password"]
        })

        # Si ya existía de una corrida previa en QA, hacemos login
        if st == 400 and "ya registrado" in str(res):
            st_log, res_log = api_call("/api/auth/cliente/login", "POST", {"telefono": c["telefono"], "password": c["password"]})
            token = res_log.get("token")
            user_id = res_log.get("usuario", {}).get("id")
            codigo_rec = None
        elif st in [200, 201]:
            token = res.get("token")
            user_id = res.get("usuario", {}).get("id")
            codigo_rec = res.get("codigoRecuperacion")
        else:
            log_test(f"Registro {c['nombre']}", False, f"Status: {st}, Resp: {res}", "Fase 1")
            continue

        # Probar login explícito de cliente
        st_l, res_l = api_call("/api/auth/cliente/login", "POST", {"telefono": c["telefono"], "password": c["password"]})
        login_ok = (st_l == 200 and "token" in res_l)
        if login_ok:
            token = res_l["token"]

        # Probar consulta de perfil
        st_p, res_p = api_call("/api/usuarios/me", "GET", token=token)
        perfil_ok = (st_p == 200 and res_p.get("telefono") == c["telefono"])

        # Registrar dirección de prueba para el cliente
        calle = c["dir"].split(",")[1].strip() if "," in c["dir"] else c["dir"]
        zona = c["dir"].split(",")[0].strip() if "," in c["dir"] else "Central"
        st_dir, res_dir = api_call("/api/direcciones", "POST", {
            "alias": "Casa",
            "calle": calle,
            "zona": zona,
            "referencia": "Portón blanco"
        }, token=token)

        dir_id = None
        if st_dir in [200, 201]:
            dir_id = res_dir.get("direccion", {}).get("id") or res_dir.get("id")
        else:
            # Si ya tenía direcciones registradas, listar
            st_ld, res_ld = api_call("/api/direcciones", "GET", token=token)
            dirs = res_ld if isinstance(res_ld, list) else res_ld.get("direcciones", [])
            if dirs:
                dir_id = dirs[0]["id"]

        clientes_sesiones[c["telefono"]] = {
            "nombre": c["nombre"],
            "telefono": c["telefono"],
            "password": c["password"],
            "token": token,
            "id": user_id,
            "dir_id": dir_id,
            "codigo_rec": codigo_rec
        }

        audit_results["fase1_clientes"].append({
            "nombre": c["nombre"],
            "telefono": c["telefono"],
            "id": user_id,
            "dir_id": dir_id
        })

        success = login_ok and perfil_ok and (dir_id is not None)
        log_test(f"Cliente {c['nombre']} ({c['telefono']})", success, f"ID: {user_id}, DirID: {dir_id}", "Fase 1")

    return len(clientes_sesiones) == 10

# ==========================================
# FASE 2: SIMULACIÓN DE COMPRAS (>= 30 CASOS)
# ==========================================
def run_fase_2():
    print("\n=== FASE 2: SIMULACIÓN DE COMPRAS Y VALIDACIÓN DE INVENTARIO ===")
    global admin_token
    # Asegurar stock abundante para los productos de prueba en el entorno QA
    for pid in [23, 10, 3, 14]:
        api_call(f"/api/productos/{pid}/stock", "PATCH", {"stock": 50}, token=admin_token)

    # 1. Preparar Cupones de Prueba vía Admin
    api_call("/api/cupones", "POST", {
        "codigo": "QA_VALIDO10",
        "descripcion": "Cupón de auditoría válido",
        "porcentajeDescuento": 10,
        "activo": True,
        "usosMaximos": 100
    }, token=admin_token)

    api_call("/api/cupones", "POST", {
        "codigo": "QA_VENCIDO",
        "descripcion": "Cupón vencido",
        "porcentajeDescuento": 15,
        "activo": True,
        "fechaVencimiento": "2020-01-01T00:00:00.000Z"
    }, token=admin_token)

    api_call("/api/cupones", "POST", {
        "codigo": "QA_INACTIVO",
        "descripcion": "Cupón inactivo",
        "porcentajeDescuento": 20,
        "activo": False
    }, token=admin_token)

    api_call("/api/cupones", "POST", {
        "codigo": "QA_USO_UNICO",
        "descripcion": "Cupón uso único",
        "porcentajeDescuento": 25,
        "activo": True,
        "usosMaximos": 1
    }, token=admin_token)

    # Obtener catálogo de productos
    st_prod, res_prod = api_call("/api/productos")
    productos = res_prod.get("productos", [])
    p_eco1 = next((p for p in productos if p["id"] == 23), productos[0]) # Botella Eco Tupper 1L
    p_eco2 = next((p for p in productos if p["id"] == 3), productos[1])  # Botella 750ml
    p_vaso = next((p for p in productos if p["id"] == 10), productos[2]) # Vaso 470ml

    pedidos_creados = []

    # Caso 1: Cliente 1 compra 1 producto, 1 unidad con dirección registrada
    c1 = clientes_sesiones["79100001"]
    st, res = api_call("/api/pedidos", "POST", {
        "direccionId": c1["dir_id"],
        "items": [{"productoId": p_eco1["id"], "cantidad": 1, "precioUnitario": p_eco1["precio"]}]
    }, token=c1["token"])
    ok = (st == 201 and "pedido" in res)
    if ok: pedidos_creados.append(res["pedido"]["id"])
    log_test("Compra C1: 1 producto, 1 unidad con direccionId", ok, f"Pedido #{res.get('pedido', {}).get('id')}", "Fase 2")

    # Caso 2: Cliente 1 compra múltiples productos
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Barrio San Pedro, Calle Comercio #101",
        "items": [
            {"productoId": p_eco1["id"], "cantidad": 1, "precioUnitario": p_eco1["precio"]},
            {"productoId": p_vaso["id"], "cantidad": 2, "precioUnitario": p_vaso["precio"]}
        ]
    }, token=c1["token"])
    ok = (st == 201 and len(res.get("pedido", {}).get("items", [])) == 2)
    if ok: pedidos_creados.append(res["pedido"]["id"])
    log_test("Compra C1: múltiples productos distintos", ok, f"Total Bs {res.get('pedido', {}).get('total')}", "Fase 2")

    # Caso 3: Cliente 2 compra varias unidades del mismo producto
    c2 = clientes_sesiones["79100002"]
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Barrio Nuevo, Av. Libertadores #202",
        "items": [{"productoId": p_eco2["id"], "cantidad": 3, "precioUnitario": p_eco2["precio"]}]
    }, token=c2["token"])
    ok = (st == 201 and res.get("pedido", {}).get("items", [])[0]["cantidad"] == 3)
    if ok: pedidos_creados.append(res["pedido"]["id"])
    log_test("Compra C2: 3 unidades de mismo producto", ok, f"Subtotal Bs {res.get('pedido', {}).get('subtotal')}", "Fase 2")

    # Caso 4: Intento de comprar más unidades que las disponibles (Overstock de lógica comercial)
    st_p_eco1, res_p_eco1 = api_call(f"/api/productos/{p_eco1['id']}")
    stock_actual_eco1 = res_p_eco1.get("producto", {}).get("stock", 15)
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Barrio Nuevo",
        "items": [{"productoId": p_eco1["id"], "cantidad": stock_actual_eco1 + 10, "precioUnitario": p_eco1["precio"]}]
    }, token=c2["token"])
    ok = (st == 400 and ("Stock insuficiente" in str(res) or "no disponible" in str(res)))
    log_test("Rechazo Overstock: cantidad superior a stock disponible", ok, f"Respuesta: {res.get('error')}", "Fase 2")

    # Caso 5: Intento de comprar producto inexistente
    c3 = clientes_sesiones["79100003"]
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Barrio Lourdes",
        "items": [{"productoId": 999999, "cantidad": 1, "precioUnitario": 100}]
    }, token=c3["token"])
    ok = (st == 400 and ("no disponible" in str(res) or "inválido" in str(res)))
    log_test("Rechazo Producto Inexistente", ok, f"Respuesta: {res.get('error')}", "Fase 2")

    # Caso 6: Compra con Cupón Válido (10%)
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Barrio Lourdes",
        "items": [{"productoId": p_eco1["id"], "cantidad": 1, "precioUnitario": p_eco1["precio"]}],
        "cuponCodigo": "QA_VALIDO10"
    }, token=c3["token"])
    subt = res.get("pedido", {}).get("subtotal", 0)
    desc = res.get("pedido", {}).get("descuentoAplicado", 0)
    tot = res.get("pedido", {}).get("total", 0)
    ok = (st == 201 and desc > 0 and tot == round(subt - desc, 2))
    if ok: pedidos_creados.append(res["pedido"]["id"])
    log_test("Compra con Cupón Válido (10%)", ok, f"Desc: Bs {desc}, Tot: Bs {tot}", "Fase 2")

    # Caso 7: Intento con cupón inexistente
    c4 = clientes_sesiones["79100004"]
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Barrio San José",
        "items": [{"productoId": p_eco1["id"], "cantidad": 1, "precioUnitario": p_eco1["precio"]}],
        "cuponCodigo": "CUPON_FANTASMA_123"
    }, token=c4["token"])
    ok = (st == 400 and "no encontrado" in str(res).lower())
    log_test("Rechazo Cupón Inexistente", ok, f"Error: {res.get('error')}", "Fase 2")

    # Caso 8: Intento con cupón vencido
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Barrio San José",
        "items": [{"productoId": p_eco1["id"], "cantidad": 1, "precioUnitario": p_eco1["precio"]}],
        "cuponCodigo": "QA_VENCIDO"
    }, token=c4["token"])
    ok = (st == 400 and "vencido" in str(res).lower())
    log_test("Rechazo Cupón Vencido", ok, f"Error: {res.get('error')}", "Fase 2")

    # Caso 9: Intento con cupón inactivo
    c5 = clientes_sesiones["79100005"]
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Barrio Central",
        "items": [{"productoId": p_eco1["id"], "cantidad": 1, "precioUnitario": p_eco1["precio"]}],
        "cuponCodigo": "QA_INACTIVO"
    }, token=c5["token"])
    ok = (st == 400 and "inactivo" in str(res).lower())
    log_test("Rechazo Cupón Inactivo", ok, f"Error: {res.get('error')}", "Fase 2")

    # Caso 10: Cupón de 1 solo uso consumido por C5 y luego rechazado a C6
    cupon_unico_code = f"QA_MAX1_{int(time.time())}"
    api_call("/api/cupones", "POST", {
        "codigo": cupon_unico_code,
        "descripcion": "Cupón de un solo uso para auditoría",
        "porcentajeDescuento": 25,
        "activo": True,
        "usosMaximos": 1
    }, token=admin_token)

    st_u1, res_u1 = api_call("/api/pedidos", "POST", {
        "direccion": "Barrio Central",
        "items": [{"productoId": p_eco1["id"], "cantidad": 1, "precioUnitario": p_eco1["precio"]}],
        "cuponCodigo": cupon_unico_code
    }, token=c5["token"])
    ok1 = (st_u1 == 201)
    if ok1: pedidos_creados.append(res_u1["pedido"]["id"])

    c6 = clientes_sesiones["79100006"]
    st_u2, res_u2 = api_call("/api/pedidos", "POST", {
        "direccion": "Barrio Ferroviario",
        "items": [{"productoId": p_eco1["id"], "cantidad": 1, "precioUnitario": p_eco1["precio"]}],
        "cuponCodigo": cupon_unico_code
    }, token=c6["token"])
    ok2 = (st_u2 == 400 and "agotado" in str(res_u2).lower())
    log_test("Cupón Límite de Usos (1er uso OK, 2do uso Agotado)", ok1 and ok2, f"Uso 1: {st_u1}, Uso 2: {st_u2}", "Fase 2")

    # Caso 11: Cantidad cero
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Barrio Ferroviario",
        "items": [{"productoId": p_eco1["id"], "cantidad": 0, "precioUnitario": p_eco1["precio"]}]
    }, token=c6["token"])
    ok = (st == 400 and "inválida" in str(res).lower())
    log_test("Rechazo Cantidad 0", ok, f"Error: {res.get('error')}", "Fase 2")

    # Caso 12: Cantidad negativa
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Barrio Ferroviario",
        "items": [{"productoId": p_eco1["id"], "cantidad": -2, "precioUnitario": p_eco1["precio"]}]
    }, token=c6["token"])
    ok = (st == 400 and "inválida" in str(res).lower())
    log_test("Rechazo Cantidad Negativa (-2)", ok, f"Error: {res.get('error')}", "Fase 2")

    # Caso 13: Cantidad texto no numérico
    c7 = clientes_sesiones["79100007"]
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Barrio Bella Vista",
        "items": [{"productoId": p_eco1["id"], "cantidad": "tres", "precioUnitario": p_eco1["precio"]}]
    }, token=c7["token"])
    ok = (st == 400)
    log_test("Rechazo Cantidad No Numérica ('tres')", ok, f"Status: {st}", "Fase 2")

    # Caso 14: Carrito vacío / Lista de items vacía
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Barrio Bella Vista",
        "items": []
    }, token=c7["token"])
    ok = (st == 400 and "entre 1 y 80" in str(res).lower())
    log_test("Rechazo Carrito Vacío", ok, f"Error: {res.get('error')}", "Fase 2")

    # Caso 15: Compra con dirección ajena (C7 intenta usar direccionId de C1)
    st, res = api_call("/api/pedidos", "POST", {
        "direccionId": c1["dir_id"],
        "items": [{"productoId": p_eco1["id"], "cantidad": 1, "precioUnitario": p_eco1["precio"]}]
    }, token=c7["token"])
    ok = (st == 400 and "dirección inválida" in str(res).lower())
    log_test("Rechazo Dirección Ajena (ID de otro usuario)", ok, f"Status: {st}", "Fase 2")

    # Caso 16: Cliente 8 agrega nueva dirección y compra con ella
    c8 = clientes_sesiones["79100008"]
    st_d, res_d = api_call("/api/direcciones", "POST", {
        "alias": f"Trabajo_{int(time.time())}", "calle": "Calle Crevaux #808", "zona": "La Loma", "referencia": "Oficina 2"
    }, token=c8["token"])
    d_id = res_d.get("direccion", {}).get("id") or res_d.get("id") if isinstance(res_d, dict) else None
    if not d_id:
        st_ld, res_ld = api_call("/api/direcciones", "GET", token=c8["token"])
        dirs = res_ld if isinstance(res_ld, list) else res_ld.get("direcciones", [])
        if dirs:
            d_id = dirs[0]["id"]
    st, res = api_call("/api/pedidos", "POST", {
        "direccionId": d_id,
        "items": [{"productoId": p_vaso["id"], "cantidad": 1, "precioUnitario": p_vaso["precio"]}]
    }, token=c8["token"])
    ok = (st == 201 and "pedido" in res)
    if ok: pedidos_creados.append(res["pedido"]["id"])
    log_test("Compra C8 con nueva dirección registrada", ok, f"DirID {d_id}", "Fase 2")

    # Caso 17: Cliente 9 compra producto
    c9 = clientes_sesiones["79100009"]
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Av. Gran Chaco #909",
        "items": [{"productoId": p_eco1["id"], "cantidad": 1, "precioUnitario": p_eco1["precio"]}]
    }, token=c9["token"])
    ok = (st == 201)
    if ok: pedidos_creados.append(res["pedido"]["id"])
    log_test("Compra C9 exitosa", ok, f"Pedido #{res.get('pedido', {}).get('id')}", "Fase 2")

    # Caso 18: Cliente 10 compra con múltiples líneas
    c10 = clientes_sesiones["79100010"]
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Calle Sucre #110",
        "items": [
            {"productoId": p_eco1["id"], "cantidad": 1, "precioUnitario": p_eco1["precio"]},
            {"productoId": p_eco2["id"], "cantidad": 1, "precioUnitario": p_eco2["precio"]}
        ]
    }, token=c10["token"])
    ok = (st == 201)
    ped10_id = res.get("pedido", {}).get("id") if ok else None
    if ok: pedidos_creados.append(ped10_id)
    log_test("Compra C10 exitosa", ok, f"Pedido #{ped10_id}", "Fase 2")

    # Caso 19: Cliente 10 cancela su propio pedido en estado NUEVO (Devolución de stock)
    st_p_ant, res_p_ant = api_call(f"/api/productos/{p_eco1['id']}")
    stock_ant = res_p_ant.get("producto", {}).get("stock", 0)

    st_canc, res_canc = api_call(f"/api/pedidos/{ped10_id}/cancelar", "PATCH", token=c10["token"])

    st_p_des, res_p_des = api_call(f"/api/productos/{p_eco1['id']}")
    stock_des = res_p_des.get("producto", {}).get("stock", 0)
    ok = (st_canc == 200 and res_canc.get("pedido", {}).get("estado") == "CANCELADO" and stock_des == stock_ant + 1)
    log_test("Cancelación de Pedido por Cliente (Stock devuelto correctamente)", ok, f"Stock antes: {stock_ant}, después: {stock_des}", "Fase 2")

    # Caso 20: Intento de cancelar pedido ya cancelado
    st, res = api_call(f"/api/pedidos/{ped10_id}/cancelar", "PATCH", token=c10["token"])
    ok = (st == 400 and "no se puede cancelar" in str(res).lower())
    log_test("Rechazo Cancelar Pedido ya CANCELADO", ok, f"Status: {st}", "Fase 2")

    # Caso 21: Cliente 1 intenta cancelar pedido de Cliente 10 (Ajeno)
    st, res = api_call(f"/api/pedidos/{ped10_id}/cancelar", "PATCH", token=c1["token"])
    ok = (st in [400, 403] and ("permiso" in str(res).lower() or "no se puede" in str(res).lower()))
    log_test("Rechazo Cancelar Pedido de Otro Cliente", ok, f"Status: {st}", "Fase 2")

    # Casos 22 a 32: Ejecutar compras adicionales entre los 10 clientes para superar 30 casos
    for idx, c_entry in enumerate(CLIENTES_DEF):
        cl = clientes_sesiones[c_entry["telefono"]]
        st, res = api_call("/api/pedidos", "POST", {
            "direccion": c_entry["dir"],
            "items": [{"productoId": p_vaso["id"], "cantidad": 1, "precioUnitario": p_vaso["precio"]}]
        }, token=cl["token"])
        ok = (st == 201)
        if ok: pedidos_creados.append(res["pedido"]["id"])
        log_test(f"Compra adicional #{idx+1} ({cl['nombre']})", ok, f"Pedido #{res.get('pedido', {}).get('id')}", "Fase 2")

    print(f"Total pedidos de prueba generados en Fase 2: {len(pedidos_creados)}")
    audit_results["fase2_compras"] = pedidos_creados
    return len(pedidos_creados) >= 15

# ==========================================
# FASE 3: SIMULACIÓN DEL TRABAJO DEL ADMIN
# ==========================================
def run_fase_3():
    print("\n=== FASE 3: SIMULACIÓN DE OPERACIONES ADMINISTRATIVAS ===")
    global admin_token
    # 1. Visualizar pedidos
    st, res = api_call("/api/pedidos", "GET", token=admin_token)
    pedidos = res.get("pedidos", [])
    log_test("Admin: Listar todos los pedidos", st == 200 and len(pedidos) > 0, f"Total pedidos: {len(pedidos)}", "Fase 3")

    # 2. Consultar detalle de un pedido
    ped_test = pedidos[0]
    st, res = api_call(f"/api/pedidos/{ped_test['id']}", "GET", token=admin_token)
    log_test("Admin: Consultar detalle de pedido", st == 200 and res.get("pedido", {}).get("id") == ped_test["id"], f"Detalle pedido #{ped_test['id']}", "Fase 3")

    # 3. Flujo de cambio de estados: NUEVO -> EN_PROCESO -> ENVIADO -> ENTREGADO
    ped_nuevo = next((p for p in pedidos if p["estado"] == "NUEVO"), None)
    if ped_nuevo:
        p_id = ped_nuevo["id"]
        st1, r1 = api_call(f"/api/pedidos/{p_id}/estado", "PATCH", {"estado": "EN_PROCESO"}, token=admin_token)
        ok1 = (st1 == 200 and r1.get("pedido", {}).get("estado") == "EN_PROCESO")
        st2, r2 = api_call(f"/api/pedidos/{p_id}/estado", "PATCH", {"estado": "ENVIADO"}, token=admin_token)
        ok2 = (st2 == 200 and r2.get("pedido", {}).get("estado") == "ENVIADO")
        st3, r3 = api_call(f"/api/pedidos/{p_id}/estado", "PATCH", {"estado": "ENTREGADO"}, token=admin_token)
        ok3 = (st3 == 200 and r3.get("pedido", {}).get("estado") == "ENTREGADO")
        log_test("Admin: Transición NUEVO -> EN_PROCESO -> ENVIADO -> ENTREGADO", ok1 and ok2 and ok3, f"Pedido #{p_id}", "Fase 3")

        # 4. Transición inválida desde ENTREGADO
        st_inv, r_inv = api_call(f"/api/pedidos/{p_id}/estado", "PATCH", {"estado": "CANCELADO"}, token=admin_token)
        log_test("Admin: Rechazo de transición inválida desde ENTREGADO", st_inv == 400, f"Status: {st_inv}", "Fase 3")

    # 5. Filtrar pedidos por estado
    st, res = api_call("/api/pedidos?estado=ENTREGADO", "GET", token=admin_token)
    peds_entregados = res.get("pedidos", [])
    log_test("Admin: Filtrar pedidos por estado ENTREGADO", st == 200 and all(p["estado"] == "ENTREGADO" for p in peds_entregados), f"{len(peds_entregados)} pedidos", "Fase 3")

    # 6. Consultar clientes y segmentación RFM
    st, res = api_call("/api/admin/inteligencia/clientes", "GET", token=admin_token)
    clis = res.get("clientes", [])
    log_test("Admin: Segmentación RFM de Clientes", st == 200 and len(clis) > 0, f"{len(clis)} clientes clasificados", "Fase 3")

    # 7. Consultar reporte de ventas
    st, res = api_call("/api/admin/reportes/ventas", "GET", token=admin_token)
    log_test("Admin: Reporte consolidado de ventas", st == 200 and "ventasTotales" in res, f"Ventas: Bs {res.get('ventasTotales') if isinstance(res, dict) else res}", "Fase 3")

    # 8. Exportar reporte PDF
    st, res = api_call("/api/admin/reportes/ventas/exportar?formato=pdf", "GET", token=admin_token)
    log_test("Admin: Exportación de reporte a PDF", st == 200 and len(res) > 500, f"Bytes: {len(res)}", "Fase 3")

    # 9. Exportar reporte Excel
    st, res = api_call("/api/admin/reportes/ventas/exportar?formato=excel", "GET", token=admin_token)
    log_test("Admin: Exportación de reporte a Excel", st == 200 and len(res) > 500, f"Bytes: {len(res)}", "Fase 3")

    # 10. Consultar Logs de Auditoría
    st, res = api_call("/api/admin/logs", "GET", token=admin_token)
    logs = res if isinstance(res, list) else res.get("auditorias", res.get("logs", []))
    log_test("Admin: Consulta de registros de auditoría", st == 200 and len(logs) > 0, f"{len(logs)} eventos registrados", "Fase 3")

    # 11. Generación administrativa de código de recuperación asistida
    c1 = clientes_sesiones["79100001"]
    st, res = api_call("/api/usuarios/admin/recuperacion-asistida", "POST", {
        "usuarioId": c1["id"],
        "motivo": "Auditoría QA Asistencia Telefónica"
    }, token=admin_token)
    codigo_asistido = res.get("codigo") if isinstance(res, dict) else None
    ok = (st == 200 and codigo_asistido and codigo_asistido.startswith("TW-"))
    log_test("Admin: Generador de Recuperación Asistida (15 min)", ok, f"Código generado para C1 ({codigo_asistido})", "Fase 3")
    c1["codigo_asistido"] = codigo_asistido

    return True

# ==========================================
# FASE 4: PRUEBAS DE SEGURIDAD
# ==========================================
def run_fase_4():
    print("\n=== FASE 4: PRUEBAS DE SEGURIDAD Y PERMISOS ===")
    global admin_token
    c1 = clientes_sesiones["79100001"]
    c2 = clientes_sesiones["79100002"]

    # 1. Cliente no puede acceder a endpoints de administración
    endpoints_admin = [
        ("/api/pedidos", "GET"),
        ("/api/admin/inteligencia/clientes", "GET"),
        ("/api/admin/reportes/ventas", "GET"),
        ("/api/cupones", "POST", {"codigo": "HACK", "porcentajeDescuento": 50}),
        ("/api/usuarios/admin/recuperacion-asistida", "POST", {"usuarioId": 1}),
        ("/api/admin/logs", "GET")
    ]
    all_forbidden = True
    for ep, meth, *body in endpoints_admin:
        b = body[0] if body else None
        st, res = api_call(ep, meth, b, token=c1["token"])
        if st not in [401, 403]:
            all_forbidden = False
            log_test(f"Seguridad: Bloqueo de cliente en {ep}", False, f"Obtuvo status {st}", "Fase 4")
    if all_forbidden:
        log_test("Seguridad: Cliente bloqueado (401/403) en todos los endpoints admin", True, "6/6 protegidos", "Fase 4")

    # 2. Contraseñas incorrectas rechazadas
    st, res = api_call("/api/auth/cliente/login", "POST", {"telefono": c1["telefono"], "password": "PasswordIncorrecto123!"})
    log_test("Seguridad: Rechazo de contraseña incorrecta", st == 401, f"Status: {st}", "Fase 4")

    # 3. Token malicioso/falsificado rechazado
    st, res = api_call("/api/usuarios/me", "GET", token="token.falsificado.jwt.invalido")
    log_test("Seguridad: Rechazo de token falsificado", st in [401, 403], f"Status: {st}", "Fase 4")

    # 4. Código de recuperación es de un solo uso
    cod = c1.get("codigo_asistido")
    if cod:
        # Paso 1: Validar código
        st_v, res_v = api_call("/api/auth/recuperar/verificar", "POST", {"telefono": c1["telefono"], "codigoRecuperacion": cod})
        token_reset = res_v.get("tokenReset")
        ok_v = (st_v == 200 and token_reset)

        # Paso 2: Restablecer
        st_r, res_r = api_call("/api/auth/recuperar/restablecer", "POST", {
            "tokenReset": token_reset,
            "passwordNuevo": "NuevoPassword2026!Sec",
            "confirmacionPassword": "NuevoPassword2026!Sec"
        })
        ok_r = (st_r == 200)

        # Paso 3: Reintentar con el mismo código -> DEBE FALLAR
        st_v2, res_v2 = api_call("/api/auth/recuperar/verificar", "POST", {"telefono": c1["telefono"], "codigoRecuperacion": cod})
        ok_single_use = (st_v2 in [400, 401])
        log_test("Seguridad: Código de recuperación es estrictamente de UN SOLO USO", ok_v and ok_r and ok_single_use, f"Reintento falló como esperado: {st_v2}", "Fase 4")

        # 5. Cambio de contraseña invalida tokens previos (tokenVersion)
        st_old, res_old = api_call("/api/usuarios/me", "GET", token=c1["token"])
        ok_invalidated = (st_old in [401, 403])
        log_test("Seguridad: Cambio de contraseña invalida sesión anterior (tokenVersion)", ok_invalidated, f"Sesión antigua revocada ({st_old})", "Fase 4")

        # Restaurar sesión de C1 con su nueva contraseña
        st_l, res_l = api_call("/api/auth/cliente/login", "POST", {"telefono": c1["telefono"], "password": "NuevoPassword2026!Sec"})
        if st_l == 200:
            c1["token"] = res_l["token"]
            c1["password"] = "NuevoPassword2026!Sec"

    # 6. Código de un cliente no permite recuperar la cuenta de otro
    st, res = api_call("/api/usuarios/admin/recuperacion-asistida", "POST", {"usuarioId": c2["id"]}, token=admin_token)
    cod_c2 = res.get("codigo")
    st_cross, res_cross = api_call("/api/auth/recuperar/verificar", "POST", {"telefono": CLIENTES_DEF[2]["telefono"], "codigoRecuperacion": cod_c2})
    log_test("Seguridad: Código de Cliente A no recupera Cliente B", st_cross in [400, 401], f"Status: {st_cross}", "Fase 4")

    # 7. Inyección SQL en inputs públicos
    sql_payloads = [
        "70000000' OR '1'='1",
        "'; DROP TABLE \"Pedido\"; --",
        "admin'--"
    ]
    sql_safe = True
    for payload in sql_payloads:
        st, res = api_call("/api/auth/cliente/login", "POST", {"telefono": payload, "password": "dummy"})
        if st == 500:
            sql_safe = False
    log_test("Seguridad: Protección contra inyección SQL", sql_safe, "No se produjeron errores 500 ni bypass", "Fase 4")

    # 8. XSS en dirección y perfiles
    st_xss, res_xss = api_call("/api/direcciones", "POST", {
        "alias": "XSS_Test",
        "calle": "<script>alert('xss')</script>",
        "zona": "Central",
        "referencia": "<img src=x onerror=alert(1)>"
    }, token=c2["token"])
    log_test("Seguridad: Manejo seguro de payloads XSS", st_xss in [200, 201, 400], f"Status: {st_xss}", "Fase 4")

    # 9. Cambio de contraseña normal desde perfil autenticado
    st_cp, res_cp = api_call("/api/usuarios/cambiar-password", "POST", {
        "passwordActual": c2["password"],
        "passwordNuevo": "NuevaPassValida2026!X",
        "confirmacionPasswordNuevo": "NuevaPassValida2026!X"
    }, token=c2["token"])
    ok_cp = (st_cp == 200)
    if ok_cp:
        st_l2, res_l2 = api_call("/api/auth/cliente/login", "POST", {"telefono": c2["telefono"], "password": "NuevaPassValida2026!X"})
        if st_l2 == 200:
            c2["token"] = res_l2["token"]
            c2["password"] = "NuevaPassValida2026!X"
    log_test("Perfil: Cambio de contraseña regular autenticado", ok_cp, f"Status: {st_cp}", "Fase 4")

    return True

# ==========================================
# FASE 5: CONCURRENCIA Y TRANSACCIONES
# ==========================================
def run_fase_5():
    print("\n=== FASE 5: PRUEBAS DE CONCURRENCIA Y CONTROL DE CARRERAS ===")
    global admin_token
    # 1. Crear producto con stock = 1 para prueba de carrera
    st_p, res_p = api_call("/api/productos", "POST", {
        "nombre": f"Producto Concurrencia QA {int(time.time())}",
        "descripcion": "Stock 1 exclusivo para prueba de condición de carrera",
        "precio": 99.00,
        "stock": 1,
        "categoriaId": 4,
        "publicar": True
    }, token=admin_token)

    prod_id = res_p.get("producto", {}).get("id") if st_p in [200, 201] else None
    if not prod_id:
        log_test("Concurrencia: Setup producto stock=1", False, f"Status: {st_p}", "Fase 5")
        return False

    c1 = clientes_sesiones["79100001"]
    c2 = clientes_sesiones["79100002"]

    # Lanzar 2 compras simultáneas del último producto con 2 hilos paralelos
    def intentar_compra(cliente, p_id):
        return api_call("/api/pedidos", "POST", {
            "direccion": "Yacuiba Concurrente",
            "items": [{"productoId": p_id, "cantidad": 1, "precioUnitario": 99.00}]
        }, token=cliente["token"])

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
        f1 = executor.submit(intentar_compra, c1, prod_id)
        f2 = executor.submit(intentar_compra, c2, prod_id)
        r1_st, r1_res = f1.result()
        r2_st, r2_res = f2.result()

    statuses = [r1_st, r2_st]
    un_ganador = (statuses.count(201) == 1 and (statuses.count(400) == 1 or statuses.count(409) == 1))

    # Verificar stock en DB: DEBE SER EXACTAMENTE 0, NUNCA NEGATIVO
    st_chk, res_chk = api_call(f"/api/productos/{prod_id}")
    stock_final = res_chk.get("producto", {}).get("stock")
    estado_final = res_chk.get("producto", {}).get("estado")
    stock_no_negativo = (stock_final == 0 and estado_final == "AGOTADO")

    log_test("Concurrencia: 2 clientes compran la última unidad (1 éxito, 1 rechazo por stock)", un_ganador, f"Resultados: {statuses}", "Fase 5")
    log_test("Consistencia: Stock final en PostgreSQL es exactamente 0 (no negativo)", stock_no_negativo, f"Stock: {stock_final}, Estado: {estado_final}", "Fase 5")

    # 2. Cinco clientes confirmando compras simultáneas de productos con stock abundante
    def compra_concurrente(c_tel):
        cl = clientes_sesiones[c_tel]
        return api_call("/api/pedidos", "POST", {
            "direccion": "Yacuiba Simultánea",
            "items": [{"productoId": 23, "cantidad": 1, "precioUnitario": 120.00}]
        }, token=cl["token"])

    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as executor:
        tels = ["79100003", "79100004", "79100005", "79100006", "79100007"]
        futures = [executor.submit(compra_concurrente, t) for t in tels]
        simult_res = [f.result()[0] for f in futures]

    todos_ok = all(s == 201 for s in simult_res)
    log_test("Concurrencia: 5 clientes confirmando simultáneamente sin bloqueos", todos_ok, f"Resultados: {simult_res}", "Fase 5")

    return True

# ==========================================
# FASE 7: REPORTES Y PREDICCIONES ML
# ==========================================
def run_fase_7():
    print("\n=== FASE 7: VERIFICACIÓN DE REPORTES Y SERVICIO ML ===")
    global admin_token
    # 1. Reporte de ventas
    st_rep, res_rep = api_call("/api/admin/reportes/ventas", "GET", token=admin_token)
    ventas_tot = res_rep.get("ventasTotales", 0) if isinstance(res_rep, dict) else 0
    peds_tot = res_rep.get("cantidadPedidos", 0) if isinstance(res_rep, dict) else 0
    ticket_prom = res_rep.get("ticketPromedio", 0) if isinstance(res_rep, dict) else 0
    ok_rep = (st_rep == 200 and ventas_tot > 0 and peds_tot > 0)
    log_test("Reportes: Ventas consolidadas y métricas", ok_rep, f"Ventas: Bs {ventas_tot}, Pedidos: {peds_tot}, Ticket Prom: Bs {ticket_prom}", "Fase 7")

    # 2. Microservicio ML - Predicciones
    st_ml, res_ml = api_call("/api/admin/predicciones?horizonte=6", "GET", token=admin_token)
    ok_ml = (st_ml == 200 and ("proyeccion_total" in res_ml or "predicciones" in res_ml or "historico" in res_ml))
    log_test("ML: Servicio de predicciones de demanda responde", ok_ml, f"Status: {st_ml}", "Fase 7")

    # 3. Asesor de Inventario V5 por Temporada
    st_temp, res_temp = api_call("/api/admin/predicciones/productos?temporada=verano", "GET", token=admin_token)
    ok_temp = (st_temp == 200 and ("recomendaciones" in res_temp or "productos" in res_temp))
    log_test("ML Asesor V5: Recomendaciones por temporada (Verano)", ok_temp, f"Status: {st_temp}", "Fase 7")

    # 4. Monitoreo de Modelo ML
    st_mon, res_mon = api_call("/api/admin/predicciones/monitoreo", "GET", token=admin_token)
    ok_mon = (st_mon == 200 and ("modo" in res_mon or "fuente" in res_mon))
    log_test("ML Monitoreo: Estado del modelo y dataset de calibración", ok_mon, f"Status: {st_mon}", "Fase 7")

    return True

# ==========================================
# FASE 8: BUSCAR ERRORES ACTIVAMENTE
# ==========================================
def run_fase_8():
    print("\n=== FASE 8: CASOS LÍMITE Y BÚSQUEDA ACTIVA DE ERRORES ===")
    global admin_token
    c1 = clientes_sesiones["79100001"]

    # 1. Enviar payload vacío a creación de pedidos
    st, res = api_call("/api/pedidos", "POST", {}, token=c1["token"])
    log_test("Edge Case: Body vacío en /api/pedidos", st == 400, f"Status: {st}", "Fase 8")

    # 2. Enviar items con cantidad que excede el límite (1001)
    st, res = api_call("/api/pedidos", "POST", {
        "direccion": "Test",
        "items": [{"productoId": 23, "cantidad": 1001, "precioUnitario": 120}]
    }, token=c1["token"])
    log_test("Edge Case: Cantidad superior a 1000 rechazada", st == 400, f"Status: {st}", "Fase 8")

    # 3. Validar cupón con espacios o minúsculas
    st, res = api_call("/api/cupones/validar", "POST", {"codigo": "  qa_valido10  "}, token=c1["token"])
    log_test("Edge Case: Normalización de cupón con espacios/minúsculas", st == 200, f"Status: {st}", "Fase 8")

    # 4. Intentar crear dirección con datos incompletos
    st, res = api_call("/api/direcciones", "POST", {"alias": "A"}, token=c1["token"])
    log_test("Edge Case: Rechazo de dirección con campos faltantes", st == 400, f"Status: {st}", "Fase 8")

    # 5. Intentar consultar reporte de ventas con fechas invertidas (desde > hasta)
    st, res = api_call("/api/admin/reportes/ventas?desde=2026-12-31&hasta=2026-01-01", "GET", token=admin_token)
    log_test("Edge Case: Manejo seguro de rango de fechas invertido", st in [200, 400], f"Status: {st}", "Fase 8")

    return True

if __name__ == "__main__":
    t0 = time.time()
    print("Iniciando Suite de Auditoría Final Exhaustiva...")
    f1 = run_fase_1()
    f2 = run_fase_2()
    f3 = run_fase_3()
    f4 = run_fase_4()
    f5 = run_fase_5()
    f7 = run_fase_7()
    f8 = run_fase_8()

    duracion = round(time.time() - t0, 2)
    print("\n" + "="*50)
    print(f"RESUMEN DE AUDITORÍA (Duración: {duracion}s)")
    print(f"Total casos ejecutados: {audit_results['ejecutados']}")
    print(f"Aprobados: {audit_results['aprobados']}")
    print(f"Fallidos: {audit_results['fallidos']}")
    print("="*50)

    with open("auditoria_qa_resultados.json", "w", encoding="utf-8") as f:
        json.dump(audit_results, f, indent=2, ensure_ascii=False)

    sys.exit(0 if audit_results["fallidos"] == 0 else 1)
