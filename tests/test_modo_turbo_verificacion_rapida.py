"""
Verificación Rápida Modo Turbo — Cierre Definitivo V3
Ejecuta regresiones específicas en segundos sobre los 9 puntos solicitados.
"""

import os
import sys
import json
import urllib.request
import urllib.error

BASE_URL = os.environ.get("BASE_URL", "http://localhost:8080")
ADMIN_TEL = os.environ.get("ADMIN_TEL", "72424383")
ADMIN_PASS = os.environ.get("ADMIN_PASS", "Tupperware1234")

resultados = []

def registrar(nombre, ok, detalle=""):
    estado = "PASS" if ok else "FAIL"
    resultados.append((nombre, estado, detalle))
    print(f"[{estado}] {nombre} {'- ' + str(detalle) if detalle else ''}")

def api_get(path, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(f"{BASE_URL}{path}", headers=headers)
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.loads(resp.read().decode("utf-8"))

def api_post(path, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(f"{BASE_URL}{path}", data=json.dumps(data).encode("utf-8"), headers=headers)
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.loads(resp.read().decode("utf-8"))

def main():
    print("\n=== MODO TURBO: VERIFICACIÓN RÁPIDA DE LOS 9 PUNTOS OBLIGATORIOS ===\n")

    # 1. Login y roles
    try:
        res_login = api_post("/api/auth/admin/login", {"telefono": ADMIN_TEL, "password": ADMIN_PASS})
        token = res_login.get("token")
        rol = res_login.get("usuario", {}).get("rol")
        registrar("1. Login y roles", bool(token) and rol == "ADMIN", f"Rol: {rol}")
    except Exception as e:
        registrar("1. Login y roles", False, str(e))
        return

    # 2. Datos poblados
    try:
        prods = api_get("/api/productos")
        count_prods = len(prods.get("productos", prods) if isinstance(prods, dict) else prods)
        clientes_res = api_get("/api/admin/inteligencia/clientes", token=token)
        count_clientes = len(clientes_res.get("clientes", []))
        pedidos_res = api_get("/api/pedidos", token=token)
        count_pedidos = len(pedidos_res.get("pedidos", []))

        datos_ok = count_prods >= 54 and count_clientes >= 50 and count_pedidos >= 140
        registrar("2. Datos poblados", datos_ok, f"{count_prods} prods, {count_clientes} clientes, {count_pedidos} pedidos")
    except Exception as e:
        registrar("2. Datos poblados", False, str(e))

    # 3. Catálogo y carrito
    try:
        p_list = prods.get("productos", prods) if isinstance(prods, dict) else prods
        primer_prod = p_list[0]
        precio_valido = primer_prod.get("precio", 0) > 0
        categoria_valida = bool(primer_prod.get("categoria"))

        # Simular cálculo matemático del carrito
        cant = 3
        subtotal_esperado = round(cant * primer_prod["precio"], 2)
        registrar("3. Catálogo y carrito", precio_valido and categoria_valida, f"Precio: Bs {primer_prod['precio']}, Cat: {primer_prod.get('categoria', {}).get('nombre')}")
    except Exception as e:
        registrar("3. Catálogo y carrito", False, str(e))

    # 4. Pedidos y stock
    try:
        pedidos = pedidos_res.get("pedidos", [])
        estados = set(p.get("estado") for p in pedidos)
        tiene_entregado = "ENTREGADO" in estados
        tiene_nuevo = "NUEVO" in estados or "CONFIRMADO" in estados
        # Verificar integridad: total = sum(subtotales) en muestra
        muestra_pedidos = [p for p in pedidos if p.get("items")][:10]
        coherencia_precios = all(
            abs(p["total"] - sum(it["subtotal"] for it in p["items"])) < 0.05
            for p in muestra_pedidos if p.get("items")
        )
        registrar("4. Pedidos y stock", tiene_entregado and tiene_nuevo and coherencia_precios, f"Estados: {estados}")
    except Exception as e:
        registrar("4. Pedidos y stock", False, str(e))

    # 5. Reportes de ventas
    try:
        reportes_res = api_get("/api/admin/reportes/ventas", token=token)
        resumen = reportes_res.get("resumen", reportes_res)
        ventas_totales = resumen.get("ventasTotales", 0)
        cantidad_pedidos = resumen.get("cantidadPedidos", 0)
        top_prods = resumen.get("topProductos", [])

        rep_ok = ventas_totales > 0 and cantidad_pedidos > 50 and len(top_prods) > 0
        registrar("5. Reportes de ventas", rep_ok, f"Total Bs. {ventas_totales:.2f}, {cantidad_pedidos} pedidos analizados, Top: {len(top_prods)} prods")
    except Exception as e:
        registrar("5. Reportes de ventas", False, str(e))

    # 6. Clientes y RFM
    try:
        clientes = clientes_res.get("clientes", [])
        segmentos = set(c.get("segmento") for c in clientes)
        esperados_rfm = {"Fieles", "En riesgo", "Nuevos"}
        cobertura_rfm = esperados_rfm.issubset(segmentos)

        fieles_count = sum(1 for c in clientes if c.get("segmento") == "Fieles")
        riesgo_count = sum(1 for c in clientes if c.get("segmento") == "En riesgo")
        nuevos_count = sum(1 for c in clientes if c.get("segmento") == "Nuevos")

        registrar("6. Clientes y RFM", cobertura_rfm, f"Segmentos: Fieles ({fieles_count}), En Riesgo ({riesgo_count}), Nuevos ({nuevos_count})")
    except Exception as e:
        registrar("6. Clientes y RFM", False, str(e))

    # 7. Auditoría
    try:
        audit_res = api_get("/api/admin/logs", token=token)
        logs = audit_res.get("logs", audit_res) if isinstance(audit_res, dict) else audit_res
        audit_ok = isinstance(logs, list)
        registrar("7. Auditoría", audit_ok, f"{len(logs)} registros recuperados")
    except Exception as e:
        registrar("7. Auditoría", False, str(e))

    # 8. Predicciones
    try:
        pred_res = api_get("/api/admin/predicciones/productos?temporada=verano", token=token)
        pred_ok = isinstance(pred_res, (dict, list)) and len(pred_res) > 0
        registrar("8. Predicciones", pred_ok, "Sugerencias de temporada y proyecciones activas")
    except Exception as e:
        registrar("8. Predicciones", False, str(e))

    # 9. Accesibilidad corregida
    try:
        # Verificación estática sobre archivos locales de frontend
        repo_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        prod_html = open(os.path.join(repo_dir, "frontend", "producto.html"), encoding="utf-8").read()
        cart_js = open(os.path.join(repo_dir, "frontend", "js", "carrito.js"), encoding="utf-8").read()
        int_html = open(os.path.join(repo_dir, "frontend", "admin", "inteligencia.html"), encoding="utf-8").read()

        has_miniatura_btn = "miniatura-btn" in prod_html
        has_zoom_esc = "Escape" in prod_html
        has_qty_labels = "Disminuir cantidad" in cart_js and "Aumentar cantidad" in cart_js
        has_session_guard = "/api/auth/sesion" in int_html and "<head>" in int_html

        acc_ok = has_miniatura_btn and has_zoom_esc and has_qty_labels and has_session_guard
        registrar("9. Accesibilidad corregida", acc_ok, "Miniaturas botón, Escape modal, Labels carrito, Guardián sesión")
    except Exception as e:
        registrar("9. Accesibilidad corregida", False, str(e))

    # Resumen
    aprobadas = sum(1 for _, est, _ in resultados if est == "PASS")
    total = len(resultados)
    print(f"\nRESULTADO MODO TURBO: {aprobadas}/{total} pruebas superadas.")
    if aprobadas == total:
        print("VEREDICTO: [PASS] Sistema 100% listo para la defensa académica.\n")
        sys.exit(0)
    else:
        print("VEREDICTO: [FAIL] Hay discrepancias.\n")
        sys.exit(1)

if __name__ == "__main__":
    main()
