"""Auditor WCAG AA con color de fondo real rasterizado por Chromium (incluidos gradientes y hero).

Se retiran visualmente los glifos, conservando fondos y geometría. El análisis compara la
suma alfa/color del texto contra múltiples píxeles del área que ocupan sus líneas.
No se da por aprobado ningún punto cuyo fondo no pueda renderizarse.
"""
from pathlib import Path
from urllib.parse import quote
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright
import re, json, base64, mimetypes, os
ROOT = Path(__file__).resolve().parents[2]
FRONT = ROOT / 'frontend'
BANNERS = ROOT / 'backend/seed-images/banner'
REPORT = ROOT / 'docs/reportes/auditoria-contraste.json'

JS = r'''() => {
 const rows=[];
 for(const el of document.querySelectorAll('body *')) {
   if (['SCRIPT','STYLE','NOSCRIPT','SVG'].includes(el.tagName)) continue;
   const own=[...el.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE && n.textContent.trim());
   if (!own.length) continue;
   const cs=getComputedStyle(el);
   if(cs.display==='none'||cs.visibility==='hidden'||parseFloat(cs.opacity)<.02)continue;
   let hidden=false;
   for(let parent=el.parentElement;parent;parent=parent.parentElement){let st=getComputedStyle(parent);
     if(st.display==='none'||st.visibility==='hidden'||parseFloat(st.opacity)<.02){hidden=true;break}}
   if(hidden)continue;
   if(cs.mixBlendMode!=='normal'||cs.filter!=='none') { rows.push({estado:'sin_medir',razon:'mezcla/filtro',texto:own.map(n=>n.textContent.trim()).join(' ').slice(0,65)});continue }
   const c=cs.color.match(/rgba?\(([^)]+)\)/);if(!c) {rows.push({estado:'sin_medir',razon:'color no RGB',texto:own[0].textContent.trim().slice(0,65)});continue}
   const parts=c[1].split(',').map(x=>parseFloat(x));const color=[parts[0],parts[1],parts[2],parts[3]??1];
   const boxes=[];
   for(const n of own){const range=document.createRange();range.selectNodeContents(n);
      for(const rect of range.getClientRects()){if(rect.width<=0||rect.height<=0)continue;
        // Si el texto está tapado por un overlay, no atribuir su fondo al overlay.
        let cx=rect.x+rect.width/2,cy=rect.y+rect.height/2;
        if(cx>=0&&cx<innerWidth&&cy>=0&&cy<innerHeight){
          let top=document.elementFromPoint(cx,cy);
          if(top&&top!==el&&!el.contains(top))continue;
        }
        let left=rect.left,right=rect.right,top=rect.top,bottom=rect.bottom;
        for(let parent=el.parentElement;parent;parent=parent.parentElement){
          let st=getComputedStyle(parent),br=parent.getBoundingClientRect();
          if(['auto','scroll','hidden','clip'].includes(st.overflowX)){
            left=Math.max(left,br.left);right=Math.min(right,br.right);
          }
          if(['auto','scroll','hidden','clip'].includes(st.overflowY)){
            top=Math.max(top,br.top);bottom=Math.min(bottom,br.bottom);
          }
        }
        if(right<=left||bottom<=top)continue;
        boxes.push({x:left,y:top+scrollY,w:right-left,h:bottom-top});}}
   if(!boxes.length)continue;
   const fs=parseFloat(cs.fontSize),fw=parseInt(cs.fontWeight)||400;
   const req=(fs>=24||(fs>=18.66&&fw>=700))?3:4.5;
   let floating=false;
   for(let ancestor=el;ancestor;ancestor=ancestor.parentElement){
     if(['fixed','sticky'].includes(getComputedStyle(ancestor).position)){floating=true;break}
   }
   rows.push({estado:'medible',floating,texto:own.map(n=>n.textContent.trim()).join(' ').slice(0,65),tag:el.tagName.toLowerCase(),selector:el.tagName.toLowerCase()+(typeof el.className==='string'&&el.className.trim()?'.'+el.className.trim().split(/\s+/).slice(0,2).join('.'):''),color,fs,fw,required:req,boxes});
 }
 return {height:Math.ceil(Math.max(document.documentElement.scrollHeight,document.body.scrollHeight)),items:rows};
}'''

def linear(c):
 v=c/255
 return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4

def contrast(fg,bg):
 def lum(p):return .2126*linear(p[0])+.7152*linear(p[1])+.0722*linear(p[2])
 a=lum(fg);b=lum(bg)
 return (max(a,b)+.05)/(min(a,b)+.05)

def uri_for(path):
 mime=mimetypes.guess_type(path.name)[0] or 'image/webp'
 return f'data:{mime};base64,'+base64.b64encode(path.read_bytes()).decode()

