/* =====================================================================
   js/games/magic-square.js — JOGO 1: QUADRADO MÁGICO
   ---------------------------------------------------------------------
   Modos 3x3, 4x4 e 5x5; Fácil, Médio e Difícil mudam quantas casas já
   vêm preenchidas (e bloqueadas). O Número Mágico começa escondido
   ("???"). Dica "Revele um número": a silhueta do número certo pisca na
   casa onde ele vai. Toda partida sai da semente (mesma semente = mesmo
   quadrado) e sempre tem uma única resposta.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, range, htmlEl, toast, scrollNear } = JM.util;
  const kit = JM.kit;
  const SIZES = { '3x3': 3, '4x4': 4, '5x5': 5 };

  /* ---------- 1. Construção de quadrados mágicos válidos ---------- */

  // Método siamês (De la Loubère), para n ímpar: o 1 vai no meio da primeira
  // linha; cada número seguinte vai uma casa acima e uma à direita (dando a
  // volta pelas bordas). Se essa casa já estiver ocupada, desce uma casa.
  function siamese(n) {
    const square = range(n).map(() => Array(n).fill(0));
    let r = 0;
    let c = (n - 1) / 2;
    for (let k = 1; k <= n * n; k++) {
      square[r][c] = k;
      const up = (r - 1 + n) % n;
      const right = (c + 1) % n;
      if (square[up][right]) {
        r = (r + 1) % n;
      } else {
        r = up;
        c = right;
      }
    }
    return square;
  }

  // n duplamente par (múltiplo de 4): escreve 1..n² em ordem e troca por
  // (n² + 1 − x) as casas das diagonais de cada bloco 4x4.
  function doublyEven(n) {
    return range(n).map((r) => range(n).map((c) => {
      const value = r * n + c + 1;
      const a = r % 4;
      const b = c % 4;
      return a === b || a + b === 3 ? n * n + 1 - value : value;
    }));
  }

  // Quadrado 4x4 "pandiagonal": até as diagonais quebradas somam 34, então
  // deslocar linhas e colunas em ciclo continua gerando quadrados mágicos.
  const PANDIAGONAL_4 = [
    [1, 8, 13, 12],
    [14, 11, 2, 7],
    [4, 5, 16, 9],
    [15, 10, 3, 6],
  ];
  const cyclicShift = (square, dr, dc) => {
    const n = square.length;
    return range(n).map((r) => range(n).map((c) => square[(r + dr) % n][(c + dc) % n]));
  };

  // Quadrados latinos (n ímpar primo, como 3 e 5): cada casa recebe n·A + B + 1,
  // com A e B em padrões diagonais sorteados. Só vale se sair mesmo mágico.
  function latinOdd(n, r) {
    for (let attempt = 0; attempt < 400; attempt++) {
      const [a1, b1, c1, a2, b2, c2] = range(6).map(() => r.int(0, n - 1));
      const square = range(n).map((i) => range(n).map((j) =>
        n * ((a1 * i + b1 * j + c1) % n) + ((a2 * i + b2 * j + c2) % n) + 1));
      if (isMagic(square.flat(), n)) return square;
    }
    return siamese(n);
  }

  // Reorganiza sem estragar a "mágica": a mesma troca simétrica nas linhas e
  // nas colunas (pares i ↔ n−1−i), espelhos e troca de linhas por colunas.
  function randomSymmetry(square, r) {
    const n = square.length;
    const half = Math.floor(n / 2);
    const order = r.shuffle(range(half));
    const p = Array(n);
    for (let k = 0; k < half; k++) {
      p[k] = r.chance() ? order[k] : n - 1 - order[k];
      p[n - 1 - k] = n - 1 - p[k];
    }
    if (n % 2 === 1) p[half] = half;
    const q = r.chance() ? p : p.map((x) => n - 1 - x);
    const out = range(n).map((i) => range(n).map((j) => square[p[i]][q[j]]));
    return r.chance() ? out : range(n).map((i) => range(n).map((j) => out[j][i]));
  }

  // Cada "linha" que precisa somar o Número Mágico: n linhas, n colunas e as 2 diagonais.
  const lineCache = {};
  function lines(n) {
    if (!lineCache[n]) {
      const rows = range(n).map((r) => range(n).map((c) => r * n + c));
      const cols = range(n).map((c) => range(n).map((r) => r * n + c));
      const diagonal = range(n).map((i) => i * n + i);
      const antiDiagonal = range(n).map((i) => i * n + (n - 1 - i));
      lineCache[n] = [...rows, ...cols, diagonal, antiDiagonal];
    }
    return lineCache[n];
  }
  const sumOf = (values, line) => line.reduce((total, i) => total + values[i], 0);

  /** Regras: inteiros positivos, sem repetição e todas as somas iguais. */
  function isMagic(values, n) {
    if (values.some((v) => !Number.isInteger(v) || v <= 0)) return false;
    if (new Set(values).size !== values.length) return false;
    const target = sumOf(values, lines(n)[0]);
    return lines(n).every((line) => sumOf(values, line) === target);
  }

  // Variação final a·x + b: continua mágico, mas os números e o Número Mágico mudam.
  const LINEAR = { 3: { a: [1, 2, 3], bMax: 15 }, 4: { a: [1, 2], bMax: 12 }, 5: { a: [1, 2], bMax: 10 } };

  function generateSquare(n, r) {
    const base = n === 4
      ? (r.chance() ? doublyEven(4) : cyclicShift(PANDIAGONAL_4, r.int(0, 3), r.int(0, 3)))
      : (r.chance() ? siamese(n) : latinOdd(n, r));
    const a = r.pick(LINEAR[n].a);
    const b = r.int(0, LINEAR[n].bMax);
    const values = randomSymmetry(base, r).flat().map((v) => a * v + b);
    return isMagic(values, n) ? values : (n === 4 ? doublyEven(4) : siamese(n)).flat();
  }

  /* ---------- 2. Pistas (casas fixas) e dificuldade ---------- */

  // Simula um jogador que usa só a regra "se numa linha falta uma casa, ela vale
  // Número Mágico − soma das outras" (o Número Mágico sai de uma linha completa).
  // Se a simulação preencher tudo, a resposta é única e dá para resolver sem chutar.
  function solvableByLines(n, known) {
    const all = lines(n);
    if (!all.some((line) => line.every((i) => known[i]))) return false;
    const filled = known.slice();
    let progress = true;
    while (progress) {
      progress = false;
      for (const line of all) {
        const missing = line.filter((i) => !filled[i]);
        if (missing.length === 1) {
          filled[missing[0]] = true;
          progress = true;
        }
      }
    }
    return filled.every(Boolean);
  }

  // Casas vazias em cada dificuldade. O Difícil é o máximo que ainda garante uma única resposta.
  const BLANKS = {
    3: { facil: 3, medio: 4, dificil: 5 },
    4: { facil: 4, medio: 6, dificil: 7 },
    5: { facil: 6, medio: 8, dificil: 10 },
  };

  function chooseClues(n, level, r) {
    let best = null;
    for (let attempt = 0; attempt < 24; attempt++) {
      const known = Array(n * n).fill(true);
      for (const i of r.shuffle(range(n * n))) {
        known[i] = false;
        if (!solvableByLines(n, known)) known[i] = true;
      }
      const blanks = known.filter((k) => !k).length;
      if (!best || blanks > best.blanks) best = { known, blanks };
    }
    const known = best.known.slice();
    const empty = r.shuffle(range(n * n).filter((i) => !known[i]));
    const target = Math.min(BLANKS[n][level], empty.length);
    while (empty.length > target) known[empty.pop()] = true;
    return known;   // true = casa fixa (pista)
  }

  /* ---------- 3. Partida ---------- */
  let host = null;
  let ctrl = null;
  let ui = null;
  let state = null;
  let cells = [];
  let inputs = [];
  let sumEls = [];
  let setStatus = () => {};

  function init(config, h) {
    host = h;
    ctrl = new AbortController();
    ui = {
      board: $('#qm-tabuleiro', h.screen),
      magic: $('#qm-numero', h.screen),
      toggle: $('#qm-mostrar', h.screen),
      toggleText: $('#qm-mostrar-texto', h.screen),
    };
    setStatus = kit.statusLine($('#qm-status', h.screen));
    const n = SIZES[config.mode];
    state = { n, level: config.difficulty, solution: [], fixed: [], values: [], hinted: [], magic: 0, showMagic: false, solved: false };
    bind();
    if (!config.restoring) {
      const r = h.rng();
      state.solution = generateSquare(n, r);
      state.magic = sumOf(state.solution, lines(n)[0]);
      state.fixed = chooseClues(n, config.difficulty, r);
      clearProgress();
    }
  }

  function clearProgress() {
    state.values = state.solution.map((v, i) => (state.fixed[i] ? v : null));
    state.hinted = state.solution.map(() => false);
    state.showMagic = false;
    state.solved = false;
    buildBoard();
    paint();
    setStatus('');
  }

  function getState() {
    const { n, solution, fixed, values, hinted, magic, showMagic } = state;
    return { n, solution, fixed, values, hinted, magic, showMagic };
  }

  function restoreState(saved) {
    Object.assign(state, {
      n: saved.n, solution: saved.solution, fixed: saved.fixed, values: saved.values,
      hinted: saved.hinted, magic: saved.magic, showMagic: !!saved.showMagic, solved: false,
    });
    buildBoard();
    inputs.forEach((input, i) => {
      if (input) input.value = state.values[i] === null ? '' : String(state.values[i]);
    });
    paint();
    setStatus('');
  }

  function buildBoard() {
    const { n } = state;
    ui.board.replaceChildren();
    ui.board.dataset.n = n;
    ui.board.style.setProperty('--n', n);
    ui.board.classList.remove('is-solved', 'is-wrong');
    cells = [];
    inputs = [];
    sumEls = [];
    const grid = htmlEl('div', 'ms-grid');
    for (let i = 0; i < n * n; i++) {
      const row = Math.floor(i / n) + 1;
      const col = (i % n) + 1;
      const cell = htmlEl('div', 'ms-cell');
      if (state.fixed[i]) {
        cell.classList.add('is-fixed');
        cell.textContent = state.solution[i];
        cell.setAttribute('role', 'img');
        cell.setAttribute('aria-label', `Linha ${row}, coluna ${col}: ${state.solution[i]}, número fixo`);
      } else {
        const input = kit.numberInput(`Linha ${row}, coluna ${col}`, i);
        const ghost = htmlEl('span', 'ghost');
        ghost.setAttribute('aria-hidden', 'true');
        cell.append(input, ghost);
        inputs[i] = input;
      }
      cells[i] = cell;
      grid.appendChild(cell);
    }
    const makeSum = (label, extra = '') => {
      const el = htmlEl('span', `ms-sum ${extra}`.trim());
      el.setAttribute('aria-label', label);
      return el;
    };
    const rowSums = htmlEl('div', 'ms-sums ms-sums--rows');
    const colSums = htmlEl('div', 'ms-sums ms-sums--cols');
    for (let r = 0; r < n; r++) rowSums.appendChild((sumEls[r] = makeSum(`Soma da linha ${r + 1}`)));
    for (let c = 0; c < n; c++) colSums.appendChild((sumEls[n + c] = makeSum(`Soma da coluna ${c + 1}`)));
    sumEls[2 * n] = makeSum('Soma da diagonal principal', 'ms-sum--diag');
    sumEls[2 * n + 1] = makeSum('Soma da diagonal secundária', 'ms-sum--anti');
    ui.board.append(grid, rowSums, colSums, sumEls[2 * n], sumEls[2 * n + 1]);
  }

  /** Atualiza repetidos, silhuetas das dicas, somas e o Número Mágico. */
  function paint() {
    const { n, values } = state;
    ui.magic.textContent = state.showMagic ? String(state.magic) : '???';
    ui.magic.classList.toggle('is-hidden', !state.showMagic);
    ui.toggle.setAttribute('aria-pressed', String(state.showMagic));
    ui.toggleText.textContent = state.showMagic ? 'Ocultar Número Mágico' : 'Mostrar Número Mágico';
    ui.board.classList.toggle('show-sums', state.showMagic);
    const count = new Map();
    values.forEach((v) => { if (v !== null) count.set(v, (count.get(v) || 0) + 1); });
    cells.forEach((cell, i) => {
      const v = values[i];
      cell.classList.toggle('is-dup', v !== null && count.get(v) > 1);
      if (!state.fixed[i]) {
        const ghostOn = state.hinted[i] && v === null;
        cell.classList.toggle('is-hinted', ghostOn);
        cell.querySelector('.ghost').textContent = ghostOn ? state.solution[i] : '';
      }
    });
    lines(n).forEach((line, k) => {
      const el = sumEls[k];
      const complete = line.every((i) => values[i] !== null);
      const total = complete ? sumOf(values, line) : null;
      el.textContent = complete ? String(total) : '…';
      el.classList.toggle('is-ok', complete && total === state.magic);
      el.classList.toggle('is-bad', complete && total !== state.magic);
    });
  }

  function check() {
    if (state.solved) return;
    ui.board.classList.remove('is-wrong');
    if (state.values.some((v) => v === null)) {
      setStatus('');
      return;
    }
    if (isMagic(state.values, state.n)) {
      state.solved = true;
      state.showMagic = true;            // mostra todas as somas em verde
      inputs.forEach((input) => { if (input) input.readOnly = true; });
      if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
      ui.board.classList.add('is-solved');
      paint();
      setStatus('');
      host.solved({ extraLabel: 'Número Mágico', extraValue: state.magic });
    } else {
      void ui.board.offsetWidth;          // reinicia a animação de "tremida"
      ui.board.classList.add('is-wrong');
      host.sound('error');
      setStatus('O quadrado está completo, mas ainda não é mágico. Confira as somas e os números repetidos.', 'bad');
    }
  }

  /** Dica: silhueta piscando do número certo na casa certa. */
  function useHint() {
    if (state.solved) return false;
    const editable = range(state.n * state.n).filter((i) => !state.fixed[i]);
    const pick = kit.pickReveal({ editable, values: state.values, solution: state.solution, hinted: state.hinted });
    if (!pick) {
      toast('Todas as casas vazias já mostram um número piscando. É só digitar!');
      return false;
    }
    const i = pick.index;
    if (pick.fromWrong) {
      state.values[i] = null;
      inputs[i].value = '';
    }
    state.hinted[i] = true;
    paint();
    check();
    scrollNear(cells[i]);
    inputs[i].focus({ preventScroll: true });
    toast(pick.fromWrong
      ? 'Essa casa estava com um número errado. O certo está piscando nela.'
      : 'O número certo está piscando na casa destacada.');
    return true;
  }

  function bind() {
    const { signal } = ctrl;
    ui.board.addEventListener('input', (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || state.solved) return;
      const i = Number(input.dataset.index);
      const digits = kit.onlyDigits(input.value);
      if (input.value !== digits) input.value = digits;
      state.values[i] = digits === '' ? null : Number(digits);
      if (state.hinted[i] && state.values[i] === state.solution[i]) state.hinted[i] = false;
      if (state.values[i] !== null) host.sound('tick');
      paint();
      check();
      host.changed();
    }, { signal });
    kit.inputKeypad({ keypad: $('#qm-teclado'), board: ui.board, signal });
    kit.gridArrows(ui.board, {
      signal,
      count: () => state.n * state.n,
      isEmpty: (i) => state.values[i] === null,
      neighbors(i, key) {
        const { n } = state;
        let r = Math.floor(i / n);
        let c = i % n;
        const [dr, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[key];
        for (let step = 0; step < n; step++) {
          r += dr;
          c += dc;
          if (r < 0 || r >= n || c < 0 || c >= n) return null;
          if (!state.fixed[r * n + c]) return r * n + c;
        }
        return null;
      },
    });
    ui.toggle.addEventListener('click', () => {
      state.showMagic = !state.showMagic;
      paint();
      host.changed();
    }, { signal });
  }

  JM.registerGame({
    id: 'ms',
    category: 'logica',      // casa no tabuleiro da categoria (js/core/categories.js)
    tone: 'coral',          // cor da casa e da carta (par --c-*/--on-*)
    blurb: 'Complete as casas para que linhas, colunas e diagonais tenham a mesma soma.',
    order: 1,
    slug: 'quadrado-magico',
    param: 'quadrado',
    code: 'QM',
    name: 'Quadrado mágico',
    color: 'var(--magic)',
    screen: 'jogo-ms',
    help: 'ajuda-ms',
    modesTitle: 'Tamanho',
    modes: [
      { id: '3x3', label: '3x3', token: '3X3' },
      { id: '4x4', label: '4x4', token: '4X4' },
      { id: '5x5', label: '5x5', token: '5X5' },
    ],
    levels: true,
    levelHints: {
      facil: 'Mais casas já vêm preenchidas.',
      medio: 'Um meio-termo: algumas casas a mais vêm preenchidas.',
      dificil: 'Só o mínimo de casas preenchidas para ter uma única resposta.',
    },
    restartMessage: 'Tudo limpo! Os números fixos continuam no lugar.',
    tileArt: (mode) => `<span class="mode-dots" style="--n: ${SIZES[mode]}" aria-hidden="true"></span>`,
    winText: (c) => `Você completou o quadrado mágico ${c.mode} (${JM.LEVELS[c.difficulty].toLowerCase()}).`,

    init,
    getState,
    restoreState,
    useHint,
    restart: clearProgress,
    destroy() {
      ctrl?.abort();
    },

    // para os testes automáticos
    internals: { generateSquare, chooseClues, solvableByLines, isMagic, lines, BLANKS, get state() { return state; } },
  });
})(window.JM);
