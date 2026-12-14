/* =====================================================================
   js/core/screens.js — troca de telas e "moldura" comum dos jogos
   ---------------------------------------------------------------------
   Toda tela de jogo tem o mesmo cabeçalho (voltar, nome completo em até
   2 linhas, modo · nível e cronômetro em pílula, com 78 px livres à
   direita para o marcador) e o mesmo pé: as ferramentas do jogo
   (Virar, Girar, Devolver…) e o dock com Dica e Recomeçar. Em vez de
   repetir isso 9 vezes no HTML, a moldura é montada aqui a partir do
   catálogo (def.subtitle acrescenta uma etiqueta depois do nível, como
   "4 conjuntos"). Pausar, Como jogar e Voltar ao início ficam no menu
   (js/core/drawer.js).
   O painel "CONCLUÍDO!" ([data-done]) também é preenchido aqui.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, $$, formatTime, plural } = JM.util;

  const ICON_BACK = '<svg class="back-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5.5 8.5 12l6.5 6.5"/></svg>';
  const ICON_RESTART = '<svg class="icon" viewBox="0 0 26 26" aria-hidden="true"><path d="M21 13 A8 8 0 1 1 17 6"/><path d="M17 1 V7 H23"/></svg>';

  function show(name, moveFocus = false) {
    $$('.screen').forEach((screen) => {
      screen.hidden = screen.dataset.screen !== name;
    });
    document.body.dataset.screen = name;
    window.scrollTo(0, 0);
    if (moveFocus) $(`.screen[data-screen="${name}"] [data-autofocus]`)?.focus({ preventScroll: true });
  }

  /** Monta o cabeçalho da partida (voltar, nome, modo · nível, cronômetro) e o dock. */
  function buildChrome(def) {
    const screen = $(`.screen[data-screen="${def.screen}"]`);
    if (!screen || $('.game-bar', screen)) return;
    // Espaço de 78 px à direita fica livre para o marcador (botão do menu).
    screen.insertAdjacentHTML('afterbegin', `
      <div class="game-bar">
        <a class="game-back" href="#/${def.slug}" data-game-back aria-label="Voltar às opções do jogo">${ICON_BACK}</a>
        <h1 class="game-title" id="titulo-${def.screen}" tabindex="-1" data-autofocus>
          <span class="game-name">${def.name}</span>
          <span class="game-tags"><span class="game-tag" data-tag-mode hidden></span><span class="game-tag" data-tag-level hidden></span><span class="game-tag" data-tag-extra hidden></span><span class="game-tag game-tag--challenge" data-tag-challenge hidden></span></span>
        </h1>
        <span class="bar-clock"><span class="visually-hidden">Tempo: </span><span data-clock>00:00</span></span>
        <span data-best hidden></span>
      </div>`);
    // Embaixo: ferramentas do jogo (Virar, Girar, Devolver…) e o dock com Dica e Recomeçar.
    const noHint = def.hintsLabel === 'Erros';
    screen.insertAdjacentHTML('beforeend', `
      <div class="game-dock" role="toolbar" aria-label="Ferramentas do jogo">
        <div class="dock-slot"></div>
        <div class="dock-main${noHint ? ' dock-main--one' : ''}">
          ${noHint ? '' : '<button class="dock-btn dock-hint" type="button" data-hint><span class="dock-label">Dica</span><span class="dock-badge" data-hints>0</span></button>'}
          <button class="dock-btn" type="button" data-restart>${ICON_RESTART}<span class="dock-label">Recomeçar</span></button>
        </div>
      </div>`);
    syncDock(screen);
    screen.setAttribute('aria-labelledby', `titulo-${def.screen}`);
    $$('[data-done]', screen).forEach((box) => {
      box.innerHTML = `
        <p class="done-title">Concluído!</p>
        <p class="done-summary" data-summary></p>
        <div class="done-actions">
          <button class="btn btn-primary" type="button" data-action="novamente">Jogar novamente</button>
          <button class="btn btn-primary" type="button" data-action="inicio" hidden>Voltar ao início</button>
          <button class="btn" type="button" data-action="novo-modo">${def.modes.length ? 'Trocar modo' : 'Trocar dificuldade'}</button>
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
    const extraTag = $('[data-tag-extra]', screen);
    const mode = config.mode ? JM.catalog.findMode(def, config.mode) : null;
    modeTag.hidden = !mode;
    modeTag.textContent = mode ? (mode.fullLabel || mode.label).replace(', ', ' · ') : '';
    levelTag.hidden = !config.difficulty;
    levelTag.textContent = config.difficulty ? JM.LEVELS[config.difficulty] : '';
    // etiqueta própria do jogo depois do nível (ex.: "Médio · 4 conjuntos")
    const extra = def.subtitle ? def.subtitle(config) : '';
    extraTag.hidden = !extra;
    extraTag.textContent = extra;
    const special = config.challengeType && config.challengeType !== 'livre';
    challengeTag.hidden = !special;
    challengeTag.textContent = config.challengeType === 'diario' ? 'Desafio do dia'
      : config.challengeType === 'professor' ? `Sala ${config.challengeKey}` : '';
    // No desafio do dia o subtítulo é só "Desafio do dia" (como no mockup).
    if (config.challengeType === 'diario') { modeTag.hidden = true; levelTag.hidden = true; extraTag.hidden = true; }
    const back = $('[data-game-back]', screen);
    back.href = special ? '#/' : `#/${def.slug}`;
    back.setAttribute('aria-label', special ? 'Voltar ao início' : 'Voltar às opções do jogo');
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
