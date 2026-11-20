"""Pruebas sin conexión de los activos aportados para el catálogo (no se conecta a la DB)."""
import csv
import hashlib
import importlib.util
import json
import pathlib
import shutil
import tempfile
import unittest

BASE = pathlib.Path(__file__).resolve().parents[1]
STAGE = BASE / 'importaciones' / 'excel-20261117'
spec = importlib.util.spec_from_file_location('preparar_fotos_catalogo', BASE/'scripts'/'preparar-fotos-catalogo.py')
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

class ImportacionExcelTest(unittest.TestCase):
    def test_catalogo_54_bs_borradores(self):
        with (STAGE/'catalogo-bs-54.csv').open(encoding='utf-8',newline='') as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len(rows),54)
        self.assertEqual(len(set(r['categoria'] for r in rows)),4)
        self.assertTrue(all(r['estado']=='BORRADOR' and r['foto']=='' and float(r['precio'])>0 for r in rows))

    def test_demo_anonimo_y_sin_contraseñas(self):
        d = json.loads((STAGE/'demo-sanitizado.json').read_text(encoding='utf-8'))
        self.assertEqual(len(d['clientes']),134)
        self.assertEqual(len(d['pedidos']),198)
        self.assertEqual(len(d['items']),421)
        self.assertTrue(all('password' not in c and c['telefono'].startswith('DEMO_TW_') for c in d['clientes']))

    def test_14_referencias_pdf_aisladas(self):
        with (STAGE/'fuentes-referencias-pdf.csv').open(encoding='utf-8',newline='') as f:
            rows=list(csv.DictReader(f))
        self.assertEqual(len(rows),14)
        for r in rows:
            self.assertEqual(r['estado'],'pendiente_autorizacion')
            p=STAGE/r['ruta']
            self.assertTrue(p.is_file())
            self.assertLessEqual(p.stat().st_size,200*1024)
            self.assertEqual(p.read_bytes()[0:4],b'RIFF')
            self.assertNotIn('fotos/',r['ruta'])

    def test_simular_no_escribe(self):
        fotos = STAGE/'fotos'
        self.assertFalse(fotos.exists())
        result=mod.preparar(STAGE,confirmar=False)
        self.assertEqual(result['imagenes_referenciadas'],14)
        self.assertEqual(result['escrituras'],0)
        self.assertFalse(fotos.exists())

    def test_autorizacion_en_copia_temporal_idempotente(self):
        with tempfile.TemporaryDirectory() as temp:
            folder=pathlib.Path(temp)
            (folder/'referencias-pdf-pendientes').mkdir()
            shutil.copy2(STAGE/'catalogo-bs-54.csv',folder/'catalogo-bs-54.csv')
            with (STAGE/'fuentes-referencias-pdf.csv').open(encoding='utf-8',newline='') as f:
                row=next(csv.DictReader(f))
            with (folder/'fuentes-referencias-pdf.csv').open('w',encoding='utf-8',newline='') as f:
                w=csv.DictWriter(f,fieldnames=['producto_id_excel','slug','pagina_pdf','ruta','estado','nota'])
                w.writeheader();w.writerow(row)
            shutil.copy2(STAGE/row['ruta'],folder/row['ruta'])
            first=mod.preparar(folder,confirmar=True)
            self.assertEqual(first['imagenes_referenciadas'],1)
            out=folder/'catalogo-bs-54-con-fotos.csv'
            hash1=hashlib.sha256(out.read_bytes()).hexdigest()
            second=mod.preparar(folder,confirmar=True)
            self.assertEqual(hash1,hashlib.sha256(out.read_bytes()).hexdigest())
            self.assertEqual(second['imagenes_referenciadas'],1)
            with out.open(encoding='utf-8',newline='') as f:
                rows=list(csv.DictReader(f))
            self.assertTrue(rows[int(row['producto_id_excel'])-1]['foto'].startswith('fotos/'))
            self.assertEqual(sum(bool(x['foto']) for x in rows),1)

    def test_travesia_de_ruta_rechazada(self):
        with tempfile.TemporaryDirectory() as temp:
            folder=pathlib.Path(temp)
            (folder/'referencias-pdf-pendientes').mkdir()
            shutil.copy2(STAGE/'catalogo-bs-54.csv',folder/'catalogo-bs-54.csv')
            with (folder/'fuentes-referencias-pdf.csv').open('w',newline='',encoding='utf-8') as f:
                w=csv.writer(f)
                w.writerow(['producto_id_excel','slug','pagina_pdf','ruta','estado','nota'])
                w.writerow([1,'prueba',2,'../peligroso.webp','pendiente_autorizacion',''])
            with self.assertRaises(ValueError):mod.preparar(folder,confirmar=False)

if __name__=='__main__': unittest.main()
