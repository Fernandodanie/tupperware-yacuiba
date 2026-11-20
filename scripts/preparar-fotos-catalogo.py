#!/usr/bin/env python3
"""Prepara copias de imágenes del PDF aportado por el usuario, solo tras validar derechos.
No modifica imágenes originales ni el CSV sin fotos.
"""
import argparse
import csv
import hashlib
import pathlib
import shutil
import sys
import tempfile

BASE = pathlib.Path(__file__).resolve().parent.parent / 'importaciones' / 'excel-20261117'

def preparar(base: pathlib.Path, confirmar: bool = False):
    origen = base / 'catalogo-bs-54.csv'
    mapeo = base / 'fuentes-referencias-pdf.csv'
    if not origen.exists():
        raise FileNotFoundError(f"No se encontró el archivo de catálogo: {origen}")
    if not mapeo.exists():
        raise FileNotFoundError(f"No se encontró el archivo de referencias: {mapeo}")
    with origen.open(encoding='utf-8-sig', newline='') as f:
        productos = list(csv.DictReader(f))
    with mapeo.open(encoding='utf-8-sig', newline='') as f:
        ref = list(csv.DictReader(f))
    if len(productos) != 54: raise ValueError('El catálogo de referencia debe tener 54 productos')
    for r in ref:
        id_ = int(r['producto_id_excel'])
        if id_ < 1 or id_ > len(productos): raise ValueError('Referencia de producto fuera de rango')
        candidato = (base / r['ruta']).resolve()
        carpeta = (base / 'referencias-pdf-pendientes').resolve()
        if candidato.parent != carpeta or candidato.suffix.lower() != '.webp' or not candidato.is_file():
            raise ValueError('Referencia PDF no válida o fuera de la carpeta segura')
        r['origen'] = candidato
        r['destino'] = 'fotos/' + candidato.name
        if confirmar: productos[id_-1]['foto'] = r['destino']
    if not confirmar:
        return {'imagenes_referenciadas':len(ref),'filas':len(productos),'escrituras':0}
    fotos = base / 'fotos'; fotos.mkdir(exist_ok=True)
    for r in ref:
        salida = fotos / pathlib.Path(r['destino']).name
        if salida.exists() and hashlib.sha256(salida.read_bytes()).digest() != hashlib.sha256(r['origen'].read_bytes()).digest():
            raise ValueError('Foto con el mismo nombre pero distinto contenido; no se sobrescribe')
        if not salida.exists(): shutil.copy2(r['origen'], salida)
    destino = base / 'catalogo-bs-54-con-fotos.csv'
    with tempfile.NamedTemporaryFile('w',encoding='utf-8',newline='',dir=base,delete=False) as f:
        tmp=pathlib.Path(f.name)
        w=csv.DictWriter(f,fieldnames=list(productos[0]))
        w.writeheader();w.writerows(productos)
    tmp.replace(destino)
    return {'imagenes_referenciadas':len(ref),'filas':len(productos),'salida':str(destino)}

if __name__=='__main__':
    p=argparse.ArgumentParser(description='Prepara fotos de referencia, nunca automáticamente')
    p.add_argument('--directorio',type=pathlib.Path,default=BASE)
    p.add_argument('--confirmar-derechos-y-recortes',action='store_true')
    a=p.parse_args()
    try:
        print(preparar(a.directorio,a.confirmar_derechos_y_recortes))
    except Exception as e:
        print('ERROR:',str(e),file=sys.stderr);sys.exit(2)
