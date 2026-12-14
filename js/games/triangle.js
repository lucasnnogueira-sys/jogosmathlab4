/* =====================================================================
   js/games/triangle.js — JOGO 2: QUEBRA-CABEÇA TRIANGULAR (Tarsia)
   ---------------------------------------------------------------------
   Base triangular com 16 encaixes e 12 números fixos na borda. As peças
   ficam na bandeja e giram de 60 em 60 graus. Cada lado com uma conta
   precisa encostar no lado com o resultado dela (entre peças e na borda).
   Modos: Soma, Subtração, Multiplicação, Divisão e Misto (as quatro).
   Pode encaixar em qualquer lugar; com os 16 cheios, a moldura acende
   VERMELHA (algum erro) ou VERDE (tudo certo, CONCLUÍDO!).

   Geometria: o triângulo grande tem N fileiras de triângulos pequenos
   (N = 4: 1 + 3 + 5 + 7 = 16 encaixes). Direções dos lados, em graus no
   sentido horário a partir do eixo x da tela, apontando para FORA:
     triângulo para cima:  90 (base), 210 (esquerda), 330 (direita)
     triângulo para baixo: 270 (topo), 150 (esquerda), 30 (direita)
   Uma peça na rotação r (0..5) está girada r × 60°; par = para cima.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, $$, range, htmlEl, svgEl, toPoints, toast, scrollNear, reducedMotion } = JM.util;
  const kit = JM.kit;

  const TRI = {
    S: 100,                          // lado de cada triângulo pequeno (unidades do SVG)
    H: (100 * Math.sqrt(3)) / 2,     // altura
    R_IN: 100 / (2 * Math.sqrt(3)),  // raio do círculo inscrito
    R_OUT: 100 / Math.sqrt(3),       // raio do círculo circunscrito
  };
  const UP_DIRS = [90, 210, 330];
  const DOWN_DIRS = [270, 150, 30];
  const BASE_DIRS = UP_DIRS;         // lados dos 3 textos de uma peça na rotação 0

  const polar = (radius, deg) => [radius * Math.cos((deg * Math.PI) / 180), radius * Math.sin((deg * Math.PI) / 180)];

  /** Qual dos 3 textos da peça fica voltado para a direção "dir" na rotação "rot". */
  const labelIndex = (rot, dir) => BASE_DIRS.findIndex((d) => (d + 60 * rot) % 360 === dir);

  /** Ângulo para o texto ficar paralelo ao lado e sempre "de pé" (entre −90° e 90°). */
  function readableAngle(dir) {
    let angle = (((dir - 90) % 360) + 360) % 360;
    if (angle > 180) angle -= 360;
    if (angle > 90) angle -= 180;
    if (angle <= -90) angle += 180;
    return angle;
  }

  /** Encaixes, vizinhos, lados internos e lados da borda. */
  function buildGeometry(N) {
    const { S, H } = TRI;
    const index = (r, c) => r * r + c;     // a fileira r começa no índice r²
    const slots = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c <= 2 * r; c++) {
        const up = c % 2 === 0;
        const k = Math.floor(c / 2);
        const x = (-r * S) / 2 + k * S;
        const y = r * H;
        const verts = up
          ? [[x, y], [x + S / 2, y + H], [x - S / 2, y + H]]
          : [[x, y], [x + S, y], [x + S / 2, y + H]];
        const cx = (verts[0][0] + verts[1][0] + verts[2][0]) / 3;
        const cy = (verts[0][1] + verts[1][1] + verts[2][1]) / 3;
        const neighbor = up
          ? { 90: r + 1 < N ? index(r + 1, c + 1) : null, 210: c > 0 ? index(r, c - 1) : null, 330: c < 2 * r ? index(r, c + 1) : null }
          : { 270: index(r - 1, c - 1), 150: index(r, c - 1), 30: index(r, c + 1) };
        slots.push({ id: slots.length, r, c, up, verts, cx, cy, dirs: up ? UP_DIRS : DOWN_DIRS, neighbor });
      }
    }
    const internal = [];
    const border = [];
    for (const slot of slots) {
      if (!slot.up) {
        for (const dir of DOWN_DIRS) internal.push({ a: slot.id, da: dir, b: slot.neighbor[dir], db: (dir + 180) % 360 });
      } else {
        for (const dir of UP_DIRS) if (slot.neighbor[dir] === null) border.push({ slot: slot.id, dir });
      }
    }
    return { N, slots, internal, border };
  }

  /* ---------- Operações e sorteio das contas ---------- */
  const OPS = {
    soma: { name: 'Soma', maxRepeat: 1 },
    subtracao: { name: 'Subtração', maxRepeat: 2 },
    multiplicacao: { name: 'Multiplicação', maxRepeat: 2 },
    divisao: { name: 'Divisão', maxRepeat: 4 },
    misto: { name: 'Misto', maxRepeat: 2 },      // as quatro operações no mesmo tabuleiro
  };
  const BASIC_OPS = ['soma', 'subtracao', 'multiplicacao', 'divisao'];

  /** Par (conta, resultado) com inteiros positivos: subtração sem negativo, divisão exata. */
  function makePair(op, r, used, valueCount) {
    const limit = OPS[op].maxRepeat;
    for (let attempt = 0; attempt < 600; attempt++) {
      const kind = op === 'misto' ? r.pick(BASIC_OPS) : op;
      let a;
      let b;
      let value;
      let expr;
      let key;
      if (kind === 'soma') {
        a = r.int(1, 20);
        b = r.int(1, 20);
        value = a + b;
        expr = `${a}+${b}`;
        key = `+${Math.min(a, b)},${Math.max(a, b)}`;
      } else if (kind === 'subtracao') {
        b = r.int(1, 20);
        value = r.int(1, 25);
        a = value + b;
        expr = `${a}−${b}`;
        key = expr;
      } else if (kind === 'multiplicacao') {
        a = r.int(2, 10);
        b = r.int(2, 10);
        value = a * b;
        expr = `${a}×${b}`;
        key = `×${Math.min(a, b)},${Math.max(a, b)}`;
      } else {
        b = r.int(2, 10);
        value = r.int(2, 10);
        a = value * b;
        expr = `${a}:${b}`;
        key = expr;
      }
      const allowed = attempt < 400 ? limit : limit + 2;   // se apertar, relaxa um pouco
      if (expr.length > 5) continue;                       // contas curtas cabem bem na peça
      if (used.has(key) || (valueCount.get(value) || 0) >= allowed) continue;
      used.add(key);
      valueCount.set(value, (valueCount.get(value) || 0) + 1);
      return { expr, value, kind };
    }
    throw new Error('Não foi possível sortear uma conta.');
  }

  /**
   * Outra conta com o mesmo resultado (para o lado vizinho): 7+18 ao lado de 20+5.
   * No Misto, pode ser de outra operação. Devolve null se não houver uma conta nova curta.
   */
  function sameValueExpr(op, kind, value, r, used, first) {
    for (let attempt = 0; attempt < 200; attempt++) {
      const k = op === 'misto' ? r.pick(BASIC_OPS) : kind;
      let expr;
      let key;
      if (k === 'soma') {
        if (value < 2) continue;
        const a = r.int(1, value - 1);
        const b = value - a;
        expr = `${a}+${b}`;
        key = `+${Math.min(a, b)},${Math.max(a, b)}`;
      } else if (k === 'subtracao') {
        const b = r.int(1, 20);
        expr = `${value + b}−${b}`;
        key = expr;
      } else if (k === 'multiplicacao') {
        const divisors = range(9).map((i) => i + 2).filter((d) => value % d === 0 && value / d >= 2 && value / d <= 10);
        if (!divisors.length) continue;
        const d = r.pick(divisors);
        expr = `${d}×${value / d}`;
        key = `×${Math.min(d, value / d)},${Math.max(d, value / d)}`;
      } else {
        const b = r.int(2, 10);
        expr = `${value * b}:${b}`;
        key = expr;
      }
      if (expr === first || expr.length > 5 || used.has(key)) continue;
      used.add(key);
      return expr;
    }
    return null;
  }

  /** Monta o triângulo resolvido (um par em cada lado) e recorta as peças. */
  function createPuzzle(geo, op, r) {
    const used = new Set();
    const valueCount = new Map();
    const pair = () => makePair(op, r, used, valueCount);
    const asExpr = (p) => ({ text: p.expr, kind: 'expr', value: p.value });
    const asNum = (p) => ({ text: String(p.value), kind: 'num', value: p.value });
    const slotLabels = geo.slots.map(() => ({}));
    // Lado interno: cada peça traz a sua conta, e as duas dão o mesmo resultado
    // (às vezes, um quarto das vezes, um dos lados mostra só o número).
    for (const edge of geo.internal) {
      const p = pair();
      const second = r.chance(0.75) ? sameValueExpr(op, p.kind, p.value, r, used, p.expr) : null;
      const other = second ? { text: second, kind: 'expr', value: p.value } : asNum(p);
      const exprOnA = r.chance();
      slotLabels[edge.a][edge.da] = exprOnA ? asExpr(p) : other;
      slotLabels[edge.b][edge.db] = exprOnA ? other : asExpr(p);
    }
    const borders = geo.border.map((edge) => {
      const p = pair();
      slotLabels[edge.slot][edge.dir] = asExpr(p);              // a peça tem a conta…
      return { ...edge, value: p.value, text: String(p.value) }; // …e a borda, o resultado
    });
    const pieces = geo.slots.map((slot) => {
      const solRot = r.pick(slot.up ? [0, 2, 4] : [1, 3, 5]);
      return { labels: BASE_DIRS.map((d) => slotLabels[slot.id][(d + 60 * solRot) % 360]), solSlot: slot.id, solRot };
    });
    return { slotLabels, borders, pieces };
  }

  /* ---------- Desenho ---------- */
  // Distância do lado até o centro do texto: cresce com a letra, para os números grandes não encostarem na borda.
  const labelInset = (size) => 4.6 + 0.38 * size;
  // Resultado e contas quase do mesmo tamanho (o resultado só um pouco maior); tudo um pouco menor que antes.
  const labelSize = (text) => (text.length <= 2 ? 16.5 : text.length === 3 ? 16 : text.length === 4 ? 15.5 : 14.5);
  const charWidth = (ch) => (/\d/.test(ch) ? 0.66 : ch === ':' ? 0.34 : 0.62);
  const maxLabelLength = (size) => 2 * (TRI.S / 2 - Math.sqrt(3) * (labelInset(size) + 0.36 * size));

  /** Uma peça centrada em (0, 0), com os textos junto aos lados. */
  function drawPiece(parent, labels, rot) {
    const body = svgEl('g', { class: 'piece-body' }, parent);
    const radius = TRI.R_OUT - 1.6;
    const corners = (r) => toPoints([0, 1, 2].map((i) => polar(r, -90 + 120 * i + 60 * rot)));
    svgEl('polygon', { class: 'piece-shape', points: corners(radius) }, body);
    labels.forEach((label, i) => {
      const dir = (BASE_DIRS[i] + 60 * rot) % 360;
      const size = labelSize(label.text);
      const [x, y] = polar(TRI.R_IN - labelInset(size), dir);
      const estimated = [...label.text].reduce((w, ch) => w + charWidth(ch), 0) * size;
      const limit = maxLabelLength(size);
      const text = svgEl('text', {
        class: `piece-label ${label.kind === 'num' ? 'is-num' : 'is-expr'}`,
        'font-size': size,
        transform: `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${readableAngle(dir)})`,
        textLength: estimated > limit ? limit.toFixed(1) : null,
        lengthAdjust: estimated > limit ? 'spacingAndGlyphs' : null,
      }, body);
      text.textContent = label.text;
    });
    return body;
  }

  function edgeEnds(slot, dir) {
    const [mx, my] = polar(TRI.R_IN, dir);
    const [tx, ty] = polar(TRI.S / 2, dir + 90);
    return [[slot.cx + mx - tx, slot.cy + my - ty], [slot.cx + mx + tx, slot.cy + my + ty]];
  }

  /**
   * Moldura, base, encaixes e números da borda. Devolve a caixa e os encaixes.
   * Moldura suave na cor da operação (sem contorno escuro), sombra difusa
   * embaixo e um filete branco no meio da faixa; os números ficam sobre o
   * filete, empurrados na perpendicular da própria aresta (todos à mesma
   * distância dos encaixes), com um vão no filete atrás de cada número.
   * Proporções do mockup (lado 70, faixa 12, arredondamento 9, sombra 7),
   * na escala do jogo (lado 100).
   */
  function drawBoardBase(svgRoot, geo, borders, idPrefix) {
    const { N, slots } = geo;
    const K = TRI.S / 70;
    const T = 12 * K;                 // espessura da faixa
    const ROUND = 9 * K;              // arredondamento (meio traço)
    const LIP = 7 * K;                // deslocamento da sombra
    const halfW = (N * TRI.S) / 2;
    const h = N * TRI.H;
    const inner = [[0, 0], [halfW, h], [-halfW, h]];
    const outer = [[0, -2 * T], [halfW + Math.sqrt(3) * T, h + T], [-halfW - Math.sqrt(3) * T, h + T]];
    svgRoot.replaceChildren();
    const defs = svgEl('defs', {}, svgRoot);
    const blur = svgEl('filter', { id: `${idPrefix}-sombra`, x: '-10%', y: '-10%', width: '120%', height: '125%' }, defs);
    svgEl('feGaussianBlur', { stdDeviation: 5 * K }, blur);
    svgEl('polygon', { class: 'board-glow', points: toPoints(outer), 'stroke-width': ROUND * 2 }, svgRoot);
    svgEl('polygon', { class: 'board-shadow', points: toPoints(outer.map(([x, y]) => [x, y + LIP])), 'stroke-width': ROUND * 2, filter: `url(#${idPrefix}-sombra)` }, svgRoot);
    svgEl('polygon', { class: 'board-frame', points: toPoints(outer), 'stroke-width': ROUND * 2 }, svgRoot);
    // Filete branco no meio da faixa (a mesma linha dos números)
    const cy = (2 * h) / 3;
    const rIn = h / 3;
    const kMid = (rIn + (T + ROUND) / 2) / (rIn + T);
    svgEl('polygon', { class: 'board-thread', points: toPoints(outer.map(([x, y]) => [x * kMid, cy + (y - cy) * kMid])) }, svgRoot);
    svgEl('polygon', { class: 'board-base', points: toPoints(inner) }, svgRoot);
    const slotLayer = svgEl('g', { class: 'slots' }, svgRoot);
    const slotEls = slots.map((slot) => svgEl('polygon', { class: 'slot', points: toPoints(slot.verts), 'data-slot': slot.id }, slotLayer));
    const numberLayer = svgEl('g', { class: 'border-numbers', 'aria-hidden': 'true' }, svgRoot);
    const offset = TRI.R_IN + (T + ROUND) / 2;      // da casa até o filete, na perpendicular da aresta
    for (const b of borders) {
      const slot = slots[b.slot];
      const [dx, dy] = polar(offset, b.dir);
      const text = svgEl('text', {
        class: 'border-number',
        transform: `translate(${(slot.cx + dx).toFixed(2)} ${(slot.cy + dy).toFixed(2)}) rotate(${readableAngle(b.dir)})`,
      }, numberLayer);
      text.textContent = b.text;
    }
    const box = { x: outer[2][0] - ROUND, y: outer[0][1] - ROUND, w: 2 * (halfW + Math.sqrt(3) * T + ROUND), h: h + 3 * T + 2 * ROUND + LIP + 4 * K };
    return { box, slotEls };
  }

  const setViewBox = (svgRoot, box, pad) => svgRoot.setAttribute('viewBox',
    `${(box.x - pad).toFixed(1)} ${(box.y - pad).toFixed(1)} ${(box.w + 2 * pad).toFixed(1)} ${(box.h + 2 * pad).toFixed(1)}`);

  /** Animação curta de giro (o desenho já está na rotação final). */
  function tweenRotate(el, from, ms = 200) {
    if (reducedMotion.matches || !from) return;
    const t0 = performance.now();
    el.setAttribute('transform', `rotate(${from})`);
    const frame = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const eased = 1 - (1 - k) ** 3;
      if (k < 1) {
        el.setAttribute('transform', `rotate(${(from * (1 - eased)).toFixed(2)})`);
        animFrame = requestAnimationFrame(frame);
      } else {
        el.removeAttribute('transform');
      }
    };
    animFrame = requestAnimationFrame(frame);
  }

  /* ---------- Partida ---------- */
  const geo = buildGeometry(4);
  const COUNT = geo.slots.length;
  const TRAY_VIEWBOX = `${-TRI.S / 2 - 6} ${-TRI.H / 2 - 6} ${TRI.S + 12} ${TRI.H + 12}`;
  let host = null;
  let ctrl = null;
  let ui = null;
  let state = null;
  let layers = null;
  let dragger = null;
  let lastTap = { piece: null, time: 0 };
  let animFrame = 0;
  let setStatus = () => {};
  let bannerCtl = null;

  const labelAt = (piece, rot, dir) => state.puzzle.pieces[piece].labels[labelIndex(rot, dir)];
  /** Dois lados encostados combinam quando dão o mesmo resultado (pelo menos um é uma conta). */
  const connects = (x, y) => x.value === y.value && (x.kind === 'expr' || y.kind === 'expr');

  /** null = ainda há encaixes vazios; 'ok' = tudo certo; 'bad' = há erros. */
  function evaluate() {
    if (state.slotOf.some((p) => p === null)) return null;
    const faceOf = (slot, dir) => labelAt(state.slotOf[slot], state.rot[state.slotOf[slot]], dir);
    for (const edge of geo.internal) if (!connects(faceOf(edge.a, edge.da), faceOf(edge.b, edge.db))) return 'bad';
    for (const b of state.puzzle.borders) {
      const face = faceOf(b.slot, b.dir);
      if (!(face.kind === 'expr' && face.value === b.value)) return 'bad';
    }
    return 'ok';
  }

  function isPieceCorrect(piece) {
    const slot = state.place[piece];
    if (slot === null) return false;
    return geo.slots[slot].dirs.every((d) => labelAt(piece, state.rot[piece], d).text === state.puzzle.slotLabels[slot][d].text);
  }

  /** Encaixe (e rotação) onde a peça deve ir: o da solução ou um equivalente livre. */
  function findTarget(piece) {
    const own = state.puzzle.pieces[piece].solSlot;
    const order = [own, ...geo.slots.map((s) => s.id).filter((id) => id !== own)];
    for (const slot of order) {
      const occupant = state.slotOf[slot];
      if (occupant !== null && occupant !== piece && isPieceCorrect(occupant)) continue;
      for (const rot of geo.slots[slot].up ? [0, 2, 4] : [1, 3, 5]) {
        if (geo.slots[slot].dirs.every((d) => labelAt(piece, rot, d).text === state.puzzle.slotLabels[slot][d].text)) return { slot, rot };
      }
    }
    return null;
  }

  function init(config, h) {
    host = h;
    ctrl = new AbortController();
    const screen = h.screen;
    ui = {
      screen,
      board: $('#qt-tabuleiro', screen),
      boardArea: $('#qt-area-tabuleiro', screen),
      tray: $('#qt-bandeja', screen),
      trayArea: $('#qt-bandeja-area', screen),
      rotateLeft: $('#qt-girar-esq', screen),
      rotateRight: $('#qt-girar-dir', screen),
      giveBack: $('#qt-devolver', screen),
    };
    setStatus = kit.statusLine($('#qt-status', screen));
    bannerCtl = kit.banner($('#qt-banner', screen));
    screen.dataset.op = config.mode;
    state = { op: config.mode, puzzle: null, place: [], slotOf: [], rot: [], initialRot: [], trayOrder: [], selected: null, hintPiece: null, hintSlot: null, solved: false };
    bind();
    if (!config.restoring) {
      const r = h.rng();
      state.puzzle = createPuzzle(geo, state.op, r);
      state.trayOrder = r.shuffle(range(COUNT));                // peças embaralhadas…
      state.initialRot = range(COUNT).map(() => r.int(0, 5));   // …e giradas ao acaso
      buildBoard();
      clearProgress();
    }
  }

  function clearProgress() {
    dragger?.cancel();
    state.place = Array(COUNT).fill(null);
    state.slotOf = Array(COUNT).fill(null);
    state.rot = state.initialRot.slice();
    state.selected = null;
    state.hintPiece = null;
    state.hintSlot = null;
    state.solved = false;
    bannerCtl.show(false);
    ui.trayArea.hidden = false;
    render();
  }

  function getState() {
    const { puzzle, trayOrder, initialRot, place, rot, hintPiece, hintSlot } = state;
    return { puzzle, trayOrder, initialRot, place, rot, hintPiece, hintSlot };
  }

  function restoreState(saved) {
    Object.assign(state, {
      puzzle: saved.puzzle, trayOrder: saved.trayOrder, initialRot: saved.initialRot,
      place: saved.place, rot: saved.rot, hintPiece: saved.hintPiece ?? null, hintSlot: saved.hintSlot ?? null,
      selected: null, solved: false,
    });
    state.slotOf = Array(COUNT).fill(null);
    state.place.forEach((slot, piece) => { if (slot !== null) state.slotOf[slot] = piece; });
    bannerCtl.show(false);
    ui.trayArea.hidden = false;
    buildBoard();
    render();
  }

  function buildBoard() {
    const base = drawBoardBase(ui.board, geo, state.puzzle.borders, 'qt');
    setViewBox(ui.board, base.box, 8);
    base.slotEls.forEach((el, id) => {
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', `Encaixe ${id + 1}`);
    });
    layers = {
      slotEls: base.slotEls,
      pieces: svgEl('g', { class: 'pieces' }, ui.board),
      hint: svgEl('g', { class: 'hint-layer', 'aria-hidden': 'true' }, ui.board),
      drop: svgEl('g', { class: 'drop-layer', 'aria-hidden': 'true' }, ui.board),
    };
  }

  const pieceName = (piece) => `Peça com ${state.puzzle.pieces[piece].labels.map((l) => l.text).join(', ')}`;

  function render() {
    const result = evaluate();
    const justSolved = result === 'ok' && !state.solved;
    if (justSolved) {
      state.solved = true;
      state.selected = null;
      state.hintPiece = null;
      state.hintSlot = null;
    }
    renderPieces();
    renderTray();
    renderHint();
    renderStatus(result);
    updateControls();
    if (justSolved) {
      bannerCtl.show(true);
      ui.trayArea.hidden = true;
      host.solved({});
      requestAnimationFrame(() => {
        const stacked = window.matchMedia('(max-width: 920px)').matches;
        ui.boardArea.scrollIntoView({ block: stacked ? 'start' : 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      });
    }
  }

  function renderPieces() {
    const focused = document.activeElement?.closest?.('#qt-tabuleiro [data-piece]');
    const focusedPiece = focused ? Number(focused.dataset.piece) : null;
    layers.pieces.replaceChildren();
    geo.slots.forEach((slot) => {
      const piece = state.slotOf[slot.id];
      layers.slotEls[slot.id].setAttribute('tabindex', piece === null && !state.solved ? '0' : '-1');
      if (piece === null) return;
      const g = svgEl('g', {
        class: 'piece',
        'data-piece': piece,
        transform: `translate(${slot.cx.toFixed(2)} ${slot.cy.toFixed(2)})`,
        tabindex: state.solved ? '-1' : '0',
        role: 'button',
        'aria-label': pieceName(piece),
        'aria-pressed': String(state.selected === piece),
      }, layers.pieces);
      if (state.selected === piece) g.classList.add('is-selected');
      if (state.hintPiece === piece) g.classList.add('is-hint');
      drawPiece(g, state.puzzle.pieces[piece].labels, state.rot[piece]);
    });
    if (focusedPiece !== null && !state.solved) layers.pieces.querySelector(`[data-piece="${focusedPiece}"]`)?.focus();
  }

  function renderTray() {
    const focused = document.activeElement?.closest?.('.tray-piece');
    const focusedPiece = focused ? focused.dataset.piece : null;
    ui.tray.replaceChildren();
    const inTray = state.trayOrder.filter((piece) => state.place[piece] === null);
    for (const piece of inTray) {
      const button = htmlEl('button', 'tray-piece');
      button.type = 'button';
      button.dataset.piece = piece;
      button.setAttribute('aria-label', pieceName(piece));
      button.setAttribute('aria-pressed', String(state.selected === piece));
      if (state.selected === piece) button.classList.add('is-selected');
      if (state.hintPiece === piece) button.classList.add('is-hint');
      const svg = svgEl('svg', { viewBox: TRAY_VIEWBOX, class: 'tri-svg', 'aria-hidden': 'true', focusable: 'false' }, button);
      const shift = state.rot[piece] % 2 === 0 ? TRI.R_OUT / 4 : -TRI.R_OUT / 4;   // centraliza para cima/para baixo
      const holder = svgEl('g', { transform: `translate(0 ${shift.toFixed(2)})` }, svg);
      drawPiece(holder, state.puzzle.pieces[piece].labels, state.rot[piece]);
      ui.tray.appendChild(button);
    }
    ui.tray.classList.toggle('is-empty', inTray.length === 0);
    if (focusedPiece !== null) ui.tray.querySelector(`[data-piece="${focusedPiece}"]`)?.focus();
  }

  function renderHint() {
    layers.hint.replaceChildren();
    if (state.hintPiece === null || state.hintSlot === null) return;
    svgEl('polygon', { class: 'hint-slot', points: toPoints(geo.slots[state.hintSlot].verts) }, layers.hint);
  }

  function renderDrop(slot) {
    if (!layers) return;
    layers.drop.replaceChildren();
    if (slot === null) return;
    svgEl('polygon', { class: 'drop-target', points: toPoints(geo.slots[slot].verts) }, layers.drop);
  }

  function renderStatus(result) {
    ui.board.classList.toggle('is-wrong', result === 'bad');
    ui.board.classList.toggle('is-solved', result === 'ok');
    if (result === 'ok') setStatus('Todas as contas encontraram seus resultados!', 'ok');
    else if (result === 'bad') setStatus('Há encaixes incorretos. Mova, troque ou gire as peças para corrigir.', 'bad');
    else if (state.selected === null) setStatus('Arraste uma peça até o triângulo ou toque nela e depois num encaixe vazio.');
    else if (state.place[state.selected] === null) setStatus('Toque num encaixe vazio para colocar a peça. Dois toques nela fazem girar.');
    else setStatus('Toque num encaixe vazio para mover a peça, gire-a ou devolva-a à bandeja.');
  }

  function updateControls() {
    const active = state.selected !== null && !state.solved;
    ui.rotateLeft.disabled = !active;
    ui.rotateRight.disabled = !active;
    ui.giveBack.disabled = !(active && state.place[state.selected] !== null);
  }

  /* ---------- Ações ---------- */
  function select(piece) {
    state.selected = piece;
    render();
  }

  /** Se a peça estiver virada para o lado errado do encaixe, gira 60°. */
  function fitRotation(piece, slot) {
    if ((state.rot[piece] % 2 === 0) === geo.slots[slot].up) return false;
    state.rot[piece] = (state.rot[piece] + 1) % 6;
    return true;
  }

  /** Coloca a peça no encaixe; se houver outra lá, as duas trocam de lugar. */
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
        fitRotation(occupant, from);
      } else {
        state.place[occupant] = null;
      }
    }
    state.slotOf[slot] = piece;
    state.place[piece] = slot;
    const turned = fitRotation(piece, slot);
    state.selected = piece;
    const result = evaluate();
    if (result !== 'ok') host.sound(result === 'bad' ? 'error' : 'place');
    afterChange(turned ? { piece, from: -60 } : null);
  }

  function moveToTray(piece) {
    if (state.solved || piece === null || state.place[piece] === null) return;
    state.slotOf[state.place[piece]] = null;
    state.place[piece] = null;
    afterChange(null);
  }

  /** Gira 60° na bandeja; no tabuleiro, 120° (para continuar encaixada). */
  function rotate(piece, direction) {
    if (piece === null || state.solved) return;
    const step = state.place[piece] !== null ? 2 : 1;
    state.rot[piece] = (state.rot[piece] + direction * step + 6) % 6;
    state.selected = piece;
    afterChange({ piece, from: -direction * step * 60 });
  }

  function afterChange(animation) {
    if (state.hintPiece !== null) {
      if (isPieceCorrect(state.hintPiece)) {
        state.hintPiece = null;
        state.hintSlot = null;
        toast('Isso! A peça está no lugar certo.', 2200);
      } else {
        const target = findTarget(state.hintPiece);
        state.hintSlot = target ? target.slot : null;
      }
    }
    render();
    host.changed();
    if (animation) $$(`[data-piece="${animation.piece}"] .piece-body`, ui.screen).forEach((body) => tweenRotate(body, animation.from));
  }

  /** Dica "Onde vai a peça?": a peça e o encaixe dela piscam juntos. */
  function useHint() {
    if (state.solved) return false;
    const options = range(COUNT)
      .filter((piece) => !isPieceCorrect(piece))
      .map((piece) => ({ piece, target: findTarget(piece) }))
      .filter((option) => option.target);
    if (!options.length) return false;
    const easy = options.filter((o) => state.slotOf[o.target.slot] === null || state.slotOf[o.target.slot] === o.piece);
    const choice = JM.rng.any.pick(easy.length ? easy : options);
    state.hintPiece = choice.piece;
    state.hintSlot = choice.target.slot;
    state.selected = choice.piece;
    render();
    const occupant = state.slotOf[choice.target.slot];
    if (state.place[choice.piece] === choice.target.slot) toast('Esta peça já está no encaixe certo. Gire-a até cada conta encostar no seu resultado.');
    else if (occupant !== null) toast('A peça que pisca vai no encaixe que pisca. Toque no encaixe (ou arraste a peça até lá) e as duas trocam de lugar.');
    else toast('A peça que pisca vai no encaixe que pisca.');
    scrollNear(ui.tray.querySelector(`[data-piece="${choice.piece}"]`));
    return true;
  }

  function handleTap(piece) {
    // Peça da dica selecionada + toque no encaixe que pisca (ocupado): troca.
    if (state.hintPiece !== null && state.selected === state.hintPiece && piece !== state.hintPiece && state.place[piece] === state.hintSlot) {
      moveToSlot(state.hintPiece, state.hintSlot);
      return;
    }
    const now = performance.now();
    if (lastTap.piece === piece && now - lastTap.time < 400) {
      lastTap = { piece: null, time: 0 };
      rotate(piece, 1);              // toque duplo / clique duplo: gira
      return;
    }
    lastTap = { piece, time: now };
    select(piece);
  }

  function toBoard(x, y) {
    const m = ui.board.getScreenCTM();
    if (!m) return { x: Infinity, y: Infinity };
    const p = new DOMPoint(x, y).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }

  function bind() {
    const { signal } = ctrl;
    dragger = kit.createPointerDrag({
      signal,
      roots: [ui.board, ui.tray],
      selector: '[data-piece]',
      enabled: () => !state.solved,
      onTap: handleTap,
      onRotate: (piece) => rotate(piece, 1),
      begin(d) {
        const body = d.el.querySelector('.piece-body');
        const m = body.getScreenCTM();
        const bm = ui.board.getScreenCTM();
        const scale = bm ? Math.hypot(bm.a, bm.b) : 1;
        const ratio = scale / Math.hypot(m.a, m.b);
        d.dx = (d.x0 - m.e) * ratio;          // onde o dedo "pegou" a peça
        d.dy = (d.y0 - m.f) * ratio;
        const half = TRI.R_OUT + 10;
        const size = 2 * half * scale;
        const ghost = htmlEl('div', 'drag-ghost');
        const svg = svgEl('svg', { viewBox: `${-half} ${-half} ${2 * half} ${2 * half}`, width: size, height: size, class: 'tri-svg' }, ghost);
        drawPiece(svgEl('g', { class: 'piece is-selected' }, svg), state.puzzle.pieces[d.piece].labels, state.rot[d.piece]);
        ui.screen.appendChild(ghost);       // dentro da tela, herda as cores da operação
        d.ghost = ghost;
        d.half = size / 2;
        state.selected = d.piece;
        updateControls();
      },
      move(d) {
        const cx = d.x - d.dx;
        const cy = d.y - d.dy;
        d.ghost.style.transform = `translate(${(cx - d.half).toFixed(1)}px, ${(cy - d.half).toFixed(1)}px)`;
        const p = toBoard(cx, cy);
        let best = null;
        let bestDistance = Infinity;
        for (const slot of geo.slots) {
          const distance = Math.hypot(slot.cx - p.x, slot.cy - p.y);
          if (distance < bestDistance) {
            bestDistance = distance;
            best = slot;
          }
        }
        d.target = best && bestDistance < TRI.S * 0.42 ? best.id : null;
        const rect = ui.trayArea.getBoundingClientRect();
        d.overTray = d.target === null && d.x >= rect.left && d.x <= rect.right && d.y >= rect.top && d.y <= rect.bottom;
        renderDrop(d.target);
        ui.trayArea.classList.toggle('is-drop', d.overTray && state.place[d.piece] !== null);
      },
      clear() {
        ui.trayArea.classList.remove('is-drop');
        renderDrop(null);
      },
      drop(d) {
        if (d.target !== null) moveToSlot(d.piece, d.target);
        else if (d.overTray) moveToTray(d.piece);
        else render();
      },
    });

    // No celular, encostar numa peça do tabuleiro não rola a página.
    ui.board.addEventListener('touchstart', (event) => {
      if (event.target.closest('[data-piece]')) event.preventDefault();
    }, { passive: false, signal });

    // Toque num encaixe vazio coloca a peça selecionada; fora dos encaixes, desmarca.
    ui.board.addEventListener('click', (event) => {
      if (dragger.suppressClick || state.solved || event.target.closest('[data-piece]')) return;
      const slotEl = event.target.closest('[data-slot]');
      if (slotEl) {
        const slot = Number(slotEl.dataset.slot);
        if (state.selected !== null && state.slotOf[slot] === null) moveToSlot(state.selected, slot);
        return;
      }
      if (state.selected !== null) select(null);
    }, { signal });

    // Enter/Espaço numa peça da bandeja (teclado) seleciona.
    ui.tray.addEventListener('click', (event) => {
      const button = event.target.closest('.tray-piece');
      if (button && event.detail === 0) select(Number(button.dataset.piece));
    }, { signal });

    // Toque na área vazia da bandeja devolve a peça selecionada do tabuleiro.
    ui.trayArea.addEventListener('click', (event) => {
      if (dragger.suppressClick || event.target.closest('.tray-piece')) return;
      if (state.selected !== null && state.place[state.selected] !== null) moveToTray(state.selected);
    }, { signal });

    ui.board.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const pieceEl = event.target.closest('[data-piece]');
      const slotEl = event.target.closest('[data-slot]');
      if (!pieceEl && !slotEl) return;
      event.preventDefault();
      if (pieceEl) select(Number(pieceEl.dataset.piece));
      else if (state.selected !== null) moveToSlot(state.selected, Number(slotEl.dataset.slot));
    }, { signal });

    // Atalhos: R gira (Shift+R para o outro lado), Esc desmarca, Delete devolve.
    document.addEventListener('keydown', (event) => {
      if (state.solved || JM.dialogs.anyOpen() || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === 'KeyR' && state.selected !== null) {
        event.preventDefault();
        rotate(state.selected, event.shiftKey ? -1 : 1);
      } else if (event.key === 'Escape' && state.selected !== null) {
        select(null);
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && state.selected !== null && state.place[state.selected] !== null) {
        event.preventDefault();
        moveToTray(state.selected);
      }
    }, { signal });

    ui.rotateLeft.addEventListener('click', () => rotate(state.selected, -1), { signal });
    ui.rotateRight.addEventListener('click', () => rotate(state.selected, 1), { signal });
    ui.giveBack.addEventListener('click', () => moveToTray(state.selected), { signal });
  }

  /* ---------- Ilustrações (cartão da tela inicial e ajuda) ---------- */
  function illustrate() {
    const card = $('#arte-triangulo');
    if (card) {
      const small = buildGeometry(3);
      const puzzle = createPuzzle(small, 'soma', JM.rng.fromSeed('cartao-triangulo'));
      const base = drawBoardBase(card, small, puzzle.borders, 'cartao');
      const looseSlot = 8;
      const shadow = svgEl('filter', { id: 'cartao-sombra', x: '-40%', y: '-40%', width: '180%', height: '180%' }, $('defs', card));
      svgEl('feDropShadow', { dx: 0, dy: 8, stdDeviation: 6, 'flood-color': '#000', 'flood-opacity': 0.3 }, shadow);
      const layer = svgEl('g', { class: 'pieces' }, card);
      small.slots.forEach((slot) => {
        if (slot.id === looseSlot) return;
        drawPiece(svgEl('g', { class: 'piece', transform: `translate(${slot.cx.toFixed(2)} ${slot.cy.toFixed(2)})` }, layer),
          puzzle.pieces[slot.id].labels, puzzle.pieces[slot.id].solRot);
      });
      const slot = small.slots[looseSlot];
      const lx = slot.cx + 108;
      const ly = slot.cy + 30;
      drawPiece(svgEl('g', { class: 'piece', filter: 'url(#cartao-sombra)', transform: `translate(${lx.toFixed(2)} ${ly.toFixed(2)}) rotate(-14)` }, card),
        puzzle.pieces[looseSlot].labels, puzzle.pieces[looseSlot].solRot);
      const { box } = base;
      const minX = Math.min(box.x, lx - TRI.R_OUT);
      const maxX = Math.max(box.x + box.w, lx + TRI.R_OUT);
      const minY = Math.min(box.y, ly - TRI.R_OUT);
      const maxY = Math.max(box.y + box.h, ly + TRI.R_OUT);
      const size = Math.max(maxX - minX, maxY - minY) + 44;
      card.setAttribute('viewBox', `${((minX + maxX) / 2 - size / 2).toFixed(1)} ${((minY + maxY) / 2 - size / 2).toFixed(1)} ${size.toFixed(1)} ${size.toFixed(1)}`);
    }

    const help = $('#ajuda-tri-tabuleiro');
    if (help) {
      const small = buildGeometry(2);
      const L = (text, kind, value) => ({ text, kind, value });
      const slotLabels = [
        { 90: L('3×7', 'expr', 21), 210: L('2×6', 'expr', 12), 330: L('3×5', 'expr', 15) },
        { 90: L('7×2', 'expr', 14), 210: L('2×9', 'expr', 18), 330: L('24', 'num', 24) },
        { 270: L('21', 'num', 21), 150: L('6×4', 'expr', 24), 30: L('4×5', 'expr', 20) },
        { 90: L('5×6', 'expr', 30), 210: L('20', 'num', 20), 330: L('4×4', 'expr', 16) },
      ];
      const borders = small.border.map((edge) => {
        const value = slotLabels[edge.slot][edge.dir].value;
        return { ...edge, value, text: String(value) };
      });
      const base = drawBoardBase(help, small, borders, 'ajuda');
      const layer = svgEl('g', { class: 'pieces' }, help);
      small.slots.forEach((slot) => {
        const rot = slot.up ? 0 : 3;
        drawPiece(svgEl('g', { class: 'piece', transform: `translate(${slot.cx.toFixed(2)} ${slot.cy.toFixed(2)})` }, layer),
          BASE_DIRS.map((d) => slotLabels[slot.id][(d + 60 * rot) % 360]), rot);
      });
      for (const [slotId, dir] of [[0, 90], [0, 210]]) {
        const [[x1, y1], [x2, y2]] = edgeEnds(small.slots[slotId], dir);
        const k = 0.18;
        svgEl('line', {
          class: 'help-edge',
          x1: (x1 + (x2 - x1) * k).toFixed(2), y1: (y1 + (y2 - y1) * k).toFixed(2),
          x2: (x2 - (x2 - x1) * k).toFixed(2), y2: (y2 - (y2 - y1) * k).toFixed(2),
        }, help);
      }
      setViewBox(help, base.box, 10);
    }

    const turn = $('#ajuda-tri-giro');
    if (turn) {
      const L = (text, kind, value) => ({ text, kind, value });
      const labels = [L('21', 'num', 21), L('6×4', 'expr', 24), L('15', 'num', 15)];
      drawPiece(svgEl('g', { class: 'piece', transform: 'translate(-105 8)' }, turn), labels, 0);
      drawPiece(svgEl('g', { class: 'piece', transform: 'translate(105 -8)' }, turn), labels, 1);
      svgEl('path', { class: 'help-arrow', d: 'M-34 -14 Q0 -50 30 -14' }, turn);
      svgEl('path', { class: 'help-arrow-head', d: 'M40 -2 L22 -10 L36 -24 Z' }, turn);
      svgEl('text', { class: 'help-angle', x: 0, y: 22 }, turn).textContent = '60°';
      turn.setAttribute('viewBox', '-175 -78 350 156');
    }
  }

  const OP_SYMBOLS = { soma: '+', subtracao: '−', multiplicacao: '×', divisao: ':' };

  JM.registerGame({
    id: 'tri',
    blurb: 'Gire e encaixe as peças para que cada conta encoste no seu resultado.',
    order: 2,
    slug: 'quebra-cabeca-triangular',
    param: 'triangulo',
    code: 'QT',
    name: 'Quebra-cabeça triangular',
    color: 'var(--tri)',
    screen: 'jogo-tri',
    help: 'ajuda-tri',
    modesTitle: 'Operação',
    modesKind: 'list',
    modes: [
      { id: 'soma', label: 'Soma', token: 'SOM' },
      { id: 'subtracao', label: 'Subtração', token: 'SUB' },
      { id: 'multiplicacao', label: 'Multiplicação', token: 'MUL' },
      { id: 'divisao', label: 'Divisão', token: 'DIV' },
      { id: 'misto', label: 'Misto', token: 'MIS', note: 'as quatro operações' },
    ],
    levels: false,
    restartMessage: 'Todas as peças voltaram para a bandeja.',
    tileArt: (mode) => (mode === 'misto'
      ? '<span class="op-symbol op-symbol--mix" aria-hidden="true"><i>+</i><i>−</i><i>×</i><i>:</i></span>'
      : `<span class="op-symbol" data-op="${mode}" aria-hidden="true">${OP_SYMBOLS[mode]}</span>`),
    describe: (c) => `Quebra-cabeça triangular: ${OPS[c.mode].name.toLowerCase()}`,
    winText: (c) => `Você montou o quebra-cabeça triangular de ${OPS[c.mode].name.toLowerCase()}.`,

    init,
    getState,
    restoreState,
    useHint,
    restart: clearProgress,
    destroy() {
      ctrl?.abort();
      cancelAnimationFrame(animFrame);
      bannerCtl?.stop();
    },
    illustrate,

    internals: { buildGeometry, createPuzzle, labelIndex, OPS, geo, evaluate, isPieceCorrect, render: () => render(), get state() { return state; } },
  });
})(window.JM);
