/* =====================================================================
   js/core/pwa.js — aplicativo instalável e funcionamento sem internet
   ---------------------------------------------------------------------
   • Registra o Service Worker (./sw.js), que guarda todos os arquivos.
   • Mostra o botão "Instalar app" quando o navegador oferece a
     instalação (evento beforeinstallprompt). No iPhone/iPad, que não tem
     esse evento, o botão explica como adicionar à Tela de Início.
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
  if ('serviceWorker' in navigator && secure) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* segue sem modo offline */ });
    });
  }

  JM.pwa = { standalone };
})(window.JM);
