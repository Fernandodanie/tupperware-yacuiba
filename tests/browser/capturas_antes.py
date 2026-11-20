"""Fotografías HTML/CSS de referencia desde el ZIP original A.2 sin modificarlo."""
import zipfile,re
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
ZIP=Path('/mnt/data/tupperware-checkpoint-A2-integrado.zip')
OUT=ROOT/'docs/reportes/capturas'

def main():
    with zipfile.ZipFile(ZIP) as z:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
            try:
                for name in ('index.html','admin/dashboard.html','admin/reportes.html'):
                    html=z.read('tupperware-yacuiba/frontend/'+name).decode('utf-8')
                    html=re.sub(r'<script\b[^>]*>.*?</script>','',html,flags=re.S|re.I)
                    for w in (390,1440):
                        page=browser.new_page(viewport={'width':w,'height':900})
                        page.set_content(html)
                        for css in ('main.css','home.css','admin.css','animations.css','carrito.css'):
                            filename='tupperware-yacuiba/frontend/css/'+css
                            if filename in z.namelist():
                                text=z.read(filename).decode('utf-8')
                                text=re.sub(r'@import\s+url\([^;]+;','',text)
                                page.add_style_tag(content=text)
                        page.screenshot(path=str(OUT/f'{Path(name).stem}-{w}-antes.png'),full_page=False)
                        page.close()
            finally:browser.close()
if __name__=='__main__':main()
