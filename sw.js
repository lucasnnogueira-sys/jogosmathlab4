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
const CACHE_VERSION = 'v11';
const CACHE_NAME = `jogos-matematicos-${CACHE_VERSION}`;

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
  './js/games/balance-stacks.js',
  './js/main.js',
  './assets/fonts/inter-400.woff',
  './assets/fonts/inter-600.woff',
  './assets/fonts/inter-700.woff',
  './assets/fonts/inter-800.woff',
  './assets/icons/icone-192.png',
  './assets/icons/icone-512.png',
  './assets/icons/icone-maskable-512.png',
  './assets/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // cache: 'reload' ignora o cache HTTP do navegador: garante os arquivos novos.
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })))),
  );
});

// A página pede para a versão nova assumir (botão "Atualizar").
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

// Apaga os caches de versões anteriores.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Abrir uma página (inclusive o link do professor com ?game=…): sempre o index.html guardado.
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html').then((cached) => cached || fetch(request)),
    );
    return;
  }

  // Cache-First: primeiro o cache; se não tiver, busca na rede e guarda.
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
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
