/* =====================================================================
   js/core/menu.js — carta do jogo (uma tela só para os 9 jogos)
   ---------------------------------------------------------------------
   A casa tocada no tabuleiro "levanta" como uma carta: faixa na cor do
   jogo com o desenho, descrição, habilidades da BNCC da escolha atual,
   as escolhas (operação, modo/tamanho, andares, nível), o recorde e o
   botão Jogar. Nada abre sozinho: o aluno escolhe e toca em Jogar.
   O botão vira "Continuar partida" quando há partida salva na escolha.
   • O nível fica guardado por jogo ("jm:nivel:<jogo>"), como antes.
   • O modo escolhido também ("jm:modo:<jogo>").
   As regras de modo e nível continuam no catálogo (js/core/registry.js).
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, htmlEl, formatTime, plural } = JM.util;
  const screen = $('.screen[data-screen="menu"]');
  const ui = {
    card: $('#carta', screen),
    title: $('#menu-titulo', screen),
    art: $('#carta-arte', screen),
    lead: $('#menu-descricao', screen),
    tags: $('#carta-bncc', screen),
    choices: $('#carta-opcoes', screen),
    hint: $('#menu-nivel-dica', screen),
    record: $('#carta-recorde', screen),
    play: $('#carta-jogar', screen),
    back: $('#menu-voltar', screen),
    backText: $('#menu-voltar-texto', screen),
    help: $('#menu-ajuda', screen),
    bncc: $('#menu-bncc', screen),
    bnccNote: $('#menu-bncc-nota', screen),
    bnccList: $('#menu-bncc-lista', screen),
  };
  let current = null;

  function level(def) {
    const value = JM.store.get(`nivel:${def.id}`, 'medio');
    return JM.LEVELS[value] ? value : 'medio';
  }

  function mode(def) {
    if (!def.modes.length) return null;
    const value = JM.store.get(`modo:${def.id}`, null);
    return JM.catalog.findMode(def, value)?.id || def.modes[0].id;
  }

  /** Escolha atual da carta: { mode, difficulty }. */
  const config = (def) => ({ mode: mode(def), difficulty: def.levels ? level(def) : null });

  function recordText(def, cfg) {
    const best = JM.records.get(JM.catalog.recordKey(def, cfg));
    if (!best) return 'ainda não tem';
    const word = def.hintsLabel === 'Erros' ? ['erro', 'erros'] : ['dica', 'dicas'];
    return `${formatTime(best.ms)} · ${plural(best.hints, ...word)}`;
  }

  /** Um grupo de escolha (radio): fieldset + legenda + fichas. */
  function choice(name, legend, options, checked) {
    const set = htmlEl('fieldset', 'choice');
    set.appendChild(htmlEl('legend', 'choice-legend', legend));
    const chips = htmlEl('div', `chips${options.length > 3 ? ' chips--many' : ''}`);
    chips.style.setProperty('--n', Math.min(options.length, 3));
    options.forEach((opt) => {
      const label = htmlEl('label', 'chip');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = `carta-${name}`;
      input.value = opt.value;
      input.checked = opt.value === checked;
      const face = htmlEl('span', 'chip-face');
      face.appendChild(htmlEl('span', 'chip-label', opt.label));
      if (opt.note) face.appendChild(htmlEl('span', 'chip-note', opt.note));
      label.append(input, face);
      chips.appendChild(label);
    });
    set.appendChild(chips);
    return set;
  }

  function render(def) {
    current = def;
    const cfg = config(def);
    screen.dataset.game = def.id;
    ui.card.setAttribute('style', JM.categories.toneStyle(def.tone));
    ui.title.textContent = def.name;
    ui.art.innerHTML = JM.categories.icon(def);
    ui.lead.textContent = def.blurb || def.menuText || '';
    const cat = JM.categories.ofGame(def);
    ui.back.href = cat ? `#/categoria/${cat.id}` : '#/';
    ui.backText.textContent = cat ? cat.name : 'Categorias';

    const groups = [];
    if (def.modeGroups) {
      const chosen = def.modes.find((m) => m.id === cfg.mode)?.group || def.modeGroups[0].id;
      groups.push(choice('grupo', 'Operação', def.modeGroups.map((g) => ({ value: g.id, label: g.label })), chosen));
      groups.push(choice('modo', def.groupTitle || 'Modo', def.modes.filter((m) => m.group === chosen)
        .map((m) => ({ value: m.id, label: m.label, note: m.note })), cfg.mode));
    } else if (def.modes.length) {
      groups.push(choice('modo', def.modesTitle || 'Modo', def.modes.map((m) => ({ value: m.id, label: m.label, note: m.note })), cfg.mode));
    }
    if (def.levels) {
      groups.push(choice('nivel', 'Nível', JM.LEVEL_IDS.map((id) => ({ value: id, label: JM.LEVELS[id] })), cfg.difficulty));
    }
    ui.choices.replaceChildren(...groups);
    paintSelection(def, cfg);
    ui.help.dataset.dialog = def.help;
    renderSkills(def);
  }

  /** Partes que dependem da escolha: BNCC, dica do nível, recorde e Jogar. */
  function paintSelection(def, cfg) {
    const codes = JM.bncc.forConfig(def.id, cfg.mode, cfg.difficulty).filter((c) => c !== 'CE2');
    ui.tags.replaceChildren(...codes.map((code) => htmlEl('span', 'tag', code)));
    ui.tags.hidden = !codes.length;
    ui.hint.textContent = cfg.difficulty ? def.levelHints?.[cfg.difficulty] || '' : '';
    ui.hint.hidden = !ui.hint.textContent;
    ui.record.textContent = recordText(def, cfg);
    const saved = JM.saves.get(JM.catalog.recordKey(def, cfg));
    ui.play.href = JM.catalog.routeFor(def, cfg);
    ui.play.textContent = saved ? 'Continuar partida' : 'Jogar';
    ui.play.setAttribute('aria-label', `${saved ? 'Continuar' : 'Jogar'}: ${JM.catalog.describe(def, cfg)}`);
  }

  ui.choices.addEventListener('change', (event) => {
    const def = current;
    if (!def || event.target.type !== 'radio') return;
    const { name, value } = event.target;
    if (name === 'carta-nivel') JM.store.set(`nivel:${def.id}`, value);
    if (name === 'carta-modo') JM.store.set(`modo:${def.id}`, value);
    if (name === 'carta-grupo') {
      // Trocou a operação (Pirâmide): mantém os andares, se existirem na outra.
      const rows = (def.modes.find((m) => m.id === mode(def))?.id || '').split('-').pop();
      const next = def.modes.find((m) => m.group === value && m.id.endsWith(`-${rows}`)) || def.modes.find((m) => m.group === value);
      JM.store.set(`modo:${def.id}`, next.id);
      render(def);
      $(`input[name="carta-grupo"][value="${value}"]`, screen)?.focus({ preventScroll: true });
    } else {
      paintSelection(def, config(def));
    }
    JM.sound.play('place');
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

  JM.menu = { render, level, mode, config };
})(window.JM);
