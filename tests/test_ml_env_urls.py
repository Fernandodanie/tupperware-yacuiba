"""Valida ejemplos ML con el parser REAL de libpq (psycopg).

La ausencia de psycopg no se sustituye por un parser casero: en ese caso SKIP.
"""
from pathlib import Path
import re
import pytest
ROOT=Path(__file__).resolve().parents[1]

def test_ml_conninfo_ejemplos_psycopg():
    psycopg=pytest.importorskip('psycopg',reason='Se necesita psycopg para la comprobación libpq real')
    from psycopg.conninfo import conninfo_to_dict
    paths=[ROOT/'.env.example',ROOT/'README.md',ROOT/'docs/DESPLIEGUE.md',
           ROOT/'docs/VERSION-INTEGRADA.md',ROOT/'ml-service/README.md']
    examples=[]
    for path in paths:
        t=path.read_text()
        for u in re.findall(r'ML_DATABASE_URL=(postgresql://[^\s`]+)',t):
            examples.append((str(path.relative_to(ROOT)),u))
            parsed=conninfo_to_dict(u)
            assert parsed.get('user')=='ml_lectura'
            assert parsed.get('host')=='db'
            assert parsed.get('sslmode')=='disable'
            assert 'schema' not in parsed
    assert len(examples)>=2, 'Se esperan ejemplos en .env y docs'


def test_ml_urls_estaticas_sin_parametro_prisma():
    """Control estático adicional; no sustituye la validación libpq."""
    from urllib.parse import urlsplit,parse_qs
    files=[ROOT/'.env.example',ROOT/'README.md',ROOT/'docs/DESPLIEGUE.md',ROOT/'docs/VERSION-INTEGRADA.md']
    urls=[u for p in files for u in re.findall(r'ML_DATABASE_URL=(postgresql://[^\s`]+)',p.read_text())]
    assert len(urls)>=4
    for u in urls:
        parts=urlsplit(u)
        assert parts.username=='ml_lectura'
        assert parts.hostname=='db'
        assert parse_qs(parts.query)=={'sslmode':['disable']}
