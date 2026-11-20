import time
import json
import uuid
import urllib.request
import urllib.error
import subprocess

import os
BASE_URL = os.environ.get('BASE_URL', 'http://localhost:8080')

def http_json(method, path, body=None, token=None, headers_extra=None):
    url = f"{BASE_URL}{path}"
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = f"Bearer {token}"
    if headers_extra:
        headers.update(headers_extra)

    data = json.dumps(body).encode('utf-8') if body is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            content = resp.read().decode('utf-8')
            return resp.status, json.loads(content) if content else {}
    except urllib.error.HTTPError as e:
        content = e.read().decode('utf-8')
        try:
            parsed = json.loads(content)
        except Exception:
            parsed = {'raw': content}
        return e.code, parsed

def query_psql(sql):
    cmd = [
        "docker", "compose", "exec", "-T", "db",
        "psql", "-U", "tupperware_local", "-d", "tupperware_defensa_demo", "-t", "-A"
    ]
    res = subprocess.run(cmd, input=sql, capture_output=True, text=True, check=True)
    return res.stdout.strip()

def test_suite_idempotencia_exhaustiva():
    print("\n================================================================================")
    print(" SUITE DE PRUEBAS DE IDEMPOTENCIA ROBUSTA Y PERSISTENCIA POSTGRESQL (CIERRE)")
    print("================================================================================\n")

    # Registrar / Autenticar usuario de prueba
    ts = str(int(time.time()))[-6:]
    tel = f"78{ts}"
    clave = "TupperIdemp2026!"

    st, res = http_json('POST', '/api/auth/registro', {
        'nombre': f"Cliente Auditoría Idempotencia {ts}",
        'telefono': tel,
        'password': clave
    })
    assert st in [200, 201], f"Error registro: {res}"

    st, res = http_json('POST', '/api/auth/cliente/login', {
        'telefono': tel,
        'password': clave
    })
    assert st == 200, f"Error login: {res}"
    token = res['token']
    usuario_id = res['usuario']['id']
    print(f"[FASE 1] Cliente autenticado ID={usuario_id}, Telefono={tel}")

    # Consultar stock inicial de productos 1 y 2
    stock_p1_inicial = int(query_psql("SELECT stock FROM \"Producto\" WHERE id = 1;"))
    stock_p2_inicial = int(query_psql("SELECT stock FROM \"Producto\" WHERE id = 2;"))
    print(f"         Stock inicial Producto 1: {stock_p1_inicial}")
    print(f"         Stock inicial Producto 2: {stock_p2_inicial}")
    assert stock_p1_inicial >= 2, "Stock inicial insuficiente en Producto 1"

    # -------------------------------------------------------------------------
    # ESCENARIO 1: Creación normal con clave de idempotencia criptográfica
    # -------------------------------------------------------------------------
    key_compra_1 = f"tw_idemp_{uuid.uuid4()}"
    payload_1 = {
        'idempotencyKey': key_compra_1,
        'direccion': 'Calle Las Delicias #45, Barrio Central',
        'items': [{'productoId': 1, 'cantidad': 1, 'precioUnitario': 185.0}]
    }

    print(f"\n[ESCENARIO 1] Primer intento de compra con clave: {key_compra_1}...")
    st1, res1 = http_json('POST', '/api/pedidos', payload_1, token=token)
    assert st1 in [200, 201], f"Fallo al crear pedido: {res1}"
    pedido_1_id = res1['pedido']['id']
    print(f"   -> Pedido #{pedido_1_id} creado correctamente.")

    # Verificar persistencia de clave en PostgreSQL
    clave_db = query_psql(f"SELECT \"idempotencyKey\" FROM \"Pedido\" WHERE id = {pedido_1_id};")
    hash_db = query_psql(f"SELECT \"requestPayloadHash\" FROM \"Pedido\" WHERE id = {pedido_1_id};")
    assert clave_db == key_compra_1, f"Clave en BD no coincide: {clave_db} != {key_compra_1}"
    assert len(hash_db) == 64, f"Hash en BD inválido: {hash_db}"

    stock_tras_p1 = int(query_psql("SELECT stock FROM \"Producto\" WHERE id = 1;"))
    assert stock_tras_p1 == stock_p1_inicial - 1
    print(f"   [OK] Clave persistida en PostgreSQL y stock descontado (de {stock_p1_inicial} a {stock_tras_p1}).")

    # -------------------------------------------------------------------------
    # ESCENARIO 2: Reintento por desconexión HTTP con la misma clave y mismos datos
    # -------------------------------------------------------------------------
    print(f"\n[ESCENARIO 2] Simular reintento inmediato por caída de red con la misma clave...")
    st2, res2 = http_json('POST', '/api/pedidos', payload_1, token=token)
    assert st2 in [200, 201], f"Fallo en reintento: {res2}"
    pedido_reintento_id = res2['pedido']['id']
    assert pedido_reintento_id == pedido_1_id, f"ERROR: Creó otro pedido (#{pedido_reintento_id} != #{pedido_1_id})"

    stock_tras_reintento = int(query_psql("SELECT stock FROM \"Producto\" WHERE id = 1;"))
    assert stock_tras_reintento == stock_tras_p1, (
        f"ERROR: Stock descontado dos veces: {stock_tras_reintento} != {stock_tras_p1}"
    )
    print(f"   [OK] Retornó Pedido #{pedido_reintento_id} sin descontar stock adicional (stock permanece en {stock_tras_reintento}).")

    # -------------------------------------------------------------------------
    # ESCENARIO 3: Reutilización de clave con datos distintos -> Error 409
    # -------------------------------------------------------------------------
    print(f"\n[ESCENARIO 3] Reutilizar la clave de compra 1 con productos diferentes...")
    payload_mismatch = {
        'idempotencyKey': key_compra_1,  # Misma clave
        'direccion': 'Calle Las Delicias #45, Barrio Central',
        'items': [{'productoId': 2, 'cantidad': 1, 'precioUnitario': 95.0}]  # Producto DIFERENTE
    }
    st3, res3 = http_json('POST', '/api/pedidos', payload_mismatch, token=token)
    assert st3 == 409, f"Se esperaba error 409 Conflict pero se obtuvo {st3}: {res3}"
    print(f"   [OK] Rechazado con código {st3} ('{res3.get('error')}') como se requería.")

    # -------------------------------------------------------------------------
    # ESCENARIO 4: Dos compras intencionales idénticas con segundos de diferencia
    # -------------------------------------------------------------------------
    print(f"\n[ESCENARIO 4] Dos compras legítimas idénticas con claves distintas (pocos segundos de diferencia)...")
    key_compra_2 = f"tw_idemp_{uuid.uuid4()}"
    payload_2 = {
        'idempotencyKey': key_compra_2,  # NUEVA CLAVE para nuevo checkout
        'direccion': 'Calle Las Delicias #45, Barrio Central',
        'items': [{'productoId': 1, 'cantidad': 1, 'precioUnitario': 185.0}]  # Mismos productos
    }
    st4, res4 = http_json('POST', '/api/pedidos', payload_2, token=token)
    assert st4 in [200, 201], f"Fallo al crear segunda compra legítima: {res4}"
    pedido_2_id = res4['pedido']['id']
    assert pedido_2_id != pedido_1_id, f"ERROR: Se bloqueó la segunda compra legítima (#{pedido_2_id} == #{pedido_1_id})"

    stock_tras_p2 = int(query_psql("SELECT stock FROM \"Producto\" WHERE id = 1;"))
    assert stock_tras_p2 == stock_tras_p1 - 1
    print(f"   [OK] Segunda compra creada exitosamente con Pedido #{pedido_2_id}.")
    print(f"   [OK] Stock correctamente descontado para ambas compras (stock actual: {stock_tras_p2}).")

    # -------------------------------------------------------------------------
    # ESCENARIO 5: Persistencia tras reinicio completo del contenedor backend
    # -------------------------------------------------------------------------
    print(f"\n[ESCENARIO 5] Reiniciando el contenedor backend para verificar persistencia en PostgreSQL...")
    subprocess.run(["docker", "compose", "restart", "backend"], check=True)
    time.sleep(3)  # Esperar inicio

    print(f"   Backend reiniciado. Reintentando operación con clave {key_compra_2}...")
    st5, res5 = http_json('POST', '/api/pedidos', payload_2, token=token)
    assert st5 in [200, 201], f"Fallo tras reinicio: {res5}"
    pedido_post_reinicio_id = res5['pedido']['id']
    assert pedido_post_reinicio_id == pedido_2_id, (
        f"ERROR: No persistió la clave tras reinicio (#{pedido_post_reinicio_id} != #{pedido_2_id})"
    )
    stock_post_reinicio = int(query_psql("SELECT stock FROM \"Producto\" WHERE id = 1;"))
    assert stock_post_reinicio == stock_tras_p2
    print(f"   [OK] La clave persistió en PostgreSQL tras reinicio de backend!")
    print(f"   [OK] Retornó Pedido #{pedido_post_reinicio_id} sin duplicar ni descontar stock.")

    # -------------------------------------------------------------------------
    # Limpieza final de datos de prueba
    # -------------------------------------------------------------------------
    print(f"\n[LIMPIEZA] Eliminando pedidos de prueba #{pedido_1_id} y #{pedido_2_id} y restaurando stock...")
    query_psql(f"DELETE FROM \"ItemPedido\" WHERE \"pedidoId\" IN ({pedido_1_id}, {pedido_2_id});")
    query_psql(f"DELETE FROM \"Pedido\" WHERE id IN ({pedido_1_id}, {pedido_2_id});")
    query_psql(f"UPDATE \"Producto\" SET stock = {stock_p1_inicial}, estado = 'ACTIVO' WHERE id = 1;")
    query_psql(f"DELETE FROM \"CodigoRecuperacion\" WHERE \"usuarioId\" = {usuario_id};")
    query_psql(f"DELETE FROM \"LogAuditoria\" WHERE \"usuarioId\" = {usuario_id};")
    query_psql(f"DELETE FROM \"Usuario\" WHERE id = {usuario_id};")

    stock_restaurado = int(query_psql("SELECT stock FROM \"Producto\" WHERE id = 1;"))
    assert stock_restaurado == stock_p1_inicial
    print(f"   [OK] Stock de Producto 1 restaurado a {stock_restaurado}. Base de datos limpia.")

    print("\n================================================================================")
    print(" TODAS LAS PRUEBAS DE IDEMPOTENCIA Y CONCURRENCIA SUPERADAS AL 100%")
    print("================================================================================\n")

if __name__ == '__main__':
    test_suite_idempotencia_exhaustiva()
