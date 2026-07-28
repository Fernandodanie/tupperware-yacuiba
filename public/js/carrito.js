/* ============================================================
   TupperWare Yacuiba — Carrito de Compras
   Widget flotante persistente en localStorage
============================================================ */

// ==================== STATE ====================
const CARRITO_KEY = 'tw_carrito';
const WA_NUMBER = '59172424383';

function getCarrito() {
  try {
    return JSON.parse(localStorage.getItem(CARRITO_KEY)) || [];
  } catch { return []; }
}

function saveCarrito(items) {
  localStorage.setItem(CARRITO_KEY, JSON.stringify(items));
  actualizarBadge();
  renderCarritoItems();
}

function agregarAlCarrito(producto) {
  const carrito = getCarrito();
  const idx = carrito.findIndex(i => i.productoId === producto.productoId);
  if (idx >= 0) {
    carrito[idx].cantidad += 1;
  } else {
    carrito.push({ ...producto, cantidad: 1 });
  }
  saveCarrito(carrito);
  mostrarToastCarrito(producto.nombre);
}

function quitarDelCarrito(productoId) {
  saveCarrito(getCarrito().filter(i => i.productoId !== productoId));
}

function cambiarCantidad(productoId, delta) {
  const carrito = getCarrito();
  const idx = carrito.findIndex(i => i.productoId === productoId);
  if (idx < 0) return;
  carrito[idx].cantidad += delta;
  if (carrito[idx].cantidad <= 0) {
    carrito.splice(idx, 1);
  }
  saveCarrito(carrito);
}

function vaciarCarrito() {
  saveCarrito([]);
}

function getTotales() {
  const carrito = getCarrito();
  const cantidad = carrito.reduce((s, i) => s + i.cantidad, 0);
  const total = carrito.reduce((s, i) => s + i.precio * i.cantidad, 0);
  return { cantidad, total };
}

// ==================== UI ====================
function actualizarBadge() {
  const { cantidad } = getTotales();
  document.querySelectorAll('.carrito-badge').forEach(b => {
    b.textContent = cantidad;
    b.style.display = cantidad > 0 ? 'flex' : 'none';
  });
}

function mostrarToastCarrito(nombre) {
  document.querySelectorAll('.toast-carrito').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'toast-carrito';
  t.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
    </svg>
    <span><strong>${nombre}</strong> agregado al carrito</span>`;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('visible'), 10);
  setTimeout(() => {
    t.classList.remove('visible');
    setTimeout(() => t.remove(), 300);
  }, 2500);
}

function abrirCarrito() {
  document.getElementById('carritoDrawer')?.classList.add('abierto');
  document.getElementById('carritoOverlay')?.classList.add('activo');
  document.body.style.overflow = 'hidden';
  renderCarritoItems();
}

function cerrarCarrito() {
  document.getElementById('carritoDrawer')?.classList.remove('abierto');
  document.getElementById('carritoOverlay')?.classList.remove('activo');
  document.body.style.overflow = '';
}

function renderCarritoItems() {
  const lista = document.getElementById('carritoLista');
  const totalEl = document.getElementById('carritoTotal');
  const vacioEl = document.getElementById('carritoVacio');
  const footerEl = document.getElementById('carritoFooter');
  if (!lista) return;

  const carrito = getCarrito();
  lista.innerHTML = '';

  if (carrito.length === 0) {
    vacioEl?.style && (vacioEl.style.display = 'flex');
    footerEl?.style && (footerEl.style.display = 'none');
    return;
  }

  vacioEl?.style && (vacioEl.style.display = 'none');
  footerEl?.style && (footerEl.style.display = 'block');

  carrito.forEach(item => {
    const div = document.createElement('div');
    div.className = 'carrito-item';
    div.innerHTML = `
      <div class="carrito-item-foto">
        ${item.foto
          ? `<img src="${item.foto}" alt="${item.nombre}">`
          : `<div class="carrito-item-foto-vacia">
               <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="20" height="20">
                 <rect x="3" y="3" width="18" height="18" rx="2"/>
               </svg>
             </div>`}
      </div>
      <div class="carrito-item-info">
        <p class="carrito-item-nombre">${item.nombre}</p>
        <p class="carrito-item-precio">Bs. ${parseFloat(item.precio).toFixed(2)}</p>
        <div class="carrito-item-qty">
          <button class="qty-btn" onclick="cambiarCantidad(${item.productoId}, -1)">−</button>
          <span>${item.cantidad}</span>
          <button class="qty-btn" onclick="cambiarCantidad(${item.productoId}, 1)">+</button>
        </div>
      </div>
      <div class="carrito-item-right">
        <p class="carrito-item-subtotal">Bs. ${(item.precio * item.cantidad).toFixed(2)}</p>
        <button class="carrito-item-quitar" onclick="quitarDelCarrito(${item.productoId})" title="Quitar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>`;
    lista.appendChild(div);
  });

  const { total } = getTotales();
  if (totalEl) totalEl.textContent = `Bs. ${total.toFixed(2)}`;
}

