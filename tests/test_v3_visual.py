"""Renderizado local sin backend: no demuestra integración Docker/PostgreSQL."""
import re
from pathlib import Path
from playwright.sync_api import sync_playwright
import pytest

ROOT=Path(__file__).resolve().parents[1]
FRONT=ROOT/'frontend'
PAGES=['index.html','producto.html','sobrenosotros.html','admin/productos.html','admin/predicciones.html','admin/inteligencia.html','mis-pedidos.html']
WIDTHS=[360,390,768,1024,1440]

def render(page,name,width):
    html=(FRONT/name).read_text(encoding='utf-8')
    # Las hojas y el JS se gestionan por separado; la prueba de layout no ejecuta API.
    css_paths=re.findall(r'<link[^>]*href=["\'](/css/[^"\']+)["\']',html)
    html=re.sub(r'<script\b[^>]*>.*?</script>','',html,flags=re.S|re.I)
    page.set_viewport_size({'width':width,'height':900})
    page.set_content(html,wait_until='domcontentloaded')
    for c in css_paths:
        p=FRONT/c.lstrip('/')
        if p.exists():page.add_style_tag(content=p.read_text(encoding='utf-8'))
    if name=='index.html':
        # Datos de muestra del catálogo real suministrado, sin fotografías.
        page.evaluate('''() => {
          const grid=document.getElementById('grid');grid.replaceChildren();
          for(let i=0;i<7;i++){
            const el=document.createElement('article');el.className='card';
            el.innerHTML='<div class="card-imagen-vacia">Sin foto</div><h3>Producto sin fotografía</h3><p>Bs 120.00</p>';
            grid.append(el);
          }
        }''')
    return page.evaluate('''() => ({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth})''')

@pytest.fixture(scope='module')
def navegador():
    import os
    handle=sync_playwright().start()
    launch_kwargs = {'headless': True, 'args': ['--no-sandbox']}
    if os.path.exists('/usr/bin/chromium'):
        launch_kwargs['executable_path'] = '/usr/bin/chromium'
    browser=handle.chromium.launch(**launch_kwargs)
    yield browser
    browser.close()
    handle.stop()

@pytest.mark.parametrize('name',PAGES)
@pytest.mark.parametrize('width',WIDTHS)
def test_sin_desborde_horizonal(name,width,navegador):
    page=navegador.new_page()
    try: d=render(page,name,width)
    finally: page.close()
    assert d['scroll'] <= d['client']+1, (name,width,d)

def test_panel_temporadas_con_js_real_y_fuente_identificada(navegador):
    page=navegador.new_page()
    page.set_content('<select id="filtro-temporada-productos"><option value="verano">Verano</option></select><div id="resultado-temporada-productos"></div>')
    page.evaluate('''() => {
          Object.defineProperty(window,'localStorage',{value:{getItem:()=> 'test_token'}});
          window.fetch=async ()=>({ok:true,json:async()=>({fuente:'sintetica',temporada:'verano',meses_historial:36,modo:'orientativo',
             nota:'Simulación',productos:[{producto_id:100001,nombre:'Botella sintética',categoria:'Botellas',unidades_observadas:20,indice_estacional:1.5,unidades_sugeridas_mes:5}]})});
    }''')
    page.add_script_tag(content=(FRONT/'js/temporadas-productos.js').read_text())
    page.wait_for_function("document.querySelectorAll('.tw-product-season-card').length===1")
    assert 'Histórico consolidado del sistema' in page.locator('#resultado-temporada-productos').inner_text()
    assert 'Botella sintética' in page.locator('.tw-product-season-card').inner_text()
    page.close()


def test_panel_clientes_rfm_con_js_real(navegador):
    page=navegador.new_page()
    page.set_content('''<span id="userName"></span><button id="cerrarSesion"></button>
          <p id="inteligenciaEstado"></p><div id="segmentos"></div><table><tbody id="clientesAnalitica"></tbody></table><div id="stockBajo"></div>''')
    page.evaluate('''() => {
          Object.defineProperty(window,'localStorage',{value:{getItem:(k)=>k==='admin_rol'?'ADMIN':'token',removeItem:()=>{}}});
          window.fetch=async(url)=>({ok:true,json:async()=>url.includes('/clientes')?({total:1,segmentos:{Fieles:1},clientes:[{id:1,nombre:'Persona de prueba',telefono:'',segmento:'Fieles',frecuencia:3,recencia_dias:10,monto_bs:500}]}):({productos:[{id:4,nombre:'Botella de prueba',stock:2,categoria:{nombre:'Botellas'}}]})});
    }''')
    page.add_script_tag(content=(FRONT/'js/inteligencia.js').read_text())
    page.wait_for_function("document.querySelectorAll('#clientesAnalitica tr').length===1")
    assert 'Fieles' in page.locator('#clientesAnalitica').inner_text()
    assert 'Botella de prueba' in page.locator('#stockBajo').inner_text()
    page.close()
