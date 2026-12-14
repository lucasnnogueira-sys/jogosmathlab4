/* =====================================================================
   js/games/sudoku.js — JOGO 5: SUDOKU
   ---------------------------------------------------------------------
   Tamanhos 4×4 (blocos 2x2), 6×6 (blocos 2x3) e 9×9 (blocos 3x3). Cada
   linha, coluna e bloco tem os números de 1 a n, sem repetir.
   Geração: parte de um sudoku pronto (padrão que sempre funciona),
   embaralha linhas, colunas e algarismos sem quebrar as regras e apaga
   casas enquanto o desafio continuar com UMA única resposta (conferida
   por um resolvedor que conta soluções). A dificuldade define quantas
   pistas ficam.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { range, $ } = JM.util;
  const SIZES = { '4x4': 4, '6x6': 6, '9x9': 9 };
  const BOX = { 4: [2, 2], 6: [2, 3], 9: [3, 3] };   // [linhas, colunas] de cada bloco
  const GIVENS = {                                   // números prontos em cada nível
    4: { facil: 10, medio: 8, dificil: 6 },
    6: { facil: 22, medio: 18, dificil: 14 },
    9: { facil: 40, medio: 32, dificil: 26 },
  };

  function generateFull(n, r) {
    const [br, bc] = BOX[n];
    const base = (row, col) => (bc * (row % br) + Math.floor(row / br) + col) % n;
    const rows = r.shuffle(range(n / br)).flatMap((band) => r.shuffle(range(br)).map((i) => band * br + i));
    const cols = r.shuffle(range(n / bc)).flatMap((stack) => r.shuffle(range(bc)).map((j) => stack * bc + j));
    const digits = r.shuffle(range(n).map((d) => d + 1));
    return rows.flatMap((row) => cols.map((col) => digits[base(row, col)]));
  }

  const bitCount = (m) => {
    let k = 0;
    for (let x = m; x; x &= x - 1) k += 1;
    return k;
  };

  /** Conta as soluções (para de contar ao chegar em "limit"). */
  function countSolutions(n, grid, limit = 2) {
    const [br, bc] = BOX[n];
    const full = (1 << (n + 1)) - 2;
    const boxOf = (row, col) => Math.floor(row / br) * (n / bc) + Math.floor(col / bc);
    const rowM = Array(n).fill(0);
    const colM = Array(n).fill(0);
    const boxM = Array(n).fill(0);
    const cells = grid.slice();
    const empty = [];
    for (let i = 0; i < n * n; i++) {
      const v = cells[i];
      if (!v) {
        empty.push(i);
        continue;
      }
      const row = Math.floor(i / n);
      const col = i % n;
      const bit = 1 << v;
      if ((rowM[row] | colM[col] | boxM[boxOf(row, col)]) & bit) return 0;
      rowM[row] |= bit;
      colM[col] |= bit;
      boxM[boxOf(row, col)] |= bit;
    }
    let count = 0;
    (function solve(remaining) {
      if (count >= limit) return;
      if (remaining === 0) {
        count += 1;
        return;
      }
      let best = -1;
      let bestMask = 0;
      let bestCount = 99;
      for (const i of empty) {
        if (cells[i]) continue;
        const row = Math.floor(i / n);
        const col = i % n;
        const mask = full & ~(rowM[row] | colM[col] | boxM[boxOf(row, col)]);
        const k = bitCount(mask);
        if (k < bestCount) {
          best = i;
          bestMask = mask;
          bestCount = k;
          if (k <= 1) break;
        }
      }
      if (bestCount === 0) return;
      const row = Math.floor(best / n);
      const col = best % n;
      const b = boxOf(row, col);
      for (let mask = bestMask; mask;) {
        const bit = mask & -mask;
        mask ^= bit;
        cells[best] = 31 - Math.clz32(bit);
        rowM[row] |= bit;
        colM[col] |= bit;
        boxM[b] |= bit;
        solve(remaining - 1);
        cells[best] = 0;
        rowM[row] ^= bit;
        colM[col] ^= bit;
        boxM[b] ^= bit;
        if (count >= limit) return;
      }
    })(empty.length);
    return count;
  }

  function makePuzzle(n, level, r) {
    const solution = generateFull(n, r);
    const grid = solution.slice();
    let givens = n * n;
    for (const i of r.shuffle(range(n * n))) {
      if (givens <= GIVENS[n][level]) break;
      const keep = grid[i];
      grid[i] = 0;
      if (countSolutions(n, grid) === 1) givens -= 1;
      else grid[i] = keep;
    }
    return { n, solution, fixed: grid.map((v) => v !== 0) };
  }

  /** Linhas, colunas e blocos (listas de casas). */
  const unitCache = {};
  function units(n) {
    if (!unitCache[n]) {
      const [br, bc] = BOX[n];
      const list = [];
      for (let k = 0; k < n; k++) {
        list.push(range(n).map((c) => k * n + c));
        list.push(range(n).map((r) => r * n + k));
      }
      for (let b = 0; b < n; b++) {
        const top = Math.floor(b / (n / bc)) * br;
        const left = (b % (n / bc)) * bc;
        const cells = [];
        for (let r = 0; r < br; r++) for (let c = 0; c < bc; c++) cells.push((top + r) * n + left + c);
        list.push(cells);
      }
      unitCache[n] = list;
    }
    return unitCache[n];
  }

  const peerCache = {};
  function peers(puzzle, i) {
    const { n } = puzzle;
    if (!peerCache[n]) {
      peerCache[n] = range(n * n).map((cell) => [...new Set(units(n).filter((u) => u.includes(cell)).flat())].filter((j) => j !== cell));
    }
    return peerCache[n][i];
  }

  /** Casas com número repetido na mesma linha, coluna ou bloco. */
  function conflicts(values, puzzle) {
    const bad = new Set();
    for (const unit of units(puzzle.n)) {
      const seen = new Map();
      for (const i of unit) {
        const v = values[i];
        if (v === null) continue;
        if (seen.has(v)) {
          bad.add(i);
          bad.add(seen.get(v));
        } else {
          seen.set(v, i);
        }
      }
    }
    return bad;
  }

  const engine = JM.numberGrid.create({
    ids: { board: '#sd-tabuleiro', keypad: '#sd-teclado', status: '#sd-status' },
    cols: (p) => p.n,
    max: (p) => p.n,
    isCell: () => true,
    label: (p, i) => `Linha ${Math.floor(i / p.n) + 1}, coluna ${(i % p.n) + 1}`,
    decorate(cell, p, i) {
      const [br, bc] = BOX[p.n];
      const row = Math.floor(i / p.n);
      const col = i % p.n;
      if ((col + 1) % bc === 0 && col < p.n - 1) cell.classList.add('box-right');
      if ((row + 1) % br === 0 && row < p.n - 1) cell.classList.add('box-bottom');
      // Blocos alternados ficam com o fundo lilás claro (como um tabuleiro de xadrez)
      if ((Math.floor(row / br) + Math.floor(col / bc)) % 2 === 0) cell.classList.add('box-tint');
    },
    peers,
    conflicts,
    countDigits: true,
    texts: {
      conflict: 'Há número repetido numa linha, coluna ou bloco (marcado em vermelho).',
      wrong: 'O sudoku está completo, mas há números repetidos.',
    },
  });

  JM.registerGame({
    id: 'sud',
    blurb: 'Preencha a grade sem repetir números em nenhuma linha, coluna ou bloco.',
    order: 5,
    slug: 'sudoku',
    param: 'sudoku',
    code: 'SD',
    name: 'Sudoku',
    color: 'var(--sud)',
    screen: 'jogo-sud',
    help: 'ajuda-sud',
    modesTitle: 'Tamanho',
    modesKind: 'seg',
    modes: [
      { id: '4x4', label: '4×4', token: '4X4' },
      { id: '6x6', label: '6×6', token: '6X6' },
      { id: '9x9', label: '9×9', token: '9X9' },
    ],
    aliases: { 4: '4x4', 6: '6x6', 9: '9x9' },
    levels: true,
    levelHints: {
      facil: 'Muitos números já vêm prontos.',
      medio: 'Um meio-termo de números prontos.',
      dificil: 'Poucos números prontos: é preciso pensar mais. A resposta continua única.',
    },
    restartMessage: 'Tudo limpo! Os números fixos continuam no lugar.',
    tileArt: (mode) => `<span class="mode-grid mode-grid--sud" style="--n: ${SIZES[mode]}" aria-hidden="true"></span>`,
    winText: (c) => `Você completou o sudoku ${c.mode.replace('x', '×')} (${JM.LEVELS[c.difficulty].toLowerCase()}).`,

    init(config, host) {
      const n = SIZES[config.mode];
      $('#sd-regra', host.screen).textContent = `Cada linha, cada coluna e cada bloco destacado tem os números de 1 a ${n}, sem repetir.`;
      engine.init(host, config.restoring ? null : makePuzzle(n, config.difficulty, host.rng()));
    },
    getState: () => engine.getState(),
    restoreState: (saved) => engine.restoreState(saved),
    useHint: () => engine.useHint(),
    restart: () => engine.restart(),
    destroy: () => engine.destroy(),

    internals: { makePuzzle, countSolutions, conflicts, peers, GIVENS, engine },
  });
})(window.JM);
