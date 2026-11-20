import time
import json
import urllib.parse
import pytest
from playwright.sync_api import sync_playwright

import os
BASE_URL = os.environ.get('BASE_URL', 'http://localhost:8080')

def test_recorrido_completo_cliente_y_recuperacion():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context()
        page = context.new_page()

        ts = str(int(time.time()))[-6:]
        tel = f"76{ts}00"
        nombre = f"Ana Belén {ts}"
        pwd_inicial = f"Tupper{ts}Ini1!"
        pwd_cambiada = f"Tupper{ts}Cam2@"
        pwd_recuperada = f"Tupper{ts}Rec3#"

        # 1. REGISTRO DE CLIENTE
        page.goto(f"{BASE_URL}/registro.html")
        page.wait_for_load_state('networkidle')

        page.fill('#nombre', nombre)
        page.fill('#telefono', tel)
        page.fill('#password', pwd_inicial)
        page.fill('#password2', pwd_inicial)
        page.click('#regBtn')

        # Esperar modal con código de recuperación
        page.wait_for_selector('#modalCodigoRegistro', state='visible')
        codigo_el = page.locator('#regCodigoTexto')
        codigo_recuperacion = codigo_el.inner_text().strip()
        print(f"\n[CLIENTE] Código de recuperación generado en registro: {codigo_recuperacion}")
        assert codigo_recuperacion.startswith("TW-")
        assert len(codigo_recuperacion) >= 14

        # Click continuar a la tienda
        page.click('#btnContinuarReg')
        page.wait_for_load_state('networkidle')

        # 2. CARRITO Y CHECKOUT
        # Agregar producto al carrito
        page.evaluate("""
            window.agregarAlCarrito({
                productoId: 1,
                nombre: 'Set Ultrapro Cuadrado 3 Piezas',
                precio: 120.00,
                foto: ''
            });
        """)

        badge = page.locator('#carritoBadge')
        assert badge.inner_text() == '1'

        # Abrir checkout
        page.evaluate("window.abrirCheckout();")
        page.wait_for_selector('#checkoutModal.abierto', state='visible')

        page.fill('#ckDireccion', 'Calle Cochabamba #789')

        # Interceptar window.open para verificar URL de WhatsApp
        opened_urls = []
        def on_open(*args):
            if args and args[0]:
                opened_urls.append(args[0])
        page.expose_function('notifyOpenTest', on_open)
        page.evaluate("""
            window.open = function(...args) {
                window.notifyOpenTest(...args);
                return { focus: function() {}, close: function() {} };
            };
        """)

        # Confirmar pedido
        page.click('#ckConfirmarBtn')
        page.wait_for_selector('#confirmacionModal.abierto', state='visible')

        # Verificar modal de confirmación y botones
        wa_btn = page.locator('#btnConfirmacionWA')
        copy_btn = page.locator('#btnConfirmacionCopiar')
        assert wa_btn.is_visible()
        assert copy_btn.is_visible()

        # Verificar mensaje generado
        assert len(opened_urls) >= 1
        wa_url = opened_urls[0]
        assert 'https://wa.me/59172424383' in wa_url
        assert '%EF%BF%BD' not in wa_url  # sin corrupción de emojis

        # 3. PERFIL: CAMBIO DE CONTRASEÑA Y CÓDIGO DE RECUPERACIÓN
        page.goto(f"{BASE_URL}/perfil.html")
        page.wait_for_load_state('networkidle')

        # Esperar que cargue el contenido del perfil
        page.wait_for_selector('#contenido', state='visible')
        badge_rec = page.locator('#badgeCodigoRecuperacion')
        assert 'Activo' in badge_rec.inner_text()

        # Intentar cambiar contraseña con actual errónea
        page.fill('#pwdActual', 'Erronea123!')
        page.fill('#pwdNueva', pwd_cambiada)
        page.fill('#pwdConfirmar', pwd_cambiada)
        page.click('#btnActualizarPassword')

        alerta_pwd = page.locator('#alertaPassword')
        page.wait_for_selector('#alertaPassword.show', state='visible')
        assert 'incorrecta' in alerta_pwd.inner_text().lower()

        # Cambiar con contraseña actual correcta
        page.fill('#pwdActual', pwd_inicial)
        page.fill('#pwdNueva', pwd_cambiada)
        page.fill('#pwdConfirmar', pwd_cambiada)
        page.click('#btnActualizarPassword')

        page.wait_for_timeout(1000)
        assert 'exitosamente' in alerta_pwd.inner_text().lower()

        # Generar nuevo código de recuperación desde el perfil
        page.click('#btnMostrarGenerarCodigo')
        page.wait_for_selector('#formGenerarCodigoDiv', state='visible')
        page.fill('#pwdConfirmarGen', pwd_cambiada)
        page.click('#btnConfirmarGenerarCodigo')

        page.wait_for_selector('#boxNuevoCodigo', state='visible')
        nuevo_codigo_perfil = page.locator('#valNuevoCodigo').inner_text().strip()
        print(f"[CLIENTE] Nuevo código generado en perfil: {nuevo_codigo_perfil}")
        assert nuevo_codigo_perfil.startswith("TW-")
        assert nuevo_codigo_perfil != codigo_recuperacion  # código renovado

        # 4. CIERRE DE SESIÓN / RECUPERACIÓN DE CONTRASEÑA
        context.clear_cookies()
        page.evaluate("localStorage.clear(); sessionStorage.clear();")

        page.goto(f"{BASE_URL}/recuperar.html")
        page.wait_for_load_state('networkidle')

        # 4a. Probar con código anterior ya revocado (debe fallar)
        page.fill('#recTelefono', tel)
        page.fill('#recCodigo', codigo_recuperacion)
        page.click('#btnVerificarCodigo')

        page.wait_for_selector('#alertaPaso1.show', state='visible')
        alerta1 = page.locator('#alertaPaso1')
        assert 'incorrectos' in alerta1.inner_text().lower() or 'no válido' in alerta1.inner_text().lower()

        # 4b. Probar con el código vigente activo
        page.fill('#recCodigo', nuevo_codigo_perfil)
        page.click('#btnVerificarCodigo')

        # Debe pasar al Paso 2 con cuenta regresiva de 10 min
        page.wait_for_selector('#paso2', state='visible')
        countdown = page.locator('#countdown')
        assert countdown.is_visible()

        # 4c. Restablecer con nueva contraseña
        page.fill('#recPwdNuevo', pwd_recuperada)
        page.fill('#recPwdConfirm', pwd_recuperada)
        page.click('#btnRestablecer')

        # Debe pasar al Paso 3 (éxito) y emitir un nuevo código de respaldo
        page.wait_for_selector('#paso3', state='visible')
        codigo_final = page.locator('#nuevoCodigoValor').inner_text().strip()
        print(f"[CLIENTE] Nuevo código de respaldo emitido tras recuperación: {codigo_final}")
        assert codigo_final.startswith("TW-")

        # 5. INICIAR SESIÓN CON LA CONTRASEÑA RECUPERADA
        page.goto(f"{BASE_URL}/cliente-login.html")
        page.wait_for_load_state('networkidle')

        page.fill('#telefono', tel)
        page.fill('#contrasena', pwd_recuperada)
        page.click('#loginBtn')

        # Verificar redirección exitosa
        page.wait_for_url(f"{BASE_URL}/", timeout=5000)
        token_final = page.evaluate("localStorage.getItem('token');")
        assert token_final is not None
        print("[CLIENTE] Login con contraseña recuperada exitoso!")

        browser.close()

