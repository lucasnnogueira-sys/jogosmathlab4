/* =====================================================================
   js/core/menu.js — submenu de cada jogo (uma única tela para os 7)
   ---------------------------------------------------------------------
   Título → Dificuldade (Fácil/Médio/Difícil, se o jogo tiver) → Modos
   → "Aprenda a jogar!" → habilidades da BNCC (recolhidas, para quem
   ensina). Os modos e as miniaturas vêm do catálogo; cada
   modo mostra o recorde (tempo e dicas) ou "Continuar partida".
   A dificuldade escolhida fica guardada por jogo ("jm:nivel:<jogo>").
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, $$, htmlEl, formatTime, plural } = JM.util;
  const screen = $('.screen[data-screen="menu"]');
  const ui = {
    title: $('#menu-titulo', screen),
    lead: $('#menu-descricao', screen),
    levels: $('#menu-nivel', screen),
    levelHint: $('#menu-nivel-dica', screen),
    modesTitle: $('#menu-modos-titulo', screen),
    tiles: $('#menu-modos', screen),
    subTitle: $('#menu-sub-titulo', screen),
    sub: $('#menu-sub', screen),
    help: $('#menu-ajuda', screen),
    bncc: $('#menu-bncc', screen),
    bnccNote: $('#menu-bncc-nota', screen),
    bnccList: $('#menu-bncc-lista', screen),
  };
  let current = null;
  const chosenGroup = {};   // jogo → grupo escolhido (Pirâmide: Soma ou Multiplicação), só nesta visita

  function level(def) {
    const value = JM.store.get(`nivel:${def.id}`, 'medio');
    return JM.LEVELS[value] ? value : 'medio';
  }

  function recordText(def, config) {
    const saved = JM.saves.get(JM.catalog.recordKey(def, config));
    if (saved) return { text: 'Continuar partida', saved: true };
    const best = JM.records.get(JM.catalog.recordKey(def, config));
    if (!best) return { text: '', saved: false };
    const word = def.hintsLabel === 'Erros' ? ['erro', 'erros'] : ['dica', 'dicas'];
    return { text: `Recorde ${formatTime(best.ms)} · ${plural(best.hints, ...word)}`, saved: false };
  }

  function tile(def, config, { label, note, art }) {
    const a = htmlEl('a', `mode-tile ${def.tileClass || ''}`.trim());
    a.href = JM.catalog.routeFor(def, config);
    a.setAttribute('aria-label', JM.catalog.describe(def, config));
    if (config.mode) a.dataset.mode = config.mode;
    a.insertAdjacentHTML('beforeend', art || '');
    a.appendChild(htmlEl('span', 'mode-name', label));
    if (note) a.appendChild(htmlEl('span', 'mode-note', note));
    const rec = recordText(def, config);
    const record = htmlEl('span', `mode-record${rec.saved ? ' is-saved' : ''}`, rec.text);
    record.dataset.record = '';
    a.appendChild(record);
    return a;
  }

  function render(def) {
    current = def;
    screen.dataset.game = def.id;
    ui.title.textContent = def.name;
    ui.lead.textContent = def.menuText || '';
    ui.lead.hidden = !def.menuText;
    const withLevels = def.levels && def.modes.length > 0;
    ui.levels.hidden = !withLevels;
    const lv = def.levels ? level(def) : null;
    if (withLevels) {
      $$('input[name="menu-nivel"]', ui.levels).forEach((radio) => { radio.checked = radio.value === lv; });
      ui.levelHint.textContent = def.levelHints?.[lv] || '';
    }
    ui.modesTitle.textContent = def.modesTitle || 'Modos';
    ui.tiles.className = `mode-list${def.tileListClass ? ` ${def.tileListClass}` : ''}`;
    ui.tiles.replaceChildren();
    ui.sub.hidden = true;
    ui.subTitle.hidden = true;
    if (def.modeGroups) {
      renderGroups(def, lv);
    } else if (def.modes.length) {
      def.modes.forEach((mode) => ui.tiles.appendChild(tile(def, { mode: mode.id, difficulty: lv }, {
        label: mode.label, note: mode.note, art: def.tileArt?.(mode.id),
      })));
    } else {
      JM.LEVEL_IDS.forEach((id) => ui.tiles.appendChild(tile(def, { difficulty: id }, {
        label: JM.LEVELS[id], note: def.levelHints?.[id], art: def.tileArt?.(id),
      })));
    }
    ui.help.dataset.dialog = def.help;
    renderSkills(def);
  }

  /**
   * Menu em duas etapas (Pirâmide): os grupos (Soma, Multiplicação) são botões;
   * escolhido um, aparecem os modos dele (4, 5 ou 6 andares), que abrem o jogo.
   */
  function renderGroups(def, lv) {
    const chosen = chosenGroup[def.id] || null;
    def.modeGroups.forEach((group) => {
      const button = htmlEl('button', `mode-tile mode-tile--group ${def.tileClass || ''}`.trim());
      button.type = 'button';
      button.dataset.group = group.id;
      button.setAttribute('aria-pressed', String(chosen === group.id));
      button.setAttribute('aria-controls', 'menu-sub');
      if (chosen === group.id) button.classList.add('is-chosen');
      button.insertAdjacentHTML('beforeend', group.art?.() || '');
      button.appendChild(htmlEl('span', 'mode-name', group.label));
      const playing = def.modes.some((m) => m.group === group.id && JM.saves.get(JM.catalog.recordKey(def, { mode: m.id, difficulty: lv })));
      button.appendChild(htmlEl('span', `mode-record${playing ? ' is-saved' : ''}`, playing ? 'Partida em andamento' : ''));
      ui.tiles.appendChild(button);
    });
    if (!chosen) return;
    const group = def.modeGroups.find((g) => g.id === chosen);
    ui.subTitle.textContent = `${def.groupTitle || 'Escolha'}: ${group.label}`;
    ui.subTitle.hidden = false;
    ui.sub.hidden = false;
    ui.sub.className = `mode-list${def.tileListClass ? ` ${def.tileListClass}` : ''}`;
    ui.sub.replaceChildren(...def.modes.filter((m) => m.group === chosen).map((mode) => tile(def, { mode: mode.id, difficulty: lv }, {
      label: mode.label, note: mode.note, art: def.tileArt?.(mode.id),
    })));
  }

  ui.tiles.addEventListener('click', (event) => {
    const button = event.target.closest('[data-group]');
    if (!button || !current) return;
    const again = chosenGroup[current.id] === button.dataset.group;
    chosenGroup[current.id] = button.dataset.group;
    render(current);
    if (!again) JM.sound.play('place');
    // Leva o foco (e a tela, no celular) para a escolha dos andares.
    ui.subTitle.focus({ preventScroll: true });
    JM.util.scrollNear(ui.sub);
  });

  /** Bloco "Para professores": habilidades da BNCC do jogo. */
  function renderSkills(def) {
    const items = JM.bncc.forGame(def);
    ui.bncc.hidden = !items.length;
    if (ui.bncc.dataset.game !== def.id) ui.bncc.open = false;
    ui.bncc.dataset.game = def.id;
    ui.bnccNote.textContent = JM.bncc.note(def.id) || 'Habilidades de Matemática do Ensino Fundamental que este jogo trabalha.';
    ui.bnccList.replaceChildren(JM.bncc.list(items));
  }

  ui.levels.addEventListener('change', (event) => {
    if (!current || event.target.name !== 'menu-nivel') return;
    JM.store.set(`nivel:${current.id}`, event.target.value);
    render(current);
  });

  JM.menu = { render, level };
})(window.JM);
