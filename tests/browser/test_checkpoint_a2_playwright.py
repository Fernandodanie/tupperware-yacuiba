"""Checkpoint A.2: prueba navegadores Chromium con HTML y JS originales; fetch simulado."""
import base64
import re
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
FRONT = ROOT / 'frontend'


def extraer_scripts(html):
    scripts = []
    def guardar(m):
        if 'src=' not in m.group(1):
            scripts.append(m.group(2))
        return ''
    html = re.sub(r'<script\b([^>]*)>(.*?)</script\s*>', guardar, html, flags=re.I | re.S)
    # No se requieren redes, fonts ni rutas externas en el DOM de la prueba.
    html = re.sub(r'<link\b[^>]*>', '', html, flags=re.I)
    return html, scripts


MOCK = r'''({inicial}) => {
 const estado = {...inicial};
 Object.defineProperty(window, 'localStorage', {configurable:true, value:{
  getItem: k => Object.prototype.hasOwnProperty.call(estado,k) ? estado[k] : null,
  setItem: (k,v) => {estado[k]=String(v)},
  removeItem: k => {delete estado[k]},
  clear: ()=>{for(const k of Object.keys(estado))delete estado[k]}
 }});
 window.__estado = estado;
 window.__solicitudes = [];
 window.fetch = async (url, opts={}) => {
   const address = String(url);
   window.__solicitudes.push({url:address,method:opts.method||'GET',headers:opts.headers||{}});
   const payload = JSON.parse(opts.body || '{}');
   const esAdmin = address.includes('/api/auth/admin/login');
   const esCliente = address.includes('/api/auth/cliente/login');
   if (esAdmin || esCliente) {
      const autorizado = esAdmin ? (payload.telefono==='90000001' && payload.password==='PassAdmin1234!')
                                 : (payload.telefono==='90000002' && payload.password==='PassCliente1234!');
      return new Response(JSON.stringify(autorizado
          ? {token: esAdmin?'jwt-admin-prueba':'jwt-cliente-prueba',usuario:{rol:esAdmin?'ADMIN':'CLIENTE',nombre:'Prueba'}}
          : {error:'Credenciales inválidas'}),{status:autorizado?200:401,headers:{'Content-Type':'application/json'}});
   }
   if (address.includes('/api/auth/sesion')) return new Response(JSON.stringify({rol:'ADMIN',valido:true}),{status:200});
   return new Response('{}',{status:200});
 };
}'''