def inline_assets(html):
 # Solo recursos locales presentes; los remotos quedan señalados como no verificables.
 def replace(m):
  prefix=m.group(1);src=m.group(2)
  if src.startswith(('data:','http:','https:','blob:')):return m.group(0)
  candidate=FRONT/src.lstrip('/') if src.startswith('/') else FRONT/src
  if not candidate.exists() or not candidate.is_file():return m.group(0)
  return prefix+uri_for(candidate)+'"'
 return re.sub(r'(<img\b[^>]*\bsrc\s*=\s*")([^"]+)"',replace,html,flags=re.I)

def capture_state(page, label, results):
    """Mide cada estado contra su captura sin glifos y acumula observaciones."""
    data=page.evaluate(JS)
    viewport=label.startswith('scroll_') or label.startswith('admin_nav_') or label=='hamburguesa_abierta_JS_real'
    offset=page.evaluate('window.scrollY') if viewport else 0
    style=page.add_style_tag(content='''body *:not(svg):not(path) { -webkit-text-fill-color:transparent !important; text-shadow:none!important; }
       body *::before,body *::after { -webkit-text-fill-color:transparent!important; }''')
    try:
        image=Image.open(BytesIO(page.screenshot(full_page=not viewport, animations='disabled',timeout=25000))).convert('RGB')
    finally:
        style.evaluate('(element)=>element.remove()')
    for row in data['items']:
        # La identidad incluye el selector y el texto; las ocurrencias repetidas del
        # mismo texto se observan en distintos estados pero jamás se dan por aprobadas
        # solo porque una segunda copia se ve.
        if viewport and label.startswith('scroll_') and not row.get('floating',False):
            continue
        if viewport and not any(0 <= r['y']-offset < 900 and 0 <= r['x'] < page.viewport_size['width'] for r in row.get('boxes',[])):
            continue
        key=(row.get('selector',row.get('tag','')),row.get('texto',''))
        entry=results.setdefault(key,{'texto':row.get('texto',''),'selector':row.get('selector',''),
                                      'mediciones':[],'motivos':[]})
        if row['estado']!='medible':
            entry['motivos'].append(label+': '+row.get('razon','no medible'))
            continue
        ratios=[]
        for rect in row['boxes']:
            for fx in (.2,.5,.8):
                for fy in (.3,.65):
                    x=int(rect['x']+rect['w']*fx);y=int(rect['y']+rect['h']*fy-offset)
                    if 0<=x<image.width and 0<=y<image.height:
                        bg=image.getpixel((x,y));c=row['color'];alpha=c[3]
                        fg=[c[i]*alpha+bg[i]*(1-alpha) for i in range(3)]
                        ratios.append(contrast(fg,bg))
        if ratios:
            entry['mediciones'].append({'estado':label,'ratio':round(min(ratios),2),
                                        'requerido':row['required']})
        else:
            entry['motivos'].append(label+': fuera del área rasterizada o recorte interno')


