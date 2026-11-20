#!/usr/bin/env python3
"""Combina manifiestos de imágenes libres pendientes y banners propios, sin perder registros."""
import csv
import io
import os
import tempfile
from pathlib import Path

BASE = Path(__file__).resolve().parents[1] / 'imagenes-candidatas'
COLUMNAS = ('archivo','slug','uso','producto_slug','origen','url_origen','licencia','autor',
            'fecha_consulta','fecha_descarga','alt_text','estado_procesamiento','notas')

def consolidar(base=BASE):
    filas = {}
    for nombre in ('fuentes-terceros.csv', 'fuentes-propias.csv'):
        origen = base / nombre
        if not origen.exists():
            raise ValueError(f'Falta la fuente de metadatos: {nombre}')
        with origen.open(encoding='utf-8-sig',newline='') as f:
            lector = csv.DictReader(f)
            if tuple(lector.fieldnames or ()) != COLUMNAS:
                raise ValueError(f'Columnas incompatibles en {nombre}')
            for fila in lector:
                clave = (fila['slug'],fila['archivo'])
                if clave in filas:
                    raise ValueError(f'Registro duplicado entre fuentes: {clave}')
                filas[clave]=fila
    texto=io.StringIO(newline='')
    writer=csv.DictWriter(texto,fieldnames=COLUMNAS,lineterminator='\n')
    writer.writeheader()
    writer.writerows(filas.values())
    destino=base/'fuentes.csv'
    datos=texto.getvalue().encode('utf-8-sig')
    if destino.exists() and destino.read_bytes()==datos:
        return False,len(filas)
    fd,tmp=tempfile.mkstemp(prefix='.fuentes-',dir=base)
    try:
        with os.fdopen(fd,'wb') as f:f.write(datos)
        os.replace(tmp,destino)
    finally:
        if os.path.exists(tmp):os.unlink(tmp)
    return True,len(filas)

if __name__ == '__main__':
    modificado,n=consolidar()
    print(f'fuentes.csv: {n} filas; {"actualizado" if modificado else "sin cambios"}')