// ==================== CHECKOUT ====================
function abrirCheckout() {
  const token = localStorage.getItem('token');
  cerrarCarrito();
  const modal = document.getElementById('checkoutModal');
  if (!modal) return;

  modal.classList.add('abierto');
  document.body.style.overflow = 'hidden';
  renderResumenCheckout();

  const alerta = document.getElementById('ckAlerta');
  const btn = document.getElementById('ckConfirmarBtn');

  if (!token) {
    if (alerta) {
      alerta.innerHTML = 'Debes iniciar sesión o registrarte para completar el pedido. <a href="/cliente-login.html" style="color: var(--coral); font-weight: 600;">Iniciar sesión</a> o <a href="/registro.html" style="color: var(--coral); font-weight: 600;">Crear cuenta</a>.'
      alerta.style.display = 'block';
    }
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Inicia sesión para continuar';
    }
    return;
  }

  if (alerta) {
    alerta.style.display = 'none';
  }
  if (btn) {
    btn.disabled = false;
    btn.textContent = 'Confirmar y enviar por WhatsApp';
  }
  precargaDatosCheckout();
}

function cerrarCheckout() {
  document.getElementById('checkoutModal')?.classList.remove('abierto');
  document.body.style.overflow = '';
}

function renderResumenCheckout() {
  const resumen = document.getElementById('checkoutResumen');
  const totalEl = document.getElementById('checkoutTotal');
  if (!resumen) return;

  const carrito = getCarrito();
  resumen.innerHTML = carrito.map(item => `
    <div class="checkout-item">
      <span class="checkout-item-nombre">${item.nombre} × ${item.cantidad}</span>
      <span class="checkout-item-precio">Bs. ${(item.precio * item.cantidad).toFixed(2)}</span>
    </div>`).join('');

  const { total } = getTotales();
  if (totalEl) totalEl.textContent = `Bs. ${total.toFixed(2)}`;
}

async function validarCuponCheckout() {
  const input = document.getElementById('ckCupon');
  const msgEl = document.getElementById('ckCuponMsg');
  const codigo = input?.value?.trim();
  if (!codigo) {
    if (msgEl) {
      msgEl.textContent = '';
      msgEl.style.display = 'none';
    }
    return null;
  }

  try {
    const data = await api.cupones.validar(codigo);
    if (msgEl) {
      msgEl.textContent = `Cupón aplicado: ${data.cupon.codigo} (${data.cupon.porcentajeDescuento}% de descuento)`;
      msgEl.style.display = 'block';
    }
    return data.cupon;
  } catch (error) {
    if (msgEl) {
      msgEl.textContent = error.message;
      msgEl.style.display = 'block';
    }
    return null;
  }
}

function findDireccionCampoDiv() {
  const campos = document.querySelectorAll('.ck-seccion .campo');
  return Array.from(campos).find(c => c.querySelector('label[for="ckDireccion"]'));
}

function restoreDireccionField() {
  const campoDiv = findDireccionCampoDiv();
  if (!campoDiv) return;

  campoDiv.innerHTML = `
    <label for="ckDireccion">Dirección de entrega (opcional)</label>
    <input type="text" id="ckDireccion" placeholder="Ej: Calle Comercio #123" style="width: 100%; border: 1px solid #dbe2ee; border-radius: 14px; padding: 12px 14px; font-size: 0.95rem; color: var(--carrito-text); background: #f8fbff;">
  `;
}

