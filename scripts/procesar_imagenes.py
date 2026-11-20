#!/usr/bin/env python3
"""Procesa fotografías manualmente descargadas; no consulta internet ni el respaldo QA.

Mantiene intactos los originales y genera WebP de formato, dimensiones y peso acotados.
"""
from __future__ import annotations

import argparse
import csv
import io
import os
import re
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageCms, ImageDraw, ImageOps, UnidentifiedImageError

CAMPOS_LISTA = (
    'slug', 'uso', 'fuente', 'url_pagina_foto', 'autor_visible',
    'licencia_indicada_pagina', 'fecha_consulta', 'recorte_recomendado',
    'alt_text', 'estado_verificacion',
)
CAMPOS_FUENTES = (
    'archivo', 'slug', 'uso', 'producto_slug', 'origen', 'url_origen',
    'licencia', 'autor', 'fecha_consulta', 'fecha_descarga', 'alt_text',
    'estado_procesamiento', 'notas',
)
EXTENSIONES = {'.jpg', '.jpeg', '.png', '.webp'}
USOS = {'portada': ('categorias', '1:1'), 'banner': ('banners', '16:9'),
        'marcador': ('marcadores', '1:1')}
SLUG = re.compile(r'^[a-z0-9]+(?:-[a-z0-9]+)*$')
LIMITE_BYTES_ENTRADA = 25 * 1024 * 1024
LIMITE_PIXELES = 40_000_000


class ErrorImagen(ValueError):
    """Error de entrada accionable para el propietario."""


def _escritura_atomica(destino: Path, contenido: bytes) -> bool:
    """No reemplaza un archivo cuyo contenido ya es igual; no deja archivos truncados."""
    destino.parent.mkdir(parents=True, exist_ok=True)
    if destino.is_file() and destino.read_bytes() == contenido:
        return False
    fd, temporal = tempfile.mkstemp(prefix='.tmp-', dir=destino.parent)
    try:
        with os.fdopen(fd, 'wb') as flujo:
            flujo.write(contenido)
            flujo.flush()
            os.fsync(flujo.fileno())
        os.replace(temporal, destino)
    finally:
        if os.path.exists(temporal):
            os.unlink(temporal)
    return True


def _csv_bytes(filas: list[dict], columnas: tuple[str, ...]) -> bytes:
    texto = io.StringIO(newline='')
    escritor = csv.DictWriter(texto, fieldnames=columnas, lineterminator='\n')
    escritor.writeheader()
    escritor.writerows(filas)
    return texto.getvalue().encode('utf-8-sig')


def leer_lista(ruta: Path) -> list[dict]:
    if not ruta.is_file():
        raise ErrorImagen(f'No existe el catálogo de descargas: {ruta}')
    with ruta.open('r', encoding='utf-8-sig', newline='') as flujo:
        lector = csv.DictReader(flujo)
        if lector.fieldnames != list(CAMPOS_LISTA):
            raise ErrorImagen(f'Columnas incorrectas en {ruta}; se esperan: {", ".join(CAMPOS_LISTA)}')
        filas = list(lector)
    nombres = set()
    for indice, fila in enumerate(filas, start=2):
        slug = fila['slug'] or ''
        if not SLUG.fullmatch(slug):
            raise ErrorImagen(f'Fila {indice}: slug inválido {slug!r} (solo minúsculas, números y guiones)')
        if slug in nombres:
            raise ErrorImagen(f'Fila {indice}: slug repetido {slug}')
        nombres.add(slug)
        uso = fila['uso']
        if uso not in USOS:
            raise ErrorImagen(f'Fila {indice}: uso inválido {uso!r}')
        if fila['recorte_recomendado'] != USOS[uso][1]:
            raise ErrorImagen(f'Fila {indice}: recorte no coincide con {uso} (debe ser {USOS[uso][1]})')
        if not fila['alt_text'].strip():
            raise ErrorImagen(f'Fila {indice}: falta alt_text')
        if uso != 'marcador' and (
              (fila['fuente'] != 'Propia' and not fila['url_pagina_foto'].startswith('https://'))
              or not fila['autor_visible'].strip()
              or not fila['licencia_indicada_pagina'].strip()):
            raise ErrorImagen(f'Fila {indice}: faltan URL HTTPS, autor o licencia')
    return filas