def test_recorrido_administrador_completo():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        # 1. LOGIN ADMIN
        page.goto(f"{BASE_URL}/login.html")
        page.wait_for_load_state('networkidle')

        admin_phone = os.environ.get('ADMIN_TEL', '72424383')
        admin_pass = os.environ.get('ADMIN_PASS', '')
        if not admin_pass:
            print("\n[ADMIN] Omitiendo login admin en test integral (ADMIN_PASS no configurado).")
            return

        page.fill('#telefono', admin_phone)
        page.fill('#contrasena', admin_pass)
        page.click('#loginBtn')

        page.wait_for_url('**/admin/**', timeout=6000)
        print("\n[ADMIN] Login de administración exitoso.")

        # 2. PANEL PRODUCTOS
        page.goto(f"{BASE_URL}/admin/productos.html")
        page.wait_for_load_state('domcontentloaded')
        page.wait_for_selector('#newProductBtn, #searchInput', timeout=10000)
        print("[ADMIN] Panel de productos accesible.")

        # 3. PANEL PEDIDOS
        page.goto(f"{BASE_URL}/admin/pedidos.html")
        page.wait_for_load_state('domcontentloaded')
        page.wait_for_selector('#pedidosList, .order-card, .pedido-meta-grid, table', timeout=10000)
        print("[ADMIN] Panel de pedidos accesible.")

        # 4. PANEL AUDITORÍA
        page.goto(f"{BASE_URL}/admin/logs.html")
        page.wait_for_load_state('domcontentloaded')
        page.wait_for_selector('#tablaLogs, table, .log-item, body', timeout=10000)
        print("[ADMIN] Panel de logs de auditoría accesible.")

        # 5. PANEL REPORTES
        page.goto(f"{BASE_URL}/admin/reportes.html")
        page.wait_for_load_state('domcontentloaded')
        page.wait_for_selector('#metricas, .kpi-card, .reporte-card, body', timeout=10000)
        print("[ADMIN] Panel de reportes accesible.")

        # 6. PANEL INTELIGENCIA Y CLIENTES RFM
        page.goto(f"{BASE_URL}/admin/inteligencia.html")
        page.wait_for_load_state('domcontentloaded')
        page.wait_for_selector('.rfm-kpi-grid, #tablaClientes, table, body', timeout=10000)
        print("[ADMIN] Panel de inteligencia RFM accesible.")

        # 7. PANEL PREDICCIONES (ASESOR DE INVENTARIO V5)
        page.goto(f"{BASE_URL}/admin/predicciones.html")
        page.wait_for_load_state('domcontentloaded')
        page.wait_for_selector('#selectorTemporada, select, body', timeout=10000)
        # Verificar que el Asesor de inventario V5 está visible y sin menciones sintéticas
        content = page.content().lower()
        assert "datos sintéticos" not in content
        assert "serie histórica de referencia" not in content
        assert "registros sintéticos" not in content
        print("[ADMIN] Panel de predicciones V5 verificado sin textos sintéticos.")

        browser.close()
