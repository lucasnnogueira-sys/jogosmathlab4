/* =====================================================================
   js/games/kakuro.js — JOGO 6: KAKURO (cruzadinha de somas)
   ---------------------------------------------------------------------
   Casas escuras de pista, divididas na diagonal: o número de cima é a
   soma do trecho branco à direita; o de baixo, a soma do trecho abaixo.
   Use algarismos de 1 a 9 sem repetir dentro da mesma soma.
   Modos 5x5, 7x7 e 9x9; a dificuldade define quantas casas já vêm prontas.
   Geração: sorteia o desenho da grade, preenche com algarismos, calcula as
   somas e, com um resolvedor, revela casas até sobrar UMA única resposta.
   Painel auxiliar (opcional): combinações possíveis da soma selecionada.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, range, htmlEl } = JM.util;
  const SIZES = { '5x5': 5, '7x7': 7, '9x9': 9 };
  const MAX_RUN = { 5: 4, 7: 5, 9: 6 };                       // trecho mais longo
  const EXTRA_GIVENS = { facil: 0.25, medio: 0.1, dificil: 0 };

  // SETS[tamanho * 100 + soma] = conjuntos de algarismos diferentes com esse
  // tamanho e essa soma (máscara: bit d = algarismo d). Ex.: SETS[203] = {1,2}.
  const SETS = (() => {
    const table = {};
    for (let subset = 1; subset < 512; subset++) {
      let size = 0;
      let sum = 0;
      for (let d = 1; d <= 9; d++) {
        if (subset & (1 << (d - 1))) {
          size += 1;
          sum += d;
        }
      }
      (table[size * 100 + sum] = table[size * 100 + sum] || []).push(subset << 1);
    }
    return table;
  })();

  const bitCount = (m) => {
    let k = 0;
    for (let x = m; x; x &= x - 1) k += 1;
    return k;
  };
  const digitsOf = (mask) => range(9).map((k) => k + 1).filter((d) => mask & (1 << d));

  /** Trechos de casas brancas numa direção ([0,1] = para a direita, [1,0] = para baixo). */
  function runsOf(white, N, [dr]) {
    const runs = [];
    for (let a = 0; a < N; a++) {
      let current = [];
      for (let b = 0; b <= N; b++) {
        const row = dr ? b : a;
        const col = dr ? a : b;
        if (b < N && white[row * N + col]) {
          current.push(row * N + col);
        } else {
          if (current.length) runs.push(current);
          current = [];
        }
      }
    }
    return runs;
  }

  function connected(white, N) {
    const start = white.indexOf(true);
    if (start < 0) return false;
    const seen = new Set([start]);
    const queue = [start];
    while (queue.length) {
      const i = queue.pop();
      const row = Math.floor(i / N);
      const col = i % N;
      for (const [r2, c2] of [[row - 1, col], [row + 1, col], [row, col - 1], [row, col + 1]]) {
        const j = r2 * N + c2;
        if (r2 >= 0 && r2 < N && c2 >= 0 && c2 < N && white[j] && !seen.has(j)) {
          seen.add(j);
          queue.push(j);
        }
      }
    }
    return seen.size === white.filter(Boolean).length;
  }

  /** Desenho da grade: primeira linha e primeira coluna sempre escuras (pistas). */
  function makeLayout(size, r) {
    const N = size + 1;
    for (let attempt = 0; attempt < 400; attempt++) {
      const white = Array(N * N).fill(false);
      for (let row = 1; row < N; row++) {
        for (let col = 1; col < N; col++) white[row * N + col] = !r.chance(size === 5 ? 0.16 : 0.22);
      }
      let changed = true;     // sem trecho de 1 casa nem trecho longo demais
      while (changed) {
        changed = false;
        for (const dir of [[0, 1], [1, 0]]) {
          for (const run of runsOf(white, N, dir)) {
            if (run.length === 1) {
              white[run[0]] = false;
              changed = true;
            } else if (run.length > MAX_RUN[size]) {
              white[run[1 + Math.floor(r.rnd() * (run.length - 2))]] = false;
              changed = true;
            }
          }
        }
      }
      if (white.filter(Boolean).length >= size * size * 0.55 && connected(white, N)) return white;
    }
    return null;
  }

  function buildRuns(white, N) {
    const runs = [];
    const runOf = { across: Array(N * N).fill(-1), down: Array(N * N).fill(-1) };
    for (const [dir, step] of [['across', [0, 1]], ['down', [1, 0]]]) {
      for (const cells of runsOf(white, N, step)) {
        const clue = cells[0] - (step[0] * N + step[1]);   // casa escura logo antes do trecho
        runs.push({ dir, cells, clue, sum: 0 });
        cells.forEach((i) => { runOf[dir][i] = runs.length - 1; });
      }
    }
    return { runs, runOf };
  }

  function fillDigits(white, N, runs, runOf, r) {
    const order = range(N * N).filter((i) => white[i]);
    const values = Array(N * N).fill(0);
    const used = runs.map(() => 0);
    let steps = 0;
    function place(k) {
      if (k === order.length) return true;
      if (++steps > 6000) return false;        // desenho difícil de preencher: tenta outro
      const i = order[k];
      const a = runOf.across[i];
      const d = runOf.down[i];
      for (const digit of r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
        const bit = 1 << digit;
        if ((used[a] | used[d]) & bit) continue;
        values[i] = digit;
        used[a] |= bit;
        used[d] |= bit;
        if (place(k + 1)) return true;
        values[i] = 0;
        used[a] ^= bit;
        used[d] ^= bit;
      }
      return false;
    }
    return place(0) ? values : null;
  }

  // Contas prontas de um trecho (tamanho e soma) para cada conjunto de algarismos já
  // colocados (máscara): quais ainda cabem e se a soma ainda pode fechar. O resolvedor
  // refazia estas contas milhões de vezes, e o 9x9 travava o celular por segundos.
  const BITS = Uint8Array.from({ length: 1024 }, (_, m) => bitCount(m));
  const runTables = {};
  function tableFor(size, sum) {
    const key = size * 100 + sum;
    if (runTables[key]) return runTables[key];
    const sets = SETS[key] || [];
    const candidates = new Uint16Array(1024);   // algarismos de algum conjunto possível que contenha os já colocados
    const feasible = new Uint8Array(1024);      // 1 = os que faltam, do menor ao maior, ainda alcançam a soma
    for (let used = 0; used < 1024; used += 2) {
      const left = size - BITS[used];
      if (left < 0) continue;
      let mask = 0;
      for (let k = 0; k < sets.length; k++) if ((sets[k] & used) === used) mask |= sets[k];
      candidates[used] = mask & ~used;
      let need = sum;
      let low = 0;
      let high = 0;
      for (let d = 1, k = 0; d <= 9; d++) {
        if (used & (1 << d)) need -= d;
        else if (k < left) { low += d; k += 1; }
      }
      for (let d = 9, k = 0; d >= 1 && k < left; d--) if (!(used & (1 << d))) { high += d; k += 1; }
      if (need >= low && need <= high) feasible[used] = 1;
    }
    return (runTables[key] = { candidates, feasible });
  }

  /** Resolvedor: devolve até "limit" soluções (ou avisa se demorou demais).
      A ordem da busca e o limite de passos decidem quais casas vêm reveladas:
      mudar qualquer um dos dois troca o desafio de quem usa o mesmo código. */
  function solve(N, white, runs, runOf, givens, limit = 2) {
    const cells = Uint8Array.from(range(N * N).filter((i) => white[i]));
    const across = Uint8Array.from(cells, (i) => runOf.across[i]);
    const down = Uint8Array.from(cells, (i) => runOf.down[i]);
    const tables = runs.map((run) => tableFor(run.cells.length, run.sum));
    const fits = tables.map((t) => t.candidates);
    const closes = tables.map((t) => t.feasible);
    const used = new Uint16Array(runs.length);      // algarismos já colocados em cada trecho
    const values = new Uint8Array(cells.length);    // na ordem de "cells"; 0 = vazia
    const solutions = [];
    let nodes = 0;
    let aborted = false;
    for (const [i, digit] of givens) {
      const k = cells.indexOf(i);
      const bit = 1 << digit;
      if ((used[across[k]] | used[down[k]]) & bit) return { solutions, aborted };
      used[across[k]] |= bit;
      used[down[k]] |= bit;
      values[k] = digit;
    }
    if (!runs.every((_, ri) => closes[ri][used[ri]])) return { solutions, aborted };
    (function search() {
      if (++nodes > 150000) {
        aborted = true;
        return;
      }
      let best = -1;
      let bestMask = 0;
      let bestCount = 10;
      for (let k = 0; k < cells.length; k++) {
        if (values[k]) continue;
        const a = across[k];
        const d = down[k];
        const mask = fits[a][used[a]] & fits[d][used[d]];
        const count = BITS[mask];
        if (count < bestCount) {
          best = k;
          bestMask = mask;
          bestCount = count;
          if (count <= 1) break;
        }
      }
      if (best === -1) {
        const solution = Array(N * N).fill(0);
        cells.forEach((i, k) => { solution[i] = values[k]; });
        solutions.push(solution);
        return;
      }
      const a = across[best];
      const d = down[best];
      for (let mask = bestMask; mask;) {
        const bit = mask & -mask;
        mask ^= bit;
        used[a] ^= bit;
        used[d] ^= bit;
        values[best] = 31 - Math.clz32(bit);
        if (closes[a][used[a]] && closes[d][used[d]]) search();
        used[a] ^= bit;
        used[d] ^= bit;
        values[best] = 0;
        if (solutions.length >= limit || aborted) return;
      }
    })();
    return { solutions, aborted };
  }

  function makePuzzle(size, level, r) {
    const N = size + 1;
    for (let attempt = 0; attempt < 40; attempt++) {
      const white = makeLayout(size, r);
      if (!white) continue;
      const { runs, runOf } = buildRuns(white, N);
      const solution = fillDigits(white, N, runs, runOf, r);
      if (!solution) continue;
      runs.forEach((run) => { run.sum = run.cells.reduce((s, i) => s + solution[i], 0); });
      const order = range(N * N).filter((i) => white[i]);
      const givens = new Map();
      let unique = false;
      for (let guard = 0; guard < order.length; guard++) {
        const { solutions, aborted } = solve(N, white, runs, runOf, givens);
        if (!aborted && solutions.length === 1) {
          unique = true;
          break;
        }
        const differ = !aborted && solutions.length === 2
          ? order.filter((i) => solutions[0][i] !== solutions[1][i] && !givens.has(i))
          : order.filter((i) => !givens.has(i));
        if (!differ.length) break;
        const i = r.pick(differ);
        givens.set(i, solution[i]);              // revela uma casa da resposta certa
      }
      if (!unique) continue;
      const free = r.shuffle(order.filter((i) => !givens.has(i)));
      free.slice(0, Math.round(order.length * EXTRA_GIVENS[level])).forEach((i) => givens.set(i, solution[i]));
      return {
        size, N, white,
        runs: runs.map(({ dir, cells, clue, sum }) => ({ dir, cells, clue, sum })),
        solution: range(N * N).map((i) => (white[i] ? solution[i] : 0)),
        fixed: range(N * N).map((i) => !white[i] || givens.has(i)),
      };
    }
    throw new Error('Não foi possível montar o kakuro.');
  }

  /** Repetidos num trecho e trechos completos com a soma errada. */
  function conflicts(values, puzzle) {
    const bad = new Set();
    for (const run of puzzle.runs) {
      const seen = new Map();
      let complete = true;
      let total = 0;
      for (const i of run.cells) {
        const v = values[i];
        if (v === null) {
          complete = false;
          continue;
        }
        total += v;
        if (seen.has(v)) {
          bad.add(i);
          bad.add(seen.get(v));
        } else {
          seen.set(v, i);
        }
      }
      if (complete && total !== run.sum) run.cells.forEach((i) => { if (!puzzle.fixed[i]) bad.add(i); });
    }
    return bad;
  }

  const runsWith = (puzzle, i) => puzzle.runs.filter((run) => run.cells.includes(i));
  let ctrl = null;      // ouvintes do painel de combinações (removidos no destroy)

  /* ---------- Painel "Combinações" ---------- */
  function paintCombos(engine) {
    const screen = engine.screen;
    const box = $('#kk-combos', screen);
    const on = $('#kk-combos-ligado', screen).checked;
    box.hidden = !on;
    if (!on) return;
    const st = engine.state;
    const i = st.selected;
    box.replaceChildren();
    if (i === null) {
      box.appendChild(htmlEl('p', 'combo-empty', 'Toque numa casa branca para ver as combinações possíveis das somas dela.'));
      return;
    }
    runsWith(st.puzzle, i).sort((a, b) => (a.dir === b.dir ? 0 : a.dir === 'across' ? -1 : 1)).forEach((run) => {
      const placed = run.cells.map((j) => st.values[j]).filter((v) => v !== null);
      const placedMask = placed.reduce((m, d) => m | (1 << d), 0);
      const group = htmlEl('div', 'combo-group');
      const where = run.dir === 'across' ? '→ Na linha' : '↓ Na coluna';
      group.appendChild(htmlEl('p', 'combo-title', `${where}: ${run.cells.length} casas somam ${run.sum}`));
      const list = htmlEl('ul', 'combo-list');
      (SETS[run.cells.length * 100 + run.sum] || []).forEach((set) => {
        const fits = (set & placedMask) === placedMask && placed.length === new Set(placed).size;
        const item = htmlEl('li', fits ? 'combo' : 'combo is-off', digitsOf(set).join(' + '));
        if (!fits) item.setAttribute('aria-label', `${digitsOf(set).join(' + ')} (não serve mais)`);
        list.appendChild(item);
      });
      group.appendChild(list);
      box.appendChild(group);
    });
  }

  const engine = JM.numberGrid.create({
    ids: { board: '#kk-tabuleiro', keypad: '#kk-teclado', status: '#kk-status' },
    cols: (p) => p.N,
    max: () => 9,
    isCell: (p, i) => p.white[i],
    label: (p, i) => `Linha ${Math.floor(i / p.N)}, coluna ${i % p.N}`,
    blockEl(p, i) {
      const block = htmlEl('div', 'kak-block');
      const clues = p.runs.filter((run) => run.clue === i);
      if (clues.length) {
        block.classList.add('has-clue');
        const parts = [];
        const down = clues.find((c) => c.dir === 'down');
        const across = clues.find((c) => c.dir === 'across');
        if (down) {
          block.appendChild(htmlEl('span', 'kak-down', String(down.sum)));
          parts.push(`soma ${down.sum} para baixo`);
        }
        if (across) {
          block.appendChild(htmlEl('span', 'kak-across', String(across.sum)));
          parts.push(`soma ${across.sum} para a direita`);
        }
        block.setAttribute('role', 'img');
        block.setAttribute('aria-label', `Pista: ${parts.join(' e ')}`);
      }
      return block;
    },
    peers: (p, i) => [...new Set(runsWith(p, i).flatMap((run) => run.cells))].filter((j) => j !== i),
    conflicts,
    texts: {
      conflict: 'Há um algarismo repetido ou uma soma que não bate (marcado em vermelho).',
      wrong: 'O kakuro está completo, mas algum trecho tem soma errada ou algarismo repetido.',
    },
    onPaint: paintCombos,
  });

  JM.registerGame({
    id: 'kak',
    blurb: 'Uma cruzadinha de somas: cada trecho soma o número da pista, sem repetir algarismos.',
    order: 6,
    slug: 'kakuro',
    param: 'kakuro',
    code: 'KK',
    name: 'Kakuro',
    color: 'var(--kak)',
    screen: 'jogo-kak',
    help: 'ajuda-kak',
    modesTitle: 'Tamanho',
    modesKind: 'seg',
    modes: [
      { id: '5x5', label: '5×5', token: '5X5' },
      { id: '7x7', label: '7×7', token: '7X7' },
      { id: '9x9', label: '9×9', token: '9X9' },
    ],
    aliases: { 5: '5x5', 7: '7x7', 9: '9x9' },
    levels: true,
    levelHints: {
      facil: 'Algumas casas já vêm preenchidas, além das somas.',
      medio: 'Poucas casas já vêm preenchidas.',
      dificil: 'Só as somas e o mínimo de casas para ter uma única resposta.',
    },
    restartMessage: 'Tudo limpo! Os números fixos continuam no lugar.',
    tileArt: (mode) => `<span class="mode-grid mode-grid--kak" style="--n: ${SIZES[mode]}" aria-hidden="true"></span>`,
    winText: (c) => `Você completou o kakuro ${c.mode.replace('x', '×')} (${JM.LEVELS[c.difficulty].toLowerCase()}).`,

    init(config, host) {
      ctrl = new AbortController();
      const toggle = $('#kk-combos-ligado', host.screen);
      toggle.checked = JM.store.get('combinacoes', true) !== false;
      toggle.addEventListener('change', () => {
        JM.store.set('combinacoes', toggle.checked);
        paintCombos(engine);
      }, { signal: ctrl.signal });
      engine.init(host, config.restoring ? null : makePuzzle(SIZES[config.mode], config.difficulty, host.rng()));
    },
    getState: () => engine.getState(),
    restoreState: (saved) => engine.restoreState(saved),
    useHint: () => engine.useHint(),
    restart: () => engine.restart(),
    destroy() {
      ctrl?.abort();
      engine.destroy();
    },

    internals: { makePuzzle, solve, buildRuns, conflicts, SETS, engine },
  });
})(window.JM);
