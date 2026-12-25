/* =====================================================================
   sw.js — Service Worker: abre e funciona 100% sem internet
   ---------------------------------------------------------------------
   Estratégia "Cache-First": na instalação, guarda TODOS os arquivos do
   site (pré-cache). Depois, cada pedido é respondido pelo cache; a rede
   só é usada para o que ainda não estiver guardado.

   IMPORTANTE ao publicar uma versão nova no GitHub Pages:
   troque CACHE_VERSION (ex.: 'v3' → 'v4'). Assim os aparelhos baixam os
   arquivos novos e apagam o cache antigo. Sem trocar, continuam com a
   versão guardada.

   Atualização: o sw.js novo baixa tudo e fica ESPERANDO. A página mostra
   "Tem uma versão nova dos jogos" e, quando a pessoa toca em Atualizar,
   manda a mensagem SKIP_WAITING; ele assume e a página recarrega.
   Se ninguém tocar, a versão nova entra sozinha quando todas as abas
   do site forem fechadas. Na primeira visita não há espera.

   Todos os caminhos são relativos (./), então funciona também dentro de
   um subdiretório, como usuario.github.io/repositorio/.
   ===================================================================== */
const CACHE_VERSION = 'v24';
// No GitHub Pages vários sites dividem o mesmo endereço (usuario.github.io/repositorio/)
// e os caches são do endereço inteiro. Por isso o nome leva a pasta do site e o
// service worker só apaga e só lê os caches dele.
const SITE = new URL(self.registration.scope).pathname.replace(/^\/|\/$/g, '').replace(/[^a-z0-9-]+/gi, '-') || 'raiz';
const CACHE_PREFIX = `jogos-matematicos-${SITE}-`;
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;
const LEGACY = /^jogos-matematicos-v\d+$/;      // nome usado até a v11, sem a pasta

const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/core/util.js',
  './js/core/rng.js',
  './js/core/storage.js',
  './js/core/sound.js',
  './js/core/theme.js',
  './js/core/pwa.js',
  './js/core/dialogs.js',
  './js/core/registry.js',
  './js/core/icons.js',
  './js/core/challenges.js',
  './js/core/bncc.js',
  './js/core/game-kit.js',
  './js/core/screens.js',
  './js/core/session.js',
  './js/core/home.js',
  './js/core/menu.js',
  './js/core/teacher.js',
  './js/core/progress.js',
  './js/core/router.js',
  './js/core/drawer.js',
  './js/games/magic-square.js',
  './js/games/triangle.js',
  './js/games/pyramid.js',
  './js/games/domino-chain.js',
  './js/games/domino.js',
  './js/games/number-grid.js',
  './js/games/sudoku.js',
  './js/games/kakuro.js',
  './js/games/times-trail.js',
  './js/games/graph-domino.js',
  './js/games/stat-puzzle.js',
  './js/main.js',
  './assets/fonts/inter-500.woff2',
  './assets/fonts/inter-600.woff2',
  './assets/fonts/inter-700.woff2',
  './assets/fonts/inter-800.woff2',
  './assets/fonts/inter-900.woff2',
  './assets/icons/icone-192.png',
  './assets/icons/icone-512.png',
  './assets/icons/icone-maskable-512.png',
  './assets/icons/apple-touch-icon.png',
];

/** Guarda todos os arquivos do site. cache: 'no-cache' pergunta ao servidor se cada arquivo mudou:
    garante os novos sem baixar de novo, na 1ª visita, o que a página acabou de baixar. */
const fill = () => caches.open(CACHE_NAME)
  .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'no-cache' }))));

self.addEventListener('install', (event) => {
  event.waitUntil(fill());
});

// A página pede para a versão nova assumir (botão "Atualizar").
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

// Apaga só os caches antigos DESTE site (outros sites do mesmo endereço ficam).
// Um cache com o nome antigo é deste site se guarda o index.html desta pasta.
async function isOldCacheOfThisSite(key) {
  if (key === CACHE_NAME) return false;
  if (key.startsWith(CACHE_PREFIX)) return true;
  if (!LEGACY.test(key)) return false;
  const cache = await caches.open(key);
  return !!(await cache.match(new URL('./index.html', self.registration.scope).href));
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map(async (key) => {
        if (await isOldCacheOfThisSite(key)) await caches.delete(key);
      })))
      .then(() => self.clients.claim()),
  );
});

/** Procura só no cache desta versão (caches.match procuraria em todos). */
const fromCache = (request, options) => caches.open(CACHE_NAME).then((cache) => cache.match(request, options));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Abrir uma página (inclusive o link do professor com ?game=…): sempre o index.html guardado.
  // Se o cache sumiu (o navegador ou um vizinho do mesmo endereço apagou), busca na rede e guarda tudo de novo.
  if (request.mode === 'navigate') {
    event.respondWith(
      fromCache('./index.html').then((cached) => {
        if (cached) return cached;
        event.waitUntil(fill().catch(() => { /* sem internet */ }));
        return fetch(request);
      }),
    );
    return;
  }

  // Cache-First: primeiro o cache; se não tiver, busca na rede e guarda.
  event.respondWith(
    fromCache(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});
