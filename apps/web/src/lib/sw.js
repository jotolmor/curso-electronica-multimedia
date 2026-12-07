/* Service worker: guarda el sitio estático para usarlo sin conexión. No es un módulo de la página: vite.config.js lo
   copia a sw.js al construir, delante de él VERSION (huella de lo construido) y FILES (todos sus archivos, con la ruta
   relativa a la carpeta del sitio). El sitio puede estar en la raíz o en una subcarpeta (GitHub Pages): ROOT es la
   carpeta de sw.js, que es la del sitio.

   Nunca toca /api, /admin/, otro origen ni nada que no sea GET: una placa retirada tiene que desaparecer al instante.
   Cada versión se guarda entera en su propia caché y las páginas salen solo de la caché de su versión. Al publicar, la
   nueva se instala y manda desde la siguiente carga. Se conserva la anterior para que una pestaña abierta pueda cargar
   sus trozos (en /assets/, con la huella en el nombre: no se mezclan). */
const PREFIX = 'curso-';
const CACHE = PREFIX + VERSION;
const ROOT = new URL('./', self.location.href).pathname;
const PRECACHED = new Set(FILES.map(f => ROOT + f));

async function install() {
  const cache = await caches.open(CACHE);
  try {
    await Promise.all([...PRECACHED].map(async file => {
      let res = await fetch(file, { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status + ' ' + file);
      // Algunos servidores redirigen x.html a x, y una respuesta redirigida no sirve para abrir una página
      if (res.redirected) res = new Response(await res.blob(), { status: res.status, headers: res.headers });
      await cache.put(file, res);
    }));
  } catch (error) {
    await caches.delete(CACHE); // o la versión entera o nada
    throw error;
  }
  await self.skipWaiting();
}

async function activate() {
  const old = (await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== CACHE);
  await Promise.all(old.slice(0, -1).map(k => caches.delete(k)));
  await self.clients.claim();
}

self.addEventListener('install', event => event.waitUntil(install()));
self.addEventListener('activate', event => event.waitUntil(activate()));

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(ROOT)) return;
  if (/^(api|admin)(\/|$)/.test(url.pathname.slice(ROOT.length))) return;
  let file = url.pathname;
  if (file.endsWith('/')) file += 'index.html';
  else if (request.mode === 'navigate' && !PRECACHED.has(file)) file += '.html';
  const asset = file.startsWith(ROOT + 'assets/');
  if (!PRECACHED.has(file) && !asset) return;
  event.respondWith((async () => {
    const options = { ignoreVary: true };
    const own = await (await caches.open(CACHE)).match(file, options);
    return own || (asset && await caches.match(file, options)) || fetch(request);
  })());
});
