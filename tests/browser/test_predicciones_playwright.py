"""La página nueva ejecuta su JS real en los cinco anchos previstos."""
import pytest
from test_historial_predicciones_playwright import render,hist,pred

@pytest.mark.parametrize('width',[360,390,768,1024,1440])
def test_responsive_panel_ml(width):
    r=render(hist('sintetica',36),pred('sintetica'),width)
    assert r['no_overflow'] and not r['errors']
    assert r['main_lines']==2 and r['cards']==1
