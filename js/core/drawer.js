/* =====================================================================
   js/core/drawer.js — menu (folha de caderno que entra pela direita)
   ---------------------------------------------------------------------
   O botão é o marcador de página azul (#marcador), pendurado no topo.
   Uma gaveta só (<dialog id="menu-gaveta">), com itens que dependem da
   tela (data-ctx):
     • dentro de uma partida ("Jogo"): Dica, Como jogar, Som, Tema
       escuro, Recomeçar, Pausar e Voltar ao início;
     • fora dela ("Menu"): Estatísticas, Meu progresso, Modo professor,
       Tenho um código, Som, Tema escuro, Ajuda (e Instalar aplicativo,
       quando o navegador deixa).
   Estatísticas, Meu progresso e Modo professor nunca aparecem no jogo;
   Dica, Recomeçar e Pausar nunca aparecem fora dele.
   Como é um <dialog> modal, o foco fica preso nela e Esc fecha.
   Dica e Recomeçar apertam os botões do dock do jogo, então seguem
   exatamente as mesmas regras (desafio do dia concluído etc.).
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, $$ } = JM.util;
  const drawer = $('#menu-gaveta');

  const inGame = () => (document.body.dataset.screen || '').startsWith('jogo-');
  const currentGame = () => JM.catalog.list().find((def) => def.screen === document.body.dataset.screen) || null;
  const gameScreen = () => $(`.screen[data-screen="${document.body.dataset.screen}"]`);

  /** Ajusta os itens à tela atual e abre a gaveta. */
  function open() {
    const game = inGame();
    drawer.dataset.mode = game ? 'jogo' : 'fora';
    $('#gaveta-titulo').textContent = game ? 'Jogo' : 'Menu';
    $('#gaveta-sub').textContent = game ? currentGame()?.name || '' : 'Jogos de matemática';
    if (game) {
      const screen = gameScreen();
      const hint = $('.game-dock [data-hint]', screen);
      const restart = $('.game-dock [data-restart]', screen);
      const hintItem = $('[data-menu="dica"]', drawer);
      hintItem.hidden = !hint;
      hintItem.disabled = !hint || hint.disabled;
      $('#menu-dicas').textContent = $('.game-dock [data-hints]', screen)?.textContent || '0';
      $('[data-menu="recomecar"]', drawer).hidden = !restart || restart.hidden;
    }
    // O CSS esconde os itens do outro contexto ([data-mode] + [data-ctx]).
    JM.dialogs.open('menu-gaveta');
    // Linha entre os itens: some depois do último que aparece.
    const shown = $$('.menu-item', drawer).filter((item) => item.getClientRects().length);
    shown.forEach((item, i) => item.classList.toggle('is-last', i === shown.length - 1));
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

  JM.drawer = { open };
})(window.JM);
