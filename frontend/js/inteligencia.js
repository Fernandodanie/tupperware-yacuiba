(() => {
  const token = localStorage.getItem('admin_token') || localStorage.getItem('token');
  if (!token || localStorage.getItem('admin_rol') !== 'ADMIN') {
    location.replace('/login.html');
    return;
  }
  const $ = id => document.getElementById(id);

  if ($('userName')) {
    $('userName').textContent = localStorage.getItem('admin_nombre') || 'Administrador';
  }

  const handleLogout = () => {
    ['admin_token', 'admin_rol', 'admin_nombre', 'token'].forEach(k => localStorage.removeItem(k));
    location.replace('/login.html');
  };

  if ($('logoutBtn')) $('logoutBtn').onclick = handleLogout;
  if ($('cerrarSesion')) $('cerrarSesion').onclick = handleLogout;

  const fmt = new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB' });

  async function api(path) {
    const r = await fetch(path, { headers: { Authorization: 'Bearer ' + token } });
    if (r.status === 401 || r.status === 403) {
      handleLogout();
      return null;
    }
    if (!r.ok) throw Error('No se pudo obtener información');
    return r.json();
  }

  const td = (row, value) => {
    const node = document.createElement('td');
    node.textContent = String(value);
    row.append(node);
    return node;
  };

  function getSegmentBadgeClass(segmento) {
    const s = String(segmento || '').toLowerCase();
    if (s.includes('campeon')) return 'seg-campeones';
    if (s.includes('leal')) return 'seg-leales';
    if (s.includes('promet')) return 'seg-prometedores';
    if (s.includes('riesgo')) return 'seg-riesgo';
    if (s.includes('atencion')) return 'seg-atencion';
    return 'seg-hibernando';
  }

  async function load() {
    $('inteligenciaEstado').textContent = 'Consultando indicadores de clientes e inventario…';
    try {
      const [clientes, stock] = await Promise.all([
        api('/api/admin/inteligencia/clientes'),
        api('/api/admin/inteligencia/stock?umbral=5')
      ]);

      const listaClientes = clientes.clientes || [];
      const listaStock = stock.productos || [];

      // ==================== MÉTRICAS EJECUTIVAS ====================
      const totalClientes = clientes.total || listaClientes.length || 0;
      const clientesConCompras = listaClientes.filter(c => Number(c.frecuencia) > 0).length;
      const productosStockBajo = listaStock.length;
      const oportunidadesWhatsapp = listaClientes.filter(c => {
        const num = String(c.telefono || '').replace(/\D/g, '');
        return num.length >= 8 && num.length <= 15;
      }).length;

      if ($('resumenTotalClientes')) $('resumenTotalClientes').textContent = totalClientes;
      if ($('resumenClientesActivos')) $('resumenClientesActivos').textContent = clientesConCompras;
      if ($('resumenStockBajo')) $('resumenStockBajo').textContent = productosStockBajo;
      if ($('resumenOportunidades')) $('resumenOportunidades').textContent = oportunidadesWhatsapp;

      // ==================== CARDS SEGMENTOS ====================
      const cards = $('segmentos');
      cards.replaceChildren();
      for (const [name, total] of Object.entries(clientes.segmentos || {})) {
        const el = document.createElement('article');
        el.className = 'tw-product-season-card';
        const h = document.createElement('h3');
        h.textContent = name;
        const badge = document.createElement('span');
        badge.className = `badge-segmento ${getSegmentBadgeClass(name)}`;
        badge.textContent = `${total} clientes`;
        el.append(h, badge);
        cards.append(el);
      }

      // ==================== TABLA CLIENTES ====================
      const body = $('clientesAnalitica');
      body.replaceChildren();
      for (const c of listaClientes.slice(0, 100)) {
        const row = document.createElement('tr');

        // Cliente
        const tdNombre = document.createElement('td');
        tdNombre.innerHTML = `<strong>${c.nombre}</strong>`;
        if (c.telefono) {
          tdNombre.innerHTML += `<br><small style="color:#6B7280;">${c.telefono}</small>`;
        }
        row.append(tdNombre);

        // Segmento
        const tdSeg = document.createElement('td');
        const badgeSeg = document.createElement('span');
        badgeSeg.className = `badge-segmento ${getSegmentBadgeClass(c.segmento)}`;
        badgeSeg.textContent = c.segmento;
        tdSeg.append(badgeSeg);
        row.append(tdSeg);

        // Frecuencia
        td(row, `${c.frecuencia} pedidos`);

        // Recencia
        td(row, c.recencia_dias === null ? 'Sin compras' : `${c.recencia_dias} días`);

        // Monto
        const tdMonto = document.createElement('td');
        tdMonto.innerHTML = `<strong>${fmt.format(c.monto_bs)}</strong>`;
        row.append(tdMonto);

        // Acción sugerida (WhatsApp y Asistir Recuperación)
        const action = document.createElement('td');
        action.style.textAlign = 'center';
        const actionWrap = document.createElement('div');
        actionWrap.style.display = 'flex';
        actionWrap.style.gap = '6px';
        actionWrap.style.justifyContent = 'center';
        actionWrap.style.flexWrap = 'wrap';

        const number = String(c.telefono || '').replace(/\D/g, '');
        if (number.length >= 8 && number.length <= 15) {
          const link = document.createElement('a');
          link.className = 'btn-whatsapp';
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          const msg = `Hola ${c.nombre}, te saludamos de TupperWare Yacuiba. ¿Podemos ayudarte con algún producto de nuestro catálogo?`;
          link.href = `https://wa.me/${number.startsWith('591') ? number : '591' + number}?text=${encodeURIComponent(msg)}`;

          link.innerHTML = `
            <svg viewBox="0 0 24 24" width="14" height="14"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.24 8.24-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.196 8.196 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24m4.52 11.66c-.25-.13-1.47-.72-1.7-.81-.23-.08-.39-.13-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.03-1.24-.75-.67-1.26-1.5-1.41-1.75-.14-.25-.02-.39.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.13-.56-1.34-.76-1.84-.2-.49-.4-.42-.56-.43h-.47c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1s.9 2.43 1.02 2.6c.13.17 1.77 2.7 4.29 3.79.6.26 1.07.41 1.44.53.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.07-.12-.23-.19-.48-.31z"/></svg>
            WhatsApp
          `;
          actionWrap.append(link);
        }

        const btnRecuperar = document.createElement('button');
        btnRecuperar.type = 'button';
        btnRecuperar.style.cssText = 'padding: 6px 10px; font-size: 0.78rem; font-weight: 600; border-radius: 6px; border: 1px solid #CBD5E1; background: #F8FAFC; color: #1E40AF; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;';
        btnRecuperar.innerHTML = '🔑 Recuperar';
        btnRecuperar.onclick = () => abrirModalRecuperacion(c);
        actionWrap.append(btnRecuperar);

        action.append(actionWrap);
        row.append(action);
        body.append(row);
      }

      // ==================== ALERTA STOCK BAJO ====================
      const low = $('stockBajo');
      low.replaceChildren();
      for (const p of listaStock.slice(0, 50)) {
        const el = document.createElement('article');
        el.className = 'tw-product-season-card';
        el.style.borderLeft = '4px solid #EF4444';

        const h = document.createElement('h3');
        h.textContent = p.nombre;
        const cat = document.createElement('small');
        cat.textContent = p.categoria?.nombre || 'General';

        const rowStock = document.createElement('div');
        rowStock.style.display = 'flex';
        rowStock.style.justifyContent = 'space-between';
        rowStock.style.alignItems = 'center';
        rowStock.style.marginTop = '6px';

        const v = document.createElement('strong');
        v.style.color = '#B91C1C';
        v.textContent = `${p.stock} unidades disponibles`;

        const alertBadge = document.createElement('span');
        alertBadge.className = 'tw-stock-alert';
        alertBadge.textContent = 'Stock crítico';

        rowStock.append(v, alertBadge);
        el.append(h, cat, rowStock);
        low.append(el);
      }
      if (!low.childElementCount) {
        low.innerHTML = '<p class="pred-notice" style="border-left-color:#10B981; color:#047857; background:#ECFDF5;">No hay artículos con stock igual o menor a 5 unidades. Inventario saludable.</p>';
      }

      $('inteligenciaEstado').textContent = `${totalClientes} clientes registrados; ${productosStockBajo} productos con stock crítico (≤ 5 u.).`;
    } catch (e) {
      $('inteligenciaEstado').textContent = e.message;
    }
  }

  // ==================== RECUPERACIÓN ASISTIDA ====================
  let clienteActualRecuperacion = null;

  async function abrirModalRecuperacion(cliente) {
    clienteActualRecuperacion = cliente;
    const modal = $('modalRecuperacionAsistida');
    if (!modal) return;

    $('fichaNombre').textContent = cliente.nombre || '—';
    $('fichaTelefono').textContent = cliente.telefono || '—';
    $('fichaPedidos').textContent = `${cliente.frecuencia ?? cliente.pedidosCount ?? 0} pedidos`;
    $('fichaUltimaCompra').textContent = cliente.recencia_dias !== undefined && cliente.recencia_dias !== null
      ? `Hace ${cliente.recencia_dias} días`
      : (cliente.ultimaCompra ? new Date(cliente.ultimaCompra).toLocaleDateString('es-BO') : 'Sin compras registradas');

    const chk = $('chkVerificacionIdentidad');
    if (chk) chk.checked = false;

    const btnGen = $('btnGenerarCodigoTemporal');
    if (btnGen) btnGen.disabled = true;

    $('seccionEmitirCodigo').style.display = 'block';
    $('seccionCodigoGenerado').style.display = 'none';

    modal.style.display = 'flex';
  }

  if ($('btnCerrarModalRecuperar')) {
    $('btnCerrarModalRecuperar').onclick = () => {
      $('modalRecuperacionAsistida').style.display = 'none';
    };
  }

  if ($('chkVerificacionIdentidad')) {
    $('chkVerificacionIdentidad').onchange = (e) => {
      if ($('btnGenerarCodigoTemporal')) {
        $('btnGenerarCodigoTemporal').disabled = !e.target.checked;
      }
    };
  }

  if ($('btnGenerarCodigoTemporal')) {
    $('btnGenerarCodigoTemporal').onclick = async () => {
      if (!clienteActualRecuperacion) return;
      const btn = $('btnGenerarCodigoTemporal');
      btn.disabled = true;
      btn.textContent = 'Generando código seguro…';

      try {
        const resp = await fetch('/api/usuarios/admin/recuperacion-asistida', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + token
          },
          body: JSON.stringify({
            usuarioId: clienteActualRecuperacion.id,
            motivo: 'Verificación manual de identidad asistida'
          })
        });

        if (!resp.ok) {
          const err = await resp.json().catch(() => ({}));
          throw new Error(err.error || 'Error al generar código');
        }

        const data = await resp.json();
        $('textoCodigoAsistido').textContent = data.codigo;
        $('seccionEmitirCodigo').style.display = 'none';
        $('seccionCodigoGenerado').style.display = 'block';

        const esDemo = data.usuario?.esDemo || String(clienteActualRecuperacion.telefono || '').startsWith('DEMO_');
        const avisoDemo = $('avisoCuentaDemo');
        const btnWa = $('btnEnviarWhatsAppAsistido');

        if (esDemo) {
          if (avisoDemo) avisoDemo.style.display = 'block';
          if (btnWa) btnWa.style.display = 'none';
        } else {
          if (avisoDemo) avisoDemo.style.display = 'none';
          if (btnWa) {
            btnWa.style.display = 'block';
            const num = String(clienteActualRecuperacion.telefono || '').replace(/\D/g, '');
            const targetPhone = num.startsWith('591') ? num : '591' + num;
            const waMsg = `Hola ${clienteActualRecuperacion.nombre}, tu código temporal de recuperación para TupperWare Yacuiba es: ${data.codigo} (válido por 15 minutos). Ingresa a http://localhost:8080/recuperar.html con tu número para definir tu nueva contraseña.`;
            btnWa.href = `https://wa.me/${targetPhone}?text=${encodeURIComponent(waMsg)}`;
          }
        }
      } catch (err) {
        alert(err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Generar código temporal (15 min)';
      }
    };
  }

  if ($('btnCopiarCodigoAsistido')) {
    $('btnCopiarCodigoAsistido').onclick = () => {
      const code = $('textoCodigoAsistido').textContent;
      navigator.clipboard.writeText(code).then(() => {
        const b = $('btnCopiarCodigoAsistido');
        b.textContent = '¡Copiado!';
        setTimeout(() => b.textContent = 'Copiar código', 2000);
      });
    };
  }

  if ($('btnBuscarClienteRecuperar')) {
    $('btnBuscarClienteRecuperar').onclick = async () => {
      const tel = $('inputBuscarTelRecuperar').value.trim();
      if (!tel) {
        alert('Ingresa el número de teléfono del cliente');
        return;
      }
      try {
        const data = await api('/api/usuarios/admin/buscar-cliente?telefono=' + encodeURIComponent(tel));
        if (data && data.cliente) {
          abrirModalRecuperacion(data.cliente);
        } else {
          alert('Cliente no encontrado con ese número de teléfono');
        }
      } catch (err) {
        alert(err.message || 'No se encontró al cliente');
      }
    };
  }

  load();
})();
