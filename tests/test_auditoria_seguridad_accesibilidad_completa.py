import unittest
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def read_file(rel_path):
    with open(os.path.join(ROOT, rel_path), 'r', encoding='utf-8') as f:
        return f.read()

class TestSeguridadYAccesibilidad(unittest.TestCase):

    def test_sec_01_guardian_sesion_inteligencia_predicciones(self):
        """SEC-01: Validar que inteligencia.html y predicciones.html verifiquen sesión en head"""
        for page in ['frontend/admin/inteligencia.html', 'frontend/admin/predicciones.html']:
            content = read_file(page)
            self.assertIn('/api/auth/sesion', content, f'{page} debe consultar /api/auth/sesion en head')
            self.assertIn("localStorage.getItem('admin_token')", content, f'{page} debe verificar admin_token')
            self.assertIn("window.location.replace('/login.html')", content, f'{page} debe redirigir a login si es inválido')

    def test_sec_03_manejo_401_403_en_apis_admin(self):
        """SEC-03: Validar que las llamadas API de inteligencia y predicciones redirijan ante 401/403"""
        inteligencia_js = read_file('frontend/js/inteligencia.js')
        predicciones_js = read_file('frontend/js/predicciones.js')

        self.assertTrue('r.status === 401 || r.status === 403' in inteligencia_js,
                        'inteligencia.js debe manejar 401/403 explícitamente')
        self.assertTrue('handleLogout()' in inteligencia_js,
                        'inteligencia.js debe invocar logout ante 401/403')

        self.assertTrue('r.status===401||r.status===403' in predicciones_js or 'r.status === 401' in predicciones_js,
                        'predicciones.js debe manejar 401/403 explícitamente')
        self.assertTrue('/login.html' in predicciones_js,
                        'predicciones.js debe redirigir a login')

    def test_acc_01_acc_02_galeria_miniaturas_teclado(self):
        """ACC-01 y ACC-02: Miniaturas de producto deben ser botones accesibles por teclado y con texto descriptivo"""
        producto_html = read_file('frontend/producto.html')

        self.assertIn('miniatura-btn', producto_html,
                      'producto.html debe usar botones con clase .miniatura-btn')
        self.assertIn('aria-label', producto_html,
                      'Miniaturas deben tener atributo aria-label')
        self.assertIn('Ver foto', producto_html,
                      'El aria-label debe decir "Ver foto X de Y de [nombre]"')
        self.assertIn('.miniatura-btn:focus-visible', producto_html,
                      'Debe existir regla CSS focus-visible para navegación por teclado')

    def test_acc_03_zoom_image_alt_dinamico(self):
        """ACC-03: Imagen de zoom modal debe actualizar su alt dinámicamente con el nombre del producto"""
        producto_html = read_file('frontend/producto.html')
        self.assertIn('zoomImage.alt = `Vista ampliada de', producto_html,
                      'El alt de zoomImage debe actualizarse al abrir el modal')

    def test_acc_04_zoom_close_aria_label_y_escape(self):
        """ACC-04: Botón de cierre de zoom con aria-label y atajo de teclado Escape"""
        producto_html = read_file('frontend/producto.html')
        self.assertIn('aria-label="Cerrar vista ampliada"', producto_html)
        self.assertIn("e.key === 'Escape'", producto_html, 'Debe escuchar tecla Escape para cerrar modal')
        self.assertIn('role="button"', producto_html)
        self.assertIn('tabindex="0"', producto_html)

    def test_acc_05_acc_06_carrito_nombres_accesibles_y_xss(self):
        """ACC-05 y ACC-06: Botones del carrito con nombres accesibles y sanitización XSS"""
        carrito_js = read_file('frontend/js/carrito.js')

        self.assertIn('escapeHtmlAttr', carrito_js, 'Debe existir función de escape de atributos HTML')
        self.assertIn('aria-label="Disminuir cantidad de', carrito_js)
        self.assertIn('aria-label="Aumentar cantidad de', carrito_js)
        self.assertIn('aria-label="Eliminar', carrito_js)
        self.assertIn('aria-label="Cerrar carrito"', carrito_js)
        self.assertIn('aria-label="Cerrar confirmación de pedido"', carrito_js)

    def test_acc_07_perfil_direcciones_aria_labels(self):
        """ACC-07: Botones de editar y eliminar direcciones en perfil deben tener aria-label"""
        perfil_html = read_file('frontend/perfil.html')
        self.assertIn('aria-label="Editar dirección', perfil_html)
        self.assertIn('aria-label="Eliminar dirección', perfil_html)

    def test_acc_08_faq_acordeon_aria(self):
        """ACC-08: Acordeón FAQ con aria-expanded, aria-controls y role region"""
        faq_html = read_file('frontend/faq.html')
        self.assertIn('aria-expanded', faq_html)
        self.assertIn('aria-controls', faq_html)
        self.assertIn('role', faq_html)
        self.assertIn('region', faq_html)
        self.assertIn('aria-labelledby', faq_html)

    def test_acc_09_header_mobile_burger_y_account(self):
        """ACC-09: Menú móvil y desplegable de cuenta deben gestionar aria-expanded"""
        header_js = read_file('frontend/js/header.js')
        self.assertIn("burger.setAttribute('aria-expanded'", header_js)
        self.assertIn("accountButton.setAttribute('aria-expanded'", header_js)
        self.assertIn("aria-haspopup", header_js)

    def test_carrusel_banners_y_catalogo(self):
        """Banners y catálogo principal deben tener alternativas textuales descriptivas"""
        index_html = read_file('frontend/index.html')
        self.assertIn('Banner promocional anterior', index_html)
        self.assertIn('Siguiente banner promocional', index_html)
        self.assertIn('Banner promocional', index_html)
        self.assertIn('Agregar ${p.nombre} al carrito', index_html)

    def test_autorizacion_backend_endpoints_admin(self):
        """Verificar que los endpoints administrativos en Express sigan protegidos por verifyToken y requireRole('ADMIN')"""
        routes_to_check = [
            ('backend/src/modules/auditoria/auditoria.routes.js', 'ADMIN'),
            ('backend/src/modules/reportes/reportes.routes.js', 'ADMIN'),
            ('backend/src/modules/inteligencia/inteligencia.routes.js', 'ADMIN'),
            ('backend/src/modules/predicciones/predicciones.routes.js', 'ADMIN'),
            ('backend/src/modules/cupones/cupones.routes.js', 'ADMIN'),
        ]
        for rel_path, role in routes_to_check:
            content = read_file(rel_path)
            self.assertIn('verifyToken', content, f'{rel_path} debe requerir verifyToken')
            self.assertIn(f"requireRole('{role}')", content, f'{rel_path} debe requerir requireRole({role})')

    def test_direcciones_no_idor(self):
        """Verificar que el servicio de direcciones siempre filtre por usuarioId"""
        content = read_file('backend/src/modules/direcciones/direcciones.service.js')
        self.assertIn('where: { usuarioId }', content)
        self.assertIn('where: { id, usuarioId }', content)

    def test_calculo_carrito_preservado(self):
        """Comprobar que la lógica matemática del carrito no se haya alterado"""
        carrito_js = read_file('frontend/js/carrito.js')
        self.assertIn('getTotales()', carrito_js)
        self.assertIn('item.precio * item.cantidad', carrito_js)

if __name__ == '__main__':
    unittest.main()
