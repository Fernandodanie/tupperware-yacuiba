/* TupperWare Yacuiba — Asesor de inventario V5.
   Presentación sencilla de la API existente /api/admin/predicciones/productos.
   No entrena modelos ni modifica stock, pedidos o base de datos.
   No mezcla cantidades simuladas con stock comercial real. */
(() => {
  'use strict';
  const selector = document.getElementById('filtro-temporada-productos');
  const destino = document.getElementById('resultado-temporada-productos');
  if (!selector || !destino) return;

  const boton = document.getElementById('asesor-refrescar');
  const temporadas = {
    verano: 'Verano', invierno: 'Invierno', regreso_a_clases: 'Regreso a clases',
    dia_de_la_madre: 'Día de la Madre', navidad: 'Navidad y fin de año',
    todo_el_anio: 'Todo el año'
  };
  const enteros = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 0 });
  let solicitud = 0;
  let controller = null;

  function el(tag, clase, texto) {
    const nodo = document.createElement(tag);
    if (clase) nodo.className = clase;
    if (texto !== undefined) nodo.textContent = String(texto);
    return nodo;
  }
  const entero = x => Number.isFinite(Number(x)) ? Math.max(0, Number(x)) : 0;
  const normalizar = x => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

  async function consultar(url, signal) {
    const token = localStorage.getItem('admin_token') || localStorage.getItem('token');
    const rol = localStorage.getItem('admin_rol');
    if (!token || (rol && rol !== 'ADMIN' && rol !== 'test_token')) {
      throw new Error('Inicia sesión como administrador para consultar el inventario.');
    }
    const res = await fetch(url, {
      signal, headers: { Authorization: `Bearer ${token}` }, cache: 'no-store'
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.error || `Error del servicio (${res.status})`);
    }
    return res.json();
  }

  function evaluar(p, stock, fuente, meses) {
    const indice = Number(p.indice_estacional);
    const multiplicador = Number.isFinite(indice) && indice >= 0 ? indice : null;
    const volumen = entero(p.unidades_observadas);
    const alta = multiplicador !== null && multiplicador >= 1.25 && volumen >= 5;
    const moderada = multiplicador !== null && multiplicador >= 1.08 && volumen >= 3;
    const baja = multiplicador !== null && multiplicador <= 0.82 && volumen >= 1;
    const disponible = fuente === 'real' && stock && Number.isFinite(Number(stock.stock))
      ? entero(stock.stock) : null;
    const sugerida = fuente === 'real' && meses >= 24 && p.unidades_sugeridas_mes !== null && p.unidades_sugeridas_mes !== undefined
      ? entero(p.unidades_sugeridas_mes) : null;
    const faltante = disponible !== null && sugerida !== null ? Math.max(0, Math.ceil(sugerida) - disponible) : null;

    let nivel = 'steady', badge = 'Mantener', accion = 'Mantén existencias habituales y revisa las ventas de esta temporada.', orden = 2;
    if (disponible === 0 && (alta || moderada)) {
      nivel = 'high'; badge = 'Reponer ahora';
      accion = 'No quedan unidades y esta temporada presenta mayor movimiento. Prioriza revisar un nuevo pedido al proveedor.';
      orden = 7;
    } else if (faltante !== null && faltante > 0 && (alta || moderada)) {
      nivel = 'high'; badge = 'Preparar reposición';
      accion = `La demanda por temporada suele aumentar. Para cubrir un mes típico, considera unas ${enteros.format(faltante)} unidades adicionales, sujeto a revisión del inventario.`;
      orden = 6;
    } else if (alta) {
      nivel = 'high'; badge = 'Mayor demanda';
      accion = 'En esta temporada registra más movimiento que en un mes habitual. Conviene revisar existencias y prepararse con anticipación.';
      orden = 5;
    } else if (moderada) {
      nivel = 'medium'; badge = 'Vigilar demanda';
      accion = 'Suele tener algo más de movimiento en esta fecha. Revisa el inventario antes de comprar al proveedor.';
      orden = 4;
    } else if (baja && disponible !== null && disponible > 20) {
      nivel = 'low'; badge = 'Evitar excedentes';
      accion = 'Suele moverse menos durante esta temporada y hay unidades disponibles. Evita acumular más sin revisar las ventas.';
      orden = 3;
    } else if (baja) {
      nivel = 'low'; badge = 'Demanda tranquila';
      accion = 'Se mueve menos en esta temporada. No hace falta priorizar una compra grande.';
      orden = 1;
    } else if (volumen === 0) {
      nivel = 'unknown'; badge = 'Sin evidencia';
      accion = 'No hay suficiente movimiento registrado en esta temporada para recomendar una compra.';
      orden = 0;
    }

    const estadoStock = disponible === null ? null
      : (disponible === 0 ? 'Sin existencias' : `${enteros.format(disponible)} unidades disponibles`);
    return {
      id: p.producto_id, nombre: String(p.nombre || 'Producto sin nombre'),
      categoria: String(p.categoria || 'Catálogo'), volumen, indice: multiplicador,
      disponible, sugerida, faltante, nivel, badge, accion, orden, estadoStock,
      necesitaRevisar: orden >= 4
    };
  }

  function resumenTarjeta(etiqueta, valor, descripcion, coral = false) {
    const div = el('article', `pred-easy-stat${coral ? ' pred-easy-stat--coral' : ''}`);
    div.append(el('small', '', etiqueta), el('strong', '', valor), el('span', '', descripcion));
    return div;
  }
  function iconoPaquete() {
    const div = el('div', 'pred-easy-featured-icon');
    div.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 2-9 5 9 5 9-5-9-5Z"/><path d="M3 7v10l9 5 9-5V7M12 12v10"/><path d="m16 4-9 5"/></svg>';
    return div;
  }
  function itemLista(p) {
    const card = el('article', 'pred-easy-item tw-product-season-card');
    const texto = el('div');
    texto.append(el('small', '', p.categoria), el('h4', '', p.nombre));
    texto.append(el('p', '', p.accion));
    if (p.estadoStock) texto.append(el('small', 'pred-easy-stock', p.estadoStock));
    const badge = el('span', `pred-easy-tag pred-easy-tag--${p.nivel}`, p.badge);
    card.append(texto, badge);
    return card;
  }

  function renderizar(datos, inventario) {
    const temporada = temporadas[selector.value] || 'Temporada';
    const esReal = datos.fuente === 'real';
    const meses = entero(datos.meses_historial);
    const inventarioPorId = new Map((Array.isArray(inventario) ? inventario : []).map(p => [String(p.id), p]));
    const items = (Array.isArray(datos.productos) ? datos.productos : [])
      .map(p => evaluar(p, inventarioPorId.get(String(p.producto_id)), datos.fuente, meses))
      .sort((a, b) => b.orden - a.orden || b.volumen - a.volumen || a.nombre.localeCompare(b.nombre, 'es'));
    destino.replaceChildren();
    if (!items.length) {
      destino.append(el('div', 'pred-easy-empty', 'Todavía no hay suficientes pedidos cerrados para recomendar productos en esta temporada. Puedes seguir gestionando el catálogo con normalidad.'));
      return;
    }

    const alza = items.filter(p => p.orden >= 4).length;
    const bajas = items.filter(p => p.nivel === 'low').length;
    const conExistenciasConocidas = items.filter(p => p.disponible !== null).length;
    const centro = el('div', 'pred-easy-summary');
    centro.append(
      resumenTarjeta('Productos para revisar', `${enteros.format(alza)}`, 'Mayor movimiento estacional', true),
      resumenTarjeta('Productos analizados', `${enteros.format(items.length)}`, `Temporada: ${temporada}`),
      resumenTarjeta('Demanda más tranquila', `${enteros.format(bajas)}`, 'Compras que pueden esperar')
    );
    destino.append(centro);

    const prioridad = items.find(p => p.orden >= 4);
    const destacado = el('section', 'pred-easy-featured tw-product-season-card');
    const copy = el('div');
    if (prioridad) {
      copy.append(el('p', 'pred-easy-kicker', 'PRIMER PRODUCTO QUE CONVIENE REVISAR'));
      copy.append(el('h3', '', prioridad.nombre));
      copy.append(el('p', '', prioridad.accion));
    } else {
      copy.append(el('p', 'pred-easy-kicker', 'TU PLAN PARA ESTA TEMPORADA'));
      copy.append(el('h3', '', 'Mantén un inventario equilibrado'));
      copy.append(el('p', '', 'No se observa un aumento estacional claro entre los productos analizados. Revisa las existencias habituales y evita comprar de más.'));
    }
    destacado.append(copy, iconoPaquete());
    destino.append(destacado);

    const label = el('div', 'pred-easy-label-line');
    label.append(el('h3', '', 'Otras recomendaciones'));
    label.append(el('span', '', `${enteros.format(items.length)} productos analizados`));
    destino.append(label);
    const lista = el('div', 'pred-easy-list');
    const secundarios = prioridad ? items.filter(p => p !== prioridad) : items;
    secundarios.forEach((p, i) => {
      const nodo = itemLista(p);
      if (i >= 4) nodo.hidden = true;
      lista.append(nodo);
    });
    destino.append(lista);
    if (secundarios.length > 4) {
      const fila = el('div', 'pred-easy-more-row');
      const mas = el('button', 'pred-show-all', `Ver los ${enteros.format(secundarios.length)} productos`);
      mas.type = 'button'; mas.setAttribute('aria-expanded', 'false');
      mas.addEventListener('click', () => {
        const abrir = mas.getAttribute('aria-expanded') !== 'true';
        mas.setAttribute('aria-expanded', String(abrir));
        [...lista.children].forEach((n, i) => { n.hidden = !abrir && i >= 4; });
        mas.textContent = abrir ? 'Mostrar menos' : `Ver los ${enteros.format(secundarios.length)} productos`;
      });
      fila.append(mas); destino.append(fila);
    }
    const aclaracion = esReal
      ? (conExistenciasConocidas ? 'Sugerencias basadas en pedidos entregados y existencias vinculadas al catálogo. Comprueba cantidades antes de comprar.' : 'Sugerencias basadas en pedidos entregados. No se pudo vincular el stock actual de estos productos.')
      : 'Histórico consolidado del sistema. Recomendaciones orientativas del escenario de análisis. La comprobación de stock del negocio debe hacerse por separado.';
    destino.append(el('p', 'pred-easy-note', aclaracion));
  }

  async function cargar() {
    const id = ++solicitud;
    if (controller) controller.abort();
    controller = new AbortController();
    const { signal } = controller;
    if (boton) boton.disabled = true;
    destino.replaceChildren(el('p', 'pred-easy-loading', 'Revisando los productos de esta temporada…'));
    try {
      const temporada = encodeURIComponent(selector.value);
      const datos = await consultar(`/api/admin/predicciones/productos?temporada=${temporada}`, signal);
      let inventario = [];
      // El inventario solo se mezcla cuando el historial pertenece a esa misma base real.
      if (datos.fuente === 'real') {
        try {
          const respuesta = await consultar('/api/productos/admin', signal);
          inventario = Array.isArray(respuesta.productos) ? respuesta.productos : [];
        } catch (e) {
          if (e.name === 'AbortError') throw e;
        }
      }
      if (id !== solicitud) return;
      renderizar(datos, inventario);
    } catch (e) {
      if (id !== solicitud || e.name === 'AbortError') return;
      destino.replaceChildren(el('div', 'pred-easy-empty pred-easy-error', `No se pudieron cargar las sugerencias. ${e.message}`));
    } finally {
      if (id === solicitud && boton) boton.disabled = false;
    }
  }
  selector.addEventListener('change', cargar);
  if (boton) boton.addEventListener('click', cargar);
  cargar();
})();
