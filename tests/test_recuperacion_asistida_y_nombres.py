import pytest
import time
import json
import urllib.request
import urllib.error
from playwright.sync_api import sync_playwright

import os
BASE_URL = os.environ.get('BASE_URL', "http://localhost:8080")
ADMIN_TEL = os.environ.get("ADMIN_TEL", "72424383")
ADMIN_PASS = os.environ.get("ADMIN_PASS", "")

def test_nombres_correctos_y_conteos():
    """Verifica que los nombres de clientes ya no sean genéricos y que los conteos sean exactos."""
    # Login admin vía API
    req = urllib.request.Request(
        f"{BASE_URL}/api/auth/admin/login",
        data=json.dumps({"telefono": ADMIN_TEL, "password": ADMIN_PASS}).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    admin_token = json.loads(urllib.request.urlopen(req).read().decode("utf-8"))["token"]

    # 1. Clientes analizados por API
    r_cli = urllib.request.Request(
        f"{BASE_URL}/api/admin/inteligencia/clientes",
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    data_cli = json.loads(urllib.request.urlopen(r_cli).read().decode("utf-8"))
    clientes = data_cli.get("clientes", [])
    assert len(clientes) >= 134

    # Verificar que los clientes tienen nombres reales (no 'Cliente de demostración')
    nombres = [c["nombre"] for c in clientes]
    assert any("Elizabeth López" in n for n in nombres)
    assert any("Marcela Michel" in n for n in nombres)
    assert any("Juana Domínguez" in n for n in nombres)
    assert not any("Cliente de demostración" in n for n in nombres)

    # 2. Pedidos analizados por API
    r_ped = urllib.request.Request(
        f"{BASE_URL}/api/pedidos",
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    pedidos = json.loads(urllib.request.urlopen(r_ped).read().decode("utf-8"))["pedidos"]
    assert len(pedidos) >= 204
    nombres_pedidos = [p["nombreCliente"] for p in pedidos if p.get("direccion", "").startswith("DEMO_")]
    assert any("Elizabeth López" in n for n in nombres_pedidos)
    assert not any("Cliente de demostración" in n for n in nombres_pedidos)

    # 3. Exportaciones funcionando con los nuevos nombres
    r_export = urllib.request.Request(
        f"{BASE_URL}/api/admin/reportes/ventas/exportar?formato=excel",
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    resp_export = urllib.request.urlopen(r_export)
    assert resp_export.status == 200
    assert len(resp_export.read()) > 5000

def test_flujo_seguridad_recuperacion_asistida():
    """Valida:
    - Admin busca y genera código asistido para Cliente A
    - Cliente B no puede usar el código
    - Cliente A restablece su contraseña con éxito
    - Sesiones anteriores de Cliente A quedan invalidadas (401)
    - Reuso de tokenReset o código asistido es rechazado
    - Cliente normal no puede invocar generación administrativa (403)
    """
    ts = int(time.time())
    tel_a = f"77{str(ts)[-6:]}1"
    tel_b = f"77{str(ts)[-6:]}2"
    pwd_inicial = "ClaveInicial2026!"
    pwd_nueva = "NuevaClaveSuperSegura2026!"

    # 1. Crear dos clientes reales
    for tel, nom in [(tel_a, "Cliente Test A"), (tel_b, "Cliente Test B")]:
        req_reg = urllib.request.Request(
            f"{BASE_URL}/api/auth/registro",
            data=json.dumps({"nombre": nom, "telefono": tel, "password": pwd_inicial}).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        urllib.request.urlopen(req_reg)

    # Iniciar sesión con Cliente A para obtener un token previo
    req_log_a = urllib.request.Request(
        f"{BASE_URL}/api/auth/cliente/login",
        data=json.dumps({"telefono": tel_a, "password": pwd_inicial}).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    res_log_a = json.loads(urllib.request.urlopen(req_log_a).read().decode("utf-8"))
    token_previo_a = res_log_a["token"]
    user_id_a = res_log_a["usuario"]["id"]

    # 2. Login admin
    req_adm = urllib.request.Request(
        f"{BASE_URL}/api/auth/admin/login",
        data=json.dumps({"telefono": ADMIN_TEL, "password": ADMIN_PASS}).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    admin_token = json.loads(urllib.request.urlopen(req_adm).read().decode("utf-8"))["token"]

    # 3. Verificar que Cliente A no puede invocar el endpoint administrativo (403 Forbidden)
    try:
        req_forbid = urllib.request.Request(
            f"{BASE_URL}/api/usuarios/admin/recuperacion-asistida",
            data=json.dumps({"usuarioId": user_id_a}).encode("utf-8"),
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {token_previo_a}"}
        )
        urllib.request.urlopen(req_forbid)
        pytest.fail("Un usuario CLIENTE no debería poder invocar recuperacion-asistida")
    except urllib.error.HTTPError as e:
        assert e.code == 403

    # 4. Administrador busca al cliente por teléfono
    req_search = urllib.request.Request(
        f"{BASE_URL}/api/usuarios/admin/buscar-cliente?telefono={tel_a}",
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    data_search = json.loads(urllib.request.urlopen(req_search).read().decode("utf-8"))
    assert data_search["cliente"]["id"] == user_id_a

    # 5. Administrador genera código temporal asistido de 15 minutos
    req_gen = urllib.request.Request(
        f"{BASE_URL}/api/usuarios/admin/recuperacion-asistida",
        data=json.dumps({"usuarioId": user_id_a, "motivo": "Solicitud por ventanilla"}).encode("utf-8"),
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {admin_token}"}
    )
    data_gen = json.loads(urllib.request.urlopen(req_gen).read().decode("utf-8"))
    codigo_asistido = data_gen["codigo"]
    assert codigo_asistido.startswith("TW-")
    assert data_gen["expiraEnMinutos"] == 15

    # 6. Cliente B intenta usar el código de Cliente A -> DEBE SER RECHAZADO
    try:
        req_b_usar = urllib.request.Request(
            f"{BASE_URL}/api/auth/recuperar/verificar",
            data=json.dumps({"telefono": tel_b, "codigoRecuperacion": codigo_asistido}).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        urllib.request.urlopen(req_b_usar)
        pytest.fail("Cliente B no debe poder validar el código de Cliente A")
    except urllib.error.HTTPError as e:
        assert e.code == 400

    # 7. Cliente A verifica su código en /recuperar.html
    req_a_verif = urllib.request.Request(
        f"{BASE_URL}/api/auth/recuperar/verificar",
        data=json.dumps({"telefono": tel_a, "codigoRecuperacion": codigo_asistido}).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    data_verif = json.loads(urllib.request.urlopen(req_a_verif).read().decode("utf-8"))
    token_reset = data_verif["tokenReset"]
    assert token_reset is not None

    # 8. Cliente A restablece la contraseña
    req_a_reset = urllib.request.Request(
        f"{BASE_URL}/api/auth/recuperar/restablecer",
        data=json.dumps({
            "tokenReset": token_reset,
            "passwordNuevo": pwd_nueva,
            "confirmacionPassword": pwd_nueva
        }).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    data_reset = json.loads(urllib.request.urlopen(req_a_reset).read().decode("utf-8"))
    assert "nuevoCodigoRecuperacion" in data_reset

    # 9. Intentar reutilizar tokenReset -> DEBE FALLAR
    try:
        urllib.request.urlopen(req_a_reset)
        pytest.fail("tokenReset reutilizado debe ser rechazado")
    except urllib.error.HTTPError as e:
        assert e.code in (400, 401)

    # 10. Intentar reutilizar el código asistido -> DEBE FALLAR
    try:
        urllib.request.urlopen(req_a_verif)
        pytest.fail("Código de recuperación ya usado debe ser rechazado")
    except urllib.error.HTTPError as e:
        assert e.code == 400

    # 11. Verificar que la sesión previa de Cliente A ha sido INVALIDADA (tokenVersion incrementado -> 401)
    try:
        req_old_session = urllib.request.Request(
            f"{BASE_URL}/api/usuarios/me",
            headers={"Authorization": f"Bearer {token_previo_a}"}
        )
        urllib.request.urlopen(req_old_session)
        pytest.fail("La sesión anterior de Cliente A debió ser invalidada tras el cambio de clave")
    except urllib.error.HTTPError as e:
        assert e.code == 401

    # 12. Iniciar sesión con la nueva contraseña -> EXITOSO
    req_new_login = urllib.request.Request(
        f"{BASE_URL}/api/auth/cliente/login",
        data=json.dumps({"telefono": tel_a, "password": pwd_nueva}).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    data_new_login = json.loads(urllib.request.urlopen(req_new_login).read().decode("utf-8"))
    assert data_new_login["usuario"]["nombre"] == "Cliente Test A"

def test_interfaz_cliente_y_admin_playwright():
    """Verifica en interfaz real:
    - Dos caminos en cliente-login.html (Tengo código y WhatsApp)
    - Modal de recuperación asistida en admin/inteligencia.html
    - Alerta de cuenta demo para teléfonos sintéticos
    """
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1440, "height": 900})

        # 1. Verificar dos caminos en cliente-login.html
        page.goto(f"{BASE_URL}/cliente-login.html")
        page.wait_for_load_state("domcontentloaded")
        assert page.is_visible("#linkTengoCodigo")
        assert page.is_visible("#linkAyudaWhatsapp")
        href_wa = page.get_attribute("#linkAyudaWhatsapp", "href")
        assert "59172424383" in href_wa
        assert "ayuda" in href_wa.lower() or "recuperar" in href_wa.lower()

        # 2. Login admin y comprobar modal en admin/inteligencia.html
        page.goto(f"{BASE_URL}/login.html")
        page.fill("#telefono", ADMIN_TEL)
        page.fill("#contrasena", ADMIN_PASS)
        page.click("#loginBtn")
        page.wait_for_url("**/admin/**", timeout=10000)

        page.goto(f"{BASE_URL}/admin/inteligencia.html")
        page.wait_for_load_state("domcontentloaded")
        page.wait_for_selector("#btnBuscarClienteRecuperar", timeout=10000)

        # Buscar cliente DEMO_TW_000001
        page.fill("#inputBuscarTelRecuperar", "DEMO_TW_000001")
        page.click("#btnBuscarClienteRecuperar")
        page.wait_for_selector("#modalRecuperacionAsistida", state="visible", timeout=10000)

        # Ficha visible con nombre real Elizabeth López
        ficha_txt = page.inner_text("#fichaClienteRecuperar")
        assert "Elizabeth López" in ficha_txt
        assert "DEMO_TW_000001" in ficha_txt

        # El botón de generar está deshabilitado hasta marcar la casilla de verificación
        btn_gen = page.locator("#btnGenerarCodigoTemporal")
        assert btn_gen.is_disabled()

        # Marcar verificación de identidad y generar código
        page.check("#chkVerificacionIdentidad")
        assert btn_gen.is_enabled()
        btn_gen.click()

        # Esperar visualización del código generado
        page.wait_for_selector("#seccionCodigoGenerado", state="visible", timeout=10000)
        codigo_txt = page.inner_text("#textoCodigoAsistido")
        assert codigo_txt.startswith("TW-")

        # Al ser cuenta demo, el aviso de demo debe estar visible y el botón WhatsApp no
        assert page.is_visible("#avisoCuentaDemo")
        assert not page.is_visible("#btnEnviarWhatsAppAsistido")

        # Tomar captura de evidencia del modal con el código generado
        page.screenshot(path=r"C:\Users\fdcz2\.gemini\antigravity\brain\b2ec71bc-3d09-4c9f-911b-1b39a61f50f6\defensa-recuperacion-asistida.png", full_page=False)

        browser.close()
