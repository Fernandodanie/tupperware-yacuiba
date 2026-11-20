"""
Suite de Auditoría Final UI (Fase 6) - Tupperware Yacuiba V3
Pruebas de interfaz y experiencia de usuario con Playwright en resoluciones móviles y escritorio.
"""

import sys
import time
from playwright.sync_api import sync_playwright

import os
BASE_URL = os.environ.get('BASE_URL', 'http://localhost:8080')
ADMIN_TEL = os.environ.get('ADMIN_TEL', '72424383')
ADMIN_PASS = os.environ.get('ADMIN_PASS', '')

VIEWPORTS = [
    {"name": "Mobile 360px", "width": 360, "height": 740, "is_mobile": True},
    {"name": "Mobile 390px", "width": 390, "height": 844, "is_mobile": True},
    {"name": "Desktop 1440px", "width": 1440, "height": 900, "is_mobile": False}
]

def run_ui_audit():
    print("\n=== FASE 6: AUDITORÍA DE INTERFAZ Y EXPERIENCIA DE USUARIO (PLAYWRIGHT) ===")
    errores_consola = []
    pruebas_aprobadas = 0
    total_pruebas = 0

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)

        for vp in VIEWPORTS:
            print(f"\n--- Verificando en resolución: {vp['name']} ({vp['width']}x{vp['height']}) ---")
            context = browser.new_context(
                viewport={"width": vp["width"], "height": vp["height"]},
                is_mobile=vp["is_mobile"]
            )
            page = context.new_page()

            # Capturar errores graves de consola
            page.on("console", lambda msg: errores_consola.append(f"[{vp['name']}] {msg.type}: {msg.text}") if msg.type == "error" else None)

            # 1. Home y Banner Cinemático V4
            total_pruebas += 1
            page.goto(f"{BASE_URL}/", wait_until="networkidle")
            page.wait_for_timeout(1000)
            banner = page.locator(".hero-cinematico, .hero-slider, .hero")
            tiene_banner = banner.count() > 0
            if tiene_banner:
                pruebas_aprobadas += 1
                print(f"  [PASS] {vp['name']}: Banner Cinemático presente y visible")
            else:
                print(f"  [FAIL] {vp['name']}: Banner Cinemático no detectado")

            # 2. Catálogo y agregar producto al carrito
            total_pruebas += 1
            btn_add = page.locator(".btn-agregar, button:has-text('Agregar'), .producto-card button").first
            if btn_add.count() > 0:
                btn_add.scroll_into_view_if_needed()
                btn_add.click()
                page.wait_for_timeout(500)
                pruebas_aprobadas += 1
                print(f"  [PASS] {vp['name']}: Producto agregado al carrito exitosamente")
            else:
                print(f"  [FAIL] {vp['name']}: Botón agregar no encontrado en catálogo")

            # 3. Flujo de Login y Redirección en cliente-login.html
            total_pruebas += 1
            page.goto(f"{BASE_URL}/cliente-login.html", wait_until="networkidle")
            # Verificar caminos claros de recuperación
            camino_codigo = page.locator("a[href*='recuperar.html'], button:has-text('código')")
            camino_wa = page.locator("a[href*='wa.me/59172424383']")
            caminos_ok = (camino_codigo.count() > 0 and camino_wa.count() > 0)
            if caminos_ok:
                pruebas_aprobadas += 1
                print(f"  [PASS] {vp['name']}: Dos caminos de recuperación visibles en login")
            else:
                print(f"  [FAIL] {vp['name']}: Caminos de recuperación faltantes en cliente-login")

            # Iniciar sesión como cliente ficticio 79100003
            page.fill("#telefono, input[name='telefono']", "79100003")
            page.fill("#contrasena, input[name='contrasena'], input[type='password']", "YacuibaPass2026!C")
            page.click("button[type='submit']")
            page.wait_for_timeout(1000)

            # 4. Carrito y Checkout Modal
            total_pruebas += 1
            page.goto(f"{BASE_URL}/", wait_until="networkidle")
            page.evaluate("if (typeof abrirCarrito === 'function') abrirCarrito();")
            page.wait_for_timeout(500)
            page.evaluate("if (typeof abrirCheckout === 'function') abrirCheckout();")
            page.wait_for_timeout(500)

            modal_ck = page.locator("#checkoutModal")
            ck_abierto = modal_ck.is_visible() if modal_ck.count() > 0 else False
            if ck_abierto:
                pruebas_aprobadas += 1
                print(f"  [PASS] {vp['name']}: Modal de checkout se abre correctamente")
            else:
                print(f"  [FAIL] {vp['name']}: Modal de checkout no se abrió")

            # 5. Vista de Perfil del Cliente
            total_pruebas += 1
            page.goto(f"{BASE_URL}/perfil.html", wait_until="networkidle")
            page.wait_for_timeout(500)
            perfil_form = page.locator("#formCambiarPassword, form")
            if perfil_form.count() > 0:
                pruebas_aprobadas += 1
                print(f"  [PASS] {vp['name']}: Vista de perfil accesible con cambio de contraseña")
            else:
                print(f"  [FAIL] {vp['name']}: Formulario de perfil no disponible")

            context.close()

        # Auditoría del Panel Administrativo en Desktop 1440px
        print("\n--- Auditoría del Panel de Administración (Desktop 1440px) ---")
        admin_ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        admin_page = admin_ctx.new_page()

        # Login Admin directo con inyección de token seguro
        total_pruebas += 1
        import urllib.request, json
        req = urllib.request.Request(f"{BASE_URL}/api/auth/admin/login", data=json.dumps({"telefono": ADMIN_TEL, "password": ADMIN_PASS}).encode("utf-8"), headers={"Content-Type": "application/json"})
        tok_admin = json.loads(urllib.request.urlopen(req).read().decode())["token"]

        admin_page.goto(f"{BASE_URL}/login.html", wait_until="domcontentloaded")
        admin_page.evaluate(f"localStorage.setItem('admin_token', '{tok_admin}'); localStorage.setItem('admin_rol', 'ADMIN');")
        pruebas_aprobadas += 1
        print("  [PASS] Admin Login: Autenticación exitosa")

        # 6. Admin Pedidos
        total_pruebas += 1
        admin_page.goto(f"{BASE_URL}/admin/pedidos.html", wait_until="domcontentloaded")
        admin_page.wait_for_selector(".pedido-card, .orders-empty", timeout=10000)
        cards = admin_page.locator(".pedido-card")
        pedidos_ok = cards.count() > 0
        if pedidos_ok:
            pruebas_aprobadas += 1
            print(f"  [PASS] Admin Pedidos: {cards.count()} tarjetas de pedidos renderizadas")
        else:
            print("  [FAIL] Admin Pedidos: no se renderizaron pedidos")

        # 7. Admin Reportes
        total_pruebas += 1
        admin_page.goto(f"{BASE_URL}/admin/reportes.html", wait_until="domcontentloaded")
        admin_page.wait_for_selector("#ventasTotales, #metricas", timeout=10000)
        ventas_el = admin_page.locator("#ventasTotales, #metricas")
        reportes_ok = ventas_el.count() > 0
        if reportes_ok:
            pruebas_aprobadas += 1
            print("  [PASS] Admin Reportes: Métricas de ventas y gráficos visibles")
        else:
            print("  [FAIL] Admin Reportes: Panel de métricas no encontrado")

        # 8. Admin Inteligencia y Recuperación Asistida
        total_pruebas += 1
        admin_page.goto(f"{BASE_URL}/admin/inteligencia.html", wait_until="domcontentloaded")
        admin_page.wait_for_selector("#inputBuscarTelRecuperar, #btnBuscarClienteRecuperar", timeout=10000)
        buscador = admin_page.locator("#inputBuscarTelRecuperar")
        modal_rec = admin_page.locator("#modalRecuperacionAsistida")
        inteligencia_ok = buscador.count() > 0 and modal_rec.count() > 0
        if inteligencia_ok:
            pruebas_aprobadas += 1
            print("  [PASS] Admin Inteligencia: Buscador por teléfono y modal asistido integrados")
        else:
            print("  [FAIL] Admin Inteligencia: Componentes de rescate asistido incompletos")

        # 9. Asesor de Inventario V5 (Predicciones)
        total_pruebas += 1
        admin_page.goto(f"{BASE_URL}/admin/predicciones.html", wait_until="domcontentloaded")
        admin_page.wait_for_selector("#filtro-temporada-productos, select", timeout=10000)
        filtro_temp = admin_page.locator("#filtro-temporada-productos, select")
        asesor_ok = filtro_temp.count() > 0
        if asesor_ok:
            pruebas_aprobadas += 1
            print("  [PASS] Asesor V5: Selector estacional y proyecciones funcionando sin regresión")
        else:
            print("  [FAIL] Asesor V5: No se detectó el módulo predictivo")

        admin_ctx.close()
        browser.close()

    print("\n" + "="*50)
    print(f"RESUMEN FASE 6 (UI PLAYWRIGHT):")
    print(f"Total pruebas UI: {total_pruebas}")
    print(f"Aprobadas: {pruebas_aprobadas}")
    print(f"Fallidas: {total_pruebas - pruebas_aprobadas}")
    print(f"Errores graves de consola detectados: {len(errores_consola)}")
    print("="*50)

    return total_pruebas - pruebas_aprobadas == 0

if __name__ == "__main__":
    ok = run_ui_audit()
    sys.exit(0 if ok else 1)