async function precargaDatosCheckout() {
  restoreDireccionField();

  const ckNombreEl = document.getElementById('ckNombre');
  const ckTelefonoEl = document.getElementById('ckTelefono');

  const token = localStorage.getItem('token');
  if (!token) {
    // Usuario invitado: limpiar campos y dejar todo manual
    if (ckNombreEl) ckNombreEl.value = '';
    if (ckTelefonoEl) ckTelefonoEl.value = '';
    return;
  }

  try {
    // Cargar perfil del cliente
    const perfil = await api.perfil.obtenerPerfil();
    const nombre = perfil?.nombre || '';
    const telefono = perfil?.telefono || '';

    if (ckNombreEl) ckNombreEl.value = nombre;
    if (ckTelefonoEl) ckTelefonoEl.value = telefono;

    // Cargar direcciones del cliente
    const direcciones = await api.direcciones.listar();
    if (direcciones && direcciones.length > 0) {
      renderSelectorDirecciones(direcciones);
    }
  } catch (err) {
    // Si falla la carga, continuar con campos vacíos y campo de texto libre
    console.error('Error precargando datos:', err);
  }
}

function renderSelectorDirecciones(direcciones) {
  const campoDiv = findDireccionCampoDiv();
  if (!campoDiv) return;

  let html = `
    <label for="ckDireccion">Dirección de entrega</label>
    <div style="display: grid; gap: 10px;">
      <select id="ckDireccion" style="width: 100%; border: 1px solid #dbe2ee; border-radius: 14px; padding: 12px 14px; font-size: 0.95rem; color: var(--carrito-text); background: #f8fbff; cursor: pointer;">
        <option value="">— Elige una dirección (opcional) —</option>`;
  
  direcciones.forEach((dir) => {
    html += `<option value="${dir.id}">${dir.alias} • ${dir.calle}, ${dir.zona}</option>`;
  });
  
  html += `
        <option value="otra">Escribir otra dirección</option>
      </select>
    </div>
    <div id="ckDireccionOtraContainer" style="display: none; margin-top: 10px;">
      <input type="text" id="ckDireccionOtra" placeholder="Ej: Calle Comercio #123" style="width: 100%; border: 1px solid #dbe2ee; border-radius: 14px; padding: 12px 14px; font-size: 0.95rem; color: var(--carrito-text); background: #f8fbff;">
    </div>`;

  campoDiv.innerHTML = html;

  const select = document.getElementById('ckDireccion');
  const otraContainer = document.getElementById('ckDireccionOtraContainer');
  const otraInput = document.getElementById('ckDireccionOtra');

  select.addEventListener('change', (e) => {
    if (e.target.value === 'otra') {
      otraContainer.style.display = 'block';
      otraInput.focus();
    } else {
      otraContainer.style.display = 'none';
    }
  });
}

function obtenerDireccionSeleccionada(direcciones) {
  const select = document.getElementById('ckDireccion');
  if (!select) return { direccionTexto: '', direccionId: null };

  const valor = select.value;
  if (valor === 'otra') {
    const otraInput = document.getElementById('ckDireccionOtra');
    return { direccionTexto: otraInput ? otraInput.value.trim() : '', direccionId: null };
  }

  if (valor === '') {
    return { direccionTexto: '', direccionId: null };
  }

  const dirId = parseInt(valor)
  const dir = direcciones.find(d => d.id === dirId)
  if (dir) {
    return {
      direccionTexto: `${dir.calle}, ${dir.zona}${dir.referencia ? ` (${dir.referencia})` : ''}`,
      direccionId: dir.id
    }
  }

  return { direccionTexto: '', direccionId: null };
}

