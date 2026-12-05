/* =====================================================================
   js/games/domino.js — JOGO 4: DOMINÓ DE FRAÇÕES
   ---------------------------------------------------------------------
   Uma fila encadeada vai do "Início" ao "Fim". O lado direito de cada
   dominó encosta no lado esquerdo do próximo, e as duas pontas precisam
   valer o MESMO, escritas de formas diferentes: 1/2 encosta em 2/4, 3/6,
   0,5, 50% ou numa figura com metade pintada.
   Modos: Equivalentes, Decimais, Porcentagens e Figuras.
   Dificuldade: 10, 16 ou 24 peças, e denominadores cada vez mais difíceis.
   Montagem (valores v0..vN, todos diferentes, então só há uma fila certa):
     Início = v0 (forma A) | dominó i = [v_i (forma B) | v_i+1 (forma A)] | Fim = vN (forma B)
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, $$, range, htmlEl, svgEl, decimal, toast, scrollNear } = JM.util;
  const kit = JM.kit;

  const MODES = {
    equivalentes: { name: 'Equivalentes' },
    decimais: { name: 'Decimais' },
    porcentagens: { name: 'Porcentagens' },
    figuras: { name: 'Figuras' },
  };
  const COUNTS = { facil: 10, medio: 16, dificil: 24 };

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
    const values = r.shuffle(POOLS[mode][level].slice()).slice(0, count + 1);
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

  /* ---------- Partida ---------- */
  let host = null;
  let ctrl = null;
  let ui = null;
  let state = null;
  let dragger = null;
  let slotEls = [];
  let lastTap = { piece: null, time: 0 };
  let setStatus = () => {};
  let bannerCtl = null;

  const shown = (piece) => {
    const [a, b] = state.puzzle.pieces[piece].halves;
    return state.flip[piece] ? [b, a] : [a, b];
  };
  const isPieceCorrect = (piece) => state.place[piece] === piece && !state.flip[piece];

  /** null = há espaços vazios; 'ok' = tudo certo; 'bad' = algum encontro errado. */
  function evaluate() {
    if (state.slotOf.some((p) => p === null)) return null;
    let left = state.puzzle.start;
    for (let slot = 0; slot < state.count; slot++) {
      const [a, b] = shown(state.slotOf[slot]);
      if (!sameValue(left, a)) return 'bad';
      left = b;
    }
    return sameValue(left, state.puzzle.end) ? 'ok' : 'bad';
  }

  function init(config, h) {
    host = h;
    ctrl = new AbortController();
    const screen = h.screen;
    ui = {
      screen,
      track: $('#dm-trilha', screen),
      tray: $('#dm-bandeja', screen),
      trayArea: $('#dm-bandeja-area', screen),
      flip: $('#dm-virar', screen),
      giveBack: $('#dm-devolver', screen),
    };
    setStatus = kit.statusLine($('#dm-status', screen));
    bannerCtl = kit.banner($('#dm-banner', screen));
    const count = COUNTS[config.difficulty];
    state = { mode: config.mode, level: config.difficulty, count, puzzle: null, place: [], slotOf: [], flip: [], initialFlip: [], trayOrder: [], selected: null, hintPiece: null, solved: false };
    ui.track.dataset.count = count;
    bind();
    if (!config.restoring) {
      const r = h.rng();
      state.puzzle = createPuzzle(state.mode, state.level, r);
      state.trayOrder = r.shuffle(range(count));
      state.initialFlip = range(count).map(() => r.chance());
      clearProgress();
    }
  }

  function clearProgress() {
    dragger?.cancel();
    state.place = Array(state.count).fill(null);
    state.slotOf = Array(state.count).fill(null);
    state.flip = state.initialFlip.slice();
    state.selected = null;
    state.hintPiece = null;
    state.solved = false;
    bannerCtl.show(false);
    ui.trayArea.hidden = false;
    render();
  }

  function getState() {
    const { puzzle, trayOrder, initialFlip, place, flip, hintPiece } = state;
    return { puzzle, trayOrder, initialFlip, place, flip, hintPiece };
  }

  function restoreState(saved) {
    Object.assign(state, {
      puzzle: saved.puzzle, trayOrder: saved.trayOrder, initialFlip: saved.initialFlip,
      place: saved.place, flip: saved.flip, hintPiece: saved.hintPiece ?? null, selected: null, solved: false,
      count: saved.puzzle.pieces.length,
    });
    state.slotOf = Array(state.count).fill(null);
    state.place.forEach((slot, piece) => { if (slot !== null) state.slotOf[slot] = piece; });
    bannerCtl.show(false);
    ui.trayArea.hidden = false;
    render();
  }

  /* ---------- Desenho ---------- */
  function dominoEl(piece) {
    const button = htmlEl('button', 'domino');
    button.type = 'button';
    button.dataset.piece = piece;
    const halves = shown(piece);
    halves.forEach((rep) => {
      const half = htmlEl('span', 'dom-half');
      half.appendChild(repEl(rep));
      button.appendChild(half);
    });
    button.setAttribute('aria-label', `Dominó: ${repText(halves[0])} e ${repText(halves[1])}`);
    button.setAttribute('aria-pressed', String(state.selected === piece));
    if (state.selected === piece) button.classList.add('is-selected');
    if (state.hintPiece === piece) button.classList.add('is-hint');
    if (state.solved) button.tabIndex = -1;
    return button;
  }

  function endEl(caption, rep, label) {
    const item = htmlEl('li', 'dom-item');
    item.appendChild(htmlEl('span', 'dom-caption', caption));
    const tile = htmlEl('div', 'dom-end');
    tile.setAttribute('role', 'img');
    tile.setAttribute('aria-label', `${label}: ${repText(rep)}`);
    tile.appendChild(repEl(rep));
    item.appendChild(tile);
    return item;
  }

  function render() {
    const result = evaluate();
    const justSolved = result === 'ok' && !state.solved;
    if (justSolved) {
      state.solved = true;
      state.selected = null;
      state.hintPiece = null;
    }
    const focused = document.activeElement?.closest?.('#dm-trilha [data-piece], #dm-bandeja [data-piece], #dm-trilha [data-slot]');
    const focusKey = focused ? (focused.dataset.piece !== undefined ? `p${focused.dataset.piece}` : `s${focused.dataset.slot}`) : null;

    ui.track.replaceChildren(endEl('Início', state.puzzle.start, 'Início da fila'));
    slotEls = [];
    for (let slot = 0; slot < state.count; slot++) {
      const item = htmlEl('li', 'dom-item');
      item.appendChild(htmlEl('span', 'dom-caption', String(slot + 1)));
      const box = htmlEl('div', 'dom-slot');
      box.dataset.slot = slot;
      const piece = state.slotOf[slot];
      box.setAttribute('role', 'button');
      box.setAttribute('aria-label', `Espaço ${slot + 1}${piece === null ? ', vazio' : ''}`);
      box.tabIndex = piece === null && !state.solved ? 0 : -1;
      if (state.hintPiece !== null && state.hintPiece === slot) box.classList.add('is-hint');
      if (piece !== null) box.appendChild(dominoEl(piece));
      slotEls[slot] = box;
      item.appendChild(box);
      ui.track.appendChild(item);
    }
    ui.track.appendChild(endEl('Fim', state.puzzle.end, 'Fim da fila'));

    ui.tray.replaceChildren();
    const inTray = state.trayOrder.filter((piece) => state.place[piece] === null);
    inTray.forEach((piece) => ui.tray.appendChild(dominoEl(piece)));
    ui.tray.classList.toggle('is-empty', inTray.length === 0);

    ui.track.classList.toggle('is-wrong', result === 'bad');
    ui.track.classList.toggle('is-solved', result === 'ok');
    if (result === 'ok') setStatus('Todos os encontros têm o mesmo valor!', 'ok');
    else if (result === 'bad') setStatus('Algum encontro está errado. Troque ou vire os dominós para corrigir.', 'bad');
    else if (state.selected === null) setStatus('Arraste um dominó até um espaço ou toque nele e depois no espaço.');
    else setStatus('Toque num espaço vazio para colocar o dominó. Dois toques nele fazem virar.');
    const active = state.selected !== null && !state.solved;
    ui.flip.disabled = !active;
    ui.giveBack.disabled = !(active && state.place[state.selected] !== null);

    if (focusKey && !state.solved) {
      const sel = focusKey[0] === 'p' ? `[data-piece="${focusKey.slice(1)}"]` : `[data-slot="${focusKey.slice(1)}"]`;
      ui.screen.querySelector(sel)?.focus({ preventScroll: true });
    }
    if (justSolved) {
      bannerCtl.show(true);
      ui.trayArea.hidden = true;
      host.solved({ extraLabel: 'Peças', extraValue: state.count });
    }
  }

  /* ---------- Ações ---------- */
  function select(piece) {
    state.selected = piece;
    render();
  }

  function afterChange(flipped) {
    if (state.hintPiece !== null && isPieceCorrect(state.hintPiece)) {
      state.hintPiece = null;
      toast('Isso! O dominó está no lugar certo.', 2200);
    }
    render();
    host.changed();
    if (flipped !== null) {
      $$(`[data-piece="${flipped}"]`, ui.screen).forEach((el) => kit.animate(el,
        [{ transform: 'rotate(180deg) scale(.9)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' }));
    }
  }

  /** Coloca o dominó no espaço; se houver outro lá, os dois trocam de lugar. */
  function moveToSlot(piece, slot) {
    if (state.solved) return;
    const from = state.place[piece];
    if (from === slot) {
      render();
      return;
    }
    const occupant = state.slotOf[slot];
    if (from !== null) state.slotOf[from] = null;
    if (occupant !== null) {
      if (from !== null) {
        state.slotOf[from] = occupant;
        state.place[occupant] = from;
      } else {
        state.place[occupant] = null;
      }
    }
    state.slotOf[slot] = piece;
    state.place[piece] = slot;
    state.selected = piece;
    const result = evaluate();
    if (result !== 'ok') host.sound(result === 'bad' ? 'error' : 'place');
    afterChange(null);
  }

  function moveToTray(piece) {
    if (state.solved || piece === null || state.place[piece] === null) return;
    state.slotOf[state.place[piece]] = null;
    state.place[piece] = null;
    afterChange(null);
  }

  /** Vira o dominó: os dois lados trocam de posição. */
  function flip(piece) {
    if (piece === null || state.solved) return;
    state.flip[piece] = !state.flip[piece];
    state.selected = piece;
    afterChange(piece);
  }

  /** Dica "Onde vai a peça?": uma peça da mão e o espaço da fila onde ela encaixa piscam juntos. */
  function useHint() {
    if (state.solved) return false;
    const wrong = range(state.count).filter((p) => !isPieceCorrect(p));
    if (!wrong.length) return false;
    const easy = wrong.filter((p) => state.slotOf[p] === null || state.slotOf[p] === p);
    const piece = JM.rng.any.pick(easy.length ? easy : wrong);
    state.hintPiece = piece;
    state.selected = piece;
    render();
    if (state.place[piece] === piece) toast('Este dominó já está no espaço certo: é só virar.');
    else if (state.slotOf[piece] !== null) toast('O dominó que pisca vai no espaço que pisca. Toque no espaço (ou arraste até lá) e eles trocam de lugar.');
    else toast('O dominó que pisca vai no espaço que pisca.');
    scrollNear(ui.tray.querySelector(`[data-piece="${piece}"]`));
    return true;
  }

  function handleTap(piece) {
    if (state.hintPiece !== null && state.selected === state.hintPiece && piece !== state.hintPiece && state.place[piece] === state.hintPiece) {
      moveToSlot(state.hintPiece, state.hintPiece);
      return;
    }
    const now = performance.now();
    if (lastTap.piece === piece && now - lastTap.time < 400) {
      lastTap = { piece: null, time: 0 };
      flip(piece);
      return;
    }
    lastTap = { piece, time: now };
    select(piece);
  }

  function bind() {
    const { signal } = ctrl;
    dragger = kit.createPointerDrag({
      signal,
      roots: [ui.track, ui.tray],
      selector: '.domino[data-piece]',
      enabled: () => !state.solved,
      onTap: handleTap,
      onRotate: flip,
      begin(d) {
        const rect = d.el.getBoundingClientRect();
        d.dx = d.x0 - rect.left;
        d.dy = d.y0 - rect.top;
        const ghost = d.el.cloneNode(true);
        ghost.classList.add('domino-ghost', 'is-selected');
        ghost.classList.remove('is-lifted', 'is-hint');
        ghost.removeAttribute('data-piece');
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;
        ui.screen.appendChild(ghost);
        d.ghost = ghost;
        state.selected = d.piece;
      },
      move(d) {
        d.ghost.style.transform = `translate(${(d.x - d.dx).toFixed(1)}px, ${(d.y - d.dy).toFixed(1)}px)`;
        const under = document.elementFromPoint(d.x, d.y);
        const slotEl = under?.closest?.('#dm-trilha [data-slot]');
        d.target = slotEl ? Number(slotEl.dataset.slot) : null;
        const rect = ui.trayArea.getBoundingClientRect();
        d.overTray = d.target === null && d.x >= rect.left && d.x <= rect.right && d.y >= rect.top && d.y <= rect.bottom;
        slotEls.forEach((el, i) => el.classList.toggle('is-drop', i === d.target));
        ui.trayArea.classList.toggle('is-drop', d.overTray && state.place[d.piece] !== null);
      },
      clear() {
        ui.trayArea.classList.remove('is-drop');
        slotEls.forEach((el) => el.classList.remove('is-drop'));
      },
      drop(d) {
        if (d.target !== null) moveToSlot(d.piece, d.target);
        else if (d.overTray) moveToTray(d.piece);
        else render();
      },
    });

    // Toque num espaço vazio coloca o dominó selecionado.
    ui.track.addEventListener('click', (event) => {
      if (dragger.suppressClick || state.solved) return;
      const pieceEl = event.target.closest('.domino[data-piece]');
      if (pieceEl) {
        if (event.detail === 0) select(Number(pieceEl.dataset.piece));   // teclado
        return;
      }
      const slotEl = event.target.closest('[data-slot]');
      if (slotEl && state.selected !== null && state.slotOf[Number(slotEl.dataset.slot)] === null) {
        moveToSlot(state.selected, Number(slotEl.dataset.slot));
      }
    }, { signal });

    ui.tray.addEventListener('click', (event) => {
      const pieceEl = event.target.closest('.domino[data-piece]');
      if (pieceEl && event.detail === 0) select(Number(pieceEl.dataset.piece));
    }, { signal });

    // Toque na área vazia da bandeja devolve o dominó selecionado da fila.
    ui.trayArea.addEventListener('click', (event) => {
      if (dragger.suppressClick || event.target.closest('.domino')) return;
      if (state.selected !== null && state.place[state.selected] !== null) moveToTray(state.selected);
    }, { signal });

    ui.track.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const slotEl = event.target.closest('[data-slot]');
      if (!slotEl || event.target.closest('.domino')) return;
      event.preventDefault();
      if (state.selected !== null) moveToSlot(state.selected, Number(slotEl.dataset.slot));
    }, { signal });

    document.addEventListener('keydown', (event) => {
      if (state.solved || JM.dialogs.anyOpen() || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === 'KeyR' && state.selected !== null) {
        event.preventDefault();
        flip(state.selected);
      } else if (event.key === 'Escape' && state.selected !== null) {
        select(null);
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && state.selected !== null && state.place[state.selected] !== null) {
        event.preventDefault();
        moveToTray(state.selected);
      }
    }, { signal });

    ui.flip.addEventListener('click', () => flip(state.selected), { signal });
    ui.giveBack.addEventListener('click', () => moveToTray(state.selected), { signal });
  }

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
    order: 4,
    slug: 'domino-de-fracoes',
    param: 'domino',
    code: 'DF',
    name: 'Dominó de frações',
    color: 'var(--dom)',
    screen: 'jogo-dom',
    help: 'ajuda-dom',
    modesTitle: 'Modos',
    modes: [
      { id: 'equivalentes', label: 'Equivalentes', token: 'EQU' },
      { id: 'decimais', label: 'Decimais', token: 'DEC' },
      { id: 'porcentagens', label: 'Porcentagens', token: 'POR' },
      { id: 'figuras', label: 'Figuras', token: 'FIG' },
    ],
    levels: true,
    levelHints: {
      facil: '10 peças, com meios, quartos, quintos e décimos.',
      medio: '16 peças e denominadores maiores.',
      dificil: '24 peças e os denominadores mais difíceis.',
    },
    tileClass: 'mode-tile--op',
    tileListClass: 'mode-list--ops',
    restartMessage: 'Todos os dominós voltaram para a bandeja.',
    tileArt: (mode) => `<span class="mode-sample" aria-hidden="true">${SAMPLES[mode]}</span>`,
    describe: (c) => `Dominó de frações: ${MODES[c.mode].name.toLowerCase()}, ${COUNTS[c.difficulty]} peças (${JM.LEVELS[c.difficulty].toLowerCase()})`,
    winText: (c) => `Você montou o dominó de ${MODES[c.mode].name.toLowerCase()} com ${COUNTS[c.difficulty]} peças.`,

    init,
    getState,
    restoreState,
    useHint,
    restart: clearProgress,
    destroy() {
      ctrl?.abort();
      bannerCtl?.stop();
    },
    illustrate,

    internals: { createPuzzle, sameValue, POOLS, COUNTS, evaluate: () => evaluate(), render: () => render(), get state() { return state; } },
  });
})(window.JM);
