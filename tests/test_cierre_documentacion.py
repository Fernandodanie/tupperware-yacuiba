"""Comprobaciones del cierre documental; no acceden a datos del negocio."""
from pathlib import Path
import hashlib

ROOT = Path(__file__).resolve().parents[1]


def test_guia_ordenada_en_10_pasos_y_evidencias():
    doc = (ROOT / 'docs/VALIDACION-FINAL.md').read_text()
    assert doc.index('Windows — PowerShell') < doc.index('Linux — Bash')
    for i in range(1, 11):
        assert f'## {i}. ' in doc, f'Falta paso PowerShell {i}'
        assert f'| {i} |' in doc, f'Falta comando Bash {i}'
    for text in ('PASS / FAIL / NO EJECUTADO', 'Error exacto censurado',
                 'Evidencia', 'docker compose down -v', 'COMPOSE_PROJECT_NAME',
                 'TUPPERWARE_TEST_PG_ISOLATED_CLUSTER'):
        assert text in doc


def test_panel_etiquetas_sin_editar_js():
    html = (ROOT / 'frontend/admin/predicciones.html').read_text()
    assert html.count('solo pedidos entregados') >= 3
    assert 'ML_DIAS_CIERRE' in html and '15 días' in html
    assert 'id="fuente-prediccion"' in html and 'id="demo-aislada"' in html
    js = (ROOT / 'frontend/js/predicciones.js').read_text()
    assert 'Ventas reales' in js and 'Histórico consolidado del sistema' in js


def test_lock_sin_modificar_y_documentado():
    digest = hashlib.sha256((ROOT / 'backend/package-lock.json').read_bytes()).hexdigest()
    assert digest == '61a9fe564d0a1fcf14faf529fd1ee730f16b04ae0bc3b11fd76e472fe1ed4ef5'
    assert digest in (ROOT / 'docs/VALIDACION-FINAL.md').read_text()
