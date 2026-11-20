"""Pruebas enteramente locales: las imágenes originales se crean durante el test."""
import csv
import hashlib
import importlib.util
import io
import os
import subprocess
import sys
from pathlib import Path

import pytest
from PIL import Image, ImageCms, ImageDraw

ARCHIVO = Path(__file__).resolve().parents[1] / 'scripts' / 'procesar_imagenes.py'
especificacion = importlib.util.spec_from_file_location('procesar_imagenes', ARCHIVO)
modulo = importlib.util.module_from_spec(especificacion)
especificacion.loader.exec_module(modulo)


def imagen(ruta, tam=(1500, 1000), modo='RGB'):
    foto = Image.new(modo, tam, (100, 154, 120) if modo == 'RGB' else (100, 154, 120, 140))
    dibujo = ImageDraw.Draw(foto)
    for i in range(0, tam[0], 13):
        dibujo.line((i, 0, i, tam[1]), fill=(i % 256, 90, 150) if modo == 'RGB' else (i % 256, 90, 150, 255), width=4)
    foto.save(ruta)


def fila(slug='categoria-conservacion', uso='portada', ratio='1:1'):
    return {
        'slug': slug, 'uso': uso, 'fuente': 'Pexels',
        'url_pagina_foto': 'https://www.pexels.com/photo/ejemplo-1234/',
        'autor_visible': 'Autor de pruebas',
        'licencia_indicada_pagina': 'Free (licencia Pexels)',
        'fecha_consulta': '2026-11-13', 'recorte_recomendado': ratio,
        'alt_text': 'Imagen sintética creada por el test',
        'estado_verificacion': 'pagina_verificada_foto_pendiente_revision',
    }


def escenario(tmp_path, filas=None):
    originales = tmp_path / 'originales'
    originales.mkdir()
    salida = tmp_path / 'salida'
    lista = tmp_path / 'lista.csv'
    fuentes = tmp_path / 'fuentes.csv'
    if filas is None:
        filas = [fila()]
    lista.write_bytes(modulo._csv_bytes(filas, modulo.CAMPOS_LISTA))
    return lista, originales, salida, fuentes


def procesar(esc, marcador=False):
    return modulo.ejecutar(*esc, generar_marcador=marcador)


def sumas(raiz):
    return {p.relative_to(raiz).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in raiz.rglob('*') if p.is_file()}


def test_portada_webp_miniatura_dimensiones_peso_y_nombre(tmp_path):
    esc = escenario(tmp_path)
    imagen(esc[1] / 'categoria-conservacion.png')
    resultado = procesar(esc)
    assert resultado['webp_generados'] == 2
    for ruta, ancho_max, max_kb in [
        (esc[2] / 'categorias/categoria-conservacion-1.webp', 1200, 200),
        (esc[2] / 'categorias/thumbs/categoria-conservacion-1.webp', 400, 40),
    ]:
        assert ruta.is_file() and ruta.stat().st_size <= max_kb * 1024
        with Image.open(ruta) as im:
            assert im.format == 'WEBP'
            assert im.width == im.height
            assert max(im.size) <= ancho_max
    with Image.open(esc[2] / 'categorias/categoria-conservacion-1.webp') as im:
        assert im.size == (1000, 1000)  # no ampliar por encima del original recortado


def test_banner_exactamente_16_9_y_1920_y_250_kib(tmp_path):
    esc = escenario(tmp_path, [fila('banner-navidad', 'banner', '16:9')])
    imagen(esc[1] / 'banner-navidad.jpg', (2400, 1600))
    procesar(esc)
    with Image.open(esc[2] / 'banners/banner-navidad-1.webp') as im:
        assert im.format == 'WEBP'
        assert im.size == (1920, 1080)
    assert (esc[2] / 'banners/banner-navidad-1.webp').stat().st_size <= 250 * 1024
    with Image.open(esc[2] / 'banners/thumbs/banner-navidad-1.webp') as im:
        assert im.size == (400, 225)
    assert (esc[2] / 'banners/thumbs/banner-navidad-1.webp').stat().st_size <= 40 * 1024


def test_idempotencia_bytes_y_no_reescritura(tmp_path):
    esc = escenario(tmp_path)
    imagen(esc[1] / 'categoria-conservacion.png')
    antes_orig = hashlib.sha256((esc[1] / 'categoria-conservacion.png').read_bytes()).hexdigest()
    procesar(esc)
    primero = sumas(tmp_path)
    mtime = (esc[2] / 'categorias/categoria-conservacion-1.webp').stat().st_mtime_ns
    procesar(esc)
    assert sumas(tmp_path) == primero
    assert (esc[2] / 'categorias/categoria-conservacion-1.webp').stat().st_mtime_ns == mtime
    assert hashlib.sha256((esc[1] / 'categoria-conservacion.png').read_bytes()).hexdigest() == antes_orig


