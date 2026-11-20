"""Regresiones locales de seguridad: no se imprime ni pasa secreto en argv.

La prueba real de psql se activa SOLAMENTE con DSN y clúster aislado.
"""
from pathlib import Path
import base64
import os
import shutil
import subprocess

import pytest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'scripts/crear-rol-lectura-ml.sql'


@pytest.mark.skipif(os.name == 'nt', reason='Prueba shell Unix (.sh); en Windows se valida crear-rol-lectura-ml.ps1')
def test_creacion_shell_secreto_solo_por_stdin(tmp_path):
    fake = tmp_path / 'docker'
    fake.write_text('''#!/bin/sh
printf '%s\\n' "$@" > "$ARGS_FILE"
cat > "$STDIN_FILE"
''')
    fake.chmod(0o755)
    capture = tmp_path / 'args.txt'
    stdin_file = tmp_path / 'stdin.txt'
    password = "clave-privada-PRUEBAS-'á-1234"
    env = {**os.environ,
           'PATH': f'{tmp_path}:' + os.environ['PATH'],
           'POSTGRES_DB': 'test_ml', 'POSTGRES_USER': 'test_user',
           'ML_READONLY_PASSWORD': password, 'ARGS_FILE': str(capture),
           'STDIN_FILE': str(stdin_file)}
    result = subprocess.run(['bash', str(ROOT / 'scripts/crear-rol-lectura-ml.sh')],
                            cwd=ROOT, env=env, capture_output=True, text=True, timeout=12)
    assert result.returncode == 0, result.stderr
    args = capture.read_text()
    stdin = stdin_file.read_text()
    assert password not in args + stdin + result.stdout + result.stderr
    assert '--env' not in args and 'ml_password=' not in args
    assert '-X' in args and 'ON_ERROR_STOP=1' in args
    first = stdin.splitlines()[0]
    assert first.startswith(r'\set ml_password_b64 ')
    assert base64.b64decode(first.split(' ', 2)[2]).decode() == password
    assert r'\getenv ml_password' in stdin and 'char_length' in stdin


@pytest.mark.skipif(os.name == 'nt', reason='Prueba shell Unix (.sh); en Windows se valida crear-rol-lectura-ml.ps1')
@pytest.mark.parametrize('password', ['', 'abc', '123456789012345'])
def test_shell_rechaza_secretos_cortos_antes_de_docker(tmp_path, password):
    fake = tmp_path / 'docker'
    fake.write_text('#!/bin/sh\nexit 70\n')
    fake.chmod(0o755)
    env = {**os.environ, 'PATH': f'{tmp_path}:' + os.environ['PATH'],
           'POSTGRES_DB': 'test_ml', 'POSTGRES_USER': 'test_user',
           'ML_READONLY_PASSWORD': password}
    # La cadena vacía intenta pedir el secreto; sin TTY read termina sin ejecutarlo.
    result = subprocess.run(['bash', str(ROOT / 'scripts/crear-rol-lectura-ml.sh')],
                            cwd=ROOT, env=env, input='', capture_output=True, text=True, timeout=12)
    assert result.returncode != 0
    assert result.returncode != 70


def test_guardia_sql_y_estado_password():
    sql = SCRIPT.read_text()
    assert r'\if :{?ml_password}' in sql
    assert "char_length(:'ml_password') >= 16" in sql
    assert r'\getenv ml_password ML_READONLY_PASSWORD' in sql
    assert sql.index('char_length') < sql.index('CREATE ROLE')
    assert 'RAISE EXCEPTION' in sql and 'ON_ERROR_STOP on' in sql
    assert 'rolpassword IS NOT NULL' in sql
    assert 'rolpassword IS NOT NULL' in (ROOT / 'scripts/verificar-rol-ml.sql').read_text()


def test_powershell_envio_stdin_sin_secreto_en_argv():
    ps = (ROOT / 'scripts/crear-rol-lectura-ml.ps1').read_text()
    assert "[Convert]::ToBase64String" in ps
    assert r'\set ml_password_b64' in ps
    assert ' | & docker @argsCompose' in ps
    assert "'--env','ML_READONLY_PASSWORD'" not in ps
    assert 'ml_password=$pass' not in ps
    assert (ROOT / 'scripts/verificar-rol-ml.sh').exists()
    assert (ROOT / 'scripts/verificar-rol-ml.ps1').exists()


