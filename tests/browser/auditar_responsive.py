"""Auditoría reproducible de HTML/CSS con Chromium y datos API simulados."""
import json,re,csv,base64,os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
FRONT=ROOT/'frontend'
PAGES=sorted(FRONT.glob('*.html'))+sorted((FRONT/'admin').glob('*.html'))
PAGES += [p for p in (FRONT/'admin').glob('predicciones.html') if p not in PAGES]
WIDTHS=[360,390,768,1024,1440]
if os.getenv('PAGES'):
    selected=set(os.getenv('PAGES').split(','))
    PAGES=[p for p in PAGES if p.name in selected]
if os.getenv('WIDTHS'):
    WIDTHS=[int(x) for x in os.getenv('WIDTHS').split(',')]
PRODUCTOS=list(csv.DictReader((ROOT/'data/processed/productos.csv').open(encoding='utf-8')))[:6]
MARC=base64.b64encode((FRONT/'images/placeholder-producto.webp').read_bytes()).decode('ascii')
MARCADOR='data:image/webp;base64,'+MARC
BANNER='data:image/webp;base64,'+base64.b64encode((ROOT/'backend/seed-images/banner/banner-propio-02-1.webp').read_bytes()).decode('ascii')
DATOS=[{'id':int(x['producto_id']),'nombre':x['nombre'],'precio':float(x['precio_bs']),'stock':8,'fotos':[{'url':MARCADOR}]} for x in PRODUCTOS]
OUT=ROOT/'docs/reportes/capturas';OUT.mkdir(parents=True,exist_ok=True)

# Simula datos públicos sin leer secretos ni conectarse al backend.
MOCK_JS=r'''window.fetch=async(url,opt={})=>{
  const u=String(url);
  let data=[];
  if(u.includes('data-demo')) data=window.__historia||[];
  else if(u.includes('predicciones')) data={version_modelo:'demo',entrenado_en:'2026-11-14',datos_sinteticos:true, metricas:{mae:2000,smape:15,baseline_smape:17.91},predicciones:[{periodo:'2026-11',grupo:'total',ventas_estimadas_bs:12000,intervalo_bs:[9000,15000],temporada:'navidad'}],resumen_temporadas:[{temporada:'navidad',ventas_estimadas_bs:12000,vs_promedio_pct:20}]};
  else if(u.includes('/api/productos')) data={productos:window.__productos};
  else if(u.includes('/api/categorias')) data={categorias:window.__categorias};
  else if(u.includes('sesion')) data={id:1,rol:'ADMIN',valido:true};
  else if(u.includes('/api/banner')) data={banners:[{id:1,imagenUrl:window.__banner,titulo:'Calidad para tu hogar',subtitulo:'Organiza tu día'}]};
  return {ok:true,status:200,json:async()=>data,text:async()=>JSON.stringify(data)};
};
window.Chart=class{constructor(){} update(){} destroy(){}};'''

def screenshot(page,w,name):
    if os.getenv('CAPTURES')=='1' and w in (390,1440) and name in ('index.html','dashboard.html','reportes.html','predicciones.html'):
        page.screenshot(path=str(OUT/f'{name[:-5]}-{w}-despues.png'),full_page=False,timeout=20000)

