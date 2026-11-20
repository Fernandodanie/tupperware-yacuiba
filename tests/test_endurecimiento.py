"""Pruebas estáticas que no sustituyen Compose/Docker ni TLS reales."""
from pathlib import Path
import re
import yaml
ROOT=Path(__file__).resolve().parents[1]

class Loader(yaml.SafeLoader):pass
Loader.add_constructor('!reset',lambda loader,node: loader.construct_sequence(node) if isinstance(node,yaml.SequenceNode) else None)

def test_compose_produccion_parsea_y_solo_caddy_publica():
    base=yaml.safe_load((ROOT/'docker-compose.yml').read_text())
    prod=yaml.load((ROOT/'docker-compose.prod.yml').read_text(),Loader=Loader)
    assert set(base['services'])=={'db','backend','frontend','ml-service'}
    assert set(prod['services'])=={'db','backend','frontend','ml-service','caddy'}
    assert not any('ports' in base['services'][x] for x in ('db','backend','ml-service'))
    assert prod['services']['frontend']['ports']==[]
    assert {str(x) for x in prod['services']['caddy']['ports']}=={'80:80','443:443','443:443/udp'}
    assert prod['services']['backend']['environment']['NODE_ENV']=='production'

def test_cabeceras_csp_fonts_y_healthchecks():
    sec=(ROOT/'frontend/security-headers.conf').read_text()
    assert 'Content-Security-Policy-Report-Only' in sec
    cfg=(ROOT/'frontend/nginx.conf').read_text()
    assert 'location ^~ /fonts/' in cfg and 'max-age=31536000' in cfg
    assert 'proxy_set_header Host $http_host;' in cfg
    assert 'proxy_set_header X-Forwarded-Proto $proxy_original_scheme;' in cfg
    assert 'map $http_x_forwarded_proto' in cfg
    docker=(ROOT/'frontend/Dockerfile').read_text()
    assert 'npm install' in docker and '@fontsource/inter@5.2.8' in docker and '@fontsource/playfair-display@5.2.8' in docker
    compose=yaml.safe_load((ROOT/'docker-compose.yml').read_text())
    assert 'healthcheck' in compose['services']['frontend']
    assert 'healthcheck' in compose['services']['ml-service']
    assert compose['services']['frontend']['depends_on']['backend']['condition']=='service_healthy'

def test_sin_referencias_a_google_fonts_en_html():
    front=ROOT/'frontend'
    paginas=list(front.glob('*.html'))+list((front/'admin').glob('*.html'))
    assert len(paginas)==18
    for pagina in paginas:
        html=pagina.read_text()
        assert 'fonts.googleapis.com' not in html and 'fonts.gstatic.com' not in html
        assert '/css/local-fonts.css' in html
    for css in (front/'css').glob('*.css'):
        assert 'fonts.googleapis.com' not in css.read_text()
    local=(front/'css/local-fonts.css').read_text()
    assert local.count('@font-face')==18
    assert local.count('font-style: italic')==4

def test_importador_no_se_ejecuta_al_arrancar_y_plantilla_es_ficticia():
    doc=(ROOT/'docs/plantilla-catalogo.csv').read_text()
    assert 'DEMO FICTICIO' in doc and doc.count('DEMO FICTICIO')==5
    assert 'importar-catalogo' not in (ROOT/'backend/scripts/start-container.js').read_text()
    assert 'RUN_INITIAL_SEED: ${RUN_INITIAL_SEED:-false}' in (ROOT/'docker-compose.yml').read_text()

def test_logica_cors_y_no_x_powered_by():
    src=(ROOT/'backend/src/app.js').read_text()
    assert "app.disable('x-powered-by')" in src
    assert 'controlarOrigen' in src
    assert "express.json({ limit: '64kb' })" in src
    assert 'limitarRegistro' in (ROOT/'backend/src/modules/auth/auth.routes.js').read_text()
    assert 'limitarSubida' in (ROOT/'backend/src/config/multer.js').read_text()
