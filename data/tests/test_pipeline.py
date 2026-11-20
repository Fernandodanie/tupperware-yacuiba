"""Pruebas del pipeline; no consultan datos personales ni requieren PostgreSQL."""
import csv
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import shutil
import sqlite3
import subprocess
import sys
import tempfile

import pytest

DATA = Path(__file__).resolve().parents[1]
ROOT = DATA.parent
sys.path.insert(0, str(DATA / 'scripts'))
from comun import leer_csv, parametros
from extraer_catalogo_base import extraer, PERMITIDAS, _autorizar
from validar_dataset import validar


def test_extraccion_usa_solo_cupon_sobre_copia(monkeypatch, tmp_path):
    """Verifica SQL autorizado, ausencia de PII y origen inalterado."""
    db = tmp_path / 'fixture.db'
    con = sqlite3.connect(db)
    con.executescript('''
        CREATE TABLE Categoria(id INTEGER PRIMARY KEY, nombre TEXT);
        CREATE TABLE Producto(id INTEGER PRIMARY KEY, nombre TEXT);
        CREATE TABLE Cupon(id INTEGER PRIMARY KEY, porcentajeDescuento REAL, activo INTEGER, codigo TEXT);
        CREATE TABLE Usuario(id INTEGER, telefono TEXT, password TEXT);
        CREATE TABLE Direccion(id INTEGER, calle TEXT);
    ''')
    con.execute('INSERT INTO Categoria VALUES (1,?)', ('QA NO USAR',))
    con.execute('INSERT INTO Producto VALUES (1,?)', ('QA NO USAR',))
    con.executemany('INSERT INTO Cupon VALUES (?,?,?,?)', [(1,10,1,'CODIGO NO COPIAR'), (2,25,1,'OTRO NO COPIAR'), (3,30,0,'INACTIVO')])
    con.execute('INSERT INTO Usuario VALUES(1,?,?)', ('TEL-SENTINELA', 'PASS-SENTINELA'))
    con.execute('INSERT INTO Direccion VALUES(1,?)', ('CALLE-SENTINELA',))
    con.commit(); con.close()
    antes = hashlib.sha256(db.read_bytes()).hexdigest()
    import extraer_catalogo_base as modulo
    lecturas = []
    autorizar = modulo._autorizar

    def vigilante(accion, arg1, arg2, base, trigger):
        if accion == sqlite3.SQLITE_READ:
            lecturas.append((arg1, arg2))
        return autorizar(accion, arg1, arg2, base, trigger)

    monkeypatch.setattr(modulo, '_autorizar', vigilante)
    salida = tmp_path / 'resultado'
    assert extraer(db, salida) == 2
    assert lecturas and {t for t, columna in lecturas} == {'Cupon'}
    assert hashlib.sha256(db.read_bytes()).hexdigest() == antes
    assert [p.name for p in salida.iterdir()] == ['descuentos_base.txt']
    assert (salida / 'descuentos_base.txt').read_text() == '10,25\n'
    with sqlite3.connect(':memory:') as conn:
        conn.execute('CREATE TABLE Usuario (telefono TEXT)')
        conn.set_authorizer(modulo._autorizar)
        with pytest.raises(sqlite3.DatabaseError):
            conn.execute('SELECT telefono FROM Usuario').fetchall()


def test_catalogo_ficticio_categorias_y_precios_explicitos():
    catalogo = leer_csv(DATA / 'metadatos/catalogo_base.csv')
    assert len(catalogo) == 36
    assert {p['categoria'] for p in catalogo} == {'conservacion','cocina','loncheras','botellas','servir'}
    assert {p['origen'] for p in catalogo} == {'sintetico'}
    assert len({p['nombre'] for p in catalogo}) == 36
    assert min(int(p['producto_id']) for p in catalogo) == 100001
    assert len({p['precio_bs'] for p in catalogo}) > 12
    assert all(len(p['nombre'].strip()) >= 8 for p in catalogo)


def test_determinismo_sha256_dos_corridas():
    comando = [sys.executable, str(DATA / 'scripts/generar_dataset.py'), '--seed', '42']
    subprocess.run(comando, cwd=ROOT, check=True, capture_output=True)
    primera = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((DATA / 'raw').iterdir()) if p.is_file()}
    subprocess.run(comando, cwd=ROOT, check=True, capture_output=True)
    segunda = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((DATA / 'raw').iterdir()) if p.is_file()}
    assert primera == segunda
    assert len(primera) == 4


