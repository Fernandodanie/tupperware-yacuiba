
    const API = '';

    // ==================== MOBILE NAV ====================
    (function initMobileNav() {
      const burger  = document.getElementById('headerBurger');
      const nav     = document.getElementById('headerNav');
      const overlay = document.getElementById('navOverlay');

      if (!burger || !nav) return;

      function toggle() {
        const open = burger.classList.toggle('open');
        nav.classList.toggle('open', open);
        overlay.classList.toggle('active', open);
        document.body.style.overflow = open ? 'hidden' : '';
      }

      function close() {
        burger.classList.remove('open');
        nav.classList.remove('open');
        overlay.classList.remove('active');
        document.body.style.overflow = '';
      }

      burger.addEventListener('click', toggle);
      overlay.addEventListener('click', close);

      nav.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', close);
      });
    })();

    // ==================== CARRUSEL ====================
    let catActual = '';
    let slides = [];
    let indiceActual = 0;
    let intervalo = null;
    const INTERVALO_MS = 5000;

    async function cargarCarrusel() {
      try {
        const r = await fetch(`${API}/api/banner`);
        const d = await r.json();
        slides = d.banners || [];
      } catch {
        slides = [];
      }
      renderCarrusel();
    }

    function renderCarrusel() {
      const track = document.getElementById('carruselTrack');
      const dots  = document.getElementById('carruselDots');
      const btnPrev = document.getElementById('btnPrev');
      const btnNext = document.getElementById('btnNext');

      track.innerHTML = '';
      dots.innerHTML  = '';

      if (!slides.length) {
        track.innerHTML = `
          <div class="carrusel-slide">
            <div class="slide-default"></div>
          </div>`;
        btnPrev.style.display = 'none';
        btnNext.style.display = 'none';
        return;
      }

      if (slides.length === 1) {
        btnPrev.style.display = 'none';
        btnNext.style.display = 'none';
      }

      slides.forEach((b, i) => {
        const slide = document.createElement('div');
        slide.className = 'carrusel-slide' + (i === 0 ? ' activo' : '');
        slide.innerHTML = `
          <img src="${b.imagenUrl}" alt="Banner ${i + 1}" loading="${i === 0 ? 'eager' : 'lazy'}">
          <div class="hero-overlay"></div>`;
        track.appendChild(slide);

        const dot = document.createElement('button');
        dot.className = 'carrusel-dot' + (i === 0 ? ' activo' : '');
        dot.setAttribute('aria-label', `Slide ${i + 1}`);
        dot.addEventListener('click', () => irA(i));
        dots.appendChild(dot);
      });

      btnPrev.addEventListener('click', () => { irA(indiceActual - 1); reiniciarAuto(); });
      btnNext.addEventListener('click', () => { irA(indiceActual + 1); reiniciarAuto(); });

      iniciarAuto();
      console.log('Auto iniciado, slides:', slides.length, 'intervalo:', intervalo);
    }

    let progressTimeout  = null;
    let progressInterval = null;

    function iniciarProgreso() {
      const bar = document.getElementById('progressBar');
      if (!bar) return;

      // Reset instantáneo sin transición
      bar.classList.add('px-progress-reset');
      bar.style.width = '0%';

      // Forzar reflow
      bar.getBoundingClientRect();
      bar.classList.remove('px-progress-reset');

      // Animar hasta 100% en exactamente INTERVALO_MS ms
      bar.style.transition = `width ${INTERVALO_MS}ms linear`;
      requestAnimationFrame(() => {
        bar.style.width = '100%';
      });
    }

    function detenerProgreso() {
      const bar = document.getElementById('progressBar');
      if (!bar) return;
      bar.style.transition = 'none';
      bar.style.width = '0%';
    }

    function iniciarAuto() {
      if (slides.length <= 1) return;
      clearInterval(intervalo);
      intervalo = setInterval(() => irA(indiceActual + 1), INTERVALO_MS);
      iniciarProgreso();
    }

    function animarTextoHero(banner) {
      const titulo    = document.getElementById('heroTitulo');
      const subtitulo = document.getElementById('heroSubtitulo');

      if (!titulo || !subtitulo) return;

      // Texto por defecto si el banner no trae campos
      const textoTitulo    = banner?.titulo    || 'Tu hogar merece <br><em>lo mejor</em>';
      const textoSubtitulo = banner?.subtitulo || 'Productos Tupperware originales.<br>Calidad que dura, diseño que inspira.';

      // Fase 1: salida
      titulo.classList.add('px-hero-text-saliendo');
      subtitulo.classList.add('px-hero-text-saliendo');

      setTimeout(() => {
        // Fase 2: cambiar contenido
        titulo.innerHTML    = textoTitulo;
        subtitulo.innerHTML = textoSubtitulo;

        titulo.classList.remove('px-hero-text-saliendo');
        subtitulo.classList.remove('px-hero-text-saliendo');
        titulo.classList.add('px-hero-text-entrando');
        subtitulo.classList.add('px-hero-text-entrando');

        // Forzar reflow para que la transición arranque
        titulo.getBoundingClientRect();

        // Fase 3: entrada
        requestAnimationFrame(() => {
          titulo.classList.remove('px-hero-text-entrando');
          subtitulo.classList.remove('px-hero-text-entrando');
        });
      }, 420);
    }

    function irA(idx) {
      iniciarProgreso();
      const slidesPrev = document.querySelectorAll('.carrusel-slide');
      const dotsPrev   = document.querySelectorAll('.carrusel-dot');

      // Marcar el slide actual como "saliendo"
      if (slidesPrev[indiceActual]) {
        slidesPrev[indiceActual].classList.remove('activo');
        slidesPrev[indiceActual].classList.add('saliendo');
        setTimeout(() => {
          slidesPrev[indiceActual]?.classList.remove('saliendo');
        }, 900);
      }

      indiceActual = (idx + slides.length) % slides.length;

      // Activar el nuevo slide
      if (slidesPrev[indiceActual]) {
        slidesPrev[indiceActual].classList.add('activo');
      }

      // Actualizar dots
      dotsPrev.forEach((d, i) => {
        d.classList.toggle('activo', i === indiceActual);
      });

      if (slides[indiceActual]) {
        animarTextoHero(slides[indiceActual]);
      }
    }

    function reiniciarAuto() {
      clearInterval(intervalo);
      detenerProgreso();
      iniciarAuto();
    }

    // Pause on hover
    document.getElementById('hero').addEventListener('mouseenter', () => {
      clearInterval(intervalo);
      detenerProgreso();
    });
    document.getElementById('hero').addEventListener('mouseleave', () => {
      if (slides.length > 1) {
        iniciarAuto();
        iniciarProgreso();
      }
    });

    // ==================== CATEGORÍAS ====================
    async function cargarCategorias() {
      try {
        const r = await fetch(`${API}/api/categorias`);
        const d = await r.json();
        const pills = document.getElementById('pills');

        (d.categorias || []).forEach(cat => {
          const btn = document.createElement('button');
          btn.className = 'pill';
          btn.dataset.cat = cat.id;
          btn.textContent = cat.nombre;
          pills.appendChild(btn);
        });

        pills.addEventListener('click', e => {
          const btn = e.target.closest('.pill');
          if (!btn) return;
          pills.querySelectorAll('.pill').forEach(b => b.classList.remove('activo'));
          btn.classList.add('activo');
          catActual = btn.dataset.cat;
          cargarProductos();
        });
      } catch {}
    }

    // ==================== PRODUCTOS ====================
    let todosLosProductos = [];

    async function cargarProductos() {
      const grid = document.getElementById('grid');
      const skeletons = Array.from({length: 8}, () => `
  <div class="px-skeleton-card">
    <div class="px-skeleton px-skeleton-img"></div>
    <div class="px-skeleton-body">
      <div class="px-skeleton px-skeleton-line" style="width:40%"></div>
      <div class="px-skeleton px-skeleton-line" style="width:75%"></div>
      <div class="px-skeleton px-skeleton-line" style="width:35%"></div>
    </div>
  </div>`).join('');
      grid.innerHTML = skeletons;

      grid.style.opacity = '0';
      grid.style.transition = 'opacity 0.2s ease';

      try {
        const url = catActual
          ? `${API}/api/productos?categoriaId=${catActual}`
          : `${API}/api/productos`;
        const r = await fetch(url);
        const d = await r.json();
        todosLosProductos = d.productos || [];
        filtrarYRenderizar();
      } catch {
        grid.innerHTML = '<div class="cargando"><p>Error al cargar productos.</p></div>';
      }
    }

    function filtrarYRenderizar() {
      const busqueda = (document.getElementById('searchCatalogo')?.value || '').trim().toLowerCase();
      const filtrados = busqueda
        ? todosLosProductos.filter(p => p.nombre.toLowerCase().includes(busqueda))
        : todosLosProductos;
      renderProductos(filtrados);
    }

    function renderProductos(productos) {
      const grid = document.getElementById('grid');
      grid.innerHTML = '';

      const contador = document.getElementById('px-contador');
      if (contador) {
        contador.textContent = `${productos.length} producto${productos.length !== 1 ? 's' : ''}`;
      }

      if (!productos.length) {
        grid.innerHTML = `
          <div class="cargando" style="grid-column:1/-1">
            <div class="empty-state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
              <p>Próximamente nuevos productos</p>
              <small>Estamos preparando nuestro catálogo</small>
            </div>
          </div>`;
        return;
      }

      productos.forEach(p => {
        const card = document.createElement('div');
        card.className = 'card reveal';

        const imgHTML = p.fotos?.length
          ? `<div class="card-imagen-wrap"><img src="${p.fotos[0].url}" alt="${p.nombre}" class="card-imagen" loading="lazy" onerror="this.parentElement.outerHTML='<div class=\\'card-imagen-vacia\\'><svg viewBox=\\'0 0 24 24\\' width=\\'24\\' height=\\'24\\' fill=\\'none\\' stroke=\\'currentColor\\' stroke-width=\\'1.5\\'><rect x=\\'3\\' y=\\'3\\' width=\\'18\\' height=\\'18\\' rx=\\'2\\' ry=\\'2\\'/><circle cx=\\'8.5\\' cy=\\'8.5\\' r=\\'1.5\\'/><polyline points=\\'21 15 16 10 5 21\\'/></svg>Sin imagen</div>'"><button type="button" class="px-card-wa-btn" onclick="event.preventDefault();event.stopPropagation();agregarAlCarrito({productoId:${p.id},nombre:'${p.nombre.replace(/'/g, "\\'")}',precio:${p.precio},foto:'${p.fotos?.[0]?.url || ''}'})" aria-label="Agregar al carrito"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>Agregar</button></div>
          : `<div class="card-imagen-vacia"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>Sin imagen</div>`;

        const precioHTML = p.stock === 0
          ? `<span class="card-agotado">Agotado</span>`
          : `<span class="card-precio">Bs. ${parseFloat(p.precio).toFixed(2)}</span>`;

        card.innerHTML = `
          ${imgHTML}
          <div class="card-cuerpo">
            <p class="card-categoria">${p.categoria?.nombre || ''}</p>
            <h3 class="card-nombre"><a href="/producto.html?id=${p.id}" style="color: inherit; text-decoration: none; transition: color 0.2s var(--ease-out); cursor: pointer;" onmouseover="this.style.color='var(--coral)'" onmouseout="this.style.color='inherit'">${p.nombre}</a></h3>
            ${precioHTML}
          </div>`;

        grid.appendChild(card);
      });

      // Trigger scroll reveal for dynamically loaded cards
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('visible');
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
      );
      grid.querySelectorAll('.reveal').forEach(el => observer.observe(el));

      requestAnimationFrame(() => {
        grid.style.opacity = '1';
      });
    }

    // ==================== HEADER SCROLL REVEAL ====================
    window.addEventListener('scroll', () => {
      const header = document.getElementById('mainHeader');
      if (window.scrollY > 20) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
    }, { passive: true });

    // ==================== BÚSQUEDA EN CATÁLOGO ====================
    const searchCatalogo = document.getElementById('searchCatalogo');
    if (searchCatalogo) {
      let searchTimeout;
      searchCatalogo.addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(filtrarYRenderizar, 250);
      });
    }

    // ==================== INIT ====================
    cargarCarrusel();
    cargarCategorias();
    cargarProductos();
  