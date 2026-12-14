/* =====================================================================
   js/core/menu.js — carta do jogo (uma tela só para os 9 jogos)
   ---------------------------------------------------------------------
   Peça colorida com o desenho e o nome completo, descrição, os grupos
   de opções (controle segmentado, lista ou grade 2 x 2, conforme
   def.modesKind), o recorde e o botão Jogar fixo embaixo. As habilidades
   da BNCC ficam no bloco "Para professores". Nada abre sozinho: o aluno
   escolhe e toca em Jogar.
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
    note: $('#carta-nota', screen),
    record: $('#carta-recorde', screen),
    play: $('#carta-jogar', screen),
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

  /** "01:12 · 1 dica" ou null. */
  function recordText(def, cfg) {
    const best = JM.records.get(JM.catalog.recordKey(def, cfg));
    if (!best) return null;
    const word = def.hintsLabel === 'Erros' ? ['erro', 'erros'] : ['dica', 'dicas'];
    return `${formatTime(best.ms)} · ${plural(best.hints, ...word)}`;
  }

  /**
   * Um grupo de escolha (radio): fieldset + legenda + opções.
   * kind: 'seg' (controle segmentado), 'list' (lista) ou 'grid' (grade 2 x 2).
   */
  function choice(name, legend, options, checked, kind = 'seg') {
    const set = htmlEl('fieldset', `choice choice--${kind}`);
    set.appendChild(htmlEl('legend', 'choice-legend', legend));
    const chips = htmlEl('div', `chips chips--${kind}`);
    chips.style.setProperty('--n', options.length);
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
    JM.store.set('ultimo-jogo', def.id);
    ui.art.setAttribute('style', JM.icons.style(def));
    ui.art.innerHTML = JM.icons.art(def, true);
    ui.title.textContent = def.name;
    ui.lead.textContent = def.blurb || def.menuText || '';
    ui.note.textContent = def.cardNote || '';     // texto curto sobre os níveis, visível (Quebra-cabeça estatístico)
    ui.note.hidden = !def.cardNote;

    const groups = [];
    const modeOpt = (m) => ({ value: m.id, label: m.short || m.label, note: m.note });
    if (def.modeGroups) {
      const chosen = def.modes.find((m) => m.id === cfg.mode)?.group || def.modeGroups[0].id;
      groups.push(choice('grupo', def.groupsTitle || 'Operação', def.modeGroups.map((g) => ({ value: g.id, label: g.label })), chosen, def.groupsKind || 'grid'));
      groups.push(choice('modo', def.groupTitle || 'Modo', def.modes.filter((m) => m.group === chosen).map(modeOpt), cfg.mode, def.modesKind || 'seg'));
    } else if (def.modes.length) {
      groups.push(choice('modo', def.modesTitle || 'Modo', def.modes.map(modeOpt), cfg.mode, def.modesKind || 'seg'));
    }
    if (def.levels) {
      const set = choice('nivel', 'Dificuldade', JM.LEVEL_IDS.map((id) => ({ value: id, label: JM.LEVELS[id] })), cfg.difficulty, 'seg');
      set.setAttribute('aria-describedby', 'menu-nivel-dica');
      groups.push(set);
    }
    ui.choices.replaceChildren(...groups);
    paintSelection(def, cfg);
    renderSkills(def);
  }

  /** Partes que dependem da escolha: BNCC, dica do nível, recorde e Jogar. */
  function paintSelection(def, cfg) {
    const codes = JM.bncc.forConfig(def.id, cfg.mode, cfg.difficulty).filter((c) => c !== 'CE2');
    ui.tags.replaceChildren(...codes.map((code) => htmlEl('span', 'tag', code)));
    ui.tags.hidden = !codes.length;
    ui.hint.textContent = cfg.difficulty ? def.levelHints?.[cfg.difficulty] || '' : '';
    const best = recordText(def, cfg);
    ui.record.replaceChildren('Recorde: ', htmlEl('strong', '', best || 'você ainda não tem'), best ? '.' : '. Jogue para marcar o primeiro.');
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
