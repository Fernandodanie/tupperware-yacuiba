import json
import os
from pathlib import Path
import urllib.request
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / 'docs' / 'capturas-estabilizacion'
OUT_DIR.mkdir(parents=True, exist_ok=True)

# 1. Obtener credenciales desde variables de entorno
phone = os.environ.get('ADMIN_PHONE') or os.environ.get('SEED_ADMIN_PHONE')
password = os.environ.get('ADMIN_PASSWORD') or os.environ.get('SEED_ADMIN_PASSWORD')
if not phone or not password:
    raise SystemExit('Error: define ADMIN_PHONE y ADMIN_PASSWORD en las variables de entorno para capturas.')

# 2. Login administrativo
login_url = 'http://localhost:8080/api/auth/admin/login'
req = urllib.request.Request(
    login_url,
    data=json.dumps({'telefono': phone, 'password': password}).encode(),
    headers={'Content-Type': 'application/json'}
)
with urllib.request.urlopen(req) as resp:
    data = json.loads(resp.read().decode())
    token = data['token']
    user = data.get('usuario', {})

print(f"Login exitoso. Usuario: {user.get('nombre')}, Rol: {user.get('rol')}")

# 3. Capturas con Playwright
with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(viewport={'width': 1440, 'height': 920})
    page = context.new_page()

    # Pre-cargar localStorage con sesión ADMIN
    page.goto('http://localhost:8080/login.html')
    page.evaluate(f'''() => {{
        localStorage.setItem('admin_token', '{token}');
        localStorage.setItem('admin_rol', 'ADMIN');
        localStorage.setItem('admin_nombre', '{user.get("nombre", "Administrador")}');
        localStorage.setItem('token', '{token}');
    }}''')

    targets = [
        ('http://localhost:8080/admin/pedidos.html', OUT_DIR / 'admin-pedidos.png', '#refreshBtn', 'Pedidos'),
        ('http://localhost:8080/admin/logs.html', OUT_DIR / 'admin-auditoria.png', '#buscarBtn', 'Auditoría'),
        ('http://localhost:8080/admin/predicciones.html', OUT_DIR / 'admin-predicciones.png', '#reentrenar', 'Predicciones'),
        ('http://localhost:8080/admin/inteligencia.html', OUT_DIR / 'admin-inteligencia.png', '#resumenTotalClientes', 'Clientes e inventario'),
    ]

    for url, path, wait_sel, name in targets:
        print(f"Navegando a {name} ({url})...")
        page.goto(url, wait_until='domcontentloaded')
        if wait_sel:
            try:
                page.wait_for_selector(wait_sel, timeout=6000)
            except Exception as e:
                print(f"Aviso en {name}: selector {wait_sel} no apareció de inmediato")
        page.wait_for_timeout(2000)
        page.screenshot(path=str(path), full_page=False)
        print(f"✓ Guardada captura: {path.name}")

    # Home hero
    print("Navegando a Home (http://localhost:8080/)...")
    page.goto('http://localhost:8080/', wait_until='domcontentloaded')
    try:
        page.wait_for_selector('#heroTitulo', timeout=6000)
    except Exception as e:
        print("Aviso: heroTitulo no apareció de inmediato")
    page.wait_for_timeout(2000)
    home_path = OUT_DIR / 'home-hero.png'
    page.screenshot(path=str(home_path), full_page=False)
    print(f"✓ Guardada captura Home: {home_path.name}")

    browser.close()

print("\n¡Todas las capturas se generaron exitosamente en docs/capturas-estabilizacion/!")
