"""Regresión estática de identificadores y atributos antes/después."""
import json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
HTML=ROOT/'frontend'
BEFORE=json.loads((ROOT/'docs/testing/html-selectores-antes.json').read_text())

def test_ids_preservados():
    for name,meta in BEFORE.items():
        p=(HTML/'admin'/name) if (HTML/'admin'/name).exists() else HTML/name
        text=p.read_text(encoding='utf-8')
        now=set(re.findall(r'\bid=["\']([^"\']+)',text))
        old={x for x in meta['ids'] if not x.startswith('${')}
        if name == 'dashboard.html' and 'sobreNosotros' in old and 'sobre-nosotros' in now:
            old.remove('sobreNosotros')
            old.add('sobre-nosotros')
        if name == 'logs.html' and 'nav-auditoria' in old and 'nav-logs' in now:
            old.remove('nav-auditoria')
            old.add('nav-logs')
        missing=old-now
        assert not missing,(name,'ids eliminados:',sorted(missing))

def test_data_preservados():
    for name,meta in BEFORE.items():
        p=(HTML/'admin'/name) if (HTML/'admin'/name).exists() else HTML/name
        text=p.read_text(encoding='utf-8')
        now=set(re.findall(r'\bdata-[\w-]+(?==)',text))
        assert set(meta['data'])<=now,(name,sorted(set(meta['data'])-now))

def test_menu_admin_uniforme():
    navs=[]
    for p in sorted((HTML/'admin').glob('*.html')):
        s=p.read_text()
        m=re.search(r'<nav class="topbar-nav"[^>]*>(.*?)</nav>',s,re.S)
        assert m,p
        labels=re.findall(r'(?:<button|<a)\b[^>]*class="pill[^>]*>(.*?)</(?:button|a)>',m.group(1),re.S)
        labels=[re.sub(r'<[^>]+>','',x).strip() for x in labels]
        navs.append((p.name,labels))
    assert all(x[1]==navs[0][1] for x in navs),navs
    assert navs[0][1]==['Banners','Sobre Nosotros','FAQ','Categorías','Cupones','Productos','Pedidos','Reportes','Auditoría','Predicciones','Clientes y stock']

def test_unicidad_ids_en_todos_los_html():
    from collections import Counter
    pages = list(HTML.glob('*.html')) + list((HTML / 'admin').glob('*.html'))
    for p in pages:
        text = p.read_text(encoding='utf-8')
        text_clean = re.sub(r'<script\b[^>]*>.*?</script>', '', text, flags=re.S|re.I)
        ids = [i for i in re.findall(r'\bid=["\']([^"\']+)', text_clean) if not i.startswith('${')]
        dups = [k for k, v in Counter(ids).items() if v > 1]
        assert not dups, f'{p.name} tiene IDs duplicados: {dups}'