def _clave_evento(e):
    return (e['tipo'], e['archivo'], e['registro_id'], e['campo'])


def test_limpieza_cubre_todo_manifiesto_sin_falsos_positivos():
    r = subprocess.run([sys.executable, str(DATA / 'scripts/limpiar_dataset.py')], cwd=ROOT, capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    manifest = json.loads((DATA / 'raw/_manifiesto_defectos.json').read_text())['defectos']
    logs = leer_csv(DATA / 'reports/log-limpieza.csv')
    assert len(logs) == len(manifest) == 138
    assert Counter(map(_clave_evento, logs)) == Counter(map(_clave_evento, manifest))
    assert sum(x['despues'] == 'EXCLUIDA' for x in logs) == 8
    assert not validar()


def _tmp_raw(tmp_path):
    raw = tmp_path / 'raw'; raw.mkdir()
    for f in ['clientes.csv', 'productos.csv', 'ventas.csv']:
        shutil.copyfile(DATA / 'raw' / f, raw / f)
    # No se copia el manifiesto: limpiar_dataset no lo necesita.
    return raw


def _reescribir_csv(path, modificador):
    with path.open(encoding='utf-8', newline='') as archivo:
        lector = csv.DictReader(archivo); campos = lector.fieldnames; filas = list(lector)
    modificador(filas)
    with path.open('w', encoding='utf-8', newline='') as archivo:
        escritor = csv.DictWriter(archivo, fieldnames=campos, lineterminator='\n')
        escritor.writeheader(); escritor.writerows(filas)


def test_detecta_defectos_no_declarados_sin_manifiesto(tmp_path):
    raw = _tmp_raw(tmp_path)
    manifest = json.loads((DATA/'raw/_manifiesto_defectos.json').read_text())['defectos']
    ids_mal = {d['registro_id'] for d in manifest if d['archivo'] == 'ventas.csv'}
    disponibles = [v['venta_id'] for v in leer_csv(raw/'ventas.csv') if v['venta_id'] not in ids_mal]
    ids = disponibles[:4]

    def cambiar_ventas(filas):
        por_id = {v['venta_id']: v for v in filas}
        por_id[ids[0]]['cantidad'] = '77'
        por_id[ids[1]]['precio_unitario_bs'] = '99999.00'
        por_id[ids[2]]['total_linea_bs'] = '0.00'
        from datetime import date
        por_id[ids[3]]['fecha'] = date.fromisoformat(por_id[ids[3]]['fecha']).strftime('%d-%m-%Y')

    _reescribir_csv(raw/'ventas.csv', cambiar_ventas)
    un_cliente = next(c for c in leer_csv(raw/'clientes.csv') if c['zona'])['cliente_id']
    _reescribir_csv(raw/'clientes.csv', lambda filas: next(c for c in filas if c['cliente_id'] == un_cliente).update(zona=''))
    producto = next(p for p in leer_csv(raw/'productos.csv') if p['categoria'].strip().islower())
    un_prod = producto['producto_id']
    cambio_cat = ' ' + producto['categoria'].upper() + ' '
    _reescribir_csv(raw/'productos.csv', lambda filas: next(p for p in filas if p['producto_id'] == un_prod).update(categoria=cambio_cat))
    comando = [sys.executable, str(DATA/'scripts/limpiar_dataset.py'), '--raw',str(raw),
               '--processed',str(tmp_path/'processed'), '--reports',str(tmp_path/'reports')]
    r = subprocess.run(comando,cwd=ROOT,capture_output=True,text=True)
    assert r.returncode == 0, r.stderr
    logs = leer_csv(tmp_path/'reports/log-limpieza.csv')
    assert len(logs) == len(manifest) + 6
    extras = {_clave_evento(v) for v in logs} - {_clave_evento(v) for v in manifest}
    assert extras == {('cantidad_atipica','ventas.csv',ids[0],'cantidad'),
                      ('precio_atipico','ventas.csv',ids[1],'precio_unitario_bs'),
                      ('total_incorrecto','ventas.csv',ids[2],'total_linea_bs'),
                      ('fecha_formato','ventas.csv',ids[3],'fecha'),
                      ('zona_vacia','clientes.csv',un_cliente,'zona'),
                      ('categoria_variante','productos.csv',un_prod,'categoria')}
    assert not validar(tmp_path/'processed')


def test_fallo_no_altera_processed_ni_reportes(tmp_path):
    raw = _tmp_raw(tmp_path)
    procesados = tmp_path/'processed'
    reportes = tmp_path/'reports'
    procesados.mkdir(); reportes.mkdir()
    (procesados/'sentinela.csv').write_text('ANTES\n')
    (reportes/'log-limpieza.csv').write_text('ANTES\n')
    _reescribir_csv(raw/'productos.csv', lambda filas: filas[0].update(categoria='imposible'))
    r = subprocess.run([sys.executable,str(DATA/'scripts/limpiar_dataset.py'),
                        '--raw',str(raw),'--processed',str(procesados),'--reports',str(reportes)],
                       cwd=ROOT,capture_output=True,text=True)
    assert r.returncode != 0
    assert (procesados/'sentinela.csv').read_text() == 'ANTES\n'
    assert (reportes/'log-limpieza.csv').read_text() == 'ANTES\n'
    assert sorted(p.name for p in procesados.iterdir()) == ['sentinela.csv']


def test_realismo_temporadas_volumen_canales():
    cfg = parametros(); series = leer_csv(DATA / 'processed/serie_mensual.csv')
    factores = {int(k): float(v) for k, v in cfg['estacionalidad'].items()}
    media_f = sum(factores.values()) / 12
    sin_tendencia = [int(row['pedidos']) / (1 + cfg['volumen']['tendencia_demanda_mensual'])**i
                     for i, row in enumerate(series)]
    media = sum(sin_tendencia) / 36
    desvios = {}
    for mes in range(1,13):
        indices = [i for i,row in enumerate(series) if int(row['periodo'][-2:]) == mes]
        factor_medido = sum(sin_tendencia[i] for i in indices)/len(indices)/media
        factor_esperado = factores[mes]/media_f
        desvios[mes] = abs(factor_medido/factor_esperado - 1)
    assert max(desvios.values()) < 0.10
    assert 250 <= len(leer_csv(DATA / 'processed/clientes.csv')) <= 400
    pedidos = {r['pedido_id'] for r in leer_csv(DATA / 'processed/ventas.csv')}
    assert 2000 <= len(pedidos) <= 3000
    assert len(leer_csv(DATA / 'processed/productos.csv')) == 36
    ventas = leer_csv(DATA / 'processed/ventas.csv')
    assert 1.65 <= len(ventas) / len(pedidos) <= 1.95
    canales = Counter(r['canal_venta'] for r in ventas)
    assert canales['whatsapp'] > canales['presencial'] > canales['web']
    assert all(r['fecha'] >= '2026-06-07' for r in ventas if r['canal_venta'] == 'web')
    perfiles = json.loads((DATA/'metadatos/resumen_generacion.json').read_text())['perfiles_asignados']
    assert perfiles == {'fiel': 64, 'ocasional': 160, 'unico': 96}


@pytest.mark.parametrize('mutacion,objetivo', [
    ('id_duplicado', 'IDs duplicados'),
    ('id_bajo', 'menor que 100001'),
    ('fk_cliente', 'cliente_id sin FK'),
    ('fk_producto', 'producto_id sin FK'),
    ('fecha_antes_registro', 'fecha antes del registro'),
    ('total_incorrecto', 'total_linea_bs no coincide'),
    ('temporada_invalida', 'temporada fuera de contrato'),
    ('descuento_no_uniforme', 'pedido con cliente/fecha/canal/descuento inconsistente'),
    ('web_antes', 'web antes de 2026-06-07'),
    ('canal_invalido', 'canal_venta incorrecto'),
    ('precio_negativo', 'importes inválidos'),
    ('fecha_invalida', 'fecha no válida'),
    ('categorias_invalidas', 'categoría fuera de las 5 sintéticas'),
])
def test_validador_detecta_mutaciones(mutacion, objetivo, tmp_path):
    for nombre in ('clientes','productos','ventas'):
        shutil.copyfile(DATA/f'processed/{nombre}.csv', tmp_path/f'{nombre}.csv')
    nombre = 'productos' if mutacion == 'categorias_invalidas' else 'ventas'
    campos = None
    with (tmp_path/f'{nombre}.csv').open(newline='', encoding='utf-8') as f:
        lector = csv.DictReader(f)
        campos = lector.fieldnames
        filas = list(lector)
    fila = filas[0]
    if mutacion == 'id_duplicado': filas[1]['venta_id'] = fila['venta_id']
    elif mutacion == 'id_bajo': fila['venta_id'] = '5'
    elif mutacion == 'fk_cliente': fila['cliente_id'] = '999999999'
    elif mutacion == 'fk_producto': fila['producto_id'] = '999999999'
    elif mutacion == 'fecha_antes_registro':
        clientes = {c['cliente_id']: c for c in leer_csv(tmp_path/'clientes.csv')}
        # Elegir fila con alta posterior al 1 nov 2023, fijar fecha a primer día (dentro del rango).
        fila = next(f for f in filas if clientes[f['cliente_id']]['fecha_registro'] > '2023-11-01')
        fila['fecha'] = '2023-11-01'
        fila['temporada'] = 'navidad'
    elif mutacion == 'total_incorrecto': fila['total_linea_bs'] = '0.00'
    elif mutacion == 'temporada_invalida': fila['temporada'] = 'invalid'
    elif mutacion == 'descuento_no_uniforme':
        grupo = [f for f in filas if f['pedido_id'] == fila['pedido_id']]
        if len(grupo) == 1:
            fila = next(f for f in filas if sum(v['pedido_id'] == f['pedido_id'] for v in filas) >= 2)
        fila['descuento_pct'] = '77'
    elif mutacion == 'web_antes': fila['canal_venta'] = 'web'
    elif mutacion == 'canal_invalido': fila['canal_venta'] = 'telegram'
    elif mutacion == 'precio_negativo': fila['precio_unitario_bs'] = '-10.00'
    elif mutacion == 'fecha_invalida': fila['fecha'] = '01/11/2023'
    elif mutacion == 'categorias_invalidas': fila['categoria'] = 'Inválida'
    with (tmp_path/f'{nombre}.csv').open('w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=campos, lineterminator='\n');writer.writeheader();writer.writerows(filas)
    fallos = validar(tmp_path, revisar_series=False)
    assert any(objetivo in f for f in fallos), f'{mutacion}: no detectado ({fallos})'


def test_validacion_tardia_no_deja_processed_incompleto(tmp_path):
    """Si falla el validador DESPUÉS de preparar CSV, no publica ningún archivo."""
    raw = _tmp_raw(tmp_path)
    processed = tmp_path/'processed'; processed.mkdir()
    (processed/'sentinela.csv').write_text('VERSION_ANTERIOR\n', encoding='utf-8')
    reportes = tmp_path/'reports'; reportes.mkdir()
    (reportes/'log-limpieza.csv').write_text('VERSION_ANTERIOR\n', encoding='utf-8')
    _reescribir_csv(raw/'ventas.csv', lambda filas: filas[0].update(canal_venta='telegram'))
    cmd = [sys.executable, str(DATA/'scripts/limpiar_dataset.py'), '--raw',str(raw),
           '--processed',str(processed), '--reports',str(reportes)]
    r = subprocess.run(cmd,cwd=ROOT,capture_output=True,text=True)
    assert r.returncode != 0
    assert 'contrato' in (r.stderr + r.stdout)
    assert sorted(p.name for p in processed.iterdir()) == ['sentinela.csv']
    assert (processed/'sentinela.csv').read_text() == 'VERSION_ANTERIOR\n'
    assert (reportes/'log-limpieza.csv').read_text() == 'VERSION_ANTERIOR\n'
    assert not list(tmp_path.glob('.processed-candidato-*'))


def test_efectos_categoria_tienen_sensibilidad_semantica():
    """Comprobar que los efectos de febrero y de celebraciones se reflejan en la muestra."""
    from collections import defaultdict
    config = parametros()
    e = config['efectos_categoria']
    assert e['loncheras']['2'] >= 1.5 and e['botellas']['2'] >= 1.5
    assert e['servir']['5'] >= 1.4 and e['servir']['12'] >= 1.5
    cats = {p['producto_id']: p['categoria'] for p in leer_csv(DATA/'processed/productos.csv')}
    conteos = Counter()
    total = Counter()
    for venta in leer_csv(DATA/'processed/ventas.csv'):
        mes = int(venta['fecha'][5:7]); conteos[mes,cats[venta['producto_id']]] += 1
        total[mes] += 1
    frac = lambda mes,cat: conteos[mes,cat]/total[mes]
    assert frac(2,'loncheras') > frac(1,'loncheras')
    assert frac(2,'botellas') > frac(1,'botellas')
    assert frac(5,'servir') > frac(1,'servir')
    assert frac(12,'servir') > frac(1,'servir')
