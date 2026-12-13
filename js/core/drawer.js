/* =====================================================================
   js/core/drawer.js — menu das três listras e relógio do topo
   ---------------------------------------------------------------------
   Uma gaveta só (<dialog id="menu-gaveta">), com itens que dependem da
   tela:
     • dentro de uma partida: Dica, Recomeçar, Pausar, Som, Tema, Ajuda
       e Voltar às categorias;
     • fora dela: Estatísticas, Meu progresso, Modo professor, Tenho um
       código, Som, Tema, Ajuda (e Instalar, quando o navegador deixa).
   Estatísticas, Meu progresso e Modo professor nunca aparecem no jogo.
   Como é um <dialog> modal, o foco fica preso nela e Esc fecha.
   Dica e Recomeçar apertam os botões da barra de baixo do jogo, então
   seguem exatamente as mesmas regras (desafio do dia concluído etc.).
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $ } = JM.util;
  const drawer = $('#menu-gaveta');

  const inGame = () => (document.body.dataset.screen || '').startsWith('jogo-');
  const currentGame = () => JM.catalog.list().find((def) => def.screen === document.body.dataset.screen) || null;
  const gameScreen = () => $(`.screen[data-screen="${document.body.dataset.screen}"]`);

  /** Ajusta os itens à tela atual e abre a gaveta. */
  function open() {
    const game = inGame();
    drawer.dataset.mode = game ? 'jogo' : 'fora';
    if (game) {
      const def = currentGame();
      const screen = gameScreen();
      const hint = $('.game-dock [data-hint]', screen);
      const restart = $('.game-dock [data-restart]', screen);
      const hintItem = $('[data-menu="dica"]', drawer);
      hintItem.hidden = !hint;
      hintItem.disabled = !hint || hint.disabled;
      const used = Number($('.game-dock [data-hints]', screen)?.textContent || 0);
      $('#menu-dicas').textContent = used ? `${used} ${used === 1 ? 'usada' : 'usadas'}` : '';
      $('[data-menu="recomecar"]', drawer).hidden = !restart || restart.hidden;
      const cat = def && JM.categories.ofGame(def);
      $('[data-menu="voltar"]', drawer).href = cat ? `#/categoria/${cat.id}` : '#/';
    }
    JM.dialogs.open('menu-gaveta');
  }

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-open-menu]')) open();
  });

  // Itens de ação: fecha a gaveta antes, para a próxima janela abrir limpa.
  drawer.addEventListener('click', (event) => {
    const item = event.target.closest('[data-menu]');
    if (!item || item.disabled) return;
    drawer.close();
    const screen = gameScreen();
    switch (item.dataset.menu) {
      case 'dica': $('.game-dock [data-hint]', screen)?.click(); break;
      case 'recomecar': $('.game-dock [data-restart]', screen)?.click(); break;
      case 'codigo':
        JM.dialogs.open('codigo-dialog');
        $('#codigo-desafio').focus();
        break;
      case 'ajuda': {
        const def = inGame() ? currentGame()
          : document.body.dataset.screen === 'menu' ? JM.catalog.byId($('.screen[data-screen="menu"]').dataset.game) : null;
        JM.dialogs.open(def ? def.help : 'ajuda-site');
        break;
      }
      default: break;   // links (seguem o href) e Pausar (data-pause, tratado pela sessão)
    }
  });

  /* ---------- Relógio do topo: "Dom, 13 dez · 00:48" ---------- */
  const clean = (text) => text.replace('.', '').replace(/^./, (c) => c.toUpperCase());
  function paintClock(now = new Date()) {
    const el = $('#relogio');
    if (!el) return;
    const day = clean(now.toLocaleDateString('pt-BR', { weekday: 'short' }));
    const month = now.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
    const time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    el.textContent = `${day}, ${now.getDate()} ${month} · ${time}`;
    el.dateTime = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}T${time}`;
  }
  paintClock();
  // Acerta no começo de cada minuto e segue de minuto em minuto.
  setTimeout(() => {
    paintClock();
    setInterval(paintClock, 60000);
  }, (60 - new Date().getSeconds()) * 1000 + 50);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) paintClock(); });

  JM.drawer = { open, paintClock };
})(window.JM);
