"""Prueba Chromium con frontend/js/predicciones.js REAL y fetch simulado."""
import re
from pathlib import Path
import pytest
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
HTML=(ROOT/'frontend/admin/predicciones.html').read_text()
JS=(ROOT/'frontend/js/predicciones.js').read_text()
CSS='\n'.join((ROOT/'frontend/css'/f).read_text() for f in
              ('main.css','admin.css','responsive-v2.css','predicciones.css'))

FAKE_JS="""
const m=new Map([['admin_token','token-pruebas'],['admin_rol','ADMIN'],['admin_nombre','Ejemplo']]);
Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>m.get(k)||null,removeItem:k=>m.delete(k)}});
window.__retrain=0;
window.fetch=async (url)=>{
  const path=String(url);
  if(path.includes('/historial'))return {ok:true,json:async()=>window.__mockHistory};
  if(path.includes('/reentrenar')){window.__retrain++;return {ok:true,json:async()=>({})}};
  return {ok:true,json:async()=>window.__mockPrediction};
};
"""

def monthly(n,period='2025-01',group='total'):
    year,month=map(int,period.split('-'))
    out=[]
    for _ in range(n):
        out.append({'periodo':f'{year:04d}-{month:02d}','grupo':group,'ventas_bs':100+len(out)})
        month+=1
        if month==13:month=1;year+=1
    return out

def hist(fuente,months,preliminary=False):
    entries=monthly(months)
    return {'fuente':fuente,'modo':'historial_insuficiente' if fuente=='real' and months<24 else 'historial',
            'meses_historial':months,'meses_restantes':max(0,24-months),
            'serie':entries,'datos_hasta':entries[-1]['periodo'] if entries else None,
            'resumen':{'ultimo_mes':entries[-1]['periodo'] if entries else None,
                       'ventas_ultimo_mes_bs':125,'promedio_mensual_bs':100,'mejor_mes':'2025-12',
                       'mejor_mes_bs':300,'categorias_principales':[{'categoria':'cocina','ventas_bs':999}]},
            'estimacion_preliminar':[
                {'periodo':'2026-12','grupo':'total','ventas_estimadas_bs':140}] if preliminary else []}

def pred(fuente,none=False):
    return {'fuente':fuente,'modo':'historial_insuficiente' if none else 'prediccion',
            'metricas':{} if none else {'mae':25,'smape':10,'baseline_smape':18},
            'predicciones':[] if none else [{'grupo':'total','periodo':'2026-12',
                'ventas_estimadas_bs':200,'intervalo_bs':[150,250],'temporada':'navidad'}],
            'resumen_temporadas':[],'entrenado_en':'2026-11-15T00:00:00Z'}

def render(h,p,w=390):
    with sync_playwright() as playwright:
        kwargs={'args':['--no-sandbox','--disable-dev-shm-usage']}
        if Path('/usr/bin/chromium').exists(): kwargs['executable_path']='/usr/bin/chromium'
        browser=playwright.chromium.launch(**kwargs)
        try:
            page=browser.new_page(viewport={'width':w,'height':900})
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.set_content(re.sub(r'<script\b[^>]*>.*?</script>','',HTML,flags=re.I|re.S))
            page.add_style_tag(content=CSS)
            page.add_script_tag(content=FAKE_JS)
            page.evaluate('(payload)=>{window.__mockHistory=payload[0];window.__mockPrediction=payload[1]}',[h,p])
            page.add_script_tag(content=JS)
            page.wait_for_function("!document.querySelector('#pred-estado').textContent.includes('Cargando')",timeout=12000)
            return {'source':page.locator('#fuente-prediccion').inner_text(),
                    'notice_hidden':page.locator('#aviso-sintetico').evaluate('(e)=>e.hidden'),
                    'preliminary_hidden':page.locator('#aviso-preliminar').evaluate('(e)=>e.hidden'),
                    'demo_hidden':page.locator('#demo-aislada').evaluate('(e)=>e.hidden'),
                    'main_lines':page.locator('#grafico polyline').count(),
                    'demo_lines':page.locator('#grafico-demo polyline').count(),
                    'status':page.locator('#pred-estado').inner_text(),
                    'cards':page.locator('#hist-categorias article').count(),
                    'last':page.locator('#hist-ultimo').inner_text(),
                    'smape':page.locator('#metrica-smape').inner_text(),
                    'no_overflow':page.evaluate('document.documentElement.scrollWidth <= window.innerWidth+1'),
                    'errors':errors}
        finally:browser.close()

@pytest.mark.parametrize('months',[0,10,25])
def test_historial_real_permanente(months):
    r=render(hist('real',months),pred('real',months<24))
    assert 'Ventas reales' in r['source'] and r['notice_hidden']
    assert r['demo_hidden'] and r['cards']==1 and not r['errors'] and r['no_overflow']
    assert r['main_lines']==(0 if months==0 else 1 if months<24 else 2)
    if months<24:
        assert f'Faltan {24-months} meses' in r['status']
        assert r['smape']=='—'
    else: assert r['smape']=='±10.0 %'

def test_estimacion_preliminar_no_validada():
    r=render(hist('real',14,preliminary=True),pred('real',True))
    assert r['main_lines']==2 and not r['preliminary_hidden']
    assert r['smape']=='—'

def test_demostracion_separada_no_mezcla_historial():
    r=render(hist('real',10),pred('sintetica'))
    assert r['main_lines']==1 and r['demo_lines']==1 and not r['demo_hidden']
    assert not r['notice_hidden'] and 'proyección de referencia' in r['status'].lower()

def test_historial_sintetico_unico():
    r=render(hist('sintetica',36),pred('sintetica'),1440)
    assert r['main_lines']==2 and r['demo_hidden']
    assert 'Histórico consolidado del sistema' in r['source'] and not r['errors']
