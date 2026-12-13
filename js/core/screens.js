/* =====================================================================
   js/core/screens.js — troca de telas e "moldura" comum dos jogos
   ---------------------------------------------------------------------
   Toda tela de jogo tem a mesma barra (menu, nome completo, modo e
   nível, cronômetro) e a mesma barra de baixo flutuante (Dica, ações do
   jogo e Recomeçar). Em vez de repetir isso 9 vezes no HTML, a moldura
   é montada aqui a partir do catálogo, uma vez só. Pausar, Ajuda e
   Voltar ficam no menu das três listras (js/core/drawer.js).
   O painel "CONCLUÍDO!" ([data-done]) também é preenchido aqui.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, $$, formatTime, plural } = JM.util;

  const ICON_MENU = '<svg class="icon icon-burger" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M10 17h10"/></svg>';
  const ICON_HINT = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21.5h4M12 2.5a6.5 6.5 0 0 0-4 11.6c.8.7 1.2 1.6 1.2 2.6V17h5.6v-.3c0-1 .4-1.9 1.2-2.6A6.5 6.5 0 0 0 12 2.5Z"/></svg>';
  const ICON_RESTART = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v5h5"/><path d="M4.6 9A8 8 0 1 1 4 13"/></svg>';
  const ICON_CLOCK = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>';

  function show(name, moveFocus = false) {
    $$('.screen').forEach((screen) => {
      screen.hidden = screen.dataset.screen !== name;
    });
    document.body.dataset.screen = name;
    window.scrollTo(0, 0);
    if (moveFocus) $(`.screen[data-screen="${name}"] [data-autofocus]`)?.focus({ preventScroll: true });
  }

  /** Monta a barra do jogo e a linha do cronômetro no topo da tela do jogo. */
  function buildChrome(def) {
    const screen = $(`.screen[data-screen="${def.screen}"]`);
    if (!screen || $('.game-bar', screen)) return;
    screen.insertAdjacentHTML('afterbegin', `
      <div class="game-bar">
        <button class="peg peg-round" type="button" data-open-menu aria-haspopup="dialog" aria-controls="menu-gaveta" aria-label="Abrir menu">${ICON_MENU}</button>
        <h1 class="game-title" id="titulo-${def.screen}" tabindex="-1" data-autofocus>
          <span class="game-name">${def.name}</span>
          <span class="game-tags"><span class="game-tag" data-tag-mode hidden></span><span class="game-tag" data-tag-level hidden></span><span class="game-tag game-tag--challenge" data-tag-challenge hidden></span></span>
        </h1>
        <span class="bar-clock"><span class="visually-hidden">Tempo: </span><span data-clock>00:00</span></span>
        <span data-best hidden></span>
      </div>`);
    // Barra de baixo flutuante: Dica, ações do jogo e Recomeçar, ao alcance do polegar.
    const noHint = def.hintsLabel === 'Erros';
    screen.insertAdjacentHTML('beforeend', `
      <div class="game-dock" role="toolbar" aria-label="Ferramentas do jogo">
        ${noHint ? '' : `<button class="dock-btn dock-hint" type="button" data-hint>${ICON_HINT}<span class="dock-label">Dica</span><span class="dock-badge" data-hints>0</span></button>`}
        <div class="dock-slot"></div>
        <button class="dock-btn" type="button" data-restart>${ICON_RESTART}<span class="dock-label">Recomeçar</span></button>
      </div>`);
    syncDock(screen);
    screen.setAttribute('aria-labelledby', `titulo-${def.screen}`);
    $$('[data-done]', screen).forEach((box) => {
      box.innerHTML = `
        <p class="done-title">CONCLUÍDO!</p>
        <p class="done-summary" data-summary></p>
        <div class="done-actions">
          <button class="btn btn-primary" type="button" data-action="novamente">Jogar novamente</button>
          <button class="btn btn-primary" type="button" data-action="inicio" hidden>Voltar ao início</button>
          <button class="btn" type="button" data-action="novo-modo">Trocar modo</button>
        </div>`;
    });
  }

  /**
   * Os botões marcados com data-dock (Virar, Girar, Devolver, Partir…)
   * vão para a barra de baixo, em qualquer tela. Mover o elemento mantém
   * os ouvintes e o id.
   */
  function syncDock(screen) {
    const slot = $('.dock-slot', screen);
    if (!slot) return;
    $$('[data-dock]', screen).forEach((el) => {
      if (!slot.contains(el)) slot.appendChild(el);
    });
  }

  /** Etiquetas do título, botão voltar e recorde para a partida atual. */
  function paintChrome(def, config) {
    const screen = $(`.screen[data-screen="${def.screen}"]`);
    const modeTag = $('[data-tag-mode]', screen);
    const levelTag = $('[data-tag-level]', screen);
    const challengeTag = $('[data-tag-challenge]', screen);
    const mode = config.mode ? JM.catalog.findMode(def, config.mode) : null;
    modeTag.hidden = !mode;
    modeTag.textContent = mode ? mode.fullLabel || mode.label : '';
    levelTag.hidden = !config.difficulty;
    levelTag.textContent = config.difficulty ? JM.LEVELS[config.difficulty] : '';
    const special = config.challengeType && config.challengeType !== 'livre';
    challengeTag.hidden = !special;
    challengeTag.textContent = config.challengeType === 'diario' ? 'Desafio do dia'
      : config.challengeType === 'professor' ? `Desafio ${config.challengeKey}` : '';
    paintBest(def, config);
  }

  function paintBest(def, config) {
    const screen = $(`.screen[data-screen="${def.screen}"]`);
    const best = JM.records.get(JM.catalog.recordKey(def, config));
    $('[data-best]', screen).textContent = best
      ? `${formatTime(best.ms)} · ${plural(best.hints, def.hintsLabel === 'Erros' ? 'erro' : 'dica', def.hintsLabel === 'Erros' ? 'erros' : 'dicas')}`
      : 'ainda não tem';
  }

  const paintClock = (screen, ms) => $$('[data-clock]', screen).forEach((el) => { el.textContent = formatTime(ms); });
  const paintHints = (screen, n) => $$('[data-hints]', screen).forEach((el) => { el.textContent = String(n); });

  JM.screens = { show, buildChrome, paintChrome, paintBest, paintClock, paintHints };
})(window.JM);
