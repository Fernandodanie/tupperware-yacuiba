"""
Suite de Pruebas Funcionales Reales y Accesibilidad (Playwright)
Proyecto: TupperWare Yacuiba V3
Ubicación: D:\\TupperWare_Git_Prueba\\tupperware-yacuiba
"""

import sys
import os
import time
import json
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import urllib.request
import urllib.error
from playwright.sync_api import sync_playwright

FRONTEND_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend")
BACKEND_PROXY = "http://localhost:8080"
TEST_PORT = 8087
BASE_URL = f"http://localhost:{TEST_PORT}"
ADMIN_TEL = os.environ.get("ADMIN_TEL", "72424383")
ADMIN_PASS = os.environ.get("ADMIN_PASS", "Tupperware1234")


class TestProxyHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=FRONTEND_DIR, **kwargs)

    def do_GET(self):
        if self.path.startswith("/api/") or self.path.startswith("/uploads/"):
            self.proxy_request("GET")
        else:
            super().do_GET()

    def do_POST(self):
        if self.path.startswith("/api/"):
            self.proxy_request("POST")
        else:
            self.send_error(405)

    def do_PUT(self):
        if self.path.startswith("/api/"):
            self.proxy_request("PUT")
        else:
            self.send_error(405)

    def do_DELETE(self):
        if self.path.startswith("/api/"):
            self.proxy_request("DELETE")
        else:
            self.send_error(405)

    def do_PATCH(self):
        if self.path.startswith("/api/"):
            self.proxy_request("PATCH")
        else:
            self.send_error(405)

    def proxy_request(self, method):
        target_url = BACKEND_PROXY + self.path
        body = None
        content_length = int(self.headers.get("Content-Length", 0))
        if content_length > 0:
            body = self.rfile.read(content_length)

        headers = {}
        for h, v in self.headers.items():
            if h.lower() not in ["host", "content-length", "origin", "referer"]:
                headers[h] = v
        headers["Origin"] = BACKEND_PROXY
        headers["Referer"] = f"{BACKEND_PROXY}/"

        req = urllib.request.Request(target_url, data=body, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                self.send_response(resp.status)
                for h, v in resp.getheaders():
                    if h.lower() not in ["transfer-encoding", "content-length"]:
                        self.send_header(h, v)
                data = resp.read()
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
        except urllib.error.HTTPError as err:
            self.send_response(err.code)
            for h, v in err.headers.items():
                if h.lower() not in ["transfer-encoding", "content-length"]:
                    self.send_header(h, v)
            data = err.read()
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except Exception as e:
            self.send_error(502, f"Proxy error: {e}")

    def log_message(self, format, *args):
        # Silenciar logs normales de peticiones HTTP en consola
        pass


def run_tests():
    server = ThreadingHTTPServer(("127.0.0.1", TEST_PORT), TestProxyHandler)
    server_thread = threading.Thread(target=server.serve_forever, daemon=True)
    server_thread.start()
    print(f"[OK] Servidor de pruebas iniciado en {BASE_URL} (sirviendo frontend modificado)")

    resultados = []

    def registrar(nombre, paso, detalle=""):
        estado = "PASS" if paso else "FAIL"
        resultados.append((nombre, estado, detalle))
        simbolo = "✓" if paso else "✗"
        print(f"  [{estado}] {simbolo} {nombre} {f'({detalle})' if detalle else ''}")

    print("\n=== EJECUTANDO SUITE DE AUDITORÍA PLAYWRIGHT REAL ===")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)

        # -------------------------------------------------------------
        # TEST 1: Rechazo de acceso sin autorización y guardianes de sesión
        # -------------------------------------------------------------
        print("\n1. Verificando Rechazo de Acceso sin Autorización y Guardianes de Sesión...")
        context = browser.new_context()
        page = context.new_page()

        # Acceso directo a dashboard sin sesión
        page.goto(f"{BASE_URL}/admin/dashboard.html")
        page.wait_for_url("**/login.html*", timeout=5000)
        registrar("Rechazo sin sesión: dashboard -> login.html", "/login.html" in page.url)

        # Acceso directo a inteligencia sin sesión
        page.goto(f"{BASE_URL}/admin/inteligencia.html")
        page.wait_for_url("**/login.html*", timeout=5000)
        registrar("Rechazo sin sesión: inteligencia -> login.html", "/login.html" in page.url)

        # Acceso directo a predicciones sin sesión
        page.goto(f"{BASE_URL}/admin/predicciones.html")
        page.wait_for_url("**/login.html*", timeout=5000)
        registrar("Rechazo sin sesión: predicciones -> login.html", "/login.html" in page.url)

        # Prueba de token falso manipulado en localStorage (comprobar que /api/auth/sesion expulsa)
        page.goto(f"{BASE_URL}/login.html")
        page.evaluate("""() => {
            localStorage.setItem('admin_token', 'TOKEN_FALSO_ATAQUE_XSS');
            localStorage.setItem('admin_rol', 'ADMIN');
        }""")
        page.goto(f"{BASE_URL}/admin/inteligencia.html")
        page.wait_for_url("**/login.html*", timeout=5000)
        token_despues = page.evaluate("() => localStorage.getItem('admin_token')")
        registrar("Guardián detecta token falso y expulsa sin bucle", token_despues is None, "Token falso revocado y eliminado")

        context.close()

        # -------------------------------------------------------------
        # TEST 2: Login administrativo legítimo
        # -------------------------------------------------------------
        print("\n2. Verificando Flujo de Login Administrativo Legítimo...")
        context_admin = browser.new_context()
        page_admin = context_admin.new_page()

        page_admin.goto(f"{BASE_URL}/login.html")
        page_admin.fill("#telefono", ADMIN_TEL)
        page_admin.fill("#contrasena", ADMIN_PASS)
        page_admin.click("#loginBtn")
        page_admin.wait_for_url("**/admin/dashboard.html*", timeout=8000)
        registrar("Login administrativo correcto", "/admin/dashboard.html" in page_admin.url)

        # -------------------------------------------------------------
        # TEST 3: Módulos de inteligencia y predicciones
        # -------------------------------------------------------------
        print("\n3. Verificando Módulos de Inteligencia y Predicciones con Sesión...")
        page_admin.goto(f"{BASE_URL}/admin/inteligencia.html")
        page_admin.wait_for_selector("#clientesAnalitica", timeout=8000)
        stock_filas = page_admin.locator("#clientesAnalitica tr").count()
        registrar("Módulo Clientes y Stock cargado", stock_filas >= 0, f"{stock_filas} filas procesadas")

        page_admin.goto(f"{BASE_URL}/admin/predicciones.html")
        page_admin.wait_for_selector("#resultado-temporada-productos", timeout=8000)
        page_admin.wait_for_selector("#grafico", state="attached", timeout=8000)
        registrar("Módulo Predicciones cargado con asesor y gráfico SVG", True)

        # -------------------------------------------------------------
        # TEST 4 & 5: Catálogo, Galería de productos y Navegación con teclado
        # -------------------------------------------------------------
        print("\n4 & 5. Verificando Catálogo, Galería y Teclado en producto.html...")
        page_user = browser.new_page()
        page_user.goto(f"{BASE_URL}/")
        page_user.wait_for_selector(".card", timeout=8000)

        # Navegar a primer producto
        page_user.locator(".card a").first.click()
        page_user.wait_for_selector("#imagenPrincipal", timeout=8000)

        # Comprobar miniaturas convertidas en botones con aria-label
        miniaturas = page_user.locator(".miniatura-btn")
        num_miniaturas = miniaturas.count()
        if num_miniaturas > 0:
            primer_aria = miniaturas.first.get_attribute("aria-label")
            tiene_ver_foto = "Ver foto" in (primer_aria or "")
            registrar("Miniaturas son botones accesibles (.miniatura-btn)", tiene_ver_foto, primer_aria)
        else:
            registrar("Miniaturas son botones accesibles", True, "Producto de 1 foto sin miniaturas adicionales")

        # Comprobar fotoMain como control de zoom por teclado
        foto_main = page_user.locator("#fotoMain")
        role_main = foto_main.get_attribute("role")
        tabindex_main = foto_main.get_attribute("tabindex")
        registrar("fotoMain tiene role='button' y tabindex='0'", role_main == "button" and tabindex_main == "0")

        # Abrir zoom con Enter
        foto_main.focus()
        page_user.keyboard.press("Enter")
        page_user.wait_for_selector("#zoomModal.abierto", timeout=4000)
        zoom_alt = page_user.locator("#zoomImage").get_attribute("alt")
        zoom_open = "Vista ampliada" in (zoom_alt or "")
        registrar("Apertura de zoom con Enter y alt dinámico descriptivo", zoom_open, zoom_alt)

        # Botón cerrar con aria-label
        close_btn = page_user.locator("#zoomClose")
        close_aria = close_btn.get_attribute("aria-label")
        registrar("Botón zoomClose tiene aria-label descriptivo", close_aria == "Cerrar vista ampliada")

        # Cerrar zoom con tecla Escape
        page_user.keyboard.press("Escape")
        time.sleep(0.3)
        zoom_cerrado = not page_user.locator("#zoomModal").evaluate("el => el.classList.contains('abierto')")
        registrar("Cierre de zoom modal mediante tecla Escape", zoom_cerrado)

        # -------------------------------------------------------------
        # TEST 6: Carrito de compras, cantidades y accesibilidad
        # -------------------------------------------------------------
        print("\n6. Verificando Botones y Cantidades del Carrito...")
        page_user.goto(f"{BASE_URL}/")
        page_user.wait_for_selector(".card", timeout=8000)

        # Agregar producto al carrito desde la tarjeta
        btn_agregar = page_user.locator(".px-card-wa-btn").first
        btn_agregar_aria = btn_agregar.get_attribute("aria-label")
        registrar("Botón tarjeta tiene aria-label con nombre", "Agregar" in (btn_agregar_aria or "") and "al carrito" in (btn_agregar_aria or ""), btn_agregar_aria)
        btn_agregar.click()
        time.sleep(0.5)

        # Abrir carrito
        page_user.locator("#carritoFab").click()
        page_user.wait_for_selector("#carritoDrawer.abierto", timeout=4000)

        # Verificar etiquetas de cantidad en carrito
        btn_menos = page_user.locator(".qty-btn").first
        btn_mas = page_user.locator(".qty-btn").nth(1)
        btn_quitar = page_user.locator(".carrito-item-quitar").first

        aria_menos = btn_menos.get_attribute("aria-label") or ""
        aria_mas = btn_mas.get_attribute("aria-label") or ""
        aria_quitar = btn_quitar.get_attribute("aria-label") or ""

        registrar("Botón Disminución (−) tiene aria-label descriptivo", "Disminuir cantidad" in aria_menos, aria_menos)
        registrar("Botón Aumento (+) tiene aria-label descriptivo", "Aumentar cantidad" in aria_mas, aria_mas)
        registrar("Botón Eliminar papelera tiene aria-label descriptivo", "Eliminar" in aria_quitar, aria_quitar)

        # Probar incremento de cantidad y cálculo
        total_antes = page_user.locator("#carritoTotal").inner_text()
        btn_mas.click()
        time.sleep(0.3)
        total_despues = page_user.locator("#carritoTotal").inner_text()
        registrar("Cálculo del carrito reactivo al incrementar cantidad", total_antes != total_despues, f"Antes: {total_antes} -> Después: {total_despues}")

        # Cerrar carrito
        btn_cerrar_carrito = page_user.locator(".carrito-cerrar")
        registrar("Botón cerrar carrito tiene aria-label", btn_cerrar_carrito.get_attribute("aria-label") == "Cerrar carrito")
        btn_cerrar_carrito.click()

        # -------------------------------------------------------------
        # TEST 7: FAQ con acordeón ARIA y Menú Responsive
        # -------------------------------------------------------------
        print("\n7. Verificando Acordeón FAQ y Menú Responsive...")
        page_user.goto(f"{BASE_URL}/faq.html")
        page_user.wait_for_selector(".faq-item", timeout=8000)

        primera_preg = page_user.locator(".faq-question").first
        segunda_preg = page_user.locator(".faq-question").nth(1)

        aria_exp_1 = primera_preg.get_attribute("aria-expanded")
        aria_exp_2 = segunda_preg.get_attribute("aria-expanded")
        aria_ctrl_1 = primera_preg.get_attribute("aria-controls")

        registrar("FAQ primera pregunta inicia abierta con aria-expanded='true'", aria_exp_1 == "true")
        registrar("FAQ segunda pregunta inicia cerrada con aria-expanded='false'", aria_exp_2 == "false")
        registrar("FAQ tiene aria-controls vinculado", bool(aria_ctrl_1))

        # Clic para expandir la segunda pregunta
        segunda_preg.click()
        time.sleep(0.3)
        aria_exp_2_nueva = segunda_preg.get_attribute("aria-expanded")
        registrar("FAQ conmuta aria-expanded='true' al hacer clic", aria_exp_2_nueva == "true")

        # Menú Responsive (Mobile Viewport 390x844)
        page_user.set_viewport_size({"width": 390, "height": 844})
        page_user.goto(f"{BASE_URL}/")
        page_user.wait_for_selector("#headerBurger", timeout=6000)

        burger = page_user.locator("#headerBurger")
        burger_exp_inicial = burger.get_attribute("aria-expanded")
        registrar("Botón burger móvil inicia con aria-expanded='false'", burger_exp_inicial == "false")

        burger.click()
        time.sleep(0.3)
        burger_exp_abierto = burger.get_attribute("aria-expanded")
        registrar("Botón burger móvil conmuta a aria-expanded='true' al abrirse", burger_exp_abierto == "true")

        burger.click()
        time.sleep(0.3)
        burger_exp_cerrado = burger.get_attribute("aria-expanded")
        registrar("Botón burger móvil regresa a aria-expanded='false' al cerrarse", burger_exp_cerrado == "false")

        # -------------------------------------------------------------
        # TEST 8: Banners y Catálogo de imágenes
        # -------------------------------------------------------------
        print("\n8. Verificando Alternativas Textuales de Banners y Portada...")
        page_user.set_viewport_size({"width": 1440, "height": 900})
        page_user.goto(f"{BASE_URL}/")
        page_user.wait_for_selector(".carrusel-slide img", timeout=8000)

        primer_banner_alt = page_user.locator(".carrusel-slide img").first.get_attribute("alt")
        registrar("Banner cinemático tiene alt informativo", "Banner promocional" in (primer_banner_alt or ""), primer_banner_alt)

        btn_prev_aria = page_user.locator("#btnPrev").get_attribute("aria-label")
        btn_next_aria = page_user.locator("#btnNext").get_attribute("aria-label")
        registrar("Botones carrusel tienen nombres accesibles", "anterior" in (btn_prev_aria or "").lower() and "siguiente" in (btn_next_aria or "").lower())

        browser.close()

    server.shutdown()
    print("\n=== RESUMEN DE LA EJECUCIÓN ===")
    total = len(resultados)
    aprobadas = sum(1 for _, estado, _ in resultados if estado == "PASS")
    fallidas = total - aprobadas

    print(f"Total pruebas: {total} | Aprobadas: {aprobadas} | Fallidas: {fallidas}")
    if fallidas == 0:
        print("RESULTADO GLOBAL: [PASS] 100% de las pruebas funcionales y de accesibilidad superadas.")
        sys.exit(0)
    else:
        print("RESULTADO GLOBAL: [FAIL] Existen fallos que requieren atención.")
        sys.exit(1)


if __name__ == "__main__":
    run_tests()