def _variantes_para(slug: str, ruta: Path) -> dict[int, Path]:
    encontrados = {}
    if not ruta.is_dir():
        raise ErrorImagen(f'No existe la carpeta de originales: {ruta}')
    for f in ruta.iterdir():
        if not f.is_file() or f.suffix.lower() not in EXTENSIONES:
            continue
        nombre = f.stem
        if nombre == slug:
            numero = 1
        elif nombre.startswith(f'{slug}-') and nombre[len(slug) + 1:].isdigit():
            numero = int(nombre[len(slug) + 1:])
            if numero < 1:
                continue
        else:
            continue
        if numero in encontrados:
            raise ErrorImagen(f'Variantes duplicadas para {slug}-{numero}: {encontrados[numero].name} y {f.name}')
        encontrados[numero] = f
    return dict(sorted(encontrados.items()))


def _convertir_a_srgb(imagen: Image.Image, nombre: str) -> Image.Image:
    """Convierte píxeles al espacio sRGB antes del WebP, preservando el canal alfa.

    La conversión se efectúa incluso con perfiles ICC aparentemente sRGB para no
    confiar en nombres de perfil ni limitar el soporte a Display P3. Sin perfil,
    se asume sRGB para RGB/PNG habituales y la conversión estándar para CMYK.
    """
    alfa = None
    if 'A' in imagen.getbands() or 'transparency' in imagen.info:
        alfa = imagen.convert('RGBA').getchannel('A')
    icc = imagen.info.get('icc_profile')
    if icc:
        try:
            origen = ImageCms.ImageCmsProfile(io.BytesIO(icc))
            destino = ImageCms.createProfile('sRGB')
            modo = 'CMYK' if imagen.mode == 'CMYK' else ('L' if imagen.mode == 'L' else 'RGB')
            base = imagen.convert(modo)
            rgb = ImageCms.profileToProfile(base, origen, destino, outputMode='RGB')
        except (ImageCms.PyCMSError, OSError, ValueError, TypeError) as exc:
            raise ErrorImagen(f'{nombre}: perfil ICC inválido o incompatible con la imagen: {exc}') from exc
    else:
        rgb = imagen.convert('RGB')
    if alfa is not None:
        fondo = Image.new('RGB', rgb.size, '#FDFAF6')
        fondo.paste(rgb, mask=alfa)
        return fondo
    return rgb


def _leer_imagen(ruta: Path) -> Image.Image:
    if ruta.stat().st_size > LIMITE_BYTES_ENTRADA:
        raise ErrorImagen(f'{ruta.name}: supera el límite de originales de 25 MiB')
    try:
        with Image.open(ruta) as muestra:
            if muestra.format not in {'JPEG', 'PNG', 'WEBP'}:
                raise ErrorImagen(f'{ruta.name}: formato real no permitido ({muestra.format})')
            if getattr(muestra, 'n_frames', 1) > 1:
                raise ErrorImagen(f'{ruta.name}: no se admiten archivos animados')
            if muestra.width * muestra.height > LIMITE_PIXELES:
                raise ErrorImagen(f'{ruta.name}: supera 40 megapíxeles')
            muestra.verify()
        with Image.open(ruta) as muestra:
            imagen = ImageOps.exif_transpose(muestra)
            imagen.load()
            return _convertir_a_srgb(imagen, ruta.name)
    except (UnidentifiedImageError, OSError, SyntaxError, Image.DecompressionBombError) as exc:
        raise ErrorImagen(f'{ruta.name}: archivo corrupto o contenido no reconocido: {exc}') from exc