def test_varios_originales_numeracion(tmp_path):
    esc = escenario(tmp_path)
    imagen(esc[1] / 'categoria-conservacion.jpg', (600, 600))
    imagen(esc[1] / 'categoria-conservacion-2.png', (700, 700))
    assert procesar(esc)['webp_generados'] == 4
    assert (esc[2] / 'categorias/categoria-conservacion-2.webp').exists()


def test_duplicado_numero_rechaza_y_no_escribe(tmp_path):
    esc = escenario(tmp_path)
    imagen(esc[1] / 'categoria-conservacion.jpg')
    imagen(esc[1] / 'categoria-conservacion.png')
    with pytest.raises(modulo.ErrorImagen, match='duplicadas'):
        modulo.ejecutar(*esc, estricto=True)
    assert not esc[2].exists() and not esc[3].exists()


def test_archivo_falso_con_extension_jpg_rechazado(tmp_path):
    esc = escenario(tmp_path)
    (esc[1] / 'categoria-conservacion.jpg').write_bytes(b'EXE falso')
    with pytest.raises(modulo.ErrorImagen, match='contenido no reconocido'):
        modulo.ejecutar(*esc, estricto=True)
    assert not esc[3].exists()


def test_archivo_png_transparente_se_convierte_a_rgb(tmp_path):
    esc = escenario(tmp_path)
    imagen(esc[1] / 'categoria-conservacion.png', (800, 800), 'RGBA')
    procesar(esc)
    with Image.open(esc[2] / 'categorias/categoria-conservacion-1.webp') as im:
        assert im.mode == 'RGB'


def test_faltantes_se_registran_sin_inventar_imagen(tmp_path):
    esc = escenario(tmp_path)
    assert procesar(esc)['filas_pendientes'] == 1
    assert not list(esc[2].rglob('*.webp')) if esc[2].exists() else True
    with esc[3].open(encoding='utf-8-sig') as f:
        datos = list(csv.DictReader(f))
    assert datos[0]['estado_procesamiento'] == 'pendiente_descarga'
    assert datos[0]['archivo'] == ''


def test_estricto_exige_archivos(tmp_path):
    esc = escenario(tmp_path)
    with pytest.raises(modulo.ErrorImagen, match='falta el original'):
        modulo.ejecutar(*esc, estricto=True)


def test_marcador_creado_en_local_sin_foto_externa(tmp_path):
    marc = fila('placeholder-producto', 'marcador', '1:1')
    marc.update(fuente='creacion_local', url_pagina_foto='',
                autor_visible='Proyecto', licencia_indicada_pagina='Creación local')
    esc = escenario(tmp_path, [marc])
    assert procesar(esc, marcador=True)['webp_generados'] == 2
    assert (esc[2] / 'marcadores/placeholder-producto-1.webp').exists()
    assert not list(esc[1].iterdir())


def test_slug_malicioso_bloqueado(tmp_path):
    esc = escenario(tmp_path, [fila('../fuera')])
    with pytest.raises(modulo.ErrorImagen, match='slug inválido'):
        procesar(esc)


def test_contrato_csv_estricto_y_recorte(tmp_path):
    esc = escenario(tmp_path, [fila('banner-navidad', 'banner', '1:1')])
    with pytest.raises(modulo.ErrorImagen, match='recorte no coincide'):
        procesar(esc)


def test_no_hay_resultados_parciales_si_falla_segunda_imagen(tmp_path):
    esc = escenario(tmp_path, [fila(), fila('categoria-cocina')])
    imagen(esc[1] / 'categoria-conservacion.png')
    (esc[1] / 'categoria-cocina.png').write_bytes(b'INVALIDO')
    with pytest.raises(modulo.ErrorImagen):
        modulo.ejecutar(*esc, estricto=True)
    assert not esc[3].exists()
    assert not esc[2].exists()


def test_sin_deformacion_acepta_orientacion_vertical(tmp_path):
    esc = escenario(tmp_path)
    imagen(esc[1] / 'categoria-conservacion.jpg', (600, 900))
    procesar(esc)
    with Image.open(esc[2] / 'categorias/categoria-conservacion-1.webp') as im:
        assert im.size == (600, 600)  # centrado, sin estirar


def test_recorte_extremo_se_rechaza(tmp_path):
    esc = escenario(tmp_path, [fila('banner-general', 'banner', '16:9')])
    imagen(esc[1] / 'banner-general.jpg', (250, 1800))
    with pytest.raises(modulo.ErrorImagen, match='desecharía'):
        modulo.ejecutar(*esc, estricto=True)