def test_guardia_psql_real_sin_cambiar_hash_si_falta_password():
    """Sólo en clúster aislado; psql devuelve 3 con ON_ERROR_STOP."""
    dsn = os.environ.get('TUPPERWARE_TEST_PG_DSN')
    if not dsn or os.environ.get('TUPPERWARE_TEST_PG_ISOLATED_CLUSTER') != 'CONFIRMO_AISLADO':
        pytest.skip('Sin DSN y confirmación de clúster PostgreSQL desechable aislado')
    if not shutil.which('psql'):
        pytest.skip('psql no instalado')
    psycopg = pytest.importorskip('psycopg')
    info = psycopg.conninfo.conninfo_to_dict(dsn)
    assert str(info.get('dbname', '')).endswith('_ml_test'), 'BD exclusiva de pruebas requerida'
    # Una BD _ml_test recién creada está vacía. Este ensayo modifica un rol GLOBAL
    # del clúster y necesita las tablas de la migración Prisma; no improvisa tablas.
    # Omisión explícita ANTES de crear/alterar el rol si la migración no está aplicada.
    tablas_requeridas = ('Pedido', 'ItemPedido', 'Producto', 'Categoria',
                         'Usuario', 'Direccion', 'LogAuditoria')
    with psycopg.connect(dsn) as conn:
        existentes = {
            nombre for nombre in tablas_requeridas
            if conn.execute('SELECT to_regclass(%s)', (f'public."{nombre}"',)).fetchone()[0] is not None
        }
    faltantes = sorted(set(tablas_requeridas) - existentes)
    if faltantes:
        pytest.skip(
            'BD _ml_test sin migración inicial Prisma; faltan tablas: '
            + ', '.join(faltantes)
            + '. Aplicar backend/prisma/migrations/20261112000000_postgres_initial/migration.sql '
              'en el clúster desechable aislado y reejecutar. No se cambió el rol.'
        )
    env = {**os.environ, **{f'PG{key.upper()}': str(info[key]) for key in ('host', 'port', 'user', 'password') if key in info}}
    env['PGDATABASE'] = info['dbname']
    env.pop('ML_READONLY_PASSWORD', None)
    def run(prelude):
        return subprocess.run(['psql', '-X', '-v', 'ON_ERROR_STOP=1', '-v', f"db_name={info['dbname']}"],
                              cwd=ROOT, env=env, input=prelude + SCRIPT.read_text(),
                              text=True, capture_output=True, timeout=30)
    def hash_actual():
        with psycopg.connect(dsn) as conn:
            return conn.execute("SELECT rolpassword FROM pg_authid WHERE rolname='ml_lectura'").fetchone()[0]
    start = run('\\set ml_password_b64 '+base64.b64encode(b'Primera-Clave-de-Pruebas-2026').decode()+'\n')
    assert start.returncode == 0, start.stderr
    old = hash_actual()
    assert old is not None
    for prelude in ('', '\\set ml_password_b64 '+base64.b64encode(b'').decode()+'\n',
                    '\\set ml_password_b64 '+base64.b64encode(b'12345').decode()+'\n'):
        case = run(prelude)
        assert case.returncode == 3, case.stderr
        assert hash_actual() == old
    good = run('\\set ml_password_b64 '+base64.b64encode(b'Segunda-Clave-de-Pruebas-2026').decode()+'\n')
    assert good.returncode == 0, good.stderr
    assert hash_actual() != old


def test_powershell_carga_sql_utf8():
    """Dos scripts PowerShell que leen SQL deben respetar UTF-8."""
    for nombre in ('crear-rol-lectura-ml.ps1', 'verificar-rol-ml.ps1'):
        contenido = (ROOT / 'scripts' / nombre).read_text(encoding='utf-8')
        lineas_sql = [line for line in contenido.splitlines()
                      if 'Get-Content' in line and '.sql' in line]
        assert lineas_sql, f'{nombre} no está leyendo el SQL'
        assert all('-Raw' in line and '-Encoding UTF8' in line for line in lineas_sql), nombre


def test_guia_validacion_paso_cero_y_contador():
    guia = (ROOT / 'docs/VALIDACION-FINAL.md').read_text(encoding='utf-8')
    assert guia.count('## 0. Comprobación de instalaciones anteriores y puertos') == 2
    assert 'Get-NetTCPConnection -LocalPort 8080,5432 -State Listen' in guia
    assert 'ss -ltn' in guia
    assert 'docker compose ls' in guia
    assert 'docker compose -p' in guia
    assert 'SIN -v' in guia
    assert '$i = $_' in guia
    assert '"$($i):' in guia
    assert '_ml_test' in guia and 'migración inicial de Prisma' in guia


def test_integracion_real_no_toca_rol_si_faltan_tablas():
    """La prueba opcional debe comprobar las tablas antes de ejecutar la creación."""
    contenido = Path(__file__).read_text(encoding='utf-8')
    assert "SELECT to_regclass(%s)" in contenido
    assert 'pytest.skip(' in contenido
    assert contenido.index('tablas_requeridas =') < contenido.index('start = run(')
