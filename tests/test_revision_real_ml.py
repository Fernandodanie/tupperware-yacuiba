"""Verificaciones estáticas complementarias (NO reemplazan Docker/PostgreSQL)."""
from pathlib import Path
import re
import yaml
ROOT=Path(__file__).resolve().parents[1]

def test_fuentes_cursivas_y_pesos_minimos():
    css=(ROOT/'frontend/css/local-fonts.css').read_text()
    docker=(ROOT/'frontend/Dockerfile').read_text()
    assert css.count('@font-face')==18
    for s in ['latin','latin-ext']:
        for w in (400,700):
            name=f'playfair-display-{s}-{w}-italic.woff2'
            assert name in css
            assert 'for style in normal italic' in docker
    assert 'playfair-display-latin-500-normal.woff2' not in css
    assert 'playfair-display-latin-600-normal.woff2' in css
    assert '@fontsource/inter@5.2.8' in docker
    assert '@fontsource/playfair-display@5.2.8' in docker

def test_hsts_reducido_y_cabecera_fuentes_unica():
    caddy=(ROOT/'Caddyfile').read_text()
    assert 'max-age=300' in caddy
    assert 'includeSubDomains' not in caddy and 'preload' not in caddy
    nginx=(ROOT/'frontend/nginx.conf').read_text()
    block=nginx.split('location ^~ /fonts/')[1].split('}',1)[0]
    assert block.count('Cache-Control')==1 and 'expires' not in block

def test_rol_readonly_y_compose_ml():
    sql=(ROOT/'scripts/crear-rol-lectura-ml.sql').read_text()
    assert 'NOINHERIT' in sql and 'REVOKE ALL PRIVILEGES' in sql
    for allowed in ['"Pedido"','"ItemPedido"','"Producto"','"Categoria"']:
        assert allowed in sql
    for forbidden in ['Usuario','Direccion','LogAuditoria']:
        assert 'has_column_privilege' in sql and forbidden in sql
    c=yaml.safe_load((ROOT/'docker-compose.yml').read_text())
    ml=c['services']['ml-service']
    assert 'ML_DATABASE_URL' in ml['environment']
    assert 'ports' not in ml
    assert any(':ro' in str(x) for x in ml['volumes'])
    assert 'DATA_SOURCE: ${DATA_SOURCE:-csv}' in (ROOT/'docker-compose.yml').read_text()

def test_solo_csv_o_db_y_js_no_historico_inventado():
    model=(ROOT/'ml-service/app/model.py').read_text()
    panel=(ROOT/'frontend/js/predicciones.js').read_text()
    assert "('csv','db')" in model
    assert "if snapshot is not None and snapshot['meses_historial']<24" in model
    assert "/api/admin/predicciones/historial" in panel
    assert "/data-demo/serie-mensual" not in panel
    assert "prediction.fuente==='sintetica'" in panel
    assert 'historial real' in panel.lower()