def main():
    results=[]
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
        for path in PAGES:
            html=path.read_text(encoding='utf-8')
            # Ejecutar el JS heredado explícitamente después de instalar las simulaciones.
            sources=re.findall(r'<script\b[^>]*src=["\']([^"\']+)["\'][^>]*>\s*</script>',html,re.I)
            inline=re.findall(r'<script\b(?![^>]*\bsrc=)[^>]*>(.*?)</script>',html,re.S|re.I)
            stripped=re.sub(r'<script\b[^>]*>.*?</script>','',html,flags=re.S|re.I)
            for w in WIDTHS:
                page=browser.new_page(viewport={'width':w,'height':900},device_scale_factor=1)
                errors=[]
                page.on('pageerror',lambda e:errors.append(str(e)[:140]))
                page.on('console',lambda m:errors.append(m.text[:140]) if m.type=='error' else None)
                page.add_init_script(MOCK_JS)
                # Shim sólo para el origen about:blank usado en set_content; no cambia JS de aplicación.
                page.add_init_script("""(() => {const m=new Map([['admin_token','demo-token'],['admin_rol','ADMIN'],['token','client-token'],['rol','CLIENTE']]);Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}})})()""")
                try:
                    page.route('**/*',lambda route:route.fulfill(status=200,body='',content_type='text/css'))
                    page.set_content(stripped,wait_until='domcontentloaded',timeout=12000)
                    # CSS normal de la aplicación, sin peticiones a CDN.
                    for css in ['main.css','home.css','carrito.css','admin.css','animations.css','responsive-v2.css','predicciones.css']:
                        f=FRONT/'css'/css
                        if f.exists():
                            text=re.sub(r'@import\s+url\([^;]+;','',f.read_text(encoding='utf-8'))
                            page.add_style_tag(content=text)
                    page.add_script_tag(content="""(() => {const m=new Map([['admin_token','demo-token'],['admin_rol','ADMIN'],['token','client-token'],['rol','CLIENTE']]);Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}})})()""")
                    page.add_script_tag(content='window.__productos='+json.dumps(DATOS,ensure_ascii=False)+';window.__categorias='+json.dumps([{'id':i+1,'nombre':v} for i,v in enumerate(['conservación','cocina','loncheras','botellas','servir'])],ensure_ascii=False)+';window.__marcador='+json.dumps(MARCADOR)+';window.__banner='+json.dumps(BANNER)+';')
                    page.add_script_tag(content=MOCK_JS)
                    for src in sources:
                        f=FRONT/src.lstrip('/')
                        if f.exists():
                            try:page.add_script_tag(content=f.read_text(encoding='utf-8'))
                            except Exception as e: errors.append('script:'+str(e)[:100])
                    for src in inline:
                        if src.strip():
                            try:page.add_script_tag(content=src)
                            except Exception as e:errors.append('inline:'+str(e)[:100])
                    page.evaluate("document.dispatchEvent(new Event('DOMContentLoaded',{bubbles:true}))")
                    page.add_style_tag(content='*,*::before,*::after{animation:none!important;transition:none!important;}')
                    page.wait_for_timeout(70)
                    measured=page.evaluate('''() => {
                      const arr=[...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]),select,textarea')].filter(x=>x.getClientRects().length && getComputedStyle(x).visibility!=='hidden');
                      const controls=[...document.querySelectorAll('button,.pill,.btn,[role="button"]')].filter(x=>x.getClientRects().length && getComputedStyle(x).visibility!=='hidden');
                      return {overflow:document.documentElement.scrollWidth-innerWidth,
                        smallInputs:arr.filter(x=>parseFloat(getComputedStyle(x).fontSize)<16).length,
                        smallTargets:controls.filter(x=>{let r=x.getBoundingClientRect();return r.width<44||r.height<44}).length,
                        controls:controls.length,inputs:arr.length,smallInputDetails:arr.filter(x=>parseFloat(getComputedStyle(x).fontSize)<16).map(x=>`${getComputedStyle(x).fontSize} `+x.outerHTML.slice(0,130)), smallTargetDetails:controls.filter(x=>{let r=x.getBoundingClientRect();return r.width<44||r.height<44}).map(x=>`${x.getBoundingClientRect().width.toFixed(1)}x${x.getBoundingClientRect().height.toFixed(1)} `+x.outerHTML.slice(0,180))};}''')
                    screenshot(page,w,path.name)
                    results.append({'pagina':str(path.relative_to(FRONT)),'ancho':w,**measured,'errores':errors[:5]})
                except Exception as e:
                    results.append({'pagina':str(path.relative_to(FRONT)),'ancho':w,'error':str(e)[:300]})
                finally:page.close()
        browser.close()
    (ROOT/'docs/reportes/auditoria-responsive.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
    print('Muestras:',len(results),'desbordes:',sum(x.get('overflow',0)>1 for x in results),
          'inputs_pequenos:',sum(x.get('smallInputs',0)>0 for x in results),
          'targets_pequenos:',sum(x.get('smallTargets',0)>0 for x in results),
          'con_errores:',sum(bool(x.get('errores') or x.get('error')) for x in results))
    for r in results:
        if r.get('overflow',0)>1:print('OVERFLOW',r['pagina'],r['ancho'],r['overflow'])
    return results
if __name__=='__main__': main()