def test_limite_peso_con_textura_compleja(tmp_path):
    esc = escenario(tmp_path)
    foto = Image.new('RGB', (1450, 1450))
    # patrón pseudoaleatorio determinista, sin necesidad de internet o NumPy
    import random
    rng = random.Random(42)
    pixels = rng.randbytes(1450 * 1450 * 3)
    foto = Image.frombytes('RGB', (1450, 1450), pixels)
    foto.save(esc[1] / 'categoria-conservacion.png')
    procesar(esc)
    assert (esc[2] / 'categorias/categoria-conservacion-1.webp').stat().st_size <= 200 * 1024
    assert (esc[2] / 'categorias/thumbs/categoria-conservacion-1.webp').stat().st_size <= 40 * 1024


def test_no_usa_red_ni_el_respaldo_privado():
    codigo = ARCHIVO.read_text(encoding='utf-8')
    for termino in ('requests', 'urllib', 'sqlite3', 'DATABASE_URL', 'dev.db', 'http.client'):
        assert termino not in codigo


FIXTURE_P3 = Path(__file__).parent / 'fixtures' / 'p3-prueba-generado.icc'


def test_lectura_convierte_icc_p3_a_srgb_antes_de_webp(tmp_path):
    """Perfil RGB de gamut P3 generado localmente con LittleCMS2; no es sRGB."""
    esc = escenario(tmp_path)
    original = esc[1] / 'categoria-conservacion.png'
    pixel = (110, 160, 95)
    icc = FIXTURE_P3.read_bytes()
    Image.new('RGB', (600, 600), pixel).save(original, icc_profile=icc)
    with Image.open(original) as entrada:
        assert entrada.info['icc_profile'] == icc
        esperado = ImageCms.profileToProfile(
            entrada, ImageCms.ImageCmsProfile(io.BytesIO(icc)),
            ImageCms.createProfile('sRGB'), outputMode='RGB').getpixel((0, 0))
    assert esperado != pixel, 'el perfil usado en pruebas debe provocar una transformación real'
    leida = modulo._leer_imagen(original)
    assert leida.mode == 'RGB' and leida.getpixel((0, 0)) == esperado
    resultado = procesar(esc)
    assert resultado['webp_generados'] == 2
    with Image.open(esc[2] / 'categorias/categoria-conservacion-1.webp') as salida:
        convertido = salida.getpixel((300, 300))
        assert max(abs(a - b) for a, b in zip(convertido, esperado)) <= 5
        assert max(abs(a - b) for a, b in zip(convertido, pixel)) >= 8


def test_icc_con_alfa_preserva_transparencia(tmp_path):
    esc = escenario(tmp_path)
    rgba = Image.new('RGBA', (400, 400), (110, 160, 95, 0))
    for x in range(200, 400):
        for y in range(400):
            rgba.putpixel((x, y), (110, 160, 95, 255))
    rgba.save(esc[1] / 'categoria-conservacion.png',
              icc_profile=FIXTURE_P3.read_bytes())
    lectura = modulo._leer_imagen(esc[1] / 'categoria-conservacion.png')
    assert lectura.getpixel((25, 200)) == (253, 250, 246)
    assert lectura.getpixel((350, 200)) != (110, 160, 95)


def test_banner_pequeno_no_se_amplia(tmp_path):
    esc = escenario(tmp_path, [fila('banner-general', 'banner', '16:9')])
    imagen(esc[1] / 'banner-general.png', (960, 540))
    procesar(esc)
    with Image.open(esc[2] / 'banners/banner-general-1.webp') as result:
        assert result.size == (960, 540)


def test_procesamiento_tolerante_continua_y_anota_fallidos(tmp_path):
    esc = escenario(tmp_path, [fila(), fila('categoria-cocina'), fila('categoria-servir')])
    imagen(esc[1] / 'categoria-conservacion.png')
    (esc[1] / 'categoria-cocina.jpg').write_bytes(b'archivo no es jpg')
    # categoria-servir no tiene foto todavía: pendiente, no fallida.
    resultado = procesar(esc)
    assert resultado['originales_procesados'] == 1
    assert len(resultado['fallidos']) == 1
    assert resultado['filas_pendientes'] == 1
    assert resultado['webp_generados'] == 2
    assert (esc[2] / 'categorias/categoria-conservacion-1.webp').is_file()
    with esc[3].open(encoding='utf-8-sig', newline='') as f:
        registros = list(csv.DictReader(f))
    assert {r['estado_procesamiento'] for r in registros} == {
        'procesado_pendiente_aprobacion', 'fallido', 'pendiente_descarga'}
    assert any('contenido no reconocido' in r['notas'] for r in registros)


