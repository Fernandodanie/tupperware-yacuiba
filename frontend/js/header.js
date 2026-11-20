document.addEventListener('DOMContentLoaded', () => {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  const hash = window.location.hash || '';
  const navLinks = Array.from(document.querySelectorAll('.header-nav-link[href]'));

  function normalizeHref(href) {
    if (!href) return '';
    if (href.startsWith('#')) {
      return `${window.location.pathname.replace(/\/$/, '') || '/'}${href}`;
    }
    if (href.startsWith('/')) {
      return href;
    }
    try {
      const url = new URL(href, window.location.origin);
      return `${url.pathname}${url.hash}`;
    } catch {
      return href;
    }
  }

  function markActiveLink(targetHref) {
    const normalizedTarget = normalizeHref(targetHref);
    navLinks.forEach(link => {
      const currentHref = normalizeHref(link.getAttribute('href'));
      if (currentHref === normalizedTarget) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
      } else {
        link.classList.remove('active');
        link.removeAttribute('aria-current');
      }
    });
  }

  const routeMap = {
    '/': '/#features',
    '/index.html': '/#features',
    '/contacto.html': '/contacto.html',
    '/sobrenosotros.html': '/sobrenosotros.html',
    '/faq.html': '/faq.html',
    '/cliente-login.html': '/cliente-login.html',
    '/login.html': '/cliente-login.html',
    '/registro.html': '/cliente-login.html',
    '/producto.html': '/#catalogo',
  };

  const headerLogo = document.getElementById('headerLogo');
  if (headerLogo) {
    headerLogo.setAttribute('href', '/');
    headerLogo.style.cursor = 'pointer';
  }

  if (path === '/' || path === '/index.html') {
    if (hash === '#catalogo') {
      markActiveLink('/#catalogo');
    } else {
      markActiveLink('/#features');
    }
  } else {
    markActiveLink(routeMap[path] || path);
  }

  const burger = document.getElementById('headerBurger');
  const nav = document.getElementById('headerNav');
  const overlay = document.getElementById('navOverlay');

  if (burger && nav && overlay) {
    burger.setAttribute('aria-expanded', 'false');
    if (nav.id) burger.setAttribute('aria-controls', nav.id);

    function toggleNav() {
      const open = burger.classList.toggle('open');
      burger.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('open', open);
      overlay.classList.toggle('active', open);
      document.body.style.overflow = open ? 'hidden' : '';
    }

    function closeNav() {
      burger.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
      nav.classList.remove('open');
      overlay.classList.remove('active');
      document.body.style.overflow = '';
    }

    burger.addEventListener('click', toggleNav);
    overlay.addEventListener('click', closeNav);
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeNav));
  }

  const accountButton = document.getElementById('headerAccount');
  const accountContainer = document.getElementById('headerAccountContainer');
  const accountDropdown = document.getElementById('headerAccountDropdown');
  const btnCerrar = document.getElementById('btnCerrarSesion');

  if (accountButton && accountContainer && accountDropdown && btnCerrar) {
    const token = localStorage.getItem('token');
    const rol = localStorage.getItem('rol');
    const nombre = localStorage.getItem('nombre');
    const isLoggedCustomer = token && rol && rol !== 'ADMIN';

    if (isLoggedCustomer) {
      accountButton.textContent = nombre ? `Hola, ${nombre.split(' ')[0]}` : 'Mi cuenta';
      accountButton.setAttribute('aria-haspopup', 'true');
      accountButton.setAttribute('aria-expanded', 'false');
      if (accountDropdown.id) accountButton.setAttribute('aria-controls', accountDropdown.id);
      accountContainer.style.position = 'relative';
      accountDropdown.style.display = 'none';

      accountButton.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        const isVisible = accountDropdown.style.display !== 'none';
        const willBeVisible = !isVisible;
        accountDropdown.style.display = willBeVisible ? 'block' : 'none';
        accountButton.setAttribute('aria-expanded', String(willBeVisible));
      });

      btnCerrar.addEventListener('click', async (event) => {
        event.preventDefault();
        try {
          if (window.api?.auth?.logout) {
            await window.api.auth.logout();
          }
        } catch (error) {
          console.error(error);
        } finally {
          localStorage.removeItem('token');
          localStorage.removeItem('rol');
          localStorage.removeItem('nombre');
          window.location.href = '/';
        }
      });

      document.addEventListener('click', (event) => {
        if (!accountContainer.contains(event.target)) {
          accountDropdown.style.display = 'none';
        }
      });
    } else {
      accountButton.textContent = 'Iniciar sesión';
      accountButton.style.display = 'inline-block';
      accountDropdown.style.display = 'none';
      accountButton.addEventListener('click', (event) => {
        event.preventDefault();
        window.location.href = '/cliente-login.html';
      });
    }
  }
});