async function confirmarPedido() {
  const token = localStorage.getItem('token');
  if (!token) {
    alertCheckout('Debes iniciar sesión o registrarte para completar el pedido.');
    return;
  }

  const nombre = document.getElementById('ckNombre')?.value.trim();
  const telefono = document.getElementById('ckTelefono')?.value.trim();

  let direccion = '';
  let direccionId = null;
  const selectEl = document.getElementById('ckDireccion');

  if (selectEl?.tagName === 'SELECT') {
    try {
      const direcciones = await api.direcciones.listar();
      const seleccion = obtenerDireccionSeleccionada(direcciones);
      direccion = seleccion.direccionTexto;
      direccionId = seleccion.direccionId;
    } catch (err) {
      console.error('Error obteniendo dirección:', err);
      direccion = document.getElementById('ckDireccion')?.value.trim() || '';
    }
  } else {
    direccion = document.getElementById('ckDireccion')?.value.trim() || '';
  }

  if (!nombre) { alertCheckout('Ingresa tu nombre'); return; }
  if (!telefono || telefono.length < 7) { alertCheckout('Ingresa un teléfono válido'); return; }

  const carrito = getCarrito();
  if (carrito.length === 0) { alertCheckout('El carrito está vacío'); return; }

  const cupon = await validarCuponCheckout();
  if (document.getElementById('ckCupon')?.value?.trim() && !cupon) {
    return;
  }

  const btn = document.getElementById('ckConfirmarBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Procesando...'; }

  try {
    const items = carrito.map(i => ({
      productoId: i.productoId,
      cantidad: i.cantidad,
      precioUnitario: i.precio
    }));

    const d = await window.api.post('/api/pedidos', {
      direccion,
      direccionId,
      items,
      cuponCodigo: cupon?.codigo || undefined
    });

    const pedidoId = d.pedido.id;
    const lineas = carrito.map(i =>
      `• ${i.nombre} x${i.cantidad} = Bs. ${(i.precio * i.cantidad).toFixed(2)}`
    ).join('\n');

    const total = d.pedido?.total ?? getTotales().total;
    const mensaje = `Hola! Acabo de realizar el Pedido #${pedidoId} en TupperWare Yacuiba 🛍️\n\n` +
      `*Datos:*\nNombre: ${nombre}\nTeléfono: ${telefono}\n${direccion ? `Dirección: ${direccion}\n` : ''}` +
      `${cupon ? `\n*Cupón:* ${cupon.codigo} (${cupon.porcentajeDescuento}% de descuento)` : ''}` +
      `\n*Productos:*\n${lineas}\n\n*Total: Bs. ${Number(total).toFixed(2)}*\n\n¡Por favor confirmar disponibilidad!`;

    vaciarCarrito();
    cerrarCheckout();

    window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(mensaje)}`, '_blank');
    mostrarConfirmacion(pedidoId);

  } catch (err) {
    alertCheckout('Error: ' + err.message);
    if (btn) { btn.disabled = false; btn.textContent = 'Confirmar y enviar por WhatsApp'; }
  }
}

function alertCheckout(msg) {
  const el = document.getElementById('ckAlerta');
  if (el) {
    el.textContent = msg;
    el.style.display = 'block';
    setTimeout(() => { el.style.display = 'none'; }, 3000);
  }
}

function mostrarConfirmacion(pedidoId) {
  const modal = document.getElementById('confirmacionModal');
  const numEl = document.getElementById('confirmacionNumero');
  if (modal) {
    if (numEl) numEl.textContent = `#${pedidoId}`;
    modal.classList.add('abierto');
  }
}

function cerrarConfirmacion() {
  document.getElementById('confirmacionModal')?.classList.remove('abierto');
  document.body.style.overflow = '';
}

