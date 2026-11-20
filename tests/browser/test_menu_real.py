"""Menú móvil: ejecuta header.js original, sin reemplazar lógica."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
FRONT=Path(__file__).resolve().parents[2]/'frontend'

def test_menu_hamburguesa_real():
    html=re.sub(r'<script\b[^>]*>.*?</script>','',(FRONT/'index.html').read_text(),flags=re.S|re.I)
    with sync_playwright() as p:
        kwargs={'args':['--no-sandbox']}
        if Path('/usr/bin/chromium').exists(): kwargs['executable_path']='/usr/bin/chromium'
        browser=p.chromium.launch(**kwargs)
        try:
            page=browser.new_page(viewport={'width':390,'height':844})
            page.route('**/*',lambda route:route.fulfill(status=200,body='',content_type='text/css'))
            page.set_content(html,wait_until='domcontentloaded')
            for name in ('main.css','home.css','responsive-v2.css'):
                css=(FRONT/'css'/name).read_text()
                css=re.sub(r'@import\s+url\([^;]+;','',css)
                page.add_style_tag(content=css)
            page.add_script_tag(content="""Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:()=>null}})""")
            page.add_script_tag(content=(FRONT/'js/header.js').read_text())
            page.evaluate("document.dispatchEvent(new Event('DOMContentLoaded',{bubbles:true}))")
            page.locator('#headerBurger').click()
            assert 'open' in page.locator('#headerNav').get_attribute('class')
            assert 'active' in page.locator('#navOverlay').get_attribute('class')
            page.locator('#navOverlay').dispatch_event('click')
            assert 'open' not in page.locator('#headerNav').get_attribute('class')
            page.close()
        finally:browser.close()