def test_fallido_entre_dos_validos_y_error_icc_invalido(tmp_path):
    esc = escenario(tmp_path, [fila(), fila('categoria-cocina'), fila('categoria-servir')])
    imagen(esc[1] / 'categoria-conservacion.jpg')
    Image.new('RGB', (600, 600), (60, 80, 100)).save(
        esc[1] / 'categoria-cocina.jpg', icc_profile=b'ICC INVALIDO')
    imagen(esc[1] / 'categoria-servir.jpg')
    res = procesar(esc)
    assert res['originales_procesados'] == 2
    assert len(res['fallidos']) == 1
    assert 'perfil ICC' in res['fallidos'][0]['motivo']
    assert (esc[2] / 'categorias/categoria-servir-1.webp').exists()


def test_modo_estricto_no_escribe_ante_original_invalido(tmp_path):
    esc = escenario(tmp_path, [fila(), fila('categoria-cocina')])
    imagen(esc[1] / 'categoria-conservacion.jpg')
    (esc[1] / 'categoria-cocina.jpg').write_bytes(b'INVALIDO')
    with pytest.raises(modulo.ErrorImagen):
        modulo.ejecutar(*esc, estricto=True)
    assert not esc[3].exists()
    assert not esc[2].exists()


def test_cli_fallidos_muestra_errores_al_final_y_codigo_1(tmp_path):
    esc = escenario(tmp_path, [fila(), fila('categoria-cocina')])
    imagen(esc[1] / 'categoria-conservacion.jpg')
    (esc[1] / 'categoria-cocina.jpg').write_bytes(b'INVALIDO')
    base = [sys.executable, str(ARCHIVO), '--lista', str(esc[0]),
            '--originales', str(esc[1]), '--salida', str(esc[2]),
            '--fuentes', str(esc[3])]
    res = subprocess.run(base, capture_output=True, text=True, check=False)
    assert res.returncode == 1
    assert 'PARCIAL: 1 originales válidos' in res.stdout
    assert 'FALLIDOS (1):' in res.stderr
    assert 'categoria-cocina.jpg' in res.stderr
    assert (esc[2] / 'categorias/categoria-conservacion-1.webp').exists()
    res2 = subprocess.run(base + ['--estricto'], capture_output=True, text=True, check=False)
    assert res2.returncode == 2


def test_si_hay_un_original_bueno_y_otro_falso_del_mismo_slug_no_corta_lote(tmp_path):
    esc = escenario(tmp_path)
    imagen(esc[1] / 'categoria-conservacion.jpg')
    (esc[1] / 'categoria-conservacion-2.png').write_bytes(b'FALSO')
    res = procesar(esc)
    assert res['originales_procesados'] == 1
    assert len(res['fallidos']) == 1
    assert (esc[2] / 'categorias/categoria-conservacion-1.webp').exists()


def test_varias_fallas_informadas_en_orden(tmp_path):
    esc = escenario(tmp_path, [fila(), fila('categoria-cocina'), fila('categoria-servir')])
    (esc[1] / 'categoria-conservacion.jpg').write_bytes(b'no jpg')
    imagen(esc[1] / 'categoria-cocina.png')
    (esc[1] / 'categoria-servir.jpg').write_bytes(b'no jpg')
    res = procesar(esc)
    assert len(res['fallidos']) == 2
    assert [x['original'] for x in res['fallidos']] == [
        'categoria-conservacion.jpg', 'categoria-servir.jpg']
    assert res['originales_procesados'] == 1


def test_exif_de_telefono_y_perfil_p3_simultaneos(tmp_path):
    esc = escenario(tmp_path)
    exif = Image.Exif()
    exif[274] = 6  # Girar 90 grados a la derecha
    Image.new('RGB', (600, 400), (110, 160, 95)).save(
        esc[1] / 'categoria-conservacion.jpg',
        exif=exif, icc_profile=FIXTURE_P3.read_bytes(), quality=95)
    img = modulo._leer_imagen(esc[1] / 'categoria-conservacion.jpg')
    assert img.size == (400, 600)
    assert img.getpixel((100, 100)) != (110, 160, 95)
    res = procesar(esc)
    assert res['webp_generados'] == 2
    with Image.open(esc[2] / 'categorias/categoria-conservacion-1.webp') as destino:
        assert destino.size == (400, 400)


def test_cmyk_sin_perfil_continua_sin_alterar_original(tmp_path):
    esc = escenario(tmp_path)
    ruta = esc[1] / 'categoria-conservacion.jpg'
    Image.new('CMYK', (700, 700), (0, 80, 100, 20)).save(ruta)
    antes = hashlib.sha256(ruta.read_bytes()).digest()
    res = procesar(esc)
    assert res['webp_generados'] == 2
    with Image.open(esc[2] / 'categorias/categoria-conservacion-1.webp') as destino:
        assert destino.mode == 'RGB'
    assert hashlib.sha256(ruta.read_bytes()).digest() == antes
