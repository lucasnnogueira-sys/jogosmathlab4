/* =====================================================================
   js/games/domino.js — JOGO 4: DOMINÓ DE FRAÇÕES
   ---------------------------------------------------------------------
   Uma fila encadeada vai do "Início" ao "Fim" (peças fixas nas pontas). O lado direito de cada
   dominó encosta no lado esquerdo do próximo, e as duas pontas precisam
   valer o MESMO, escritas de formas diferentes: 1/2 encosta em 2/4, 3/6,
   0,5, 50% ou numa figura com metade pintada.
   Modos: Equivalentes, Decimais, Porcentagens e Figuras.
   Sempre 8 peças. A dificuldade muda só os números: denominadores e
   frações "disfarçadas" cada vez mais difíceis.
   A fila, o arrastar, o virar e as dicas ficam em domino-chain.js;
   aqui ficam só os valores e o desenho de cada ponta.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, range, htmlEl, svgEl, decimal } = JM.util;

  const MODES = {
    equivalentes: { name: 'Equivalentes' },
    decimais: { name: 'Decimais' },
    porcentagens: { name: 'Porcentagens' },
    figuras: { name: 'Figuras' },
  };
  const PIECES = 8; // fixo: Início + 8 encaixes + Fim = 10 casas (mais que isso cansa)
  const COUNTS = { facil: PIECES, medio: PIECES, dificil: PIECES };
  const LOWER = { medio: 'facil', dificil: 'medio' };

  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const sameValue = (x, y) => x.n * y.d === y.n * x.d;

  /** Frações próprias simplificadas com os denominadores pedidos. */
  const proper = (dens) => dens.flatMap((d) => range(d - 1).map((k) => k + 1).filter((n) => gcd(n, d) === 1).map((n) => ({ n, d })));
  const parse = (text) => text.split(' ').map((f) => {
    const [n, d] = f.split('/').map(Number);
    return { n, d };
  });

  // Valores de cada modo e nível (cada nível precisa de pelo menos peças + 1 valores).
  const TENTHS = '1/2 1/4 3/4 1/5 2/5 3/5 4/5 1/10 3/10 7/10 9/10';
  const POOLS = {
    equivalentes: {
      facil: proper([2, 3, 4, 5, 6]),
      medio: proper([2, 3, 4, 5, 6, 8, 10]),
      dificil: proper([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
    },
    decimais: {
      facil: parse(TENTHS),
      medio: parse(`${TENTHS} 1/8 3/8 5/8 7/8 1/20 3/20 7/20`),
      dificil: parse(`${TENTHS} 1/8 3/8 5/8 7/8 1/20 3/20 7/20 9/20 11/20 13/20 17/20 19/20 1/25 2/25 3/25 3/2 5/4 7/4 6/5`),
    },
    porcentagens: {
      facil: parse(TENTHS),
      medio: parse(`${TENTHS} 1/20 3/20 7/20 9/20 11/20 13/20`),
      dificil: parse(`${TENTHS} 1/20 3/20 7/20 9/20 11/20 13/20 17/20 19/20 1/25 2/25 3/25 4/25 1/8 3/8 5/8 7/8 3/2 5/4`),
    },
    figuras: {
      facil: proper([2, 3, 4, 5, 6, 8]),
      medio: proper([2, 3, 4, 5, 6, 8, 10]),
      dificil: proper([2, 3, 4, 5, 6, 7, 8, 9, 10, 12]),
    },
  };
  // Quanto a fração pode vir "disfarçada" (multiplicada por k) em cada nível.
  const SCALE = { facil: { ks: [1, 2, 3], max: 18 }, medio: { ks: [1, 2, 3, 4], max: 40 }, dificil: { ks: [1, 2, 3, 4, 5, 6], max: 60 } };

  const scaled = (v, k) => ({ kind: 'frac', n: v.n * k, d: v.d * k });

  /** As duas formas diferentes de escrever o valor v. */
  function twoForms(mode, level, v, r) {
    const { ks, max } = SCALE[level];
    if (mode === 'equivalentes') {
      const pair = r.shuffle(ks.filter((k) => v.d * k <= max)).slice(0, 2);
      return [scaled(v, pair[0]), scaled(v, pair[1])];
    }
    const extra = ks.filter((k) => k > 1 && v.d * k <= Math.min(max, 30));
    const k = extra.length && r.chance(level === 'facil' ? 0.25 : 0.4) ? r.pick(extra) : 1;
    if (mode === 'decimais') return [scaled(v, k), { kind: 'dec', n: v.n, d: v.d }];
    if (mode === 'porcentagens') return [scaled(v, k), { kind: 'pct', n: v.n, d: v.d }];
    return [scaled(v, 1), { kind: 'fig', n: v.n, d: v.d }];
  }

  function createPuzzle(mode, level, r) {
    const count = COUNTS[level];
    // No Médio e no Difícil, pelo menos 6 dos 10 valores são os que só aparecem naquele nível,
    // para a diferença de dificuldade aparecer mesmo com só 9 peças.
    const pool = POOLS[mode][level];
    const lower = LOWER[level] ? POOLS[mode][LOWER[level]] : [];
    const fresh = r.shuffle(pool.filter((v) => !lower.some((w) => sameValue(v, w))));
    const take = Math.min(fresh.length, LOWER[level] ? 6 : 0);
    const chosen = fresh.slice(0, take);
    const rest = r.shuffle(pool.filter((v) => !chosen.includes(v)));
    const values = r.shuffle(chosen.concat(rest.slice(0, count + 1 - take)));
    const forms = values.map((v) => {
      const pair = twoForms(mode, level, v, r);
      return r.chance() ? pair : [pair[1], pair[0]];
    });
    return {
      start: forms[0][0],
      end: forms[count][1],
      pieces: range(count).map((i) => ({ halves: [forms[i][1], forms[i + 1][0]] })),
    };
  }

  /** Texto lido em voz alta de uma metade (leitores de tela). */
  function repText(rep) {
    if (rep.kind === 'frac') return `${rep.n}/${rep.d}`;
    if (rep.kind === 'dec') return decimal(rep.n / rep.d);
    if (rep.kind === 'pct') return `${decimal((rep.n * 100) / rep.d)}%`;
    return `figura com ${rep.n} de ${rep.d} partes pintadas`;
  }

  /** Desenha uma metade: fração em pé, decimal, porcentagem ou pizza. */
  function repEl(rep) {
    if (rep.kind === 'frac') {
      const frac = htmlEl('span', 'frac');
      frac.append(htmlEl('span', '', String(rep.n)), htmlEl('span', 'frac-line'), htmlEl('span', '', String(rep.d)));
      return frac;
    }
    if (rep.kind === 'dec') return htmlEl('span', 'dec', decimal(rep.n / rep.d));
    if (rep.kind === 'pct') return htmlEl('span', 'pct', `${decimal((rep.n * 100) / rep.d)}%`);
    const radius = 24;
    const svg = svgEl('svg', { class: 'pie', viewBox: '-27 -27 54 54', 'aria-hidden': 'true' });
    svgEl('circle', { r: radius }, svg);
    const angle = (k) => -Math.PI / 2 + (2 * Math.PI * k) / rep.d;
    const point = (k) => [radius * Math.cos(angle(k)), radius * Math.sin(angle(k))];
    if (rep.n >= rep.d) {
      svgEl('circle', { class: 'pie-fill', r: radius }, svg);
    } else {
      const [x1, y1] = point(rep.n);
      const large = rep.n / rep.d > 0.5 ? 1 : 0;
      svgEl('path', { class: 'pie-fill', d: `M0 0V${-radius}A${radius} ${radius} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z` }, svg);
    }
    for (let k = 0; k < rep.d; k++) {
      const [x, y] = point(k);
      svgEl('path', { class: 'pie-line', d: `M0 0L${x.toFixed(2)} ${y.toFixed(2)}` }, svg);
    }
    svgEl('circle', { class: 'pie-rim', r: radius }, svg);
    return svg;
  }

  /* ---------- Partida (o motor da fila fica em domino-chain.js) ---------- */
  const chain = JM.dominoChain({
    ids: { track: 'dm-trilha', tray: 'dm-bandeja', trayArea: 'dm-bandeja-area', flip: 'dm-virar', giveBack: 'dm-devolver', status: 'dm-status', banner: 'dm-banner' },
    count: (c) => COUNTS[c.difficulty],
    create: (c, r) => createPuzzle(c.mode, c.difficulty, r),
    same: sameValue,
    endLabelBelow: true,   // peça fixa de Fim no último encaixe, com 'Fim' embaixo
    quietStatus: true,     // sem a linha de instrução em cima da trilha
    repEl,
    repText,
    messages: {
      ok: 'Todos os encontros têm o mesmo valor!',
      bad: 'Algum encontro está errado. Troque ou vire os dominós para corrigir.',
    },
  });

  /** "Aprenda a jogar!": Início ½ → [0,5 | ¾] → [75% | figura]. */
  function illustrate() {
    const root = $('#ajuda-dom-exemplo');
    if (!root || root.childElementCount) return;
    const half = { n: 1, d: 2 };
    const threeQuarters = { n: 3, d: 4 };
    const start = htmlEl('div', 'dom-end');
    start.appendChild(repEl({ kind: 'frac', ...half }));
    const domino = (a, b) => {
      const el = htmlEl('div', 'domino');
      [a, b].forEach((rep) => {
        const part = htmlEl('span', 'dom-half');
        part.appendChild(repEl(rep));
        el.appendChild(part);
      });
      return el;
    };
    root.append(start, domino({ kind: 'dec', ...half }, { kind: 'frac', ...threeQuarters }), domino({ kind: 'pct', ...threeQuarters }, { kind: 'fig', n: 1, d: 3 }));
  }

  const SAMPLES = {
    equivalentes: '½ = <sup>2</sup>⁄<sub>4</sub>',
    decimais: '½ = 0,5',
    porcentagens: '¼ = 25%',
    figuras: '¾ = <svg class="mini-pie" viewBox="-12 -12 24 24"><circle r="10.5"/><path d="M0 0V-10.5A10.5 10.5 0 1 1 -10.5 0Z"/></svg>',
  };

  JM.registerGame({
    id: 'dom',
    blurb: 'Encoste cada fração num valor igual: outra fração, decimal, porcentagem ou figura.',
    order: 4,
    slug: 'domino-de-fracoes',
    param: 'domino',
    code: 'DF',
    name: 'Dominó de frações',
    color: 'var(--dom)',
    screen: 'jogo-dom',
    help: 'ajuda-dom',
    modesTitle: 'Valor igual a',
    modesKind: 'grid',
    modes: [
      { id: 'equivalentes', label: 'Equivalentes', token: 'EQU' },
      { id: 'decimais', label: 'Decimais', token: 'DEC' },
      { id: 'porcentagens', label: 'Porcentagens', token: 'POR' },
      { id: 'figuras', label: 'Figuras', token: 'FIG' },
    ],
    levels: true,
    levelHints: {
      facil: '8 peças, com meios, terços, quartos, quintos e décimos.',
      medio: '8 peças, com oitavos, vigésimos e frações maiores.',
      dificil: '8 peças, com os denominadores mais difíceis.',
    },
    restartMessage: 'Todos os dominós voltaram para a bandeja.',
    tileArt: (mode) => `<span class="mode-sample" aria-hidden="true">${SAMPLES[mode]}</span>`,
    describe: (c) => `Dominó de frações: ${MODES[c.mode].name.toLowerCase()}, ${COUNTS[c.difficulty]} peças (${JM.LEVELS[c.difficulty].toLowerCase()})`,
    winText: (c) => `Você montou o dominó de ${MODES[c.mode].name.toLowerCase()} com ${COUNTS[c.difficulty]} peças.`,

    init: chain.init,
    getState: chain.getState,
    restoreState: chain.restoreState,
    useHint: chain.useHint,
    restart: chain.restart,
    destroy: chain.destroy,
    illustrate,

    internals: { createPuzzle, sameValue, POOLS, COUNTS, evaluate: chain.evaluate, render: chain.render, get state() { return chain.state; } },
  });
})(window.JM);
