/* PWA: caché únicamente de contenido público. No guarda tokens ni datos de cuentas. */
const VERSION='tupperware-public-v4.2';
const ESTATICOS=[
  '/',
  '/index.html',
  '/producto.html',
  '/sobrenosotros.html',
  '/contacto.html',
  '/faq.html',
  '/recuperar.html',
  '/css/main.css',
  '/css/home.css',
  '/css/responsive-v2.css',
  '/css/hero-cinematico.css',
  '/css/carrito.css',
  '/css/animations.css',
  '/css/local-fonts.css',
  '/js/api.js',
  '/js/header.js',
  '/js/animations.js',
  '/js/carrito.js',
  '/images/placeholder-producto.webp'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => cache.addAll(ESTATICOS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== VERSION && k.startsWith('tupperware-public-'))
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 1. API pública de catálogo: network-first con fallback a caché
  const publico = /^\/api\/(productos(?:\/\d+)?|categorias)(?:\?|$)/.test(url.pathname + url.search);
  if (publico) {
    event.respondWith(
      fetch(req)
        .then(async r => {
          if (r.ok) {
            const cache = await caches.open(VERSION);
            cache.put(req, r.clone());
          }
          return r;
        })
        .catch(async () => await caches.match(req) || new Response(JSON.stringify({ productos: [], categorias: [] }), { headers: { 'Content-Type': 'application/json' } }))
    );
    return;
  }

  // 2. Exclusiones de seguridad: admin, api interna, uploads dinámicos, cuentas y perfiles privados (nunca en SW)
  if (
    url.pathname.startsWith('/admin/') ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/uploads/') ||
    /^(\/perfil|\/mis-pedidos|\/cliente-login|\/login|\/registro)/.test(url.pathname)
  ) {
    return;
  }

  // 3. Navegaciones HTML: SIEMPRE NETWORK-FIRST.
  // Prioriza la red para garantizar que las páginas HTML (incluyendo / y /index.html al volver atrás)
  // carguen siempre la última versión desplegada. Si no hay conexión, recurre a la caché offline.
  const isHtmlNav = req.mode === 'navigate' ||
    (req.headers.get('accept') && req.headers.get('accept').includes('text/html')) ||
    url.pathname === '/' ||
    url.pathname.endsWith('.html');

  if (isHtmlNav) {
    event.respondWith(
      fetch(req)
        .then(async response => {
          if (response.ok) {
            const cache = await caches.open(VERSION);
            cache.put(req, response.clone());
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          return (await caches.match('/')) || (await caches.match('/index.html'));
        })
    );
    return;
  }

  // 4. Hojas de estilo y scripts: Network-first con actualización de caché y fallback
  if (url.pathname.startsWith('/css/') || url.pathname.startsWith('/js/')) {
    event.respondWith(
      fetch(req)
        .then(async r => {
          if (r.ok) {
            const cache = await caches.open(VERSION);
            cache.put(req, r.clone());
          }
          return r;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // 5. Imágenes y fuentes: Cache-first con fallback a red
  if (url.pathname.startsWith('/images/') || url.pathname.startsWith('/fonts/')) {
    event.respondWith(
      caches.match(req).then(cached =>
        cached || fetch(req).then(async r => {
          if (r.ok) {
            const cache = await caches.open(VERSION);
            cache.put(req, r.clone());
          }
          return r;
        })
      )
    );
    return;
  }
});
