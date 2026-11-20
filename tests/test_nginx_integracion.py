"""Prueba real de Nginx contra un backend HTTP simulado (sin Docker)."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import os
import socket
import subprocess
import tempfile
import threading
import time
import unittest
from urllib.error import HTTPError
from urllib.request import urlopen

RAIZ = Path(__file__).resolve().parents[1]


def puerto_disponible():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


class BackendSimulado(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith('/api/') or self.path.startswith('/uploads/'):
            if self.path == '/uploads/inexistente.jpg':
                self.send_response(404)
                self.end_headers()
                return
            self.send_response(200)
            self.send_header('Content-Type', 'application/octet-stream')
            self.end_headers()
            self.wfile.write(('simulado:' + self.path).encode('ascii'))
            return
        self.send_error(500)

    def log_message(self, *_args):
        return


@unittest.skipUnless(shutil.which('nginx'), 'Requiere Nginx real instalado')
class TestNginxReal(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory(prefix='tupperware-nginx-test-')
        cls.raiz = Path(cls.temp.name)
        os.chmod(cls.raiz, 0o755)  # el worker de nginx necesita atravesar el directorio
        cls.sitio = cls.raiz / 'www'
        cls.sitio.mkdir()
        (cls.sitio / 'css').mkdir()
        (cls.sitio / 'js').mkdir()
        (cls.sitio / 'index.html').write_text('<title>Prueba pública</title>')
        (cls.sitio / 'css' / 'main.css').write_text('body{margin:0}')
        (cls.sitio / 'js' / 'api.js').write_text('void 0;')
        for bloqueado in ['nginx.conf', '.dockerignore', 'Dockerfile', 'security-headers.conf']:
            (cls.sitio / bloqueado).write_text('sólo configuración privada')

        cls.backend = ThreadingHTTPServer(('127.0.0.1', 0), BackendSimulado)
        cls.backend_thread = threading.Thread(target=cls.backend.serve_forever, daemon=True)
        cls.backend_thread.start()
        cls.puerto = puerto_disponible()
        sitio = cls.sitio.as_posix()
        snippet = (RAIZ / 'frontend/security-headers.conf').as_posix()
        conf = (RAIZ / 'frontend/nginx.conf').read_text()
        conf = conf.replace('listen 80;', f'listen 127.0.0.1:{cls.puerto};')
        conf = conf.replace('/usr/share/nginx/html', sitio)
        conf = conf.replace('/etc/nginx/snippets/tupperware-security.conf', snippet)
        conf = conf.replace('http://backend:3000', f'http://127.0.0.1:{cls.backend.server_port}')
        config = cls.raiz / 'nginx.conf'
        config.write_text('pid ' + (cls.raiz / 'nginx.pid').as_posix() + ';\n' +
                          'events { worker_connections 128; }\nhttp {\n' + conf + '\n}\n')
        cls.config = config
        syntax = subprocess.run(['nginx', '-t', '-c', str(config), '-p', str(cls.raiz)], capture_output=True, text=True)
        if syntax.returncode:
            raise AssertionError('Error en nginx -t (probar configuración)')
        cls.stderr_log = open(cls.raiz / 'nginx-stderr.log', 'w+')
        cls.proceso = subprocess.Popen(['nginx', '-c', str(config), '-p', str(cls.raiz), '-g', 'daemon off;'],
                                     stdout=subprocess.DEVNULL, stderr=cls.stderr_log)
        for _ in range(50):
            try:
                with urlopen(f'http://127.0.0.1:{cls.puerto}/', timeout=0.3):
                    break
            except Exception:
                time.sleep(0.05)
        else:
            cls.stderr_log.flush()
            raise AssertionError('Nginx no aceptó conexiones con la configuración de prueba')

    @classmethod
    def tearDownClass(cls):
        if hasattr(cls, 'proceso'):
            cls.proceso.terminate()
            try:
                cls.proceso.wait(timeout=4)
            except subprocess.TimeoutExpired:
                cls.proceso.kill()
        if hasattr(cls, 'stderr_log'):
            cls.stderr_log.close()
        if hasattr(cls, 'backend'):
            cls.backend.shutdown()
            cls.backend.server_close()
        if hasattr(cls, 'temp'):
            cls.temp.cleanup()

    def obtener(self, ruta):
        try:
            with urlopen(f'http://127.0.0.1:{self.puerto}{ruta}', timeout=3) as respuesta:
                return respuesta.status, dict(respuesta.headers), respuesta.read()
        except HTTPError as error:
            return error.code, dict(error.headers), error.read()

    def cabeceras(self, cabeceras):
        self.assertEqual(cabeceras.get('X-Content-Type-Options'), 'nosniff')
        self.assertEqual(cabeceras.get('X-Frame-Options'), 'SAMEORIGIN')
        self.assertEqual(cabeceras.get('Referrer-Policy'), 'strict-origin-when-cross-origin')

    def test_api_y_uploads_proxied(self):
        for ruta in ['/api/health', '/uploads/x.jpg', '/uploads/x.png', '/uploads/x.webp']:
            with self.subTest(ruta=ruta):
                estado, cabeceras, body = self.obtener(ruta)
                self.assertEqual(estado, 200)
                self.assertEqual(body, ('simulado:' + ruta).encode('ascii'))
                self.cabeceras(cabeceras)

    def test_estaticos_html_y_respuestas_de_error_con_cabeceras(self):
        for ruta, esperado in [('/', 200), ('/index.html', 200),
                               ('/css/main.css', 200), ('/js/api.js', 200),
                               ('/uploads/inexistente.jpg', 404), ('/css/no-existe.css', 404)]:
            with self.subTest(ruta=ruta):
                estado, cabeceras, _ = self.obtener(ruta)
                self.assertEqual(estado, esperado)
                self.cabeceras(cabeceras)
        self.assertIn('no-store', self.obtener('/index.html')[1].get('Cache-Control', ''))
        self.assertIn('max-age=86400', self.obtener('/uploads/x.jpg')[1].get('Cache-Control', ''))

    def test_dockerfile_copia_solo_archivos_publicos(self):
        dockerfile = (RAIZ / 'frontend/Dockerfile').read_text()
        self.assertNotIn('COPY . /usr/share/nginx/html', dockerfile)
        self.assertIn('COPY nginx.conf /etc/nginx/conf.d/default.conf', dockerfile)
        self.assertIn('COPY security-headers.conf /etc/nginx/snippets/tupperware-security.conf', dockerfile)
        for fuente in ['*.html', 'css/', 'js/', 'admin/']:
            self.assertIn('COPY ' + fuente + ' ', dockerfile)
        ignorados = (RAIZ / 'frontend/.dockerignore').read_text().splitlines()
        self.assertNotIn('nginx.conf', ignorados)
        self.assertNotIn('security-headers.conf', ignorados)

    def test_archivos_privados_no_accesibles(self):
        for ruta in ['/nginx.conf', '/.dockerignore', '/Dockerfile', '/security-headers.conf', '/.env']:
            with self.subTest(ruta=ruta):
                estado, cabeceras, _ = self.obtener(ruta)
                self.assertEqual(estado, 404)
                self.cabeceras(cabeceras)


if __name__ == '__main__':
    unittest.main()