// ==================== INIT ====================
function initCarrito() {
  const html = `
    <button class="carrito-fab" id="carritoFab" onclick="abrirCarrito()" aria-label="Ver carrito">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24">
        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
        <line x1="3" y1="6" x2="21" y2="6"/>
        <path d="M16 10a4 4 0 0 1-8 0"/>
      </svg>
      <span class="carrito-badge" id="carritoBadge" style="display:none">0</span>
    </button>

    <div class="carrito-overlay" id="carritoOverlay" onclick="cerrarCarrito()"></div>

    <div class="carrito-drawer" id="carritoDrawer">
      <div class="carrito-header">
        <h3>Mi Carrito</h3>
        <button class="carrito-cerrar" onclick="cerrarCarrito()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>

      <div class="carrito-vacio" id="carritoVacio">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="56" height="56">
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
          <line x1="3" y1="6" x2="21" y2="6"/>
          <path d="M16 10a4 4 0 0 1-8 0"/>
        </svg>
        <p>Tu carrito está vacío</p>
        <small>Agregá productos del catálogo</small>
      </div>

      <div class="carrito-lista" id="carritoLista"></div>

      <div class="carrito-footer" id="carritoFooter" style="display:none">
        <div class="carrito-total-row">
          <span>Total:</span>
          <strong id="carritoTotal">Bs. 0.00</strong>
        </div>
        <button class="btn-checkout" onclick="abrirCheckout()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
          </svg>
          Hacer pedido por WhatsApp
        </button>
        <button class="btn-vaciar" onclick="vaciarCarrito()">Vaciar carrito</button>
      </div>
    </div>

    <div class="checkout-modal" id="checkoutModal">
      <div class="checkout-content">
        <div class="checkout-header">
          <h3>Confirmar Pedido</h3>
          <button onclick="cerrarCheckout()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div class="checkout-body">
          <div class="ck-seccion">
            <h4>Resumen del pedido</h4>
            <div id="checkoutResumen"></div>
            <div class="checkout-total-row">
              <span>Total a pagar:</span>
              <strong id="checkoutTotal">Bs. 0.00</strong>
            </div>
          </div>

          <div class="ck-seccion">
            <h4>Tus datos</h4>
            <div id="ckAlerta" style="display:none;background:var(--error-bg);color:var(--error);padding:10px 14px;border-radius:var(--radius);font-size:0.85rem;margin-bottom:12px"></div>
            <div class="campo">
              <label for="ckNombre">Nombre completo</label>
              <input type="text" id="ckNombre" placeholder="Ej: María García">
            </div>
            <div class="campo">
              <label for="ckTelefono">WhatsApp / Teléfono</label>
              <input type="tel" id="ckTelefono" placeholder="Ej: 72424383">
            </div>
            <div class="campo">
              <label for="ckDireccion">Dirección de entrega (opcional)</label>
              <input type="text" id="ckDireccion" placeholder="Ej: Calle Comercio #123">
            </div>
            <div class="campo">
              <label for="ckCupon">Cupón de descuento</label>
              <input type="text" id="ckCupon" placeholder="Ej: VERANO10" autocomplete="off">
              <div id="ckCuponMsg" style="display:none;font-size:0.8rem;margin-top:6px;color:var(--coral)"></div>
            </div>
          </div>
        </div>

        <div class="checkout-footer">
          <button class="btn-checkout" id="ckConfirmarBtn" onclick="confirmarPedido()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
            </svg>
            Confirmar y enviar por WhatsApp
          </button>
          <button class="btn-vaciar" onclick="cerrarCheckout()">Cancelar</button>
        </div>
      </div>
    </div>

    <div class="confirmacion-modal" id="confirmacionModal">
      <div class="confirmacion-content">
        <div class="confirmacion-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="40" height="40">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
          </svg>
        </div>
        <h3>¡Pedido enviado!</h3>
        <p>Tu pedido <strong id="confirmacionNumero">#0</strong> fue registrado.</p>
        <p style="font-size:0.875rem;color:var(--text-soft);margin-top:8px">
          WhatsApp se abrió con el detalle. El equipo de TupperWare Yacuiba te confirmará a la brevedad.
        </p>
        <button class="btn-checkout" style="margin-top:var(--space-xl)" onclick="cerrarConfirmacion()">
          Continuar comprando
        </button>
      </div>
    </div>`;

  document.body.insertAdjacentHTML('beforeend', html);
  actualizarBadge();
}

window.agregarAlCarrito = agregarAlCarrito;
window.quitarDelCarrito = quitarDelCarrito;
window.cambiarCantidad = cambiarCantidad;
window.vaciarCarrito = vaciarCarrito;
window.abrirCarrito = abrirCarrito;
window.cerrarCarrito = cerrarCarrito;
window.abrirCheckout = abrirCheckout;
window.cerrarCheckout = cerrarCheckout;
window.confirmarPedido = confirmarPedido;
window.cerrarConfirmacion = cerrarConfirmacion;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCarrito);
} else {
  initCarrito();
}
