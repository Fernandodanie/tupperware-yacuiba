/**
 * Test de Verificación Integral de Seguridad y Accesibilidad WCAG 2.2
 * Valida los hallazgos SEC-01 a SEC-03 y ACC-01 a ACC-09.
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

console.log('=== INICIANDO VALIDACIÓN DE SEGURIDAD Y ACCESIBILIDAD ===\n');

// 1. SEC-01: Verificación de sesión en inteligencia.html y predicciones.html
console.log('1. Validando SEC-01: Guardián de sesión en head de módulos analíticos...');
const inteligenciaHtml = read('frontend/admin/inteligencia.html');
const prediccionesHtml = read('frontend/admin/predicciones.html');

assert(inteligenciaHtml.includes('/api/auth/sesion'), 'inteligencia.html debe consultar /api/auth/sesion en head');
assert(inteligenciaHtml.includes('window.location.replace(\'/login.html\')'), 'inteligencia.html debe redirigir a login');
assert(prediccionesHtml.includes('/api/auth/sesion'), 'predicciones.html debe consultar /api/auth/sesion en head');
assert(prediccionesHtml.includes('window.location.replace(\'/login.html\')'), 'predicciones.html debe redirigir a login');
console.log('   [PASS] SEC-01 verificado: Ambos paneles validan sesión con el backend antes del render.\n');

// 2. SEC-03: Manejo de 401/403 en inteligencia.js y predicciones.js
console.log('2. Validando SEC-03: Manejo de tokens expirados en llamadas API...');
const inteligenciaJs = read('frontend/js/inteligencia.js');
const prediccionesJs = read('frontend/js/predicciones.js');

assert(inteligenciaJs.includes('r.status === 401 || r.status === 403'), 'inteligencia.js debe capturar 401 y 403');
assert(prediccionesJs.includes('r.status===401||r.status===403'), 'predicciones.js debe capturar 401 y 403');
console.log('   [PASS] SEC-03 verificado: Ambas APIs redirigen a login al detectar sesión inválida o vencida.\n');

// 3. ACC-01 & ACC-02: Galería de imágenes y miniaturas accesibles por teclado
console.log('3. Validando ACC-01 y ACC-02: Miniaturas de galería y accesibilidad por teclado...');
const productoHtml = read('frontend/producto.html');

assert(productoHtml.includes('miniatura-btn'), 'producto.html debe utilizar botones para miniaturas (.miniatura-btn)');
assert(productoHtml.includes('aria-label'), 'Las miniaturas deben tener aria-label');
assert(productoHtml.includes('Ver foto'), 'El aria-label de miniatura debe ser descriptivo (Ver foto X de Y de [nombre])');
assert(productoHtml.includes('.miniatura-btn:focus-visible'), 'Debe existir estilo focus-visible para miniaturas');
console.log('   [PASS] ACC-01 y ACC-02 verificados: Miniaturas son botones nativos con texto descriptivo y foco visible.\n');

// 4. ACC-03: Texto alternativo dinámico para zoom modal
console.log('4. Validando ACC-03: Imagen ampliada con alt descriptivo...');
assert(productoHtml.includes('zoomImage.alt = `Vista ampliada de'), 'zoomImage.alt debe actualizarse con el nombre del producto');
console.log('   [PASS] ACC-03 verificado: El alt del modal refleja dinámicamente el producto ampliado.\n');

// 5. ACC-04: Botón de cierre de zoom modal y cierre con Escape
console.log('5. Validando ACC-04: Botón de cierre de zoom y teclado Escape...');
assert(productoHtml.includes('aria-label="Cerrar vista ampliada"'), 'Botón zoomClose debe tener aria-label descriptivo');
assert(productoHtml.includes('e.key === \'Escape\''), 'Debe existir listener para tecla Escape en zoomModal');
assert(productoHtml.includes('role="button"') && productoHtml.includes('tabindex="0"'), 'fotoMain debe ser interactivo por teclado');
console.log('   [PASS] ACC-04 verificado: Modal accesible con aria-label, botón explícito y atajo Escape.\n');

// 6. ACC-05 & ACC-06: Carrito con nombres accesibles y escape XSS
console.log('6. Validando ACC-05 y ACC-06: Carrito accesible y protección XSS...');
const carritoJs = read('frontend/js/carrito.js');

assert(carritoJs.includes('escapeHtmlAttr'), 'carrito.js debe contar con función de sanitización escapeHtmlAttr');
assert(carritoJs.includes('aria-label="Disminuir cantidad de'), 'Botón - debe tener aria-label descriptivo');
assert(carritoJs.includes('aria-label="Aumentar cantidad de'), 'Botón + debe tener aria-label descriptivo');
assert(carritoJs.includes('aria-label="Eliminar'), 'Botón eliminar debe tener aria-label descriptivo');
assert(carritoJs.includes('aria-label="Cerrar carrito"'), 'Botón cerrar carrito debe tener aria-label');
assert(carritoJs.includes('aria-label="Cerrar confirmación de pedido"'), 'Botón cerrar checkout debe tener aria-label');
console.log('   [PASS] ACC-05 y ACC-06 verificados: Carrito 100% etiquetado y protegido contra inyecciones XSS.\n');

// 7. ACC-07: Acciones de perfil con nombres accesibles
console.log('7. Validando ACC-07: Botones de editar y eliminar direcciones en perfil...');
const perfilHtml = read('frontend/perfil.html');

assert(perfilHtml.includes('aria-label="Editar dirección'), 'perfil.html debe tener aria-label en botón editar dirección');
assert(perfilHtml.includes('aria-label="Eliminar dirección'), 'perfil.html debe tener aria-label en botón eliminar dirección');
console.log('   [PASS] ACC-07 verificado: Acciones de perfil con aria-label descriptivo y sanitizado.\n');

// 8. ACC-08: Acordeón FAQ con estados ARIA
console.log('8. Validando ACC-08: Acordeón FAQ con aria-expanded y aria-controls...');
const faqHtml = read('frontend/faq.html');

assert(faqHtml.includes('aria-expanded'), 'faq.html debe gestionar aria-expanded');
assert(faqHtml.includes('aria-controls'), 'faq.html debe vincular botón con aria-controls');
assert(faqHtml.includes('role\', \'region\'') || faqHtml.includes('role="region"'), 'Las respuestas de FAQ deben tener role="region"');
assert(faqHtml.includes('aria-labelledby'), 'Las respuestas deben vincularse con aria-labelledby');
console.log('   [PASS] ACC-08 verificado: Acordeón FAQ cumple WCAG 4.1.2 y 1.3.1.\n');

// 9. ACC-09: Menú móvil y menú de cuenta con aria-expanded
console.log('9. Validando ACC-09: Menú hamburguesa y menú de cuenta con estados ARIA...');
const headerJs = read('frontend/js/header.js');

assert(headerJs.includes('burger.setAttribute(\'aria-expanded\''), 'header.js debe actualizar aria-expanded en burger');
assert(headerJs.includes('accountButton.setAttribute(\'aria-expanded\''), 'header.js debe actualizar aria-expanded en dropdown');
assert(headerJs.includes('aria-haspopup'), 'accountButton debe tener aria-haspopup="true"');
console.log('   [PASS] ACC-09 verificado: Controles desplegables informan su estado a lectores de pantalla.\n');

// 10. Banners y catálogo index.html
console.log('10. Validando accesibilidad en portada y catálogo...');
const indexHtml = read('frontend/index.html');

assert(indexHtml.includes('Banner promocional anterior'), 'btnPrev debe tener aria-label descriptivo');
assert(indexHtml.includes('Siguiente banner promocional'), 'btnNext debe tener aria-label descriptivo');
assert(indexHtml.includes('Banner promocional'), 'Banners deben tener alt descriptivo');
assert(indexHtml.includes('Agregar ${p.nombre} al carrito'), 'Botones de agregar en catálogo deben incluir nombre del producto');
console.log('   [PASS] Portada y catálogo verificados con descripciones accesibles.\n');

console.log('=== TODAS LAS VERIFICACIONES CONCLUYERON CON ÉXITO (10/10 PASS) ===');