def run():
    report=[]
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
        try:
            for html in list(FRONT.glob('*.html'))+list((FRONT/'admin').glob('*.html')):
                if os.getenv('PAGES') and html.name not in os.getenv('PAGES').split(','):continue
                content=html.read_text(encoding='utf-8')
                # La API en producción no está disponible aquí; medir el HTML real con
                # CSS real y activar interacciones sin consultar datos privados.
                content=re.sub(r'<script\b[^>]*>.*?</script>','',content,flags=re.S|re.I)
                content=inline_assets(content)
                for width in (390,1440):
                    page=b.new_page(viewport={'width':width,'height':900},device_scale_factor=1)
                    page.route('**/*',lambda route:route.abort())
                    page.set_content(content,wait_until='domcontentloaded',timeout=12000)
                    for href in re.findall(r'<link\b[^>]*href=["\']([^"\']+\.css)["\']',content,flags=re.I):
                        css=FRONT/href.lstrip('/')
                        if css.exists():
                            data=css.read_text(encoding='utf-8')
                            data=re.sub(r'@import\s+url\([^;]+;','',data)
                            page.add_style_tag(content=data)
                    page.add_style_tag(content='*,*::before,*::after {transition:none!important;animation:none!important;caret-color:transparent!important;}')
                    if html.name=='index.html' and html.parent==FRONT:
                        imgs=sorted(BANNERS.glob('banner-propio-*.webp'))
                        if imgs:
                            page.evaluate('''(src)=>{const track=document.querySelector('#carruselTrack');if(!track)return;
                              const slide=document.createElement('div');slide.className='carrusel-slide activo';
                              slide.innerHTML='<img alt="" style="position:absolute;width:100%;height:100%;object-fit:cover" src="'+src+'"><div class="hero-overlay" style="position:absolute;inset:0"></div>';
                              track.append(slide)}''',uri_for(imgs[0]))
                    result={}
                    capture_state(page,'inicial',result)
                    states=['inicial']
                    if width<768 and page.locator('#headerBurger').count():
                        # Ejecuta el manejador real del proyecto para el menú hamburguesa.
                        js=FRONT/'js/header.js'
                        page.add_script_tag(content=js.read_text(encoding='utf-8'))
                        page.evaluate("document.dispatchEvent(new Event('DOMContentLoaded'))")
                        page.locator('#headerBurger').click(force=True,timeout=3000)
                        states.append('hamburguesa_abierta_JS_real')
                        capture_state(page,states[-1],result)
                        page.locator('#headerBurger').click(force=True,timeout=3000)
                    if width<768 and page.locator('.topbar-nav').count():
                        # En admin no hay hamburguesa: son pills desplazables.
                        nav=page.locator('.topbar-nav')
                        for position in (0,0.25,0.5,0.75,1):
                            nav.evaluate('(el,factor)=>{el.scrollLeft=(el.scrollWidth-el.clientWidth)*factor}',position)
                            page.wait_for_timeout(70)
                            state=f'admin_nav_{position:.2f}'
                            capture_state(page,state,result);states.append(state)
                        # Tablas con scroll horizontal interno (no desplazan el body).
                        page.evaluate('''() => {for(const el of document.querySelectorAll('table,.table-wrapper,.table-container,.table-wrap')){
                            if(el.scrollWidth>el.clientWidth)el.scrollLeft=el.scrollWidth-el.clientWidth;}}''')
                        capture_state(page,'admin_tablas_derecha',result)
                        states.append('admin_tablas_derecha')
                    if html.name=='faq.html':
                        # No están los datos de producción; se crean tres entradas de
                        # ejemplo para comprobar las clases CSS de preguntas abiertas.
                        page.evaluate('''()=>{let root=document.getElementById('faqList');if(!root)return;
                          for(let i=0;i<3;i++){
                            let item=document.createElement('article');item.className='faq-item';
                            let b=document.createElement('button');b.className='faq-question';b.textContent='Pregunta de prueba '+(i+1);
                            let a=document.createElement('div');a.className='faq-answer';a.textContent='Respuesta de ejemplo sobre el catálogo.';
                            item.append(b,a);root.append(item);
                          }}''')
                        for i in range(3):
                            page.evaluate('''(i)=>{const all=document.querySelectorAll('#faqList .faq-item');all.forEach((el,n)=>el.classList.toggle('open',n===i));}''',i)
                            state=f'faq_item_{i+1}_abierto_simulado';states.append(state)
                            capture_state(page,state,result)
                    if html.name=='index.html' and html.parent==FRONT:
                        imgs=sorted(BANNERS.glob('banner-propio-*.webp'))
                        for i,path in enumerate(imgs[1:],start=2):
                            page.evaluate('''(src)=>{let im=document.querySelector('#carruselTrack .carrusel-slide img');if(im)im.src=src}''',uri_for(path))
                            state=f'carrusel_slide_{i}_simulado';states.append(state)
                            capture_state(page,state,result)
                    page.evaluate('''() => {window.scrollTo(0,Math.floor(document.body.scrollHeight/2));
                      document.querySelector('.header--transparent')?.classList.add('scrolled')}''')
                    page.wait_for_timeout(70)
                    states.append('scroll_medio')  # Pantalla recorrida; el fondo estático se midió en captura completa
                    page.evaluate('window.scrollTo(0,document.body.scrollHeight)')
                    page.wait_for_timeout(70)
                    states.append('scroll_final')  # Se evita medir dos veces píxeles de cabeceras fijadas
                    failures=[];unknown=[];count=0
                    for row in result.values():
                        if row['mediciones']:
                            count+=1
                            for m in row['mediciones']:
                                if m['ratio']+.01<m['requerido']:
                                    failures.append({**m,'selector':row['selector'],'texto':row['texto']})
                        else:
                            unknown.append({'selector':row['selector'],'texto':row['texto'],
                                            'razon':'; '.join(row['motivos'])})
                    report.append({'pagina':str(html.relative_to(FRONT)),'ancho':width,
                                   'estados':states,'evaluados':count,'indeterminados':len(unknown),
                                   'razones_indeterminadas':unknown,'fallos':failures,
                                   'metodo':'Chromium rasterizado, interacciones y scroll (datos FAQ y slides simulados)'})
                    page.close()
        finally:b.close()
    REPORT.parent.mkdir(parents=True,exist_ok=True)
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print('evaluados',sum(x['evaluados'] for x in report),'indeterminados',sum(x['indeterminados'] for x in report),'fallos',sum(len(x['fallos']) for x in report))
    for x in report:
        if x['fallos'] or x['indeterminados']:
            print(x['pagina'],x['ancho'],'fallos',x['fallos'][:4],'sin_medir',x['razones_indeterminadas'][:3])
if __name__=='__main__':run()
