/* =====================================================================
   js/games/pyramid.js — JOGO 3: PIRÂMIDE DE NÚMEROS
   ---------------------------------------------------------------------
   No menu: Dificuldade → Modo (Soma ou Multiplicação) → Andares (4, 5 ou 6).
   Por dentro, o modo junta operação e andares: soma-4 … multiplicacao-6.
     Soma:          cada tijolo = soma dos dois de baixo
     Multiplicação: cada tijolo = produto dos dois de baixo
     (na multiplicação os números crescem muito; o topo nunca passa de 4
      algarismos. Com 5 e 6 andares isso só dá certo com alguns 1 na base,
      principalmente no meio, e exigimos pelo menos 3 números maiores que 1)
   A dificuldade muda só QUANTOS números vêm prontos:
     Fácil: metade das casas que poderiam ficar vazias já vem preenchida
     Médio: um quarto delas vem preenchida
     Difícil: só o mínimo para ter uma única resposta
   Toda pirâmide se resolve 100% por dedução, sem chute: a cada passo há
   um trio (tijolo de cima + dois de baixo) com só um número faltando.
   A dica mostra justamente o próximo tijolo dedutível e a conta que leva a ele.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, range, htmlEl, toast, scrollNear } = JM.util;
  const kit = JM.kit;

  const OPS = {
    soma: { name: 'Soma', sign: '+', inverse: '−', word: 'a soma', combine: (a, b) => a + b, example: [3, 5] },
    multiplicacao: { name: 'Multiplicação', sign: '×', inverse: ':', word: 'o produto', combine: (a, b) => a * b, example: [3, 4] },
  };
  // Modo = operação + andares. O id vai nos links e recordes (#/piramide/soma-5/medio).
  const MODES = {
    'soma-4': { op: 'soma', rows: 4 },
    'soma-5': { op: 'soma', rows: 5 },
    'soma-6': { op: 'soma', rows: 6 },
    'multiplicacao-4': { op: 'multiplicacao', rows: 4 },
    'multiplicacao-5': { op: 'multiplicacao', rows: 5 },
    'multiplicacao-6': { op: 'multiplicacao', rows: 6 },
  };
  // Faixa dos números da base. Na multiplicação com 4 andares começamos do 2 (o 1 não muda nada);
  // com 5 e 6 andares o 1 é necessário para o topo caber em 4 algarismos.
  const BASE_RANGE = { soma: { 4: [1, 12], 5: [1, 9], 6: [1, 6] }, multiplicacao: { 4: [2, 5], 5: [1, 5], 6: [1, 5] } };
  const MIN_BIG = { multiplicacao: { 5: 3, 6: 3 } };   // quantos números da base precisam ser maiores que 1
  // Que parte das casas "possíveis de esvaziar" fica vazia em cada nível (igual para todos os tamanhos).
  const BLANK_SHARE = { facil: 0.5, medio: 0.75, dificil: 1 };

  const id = (r, c) => (r * (r + 1)) / 2 + c;

  /** Trios [de cima, de baixo à esquerda, de baixo à direita]. */
  function relations(rows) {
    const list = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c <= r; c++) list.push([id(r, c), id(r + 1, c), id(r + 1, c + 1)]);
    }
    return list;
  }

  function generate(rows, r, op) {
    const { combine } = OPS[op];
    const [low, high] = BASE_RANGE[op][rows];
    const minBig = MIN_BIG[op]?.[rows] || 0;
    let values = [];
    for (let attempt = 0; attempt < 6000; attempt++) {
      values = Array(id(rows - 1, rows - 1) + 1).fill(0);
      for (let c = 0; c < rows; c++) values[id(rows - 1, c)] = r.int(low, high);
      const big = range(rows).filter((c) => values[id(rows - 1, c)] > 1).length;
      if (big < minBig) continue;
      for (let row = rows - 2; row >= 0; row--) {
        for (let c = 0; c <= row; c++) values[id(row, c)] = combine(values[id(row + 1, c)], values[id(row + 1, c + 1)]);
      }
      if (values[0] <= 9999) return values;       // topo com no máximo 4 algarismos
    }
    return values;
  }

  /** Num trio, conhecendo dois números, descobre o terceiro. Completa tudo? Então dá para resolver sem chute. */
  function solvable(rows, known) {
    const filled = known.slice();
    const rels = relations(rows);
    let progress = true;
    while (progress) {
      progress = false;
      for (const trio of rels) {
        const missing = trio.filter((i) => !filled[i]);
        if (missing.length === 1) {
          filled[missing[0]] = true;
          progress = true;
        }
      }
    }
    return filled.every(Boolean);
  }

  /** Esvazia o máximo possível e depois devolve números conforme o nível. */
  function chooseClues(rows, op, level, r) {
    const total = id(rows - 1, rows - 1) + 1;
    let best = null;
    for (let attempt = 0; attempt < 24; attempt++) {
      const known = Array(total).fill(true);
      for (const i of r.shuffle(range(total))) {
        known[i] = false;
        if (!solvable(rows, known)) known[i] = true;
      }
      const blanks = known.filter((k) => !k).length;
      if (!best || blanks > best.blanks) best = { known, blanks };
    }
    const known = best.known.slice();
    const empty = r.shuffle(range(total).filter((i) => !known[i]));
    const share = empty.length * BLANK_SHARE[level];
    const target = Math.max(1, level === 'facil' ? Math.floor(share) : Math.round(share));
    while (empty.length > target) known[empty.pop()] = true;
    return known;
  }

  /* ---------- Partida ---------- */
  let host = null;
  let ctrl = null;
  let ui = null;
  let state = null;
  let bricks = [];
  let inputs = [];
  let lastBad = 0;
  let setStatus = () => {};

  function init(config, h) {
    host = h;
    ctrl = new AbortController();
    const screen = h.screen;
    ui = { screen, board: $('#pn-tabuleiro', screen) };
    setStatus = kit.statusLine($('#pn-status', screen));
    const { op, rows } = MODES[config.mode];
    state = { op, rows, solution: [], fixed: [], values: [], hinted: [], clue: null, solved: false };
    paintRule();
    bind();
    if (!config.restoring) {
      const r = h.rng();
      state.solution = generate(rows, r, op);
      state.fixed = chooseClues(rows, op, config.difficulty, r);
      clearProgress();
    }
  }

  /** Painel "Regra": 3 + 5 = 8 ou 3 × 4 = 12. */
  function paintRule() {
    const { op } = state;
    const [a, b] = OPS[op].example;
    const top = OPS[op].combine(a, b);
    ui.screen.dataset.pyrOp = op;
    $('#pn-regra-topo', ui.screen).textContent = top;
    $('#pn-regra-a', ui.screen).textContent = a;
    $('#pn-regra-b', ui.screen).textContent = b;
    $('#pn-regra-texto', ui.screen).textContent = `${a} ${OPS[op].sign} ${b} = ${top}: cada tijolo é ${OPS[op].word} dos dois de baixo.`;
  }

  function clearProgress() {
    state.values = state.solution.map((v, i) => (state.fixed[i] ? v : null));
    state.hinted = state.solution.map(() => false);
    state.clue = null;
    state.solved = false;
    buildBoard();
    lastBad = paint().size;
    setStatus('');
  }

  function getState() {
    const { rows, solution, fixed, values, hinted } = state;
    return { rows, solution, fixed, values, hinted };
  }

  function restoreState(saved) {
    Object.assign(state, { rows: saved.rows, solution: saved.solution, fixed: saved.fixed, values: saved.values, hinted: saved.hinted, clue: null, solved: false });
    buildBoard();
    inputs.forEach((input, i) => {
      if (input) input.value = state.values[i] === null ? '' : String(state.values[i]);
    });
    lastBad = paint().size;
    setStatus('');
  }

  function buildBoard() {
    const { rows } = state;
    ui.board.replaceChildren();
    ui.board.dataset.rows = rows;
    ui.board.dataset.pyrOp = state.op;
    ui.board.style.setProperty('--rows', rows);
    ui.board.classList.remove('is-solved', 'is-wrong');
    bricks = [];
    inputs = [];
    for (let r = 0; r < rows; r++) {
      const row = htmlEl('div', 'pyr-row');
      for (let c = 0; c <= r; c++) {
        const i = id(r, c);
        const brick = htmlEl('div', 'pyr-brick');
        const where = `Andar ${r + 1} de cima para baixo, tijolo ${c + 1}`;
        if (state.fixed[i]) {
          brick.classList.add('is-fixed');
          brick.textContent = state.solution[i];
          brick.setAttribute('role', 'img');
          brick.setAttribute('aria-label', `${where}: ${state.solution[i]}, número fixo`);
        } else {
          const input = kit.numberInput(where, i, 5);   // a multiplicação chega a 4 algarismos
          const ghost = htmlEl('span', 'ghost');
          ghost.setAttribute('aria-hidden', 'true');
          brick.append(input, ghost);
          inputs[i] = input;
        }
        bricks[i] = brick;
        row.appendChild(brick);
      }
      ui.board.appendChild(row);
    }
  }

  /** Trios completos que não batem marcam o tijolo de cima em vermelho. */
  function badBricks() {
    const bad = new Set();
    const v = state.values;
    const { combine } = OPS[state.op];
    for (const [top, left, right] of relations(state.rows)) {
      if (v[top] !== null && v[left] !== null && v[right] !== null && v[top] !== combine(v[left], v[right])) bad.add(top);
    }
    return bad;
  }

  function paint() {
    const bad = badBricks();
    bricks.forEach((brick, i) => {
      brick.classList.toggle('is-bad', bad.has(i) && !state.fixed[i]);
      brick.classList.toggle('is-clue', !!state.clue && state.clue.from.includes(i));
      if (!state.fixed[i]) {
        const ghostOn = state.hinted[i] && state.values[i] === null;
        brick.classList.toggle('is-hinted', ghostOn);
        brick.querySelector('.ghost').textContent = ghostOn ? state.solution[i] : '';
      }
    });
    return bad;
  }

  function check() {
    if (state.solved) return;
    const bad = paint();
    const newProblem = bad.size > lastBad;
    lastBad = bad.size;
    const word = OPS[state.op].word;
    ui.board.classList.remove('is-wrong');
    if (state.values.some((v) => v === null)) {
      setStatus(bad.size ? `O tijolo marcado não é ${word} dos dois de baixo.` : '', bad.size ? 'bad' : '');
      if (newProblem) host.sound('error');
      return;
    }
    if (bad.size === 0) {
      state.solved = true;
      state.clue = null;
      inputs.forEach((input) => { if (input) input.readOnly = true; });
      if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
      ui.board.classList.add('is-solved');
      paint();
      setStatus('');
      host.solved({ extraLabel: 'Topo', extraValue: state.solution[0] });
    } else {
      void ui.board.offsetWidth;
      ui.board.classList.add('is-wrong');
      setStatus(`A pirâmide está completa, mas algum tijolo não é ${word} dos dois de baixo.`, 'bad');
      host.sound('error');
    }
  }

  /**
   * Dica: um tijolo dedutível AGORA (num trio, os outros dois já são
   * conhecidos). A silhueta do número pisca e os dois tijolos usados na
   * conta ficam destacados. Tijolo com número errado tem prioridade.
   */
  function useHint() {
    if (state.solved) return false;
    const { values, solution, fixed, hinted, op } = state;
    const total = solution.length;
    const wrong = range(total).filter((i) => !fixed[i] && values[i] !== null && values[i] !== solution[i]);
    if (wrong.length) {
      const i = JM.rng.any.pick(wrong);
      values[i] = null;
      inputs[i].value = '';
      hinted[i] = true;
      state.clue = null;
      check();
      scrollNear(bricks[i]);
      toast('Esse tijolo estava com um número errado. O certo está piscando nele.');
      return true;
    }
    const known = (i) => fixed[i] || values[i] === solution[i] || hinted[i];
    const options = [];
    for (const [top, left, right] of relations(state.rows)) {
      const trio = [top, left, right];
      const missing = trio.filter((i) => !known(i));
      if (missing.length !== 1) continue;
      const target = missing[0];
      if (values[target] !== null || hinted[target]) continue;
      options.push({ target, trio });
    }
    if (!options.length) {
      toast('Todos os tijolos que dá para descobrir agora já mostram um número piscando.');
      return false;
    }
    // Prefere descer o mínimo: tijolos mais de baixo primeiro (contas menores).
    options.sort((a, b) => b.target - a.target);
    const { target, trio } = options[0];
    const [top, left, right] = trio;
    const sign = OPS[op].sign;
    const inverse = OPS[op].inverse;
    let text;
    if (target === top) {
      text = `Esse tijolo é ${OPS[op].word} dos dois de baixo: ${solution[left]} ${sign} ${solution[right]}.`;
    } else {
      const other = target === left ? right : left;
      text = `Para descer, faça a conta inversa: ${solution[top]} ${inverse} ${solution[other]}.`;
    }
    hinted[target] = true;
    state.clue = { target, from: trio.filter((i) => i !== target) };
    check();
    scrollNear(bricks[target]);
    inputs[target].focus({ preventScroll: true });
    toast(`${text} O resultado está piscando no tijolo.`, 4500);
    return true;
  }

  function bind() {
    const { signal } = ctrl;
    ui.board.addEventListener('input', (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || state.solved) return;
      const i = Number(input.dataset.index);
      const digits = kit.onlyDigits(input.value, 5);
      if (input.value !== digits) input.value = digits;
      state.values[i] = digits === '' ? null : Number(digits);
      if (state.hinted[i] && state.values[i] === state.solution[i]) state.hinted[i] = false;
      if (state.clue && state.clue.target === i) state.clue = null;
      if (state.values[i] !== null) host.sound('tick');
      check();
      host.changed();
    }, { signal });

    // ← → andam na fileira, ↑ ↓ trocam de andar, Enter vai para o próximo vazio.
    kit.inputKeypad({ keypad: $('#pn-teclado'), board: ui.board, signal });
    kit.gridArrows(ui.board, {
      signal,
      count: () => state.values.length,
      isEmpty: (i) => state.values[i] === null,
      neighbors(i, key) {
        let r = 0;
        while (id(r + 1, 0) <= i) r += 1;
        let c = i - id(r, 0);
        const [dr, dc] = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[key];
        for (let k = 0; k < state.rows; k++) {
          r += dr;
          c = dc ? c + dc : Math.min(c, r);
          if (r < 0 || r >= state.rows || c < 0 || c > r) return null;
          if (!state.fixed[id(r, c)]) return id(r, c);
        }
        return null;
      },
    });
  }

  const PYR_ICON = (mode) => `<span class="mode-pyramid${MODES[mode].op === 'multiplicacao' ? ' mode-pyramid--mul' : ''}" style="--rows: ${MODES[mode].rows}" aria-hidden="true"></span>`;
  const PYR_GROUP_ICON = (op) => `<span class="op-symbol op-symbol--pyr" data-op="${op === 'soma' ? 'soma' : 'multiplicacao'}" aria-hidden="true">${op === 'soma' ? '+' : '×'}</span>`;
  const sizeText = (mode) => `${OPS[MODES[mode].op].name.toLowerCase()} com ${MODES[mode].rows} andares`;

  JM.registerGame({
    id: 'pyr',
    category: 'operacoes',      // casa no tabuleiro da categoria (js/core/categories.js)
    tone: 'coral',          // cor da casa e da carta (par --c-*/--on-*)
    blurb: 'Cada tijolo é a soma (ou o produto) dos dois tijolos logo abaixo dele.',
    order: 3,
    slug: 'piramide',
    param: 'piramide',
    code: 'PN',
    name: 'Pirâmide de números',
    color: 'var(--pyr)',
    screen: 'jogo-pyr',
    help: 'ajuda-pyr',
    modesTitle: 'Modos',
    modeTitle: 'Modo e andares',
    // Menu em duas etapas: primeiro a operação (grupo), depois os andares.
    modeGroups: [
      { id: 'soma', label: 'Soma', art: () => PYR_GROUP_ICON('soma') },
      { id: 'multiplicacao', label: 'Multiplicação', art: () => PYR_GROUP_ICON('multiplicacao') },
    ],
    groupTitle: 'Quantidade de andares',
    modes: [4, 5, 6].map((n) => ({ id: `soma-${n}`, group: 'soma', label: `${n} andares`, fullLabel: `Soma, ${n} andares`, token: `S${n}` }))
      .concat([4, 5, 6].map((n) => ({ id: `multiplicacao-${n}`, group: 'multiplicacao', label: `${n} andares`, fullLabel: `Multiplicação, ${n} andares`, token: `M${n}` }))),
    // Links antigos: #/piramide/5, #/piramide/soma, #/piramide/multiplicacao
    aliases: { 4: 'soma-4', 5: 'soma-5', 6: 'soma-6', soma: 'soma-5', multiplicacao: 'multiplicacao-4' },
    levels: true,
    levelHints: {
      facil: 'Muitos tijolos já vêm com o número.',
      medio: 'Menos números prontos.',
      dificil: 'Só o mínimo de números para ter uma única resposta.',
    },
    restartMessage: 'Tudo limpo! Os números fixos continuam no lugar.',
    tileArt: PYR_ICON,
    describe: (c) => `Pirâmide de ${sizeText(c.mode)}, ${JM.LEVELS[c.difficulty].toLowerCase()}`,
    winText: (c) => `Você completou a pirâmide de ${sizeText(c.mode)} (${JM.LEVELS[c.difficulty].toLowerCase()}).`,

    init,
    getState,
    restoreState,
    useHint,
    restart: clearProgress,
    destroy() {
      ctrl?.abort();
    },

    internals: { generate, solvable, chooseClues, relations, MODES, OPS, get state() { return state; } },
  });
})(window.JM);
