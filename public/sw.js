// Service worker: permite instalar o jogo e abrir sem internet.
// A versão e a lista de arquivos são preenchidas na compilação (vite.config.ts).
const CACHE = 'paulinho-__CACHE_VERSION__';
const FILES = ['__FILES__'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith('paulinho-') && key !== CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

/** Filme não vem na instalação, para o jogo abrir rápido. Depois da primeira vez fica guardado e passa sem internet. */
async function keepFilm(request, response) {
  if (response.status === 200 && /\.(mp4|webm)$/.test(new URL(request.url).pathname)) {
    const copy = response.clone();
    const cache = await caches.open(CACHE);
    // Sem espaço no celular, só não guarda.
    cache.put(request, copy).catch(() => {});
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Página: tenta a internet primeiro, para sempre abrir a versão mais nova.
    event.respondWith(fetch(request.url, { cache: 'no-store' }).catch(() => caches.match('./')));
    return;
  }
  event.respondWith(
    caches.match(request).then((cached) => cached ?? fetch(request).then((fresh) => keepFilm(request, fresh))),
  );
});