class PruebasPlaywright(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pl = sync_playwright().start()
        kwargs = {'headless': True, 'args': ['--no-sandbox', '--disable-dev-shm-usage']}
        if Path('/usr/bin/chromium').exists():
            kwargs['executable_path'] = '/usr/bin/chromium'
        cls.browser = cls.pl.chromium.launch(**kwargs)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pl.stop()

    def cargar_login(self, nombre, inicial=None):
        page = self.browser.new_page(viewport={'width':390,'height':844})
        html, scripts = extraer_scripts((FRONT / nombre).read_text(encoding='utf8'))
        page.set_content(html, wait_until='domcontentloaded')
        page.evaluate(MOCK, {'inicial':inicial or {}})
        if nombre == 'cliente-login.html':
            page.add_script_tag(content=(FRONT/'js/api.js').read_text(encoding='utf8'))
        for script in scripts:
            page.add_script_tag(content=script)
        page.evaluate("window.dispatchEvent(new Event('load'))")
        return page

    def completar(self, page, telefono, password):
        page.locator('#telefono').fill(telefono)
        page.locator('#contrasena').fill(password)
        page.locator('#loginForm').evaluate("form => form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))")
        page.wait_for_function('window.__solicitudes.some(s => s.url.includes("/login"))')

    def test_sesion_admin_guardada_no_redirige_cliente(self):
        page = self.cargar_login('cliente-login.html', {'admin_token':'jwt-admin-prueba','admin_rol':'ADMIN'})
        self.assertEqual(page.url, 'about:blank')
        self.assertTrue(page.locator('#loginForm').is_visible())
        self.assertEqual(page.evaluate('window.__estado.admin_token'), 'jwt-admin-prueba')
        page.close()

    def test_admin_en_login_cliente_error_generico_sin_token(self):
        page = self.cargar_login('cliente-login.html', {'admin_token':'jwt-admin-prueba','admin_rol':'ADMIN'})
        self.completar(page, '90000001', 'PassAdmin1234!')
        page.wait_for_function('document.querySelector("#alerta").textContent.includes("Credenciales inválidas")')
        estado = page.evaluate('window.__estado')
        self.assertNotIn('token', estado)
        self.assertEqual(estado['admin_token'], 'jwt-admin-prueba')
        self.assertEqual(page.evaluate('window.__solicitudes[0].url'), '/api/auth/cliente/login')
        page.close()

    def test_cliente_en_login_admin_error_generico_sin_token(self):
        page = self.cargar_login('login.html', {'token':'jwt-cliente-prueba','rol':'CLIENTE'})
        self.completar(page, '90000002', 'PassCliente1234!')
        page.wait_for_function('document.querySelector("#alerta").textContent.includes("Credenciales inválidas")')
        estado = page.evaluate('window.__estado')
        self.assertNotIn('admin_token', estado)
        self.assertEqual(estado['token'], 'jwt-cliente-prueba')
        self.assertEqual(page.evaluate('window.__solicitudes[0].url'), '/api/auth/admin/login')
        page.close()

    def test_admin_valido_guarda_solo_sesion_admin(self):
        page = self.cargar_login('login.html', {'token':'jwt-cliente-prueba','rol':'CLIENTE'})
        self.completar(page, '90000001', 'PassAdmin1234!')
        page.wait_for_function('window.__estado.admin_token === "jwt-admin-prueba"')
        estado = page.evaluate('window.__estado')
        self.assertEqual(estado['admin_rol'],'ADMIN')
        self.assertEqual(estado['token'],'jwt-cliente-prueba')
        self.assertEqual(estado['rol'],'CLIENTE')
        page.close()

    def test_api_js_real_selecciona_token_segun_ruta(self):
        # Se comprueba la selección por URL usando el código JS real, no una reimplementación.
        page = self.browser.new_page()
        page.set_content('<h1>Prueba API</h1>')
        page.evaluate(MOCK, {'inicial':{'token':'jwt-cliente','admin_token':'jwt-admin'}})
        page.add_script_tag(content=(FRONT/'js/api.js').read_text(encoding='utf8'))
        page.evaluate('window.api.get("/api/productos")')
        self.assertEqual(page.evaluate('window.__solicitudes.at(-1).headers.Authorization'), 'Bearer jwt-cliente')
        # Chromium bloquea la navegación HTTP en este entorno. Se ejecuta el cuerpo real
        # de getToken con un objeto window que simula /admin/.
        valor = page.evaluate("""() => new Function('window','localStorage',
          'return ('+getToken.toString()+')();')({location:{pathname:'/admin/productos.html'}},localStorage)""")
        self.assertEqual(valor, 'jwt-admin')
        page.close()

    def test_logout_cliente_conserva_token_admin(self):
        page = self.browser.new_page()
        page.set_content('<h1>Sesiones paralelas</h1>')
        page.evaluate(MOCK, {'inicial': {'token':'jwt-cliente-prueba', 'rol':'CLIENTE',
                                          'nombre':'Prueba', 'admin_token':'jwt-admin-prueba', 'admin_rol':'ADMIN'}})
        page.add_script_tag(content=(FRONT/'js/api.js').read_text(encoding='utf8'))
        page.evaluate('window.api.auth.logout()')
        estado = page.evaluate('window.__estado')
        self.assertNotIn('token', estado)
        self.assertNotIn('rol', estado)
        self.assertNotIn('nombre', estado)
        self.assertEqual(estado['admin_token'], 'jwt-admin-prueba')
        self.assertEqual(estado['admin_rol'], 'ADMIN')
        page.close()

    def test_banners_no_recortan_titulo_dom_1440_y_390(self):
        fuente = (FRONT/'index.html').read_text(encoding='utf8')
        a = fuente.index('<section class="hero"')
        b = fuente.index('</section>', a) + len('</section>')
        hero_html = fuente[a:b]
        css_inline = '\n'.join(re.findall(r'<style[^>]*>(.*?)</style>', fuente, flags=re.I|re.S))
        css_externo = '\n'.join((FRONT/'css'/n).read_text(encoding='utf8') for n in ['main.css','home.css','animations.css'])
        original = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + css_externo + '\n' + css_inline + '</style></head><body><header style="height:var(--header-h)"></header>' + hero_html + '</body></html>'
        banner = ROOT/'backend/seed-images/banner/banner-propio-02-1.webp'
        imagen = 'data:image/webp;base64,' + base64.b64encode(banner.read_bytes()).decode()
        for width, height in [(1440,900),(390,844)]:
            with self.subTest(width=width):
                page = self.browser.new_page(viewport={'width':width,'height':height})
                page.set_content(original,wait_until='domcontentloaded')
                page.evaluate('''src => {
                  document.getElementById('carruselTrack').innerHTML =
                    `<div class="carrusel-slide activo"><img src="${src}" alt="Banner de muestra"><div class="hero-overlay"></div></div>`;
                }''', imagen)
                page.wait_for_function('document.querySelector(".carrusel-slide img").complete')
                page.wait_for_timeout(1800)  # animaciones originales de entrada del hero
                bounds = page.evaluate('''() => {
                 const hero=document.querySelector('.hero').getBoundingClientRect();
                 const a=['heroTitulo','heroSubtitulo'].map(id=>document.getElementById(id).getBoundingClientRect());
                 return {hero:{left:hero.left,right:hero.right,top:hero.top,bottom:hero.bottom},
                         texto:a.map(r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom})),
                         viewport:document.documentElement.clientWidth};
                }''')
                h=bounds['hero']
                self.assertTrue(page.locator('#heroTitulo').is_visible())
                self.assertGreater(float(page.locator('#heroTitulo').evaluate('(el)=>getComputedStyle(el).opacity')),0.8)
                for r in bounds['texto']:
                    self.assertGreaterEqual(r['left'], h['left']-1)
                    self.assertLessEqual(r['right'], h['right']+1)
                    self.assertGreaterEqual(r['top'], h['top']-1)
                    self.assertLessEqual(r['bottom'],h['bottom']+1)
                page.screenshot(path=str(ROOT/'tests/browser'/f'banner_{width}px.png'))
                page.close()


if __name__ == '__main__':
    unittest.main(verbosity=2)
