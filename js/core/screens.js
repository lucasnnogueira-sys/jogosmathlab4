/* =====================================================================
   js/core/screens.js — troca de telas e "moldura" comum dos jogos
   ---------------------------------------------------------------------
   Toda tela de jogo tem a mesma barra (voltar, título, pausa, ajuda) e a
   mesma linha de cronômetro e recorde. Em vez de repetir isso 7 vezes no
   HTML, a moldura é montada aqui a partir do catálogo, uma vez só.
   O painel "CONCLUÍDO!" ([data-done]) também é preenchido aqui.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, $$, formatTime, plural } = JM.util;

  const ICON_PAUSE = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5.5v13M15 5.5v13"/></svg>';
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
        <a class="btn-back" data-back href="#/${def.slug}"><span class="chevron" aria-hidden="true">&lt;</span> <span data-back-label>Modos</span></a>
        <h1 class="game-title" id="titulo-${def.screen}" tabindex="-1" data-autofocus>
          <span class="game-name"><span class="name-long">${def.name}</span><span class="name-short" aria-hidden="true">${def.short || def.name}</span></span>
          <span class="game-tags"><span class="game-tag" data-tag-mode hidden></span><span class="game-tag game-tag--soft" data-tag-level hidden></span><span class="game-tag game-tag--challenge" data-tag-challenge hidden></span></span>
        </h1>
        <span class="bar-clock" aria-hidden="true">${ICON_CLOCK}<span data-clock>00:00</span></span>
        <div class="bar-actions">
          <button class="btn-icon" type="button" data-pause aria-label="Pausar" title="Pausar">${ICON_PAUSE}</button>
          <button class="btn-icon" type="button" data-dialog="${def.help}" aria-label="Aprenda a jogar" title="Aprenda a jogar">?</button>
        </div>
      </div>
      <div class="game-meta">
        <span class="clock">${ICON_CLOCK}<span class="visually-hidden">Tempo:</span> <span data-clock>00:00</span></span>
        <span class="record-line">Recorde: <strong data-best>ainda não tem</strong></span>
      </div>`);
    // Barra de baixo (celular): Dica, ações do jogo e Recomeçar, ao alcance do polegar.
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
          <button class="btn" type="button" data-action="novo-modo">Novo modo</button>
        </div>`;
    });
  }

  /**
   * No celular, os botões marcados com data-dock (Virar, Girar, Devolver,
   * Partir…) vão para a barra de baixo; no computador, voltam para o lugar
   * deles. Mover o elemento mantém os ouvintes e o id.
   */
  function syncDock(screen) {
    const slot = $('.dock-slot', screen);
    if (!slot) return;
    const phone = JM.layout.phone;
    $$('[data-dock]', screen).forEach((el) => {
      if (phone && !slot.contains(el)) {
        if (!el._dockHome) el._dockHome = document.createComment('dock');
        el.before(el._dockHome);
        slot.appendChild(el);
      } else if (!phone && slot.contains(el) && el._dockHome) {
        el._dockHome.replaceWith(el);
      }
    });
  }
  JM.events.on('layout', () => $$('.screen-game').forEach(syncDock));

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
    const back = $('[data-back]', screen);
    back.href = special ? '#/' : `#/${def.slug}`;
    $('[data-back-label]', back).textContent = special ? 'Início' : 'Modos';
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
