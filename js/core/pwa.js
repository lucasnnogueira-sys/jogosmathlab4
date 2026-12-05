/* =====================================================================
   js/core/pwa.js — aplicativo instalável e funcionamento sem internet
   ---------------------------------------------------------------------
   • Registra o Service Worker (./sw.js), que guarda todos os arquivos.
   • Mostra o botão "Instalar app" quando o navegador oferece a
     instalação (evento beforeinstallprompt). No iPhone/iPad, que não tem
     esse evento, o botão explica como adicionar à Tela de Início.
   • Quando há uma versão nova (sw.js novo instalado e esperando), mostra
     a faixa "Tem uma versão nova dos jogos" com Atualizar e Depois.
     Atualizar pede ao sw.js novo para assumir e recarrega a página; a
     partida em andamento é salva antes (evento pagehide da sessão).
   • Procura versões novas ao abrir, ao voltar para a aba e a cada 30 min
     (importante no app instalado, que pode ficar aberto por dias).
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, toast } = JM.util;
  const button = $('#btn-instalar');
  let deferredPrompt = null;
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    if (button) button.hidden = false;
  });

  window.addEventListener('appinstalled', () => {
    if (button) button.hidden = true;
    toast('Pronto! Os jogos estão instalados no aparelho.');
  });

  if (button) {
    if (iOS && !standalone) button.hidden = false;
    button.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice.catch(() => null);
        deferredPrompt = null;
        button.hidden = true;
      } else {
        toast('No iPhone ou iPad: toque em Compartilhar e depois em "Adicionar à Tela de Início".', 6000);
      }
    });
  }

  // O Service Worker só funciona em https (GitHub Pages) ou no localhost.
  const secure = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
  const bar = $('#atualizacao');
  const detail = $('#atualizacao-detalhe');
  let waiting = null;
  let reloading = false;

  function showUpdate(worker) {
    waiting = worker;
    if (!bar || bar.dataset.dismissed) return;
    const playing = document.body.dataset.screen?.startsWith('jogo-');
    detail.textContent = playing ? 'Sua partida fica salva e continua depois.' : 'Atualize para ver as novidades.';
    bar.hidden = false;
  }

  function applyUpdate() {
    if (!waiting) return;
    reloading = true;
    $('#atualizacao-agora').disabled = true;
    detail.textContent = 'Atualizando…';
    waiting.postMessage({ type: 'SKIP_WAITING' });
  }

  function watch(registration) {
    // Já havia uma versão esperando (baixada numa visita anterior).
    if (registration.waiting && navigator.serviceWorker.controller) showUpdate(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        // Sem controller = primeira visita: não é atualização, não avisa.
        if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate(worker);
      });
    });
    const check = () => registration.update().catch(() => { /* sem internet */ });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    setInterval(check, 30 * 60 * 1000);
  }

  if ('serviceWorker' in navigator && secure) {
    // Só recarrega quando a pessoa pediu (na primeira visita o sw.js também assume a página).
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').then(watch).catch(() => { /* segue sem modo offline */ });
    });
  }

  $('#atualizacao-agora')?.addEventListener('click', applyUpdate);
  $('#atualizacao-depois')?.addEventListener('click', () => {
    bar.hidden = true;
    bar.dataset.dismissed = '1';   // volta a aparecer na próxima vez que o site abrir
  });

  JM.pwa = { standalone, applyUpdate, get updateReady() { return !!waiting; } };
})(window.JM);