def _recorte_centrado(imagen: Image.Image, aspecto: tuple[int, int],
                       limite: int, advertencias: list[str], nombre: str) -> Image.Image:
    w, h = imagen.size
    numerador, denominador = aspecto
    # Rectángulo máximo inscrito: recorte exacto sin estirar ni deformar.
    # Para 16:9, recorta a dimensiones proporcionales exactas (múltiplos de 16 y 9).
    # Nunca se aumentan las dimensiones de un original pequeño.
    unidades = min(w // numerador, h // denominador)
    if unidades:
        cw, ch = unidades * numerador, unidades * denominador
    elif w * denominador > h * numerador:
        cw, ch = max(1, h * numerador // denominador), h
    else:
        cw, ch = w, max(1, w * denominador // numerador)
    perdida = 1 - (cw * ch) / (w * h)
    if perdida > 0.75:
        raise ErrorImagen(f'{nombre}: el recorte desecharía {perdida:.0%} de la imagen; usa otra foto')
    if perdida > 0.40:
        advertencias.append(f'{nombre}: recorte central considerable ({perdida:.0%}); revisa el resultado')
    x0, y0 = (w - cw) // 2, (h - ch) // 2
    recortada = imagen.crop((x0, y0, x0 + cw, y0 + ch))
    mayor = max(recortada.size)
    if mayor > limite:
        escala = limite / mayor
        nuevo = (max(1, round(recortada.width * escala)),
                 max(1, round(recortada.height * escala)))
        recortada = recortada.resize(nuevo, Image.Resampling.LANCZOS)
    return recortada


def _webp_en_limite(imagen: Image.Image, limite_bytes: int, titulo: str) -> bytes:
    actual = imagen
    for escala in range(6):
        for calidad in (80, 75, 70, 65, 60, 55, 50, 45, 40):
            buffer = io.BytesIO()
            actual.save(buffer, format='WEBP', quality=calidad, method=6, exact=False)
            datos = buffer.getvalue()
            if len(datos) <= limite_bytes:
                return datos
        actual = actual.resize((max(1, int(actual.width * 0.88)),
                                max(1, int(actual.height * 0.88))),
                               Image.Resampling.LANCZOS)
    raise ErrorImagen(f'{titulo}: imposible comprimir bajo {limite_bytes // 1024} KiB')


def _guardar_variantes(imagen: Image.Image, uso: str, slug: str, numero: int,
                        raiz: Path, avisos: list[str]) -> list[tuple[Path, bytes]]:
    destino_carpeta, aspecto_texto = USOS[uso]
    aspecto = (1, 1) if aspecto_texto == '1:1' else (16, 9)
    limite_lado = 1920 if uso == 'banner' else 1200
    limite_bytes = (250 if uso == 'banner' else 200) * 1024
    principal = _recorte_centrado(imagen, aspecto, limite_lado, avisos, slug)
    miniatura = principal.copy()
    miniatura.thumbnail((400, 400), Image.Resampling.LANCZOS)
    base = f'{slug}-{numero}.webp'
    return [
        (raiz / destino_carpeta / base,
         _webp_en_limite(principal, limite_bytes, base)),
        (raiz / destino_carpeta / 'thumbs' / base,
         _webp_en_limite(miniatura, 40 * 1024, 'thumb ' + base)),
    ]


def crear_marcador() -> Image.Image:
    """Icono geométrico propio: NO representa un producto Tupperware."""
    lienzo = Image.new('RGB', (1400, 1400), '#FDFAF6')
    pincel = ImageDraw.Draw(lienzo)
    pincel.rounded_rectangle((190, 190, 1210, 1210), radius=110, fill='#F7E9DC')
    pincel.rounded_rectangle((395, 430, 1005, 980), radius=90, fill='#E8501A')
    pincel.rounded_rectangle((420, 480, 980, 940), radius=65, fill='#FAF2EB')
    pincel.rounded_rectangle((350, 355, 1050, 510), radius=75, fill='#1A2E4A')
    pincel.rounded_rectangle((390, 375, 1010, 445), radius=33, fill='#315273')
    return lienzo


def _metadata(fila: dict, archivo: str, estado: str, notas: str) -> dict:
    return dict(archivo=archivo, slug=fila['slug'], uso=fila['uso'], producto_slug='',
                origen=('propia' if fila['fuente'] == 'Propia' else
                        'stock_libre' if fila['fuente'] == 'Pexels' else 'creacion_local'),
                url_origen=fila['url_pagina_foto'], licencia=fila['licencia_indicada_pagina'],
                autor=fila['autor_visible'], fecha_consulta=fila['fecha_consulta'],
                fecha_descarga='', alt_text=fila['alt_text'],
                estado_procesamiento=estado, notas=notas)


def ejecutar(lista: Path, originales: Path, salida: Path, fuentes: Path,
             generar_marcador: bool = False, estricto: bool = False) -> dict:
    """Por defecto procesa los válidos y registra los fallidos.

    --estricto conserva la semántica de todo o nada: primero calcula TODOS los
    archivos; si alguno falla (o está ausente), no modifica ni WebP ni fuentes.csv.
    """
    filas = leer_lista(lista)
    avisos: list[str] = []
    metadatos: list[dict] = []
    escritos: list[tuple[Path, bytes]] = []
    fallidos: list[dict[str, str]] = []
    hechos = 0
    pendientes = 0
    for fila in filas:
        slug = fila['slug']
        try:
            variantes = ({1: None} if fila['uso'] == 'marcador' and generar_marcador
                         else _variantes_para(slug, originales))
        except (ErrorImagen, OSError) as exc:
            if estricto:
                raise ErrorImagen(f'{slug}: {exc}') from exc
            fallidos.append({'original': slug, 'motivo': str(exc)})
            metadatos.append(_metadata(fila, '', 'fallido', str(exc)))
            continue
        if not variantes:
            pendientes += 1
            metadatos.append(_metadata(fila, '', 'pendiente_descarga',
                                       'No hay fotografía descargada; no se ha generado archivo'))
            if estricto:
                raise ErrorImagen(f'{slug}: falta el original; cópialo en {originales}')
            continue
        for numero, ruta in variantes.items():
            nombre = ruta.name if ruta is not None else f'{slug}-{numero} (marcador local)'
            try:
                imagen = crear_marcador() if ruta is None else _leer_imagen(ruta)
                generados = _guardar_variantes(imagen, fila['uso'], slug, numero, salida, avisos)
            except (ErrorImagen, OSError) as exc:
                if estricto:
                    raise ErrorImagen(f'{nombre}: {exc}') from exc
                fallidos.append({'original': nombre, 'motivo': str(exc)})
                metadatos.append(_metadata(fila, '', 'fallido', f'{nombre}: {exc}'))
                continue
            for destino, datos in generados:
                escritos.append((destino, datos))
                es_miniatura = 'thumbs' in destino.parts
                nota = ('Icono geométrico original, generado localmente; no es una foto de producto'
                        if ruta is None else
                        'Material propio ambiental del negocio; revisar uso' if fila['fuente'] == 'Propia' else
                        'Fotografía ambiental de marcador temporal; revisar marca, personas y licencia')
                metadatos.append(_metadata(fila, destino.relative_to(salida).as_posix(),
                                           'generado' if ruta is None else 'procesado_pendiente_aprobacion',
                                           f'{nota}; {"miniatura" if es_miniatura else "principal"}'))
            hechos += 1
    # No se tocan originales. En modo estricto un fallo impide escribir cualquier salida.
    # En modo normal se publican todos los válidos, con una fila de error por inválido.
    for destino, datos in escritos:
        _escritura_atomica(destino, datos)
    _escritura_atomica(fuentes, _csv_bytes(metadatos, CAMPOS_FUENTES))
    for aviso in avisos:
        print('AVISO:', aviso, file=sys.stderr)
    return {'originales_procesados': hechos, 'filas_pendientes': pendientes,
            'webp_generados': len(escritos), 'advertencias': len(avisos),
            'fallidos': fallidos}


def argumentos():
    analizador = argparse.ArgumentParser(description=__doc__)
    base = Path(__file__).resolve().parents[1] / 'imagenes-candidatas'
    analizador.add_argument('--lista', type=Path, default=base / 'lista-de-descargas.csv')
    analizador.add_argument('--originales', type=Path, default=base / 'originales')
    analizador.add_argument('--salida', type=Path, default=base / 'procesadas')
    analizador.add_argument('--fuentes', type=Path, default=base / 'fuentes.csv')
    analizador.add_argument('--generar-marcador', action='store_true',
                            help='Crea icono genérico sin utilizar fotos externas')
    analizador.add_argument('--estricto', action='store_true',
                            help='Todo o nada: falla ante cualquier original inválido o faltante, sin escribir salidas')
    return analizador.parse_args()


def main() -> int:
    args = argumentos()
    try:
        resultado = ejecutar(args.lista, args.originales, args.salida,
                            args.fuentes, args.generar_marcador, args.estricto)
    except (ErrorImagen, OSError, csv.Error) as exc:
        print(f'ERROR: {exc}', file=sys.stderr)
        return 2
    fallidos = resultado['fallidos']
    print(f'{"PARCIAL" if fallidos else "OK"}: {resultado["originales_procesados"]} originales válidos; '
          f'{resultado["webp_generados"]} WebP; '
          f'{resultado["filas_pendientes"]} pendientes; '
          f'{len(fallidos)} fallidos; '
          f'{resultado["advertencias"]} advertencias')
    if fallidos:
        print(f'FALLIDOS ({len(fallidos)}):', file=sys.stderr)
        for error in fallidos:
            print(f' - {error["original"]}: {error["motivo"]}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
