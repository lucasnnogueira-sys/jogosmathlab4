/* =====================================================================
   js/games/stat-puzzle.js — JOGO 9: QUEBRA-CABEÇA ESTATÍSTICO
   ---------------------------------------------------------------------
   Medidas de tendência central (anos finais). Cada conjunto de dados é
   uma peça larga com três encaixes embaixo: Moda, Média e Mediana. O
   jogador encaixa em cada espaço a peça com o valor certo (as peças da
   mão têm a forma do encaixe do seu tipo).
     Fácil    3 conjuntos de 5 a 7 dados, números até 9, resultados inteiros
     Médio    4 conjuntos de 6 a 8 dados, números até 30, média e mediana com ,5
     Difícil  4 conjuntos de 8 a 10 dados, números até 60, média e mediana com ,5
   Regras de todo conjunto sorteado (o teste s22 confere em centenas de
   sementes): moda única (aparece 2 vezes ou mais); média e mediana
   inteiras no Fácil e múltiplos de 0,5 no Médio e no Difícil; moda,
   média e mediana diferentes entre si; entre os conjuntos da partida,
   modas diferentes, médias diferentes e medianas diferentes (a peça
   certa é única); no Médio e no Difícil, pelo menos uma média e uma
   mediana com ,5. Os valores saem sempre das contas sobre os dados.
   Com os três encaixes cheios, o conjunto confere sozinho: certo fica
   verde e trava; errado fica vermelho (sem dizer qual peça está errada).
   Rascunho: tocar na peça de dados abre uma folha com os dados em
   fichas. Dicas (por conjunto): 1ª ordena os dados, 2ª mostra a conta
   da média, 3ª faz a peça certa e o seu espaço piscarem.
   Ideia inspirada no quebra-cabeça MMM da Profa. Ma. Rafaela Fabro
   (material impresso); os conjuntos são todos gerados aqui.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, $$, range, htmlEl } = JM.util;
  const kit = JM.kit;

  const LEVELS = {
    facil: { count: 3, n: [5, 7], max: 9, half: false },
    medio: { count: 4, n: [6, 8], max: 30, half: true },
    dificil: { count: 4, n: [8, 10], max: 60, half: true },
  };
  const KINDS = ['moda', 'media', 'mediana'];
  const NAMES = { moda: 'Moda', media: 'Média', mediana: 'Mediana' };
  const LOWER = { moda: 'moda', media: 'média', mediana: 'mediana' };
  const DEFAULT_TIP = 'Toque numa peça e depois no espaço certo.';

  const fmt = (v) => String(v).replace('.', ',');

  /* ---------- Contas ---------- */
  function stats(data) {
    const sorted = [...data].sort((a, b) => a - b);
    const n = sorted.length;
    const sum = sorted.reduce((a, b) => a + b, 0);
    const count = {};
    sorted.forEach((v) => { count[v] = (count[v] || 0) + 1; });
    const top = Math.max(...Object.values(count));
    const modes = Object.keys(count).filter((k) => count[k] === top).map(Number);
    return {
      sorted, n, sum,
      mean: sum / n,
      median: n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2,
      mode: modes.length === 1 && top > 1 ? modes[0] : null,
    };
  }

  const valueOf = (st, kind) => (kind === 'moda' ? st.mode : kind === 'media' ? st.mean : st.median);

  /** As regras que valem para um conjunto sozinho. */
  function goodSet(st, L) {
    if (st.mode === null) return false;
    const unit = L.half ? 2 : 1;
    if ((st.sum * unit) % st.n !== 0) return false;              // média inteira (ou com ,5)
    if ((st.median * unit) % 1 !== 0) return false;
    return st.mean !== st.median && st.mean !== st.mode && st.median !== st.mode;
  }

  /** Um conjunto sorteado que cumpre as regras (need: 'mean' ou 'median' com ,5). */
  function randomSet(L, r, need) {
    for (let k = 0; k < 6000; k++) {
      const n = r.int(L.n[0], L.n[1]);
      if (need === 'median' && n % 2) continue;                   // mediana com ,5 só com quantidade par
      const data = range(n).map(() => r.int(1, L.max));
      const st = stats(data);
      if (!goodSet(st, L)) continue;
      if (need === 'mean' && st.mean % 1 === 0) continue;
      if (need === 'median' && st.median % 1 === 0) continue;
      return { data, st };
    }
    return null;
  }

  /** Os conjuntos da partida (listas de dados na ordem sorteada). */
  function makeSets(level, r) {
    const L = LEVELS[level];
    const needs = L.half ? ['mean', 'median'] : [];
    for (let tries = 0; tries < 300; tries++) {
      const sets = [];
      for (let i = 0; i < L.count; i++) {
        let found = null;
        for (let k = 0; k < 80 && !found; k++) {
          const c = randomSet(L, r, needs[i] || null);
          if (!c) break;
          const clash = sets.some((s) => s.st.mode === c.st.mode || s.st.mean === c.st.mean || s.st.median === c.st.median);
          if (!clash) found = c;
        }
        if (!found) break;
        sets.push(found);
      }
      if (sets.length === L.count) return r.shuffle(sets).map((s) => s.data);
    }
    throw new Error('Quebra-cabeça estatístico: não deu para sortear os conjuntos');
  }

  /* ---------- Estado ---------- */
  let host = null;
  let ctrl = null;
  let dragger = null;
  let ui = null;
  let state = null;
  let flash = null;           // mensagem curta da última ação { html, tone }
  let opener = null;          // quem abriu o rascunho (recebe o foco de volta)

  const kindOf = (p) => Math.floor(p / state.count);            // 0 moda, 1 média, 2 mediana
  const setOf = (p) => p % state.count;
  const pieceId = (k, s) => k * state.count + s;
  const pieceValue = (p) => valueOf(state.info[setOf(p)], KINDS[kindOf(p)]);
  const slotValue = (s, k) => valueOf(state.info[s], KINDS[k]);

  function where(p) {
    for (let s = 0; s < state.count; s++) {
      const k = state.slots[s].indexOf(p);
      if (k >= 0) return { set: s, kind: k };
    }
    return null;
  }

  /** '' (incompleto), 'ok' (certo, travado) ou 'bad' (cheio com peça errada). Compara pelo valor. */
  function setState(s) {
    const row = state.slots[s];
    if (row.some((p) => p === null)) return '';
    return row.every((p, k) => pieceValue(p) === slotValue(s, k)) ? 'ok' : 'bad';
  }
  const locked = (s) => setState(s) === 'ok';

  function newState(level, sets, trayOrder) {
    const count = sets.length;
    return {
      level, count, sets, trayOrder,
      info: sets.map(stats),
      slots: range(count).map(() => [null, null, null]),
      hintStage: Array(count).fill(0),
      blink: null,
      selected: null,
      pick: null,
      solved: false,
    };
  }

  /* ---------- Desenho ---------- */
  const SIZE = {
    normal: { DH: 38, SH: 50, r: 9, rk: 8, yk: 28, ty: 0, num: 23, kind: 10.5, label: 12.5, bub: 10.5 },
    tall: { DH: 46, SH: 66, r: 10, rk: 9, yk: 38, ty: 14, num: 28, kind: 12, label: 14, bub: 12 },
  };
  const W = 324;
  const size = () => (state.count === 3 ? SIZE.tall : SIZE.normal);
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const txt = (cls, x, y, t, fs) => `<text class="${cls}" x="${x}" y="${y}" font-size="${fs}" text-anchor="middle">${esc(t)}</text>`;

  function dataFont(text, tall) {
    const fs = text.length > 31 ? 14.5 : text.length > 24 ? 16 : text.length > 17 ? 18.5 : 21;
    return tall ? fs + 3 : fs;
  }

  /** SVG de um conjunto: peça de dados + três encaixes. */
  function setSvg(s) {
    const Z = size();
    const tall = Z === SIZE.tall;
    const { piecePath, dataPath } = JM.icons.shapes;
    const st = setState(s);
    const sel = state.selected;
    const text = state.sets[s].join(', ');
    let o = '';
    KINDS.forEach((kind, k) => {
      const x = (k * W) / 3;
      const cx = x + W / 6;
      const d = piecePath(kind, x, Z.DH, W / 3, Z.SH, Z.r, Z.rk, Z.yk, [0, 0, k === 2 ? 12 : 0, k === 0 ? 12 : 0]);
      const p = state.slots[s][k];
      const hint = state.blink && state.blink.set === s && state.blink.kind === k ? ' is-hint' : '';
      if (p !== null) {
        o += `<path class="mm-slot is-full${hint}" d="${d}"/>`;
        o += txt('mm-num', cx, Z.DH + 34 + Z.ty, fmt(pieceValue(p)), Z.num);
        o += txt('mm-kind', cx, Z.DH + 46 + Z.ty + (tall ? 3 : 0), NAMES[kind], Z.kind);
      } else {
        const target = st !== 'ok' && ((sel !== null && kindOf(sel) === k) || (state.pick && state.pick.set === s && state.pick.kind === k));
        o += `<path class="mm-slot is-empty${target ? ' is-target' : ''}${hint}" d="${d}"/>`;
        o += txt('mm-label', cx, Z.DH + 38 + Z.ty, NAMES[kind], Z.label);
      }
    });
    o += `<path class="mm-data" d="${dataPath(0, 0, W, Z.DH, Z.r, 12)}"/>`;
    const cy = Z.DH / 2;
    o += `<circle class="mm-bubble" cx="22" cy="${cy}" r="${Z.bub}"/>`;
    if (st === 'ok') o += `<path class="mm-mark" d="M16.5 ${cy + 0.5} L20.5 ${cy + 4.5} L28 ${cy - 4}"/>`;
    else if (st === 'bad') o += `<path class="mm-mark" d="M17.5 ${cy - 4.5} L26.5 ${cy + 4.5} M26.5 ${cy - 4.5} L17.5 ${cy + 4.5}"/>`;
    else o += txt('mm-bubble-n', 22, cy + 5, s + 1, 14);
    o += txt('mm-data-text', W / 2 + 6, cy + (tall ? 8 : 7), text, dataFont(text, tall));
    return o;
  }

  /** Peça solta (bandeja e fantasma do arraste). */
  function pieceSvg(p, { ghost = false, sel = false } = {}) {
    const w = state.count === 3 ? 70 : 50;
    const h = 38;
    const pad = 7;
    const d = JM.icons.shapes.piecePath(KINDS[kindOf(p)], pad, pad - 2, w, h, 6.5, 5.5, 25, [8, 8, 8, 8]);
    let o = `<svg class="mm-piece-svg" viewBox="0 0 ${w + pad * 2} ${h + pad * 2 - 2}" aria-hidden="true" focusable="false">`;
    if (ghost) return `${o}<path class="mm-piece-shape is-used" d="${d}"/></svg>`;
    if (sel) o += `<path class="mm-piece-ring" d="${d}"/>`;
    o += `<path class="mm-piece-shape" d="${d}"/>`;
    const label = fmt(pieceValue(p));
    // Com vírgula (15,5) a parte ",5" fica menor, para o número não encostar nos furos da peça.
    const [int, dec] = label.split(',');
    if (dec !== undefined) {
      const fs = w < 60 ? (int.length > 1 ? 16.5 : 18) : 18.5;
      o += `<text class="mm-piece-num" x="${pad + w / 2}" y="${pad + 26}" font-size="${fs}" text-anchor="middle">${esc(int)}<tspan font-size="${Math.round(fs * 0.78 * 10) / 10}">,${esc(dec)}</tspan></text>`;
    } else {
      o += txt('mm-piece-num', pad + w / 2, pad + 26, label, 18.5);
    }
    return `${o}</svg>`;
  }

  /* ---------- Montagem da tela (uma vez por partida) ---------- */
  function build() {
    const Z = size();
    const VH = Z.DH + Z.SH + 6;
    ui.board.replaceChildren();
    ui.board.dataset.n = state.count;
    ui.board.style.setProperty('--n', state.count);
    ui.board.style.setProperty('--vh', VH);
    ui.sets = range(state.count).map((s) => {
      const box = htmlEl('div', 'mm-set');
      box.dataset.set = s;
      const svg = JM.util.svgEl('svg', { class: 'mm-svg', viewBox: `-3 -3 ${W + 6} ${VH}`, 'aria-hidden': 'true', focusable: 'false' });
      const data = htmlEl('button', 'mm-hit mm-hit--data');
      data.type = 'button';
      data.dataset.set = s;
      data.style.cssText = `left:${(3 / 330) * 100}%;width:${(W / 330) * 100}%;top:0;height:${((Z.DH + 3) / VH) * 100}%`;
      const slots = KINDS.map((kind, k) => {
        const b = htmlEl('button', 'mm-hit mm-hit--slot');
        b.type = 'button';
        b.dataset.set = s;
        b.dataset.kind = k;
        b.style.cssText = `left:${((3 + (k * W) / 3) / 330) * 100}%;width:${(W / 3 / 330) * 100}%;top:${((Z.DH + 3) / VH) * 100}%;height:${(Z.SH / VH) * 100}%`;
        return b;
      });
      box.append(svg, data, ...slots);
      ui.board.appendChild(box);
      return { box, svg, data, slots };
    });
    ui.rows.forEach((row, k) => {
      const list = $('.mm-row-pieces', row);
      list.replaceChildren();
      list.style.setProperty('--per', state.count);
      list.style.setProperty('--pw', state.count === 3 ? 84 : 64);
      state.trayOrder[k].forEach((s) => {
        const b = htmlEl('button', 'mm-piece');
        b.type = 'button';
        b.dataset.piece = pieceId(k, s);
        list.appendChild(b);
      });
    });
    ui.screen.dataset.level = state.level;
  }

  /* ---------- Pintura (a cada mudança) ---------- */
  function message() {
    if (state.solved) return { html: 'Todos os conjuntos estão certos!', tone: 'ok' };
    if (flash) return flash;
    if (state.selected !== null) {
      const name = LOWER[KINDS[kindOf(state.selected)]];
      return { html: `Peça de <b>${name}</b>: toque num espaço de ${name}.`, tone: '' };
    }
    if (state.pick) {
      const name = LOWER[KINDS[state.pick.kind]];
      return { html: `Espaço de <b>${name}</b>: toque numa peça de ${name}.`, tone: '' };
    }
    const bad = range(state.count).find((s) => setState(s) === 'bad');
    if (bad !== undefined) return { html: `<b>Conjunto ${bad + 1}:</b> tem peça errada. Troque e confira.`, tone: 'bad' };
    return { html: DEFAULT_TIP, tone: '' };
  }

  function paint() {
    const active = document.activeElement;
    range(state.count).forEach((s) => {
      const st = setState(s);
      const view = ui.sets[s];
      view.box.classList.toggle('is-ok', st === 'ok');
      view.box.classList.toggle('is-bad', st === 'bad');
      view.svg.innerHTML = setSvg(s);
      const lock = st === 'ok' || state.solved;
      const situation = st === 'ok' ? ', certo' : st === 'bad' ? ', tem peça errada' : '';
      view.data.setAttribute('aria-label', `Conjunto ${s + 1}: ${state.sets[s].join(', ')}${situation}. Abrir o rascunho`);
      view.data.disabled = lock;
      view.slots.forEach((b, k) => {
        const p = state.slots[s][k];
        const name = LOWER[KINDS[k]];
        b.setAttribute('aria-label', `Espaço de ${name} do conjunto ${s + 1}, ${p === null ? 'vazio' : `peça ${fmt(pieceValue(p))}`}`);
        b.disabled = lock;
        if (p !== null && !lock) b.dataset.piece = p;
        else delete b.dataset.piece;
        b.classList.toggle('is-target', !lock && p === null && ((state.selected !== null && kindOf(state.selected) === k) || (!!state.pick && state.pick.set === s && state.pick.kind === k)));
      });
    });
    let left = 0;
    ui.rows.forEach((row, k) => {
      row.classList.toggle('is-active', !!state.pick && state.pick.kind === k);
      $$('.mm-piece', row).forEach((b) => {
        const p = Number(b.dataset.piece);
        const used = where(p) !== null;
        const sel = state.selected === p;
        if (!used) left += 1;
        const key = `${used ? 'u' : 'f'}${sel ? 's' : ''}`;
        if (b.dataset.look !== key) {
          b.innerHTML = pieceSvg(p, { ghost: used, sel });
          b.dataset.look = key;
        }
        b.disabled = used || state.solved;
        b.classList.toggle('is-used', used);
        b.classList.toggle('is-selected', sel);
        b.classList.toggle('is-hint', !used && !!state.blink && state.blink.piece === p);
        b.setAttribute('aria-pressed', String(sel));
        if (used) b.setAttribute('aria-hidden', 'true');
        else b.removeAttribute('aria-hidden');
        b.setAttribute('aria-label', `Peça de ${LOWER[KINDS[k]]}, valor ${fmt(pieceValue(p))}, ${used ? 'usada' : 'não usada'}`);
      });
    });
    ui.left.textContent = `${left} de ${state.count * 3}`;
    const m = message();
    if (ui.status.innerHTML !== m.html) ui.status.innerHTML = m.html;
    ui.status.dataset.tone = m.tone;
    // o foco não se perde quando o botão focado fica desabilitado
    if (active && active.disabled && ui.screen.contains(active)) focusFirst();
  }

  function focusFirst() {
    const el = $$('.mm-hit, .mm-piece', ui.screen).find((b) => !b.disabled);
    el?.focus({ preventScroll: true });
  }

  /* ---------- Ações ---------- */
  function changed() {
    paint();
    host.changed();
  }

  function finish() {
    state.solved = true;
    state.selected = null;
    state.pick = null;
    state.blink = null;
    flash = null;
    closeScratch();
    paint();
    ui.trayArea.hidden = true;
    host.solved({});
  }

  /** Encaixa a peça p no espaço (s, k). Se o espaço tinha outra peça, ela volta para a mão. */
  function place(p, s, k) {
    if (state.solved || locked(s) || kindOf(p) !== k) return false;
    const from = where(p);
    state.selected = null;
    state.pick = null;
    flash = null;
    if (from && from.set === s && from.kind === k) {
      changed();
      return true;
    }
    if (from) state.slots[from.set][from.kind] = null;
    state.slots[s][k] = p;
    if (state.blink && state.blink.piece === p && state.blink.set === s && state.blink.kind === k) state.blink = null;
    const st = setState(s);
    if (st === 'ok') {
      host.sound('place');
      if (range(state.count).every(locked)) {
        host.changed();
        finish();
        return true;
      }
      flash = { html: `<b>Conjunto ${s + 1}</b> certo! Ele fica travado.`, tone: 'ok' };
      if (state.blink && state.blink.set === s) state.blink = null;
    } else if (st === 'bad') {
      host.sound('error');
      flash = { html: `<b>Conjunto ${s + 1}:</b> tem peça errada. Troque e confira.`, tone: 'bad' };
    } else {
      host.sound('place');
    }
    changed();
    return true;
  }

  /** Devolve à mão uma peça encaixada (num conjunto que ainda não está certo). */
  function giveBack(p) {
    const at = where(p);
    if (!at || state.solved || locked(at.set)) return;
    state.slots[at.set][at.kind] = null;
    state.selected = null;
    flash = null;
    changed();
  }

  /** Toque (ou Enter) numa peça: da mão escolhe; encaixada volta para a mão. */
  function pieceAction(p) {
    if (state.solved) return;
    const at = where(p);
    if (at) {
      if (locked(at.set)) return;
      if (state.selected !== null && state.selected !== p && kindOf(state.selected) === at.kind) {
        place(state.selected, at.set, at.kind);
        return;
      }
      giveBack(p);
      return;
    }
    if (state.pick && state.pick.kind === kindOf(p)) {
      place(p, state.pick.set, state.pick.kind);
      return;
    }
    state.selected = state.selected === p ? null : p;
    state.pick = null;
    flash = null;
    paint();
  }

  /** Toque (ou Enter) num espaço. */
  function slotAction(s, k) {
    if (state.solved || locked(s)) return;
    const occupant = state.slots[s][k];
    if (state.selected !== null) {
      if (kindOf(state.selected) === k) {
        place(state.selected, s, k);
        return;
      }
      const name = LOWER[KINDS[kindOf(state.selected)]];
      flash = { html: `Esse espaço é de <b>${LOWER[KINDS[k]]}</b>; a peça é de ${name}.`, tone: '' };
      paint();
      return;
    }
    if (occupant !== null) {
      giveBack(occupant);
      return;
    }
    const same = state.pick && state.pick.set === s && state.pick.kind === k;
    state.pick = same ? null : { set: s, kind: k };
    flash = null;
    paint();
  }

  function cancel() {
    if (state.selected === null && !state.pick) return;
    state.selected = null;
    state.pick = null;
    flash = null;
    paint();
  }

  /* ---------- Rascunho ---------- */
  function fillScratch(s) {
    const st = state.info[s];
    const d = ui.scratch;
    $('#mmm-rascunho-conjunto', d).textContent = `Conjunto ${s + 1}`;
    const chips = (list, mids = []) => list.map((v, i) => {
      const li = htmlEl('li', mids.includes(i) ? 'is-mid' : '', fmt(v));
      return li;
    });
    $('#mmm-rascunho-dados', d).replaceChildren(...chips(state.sets[s]));
    const stage = state.hintStage[s];
    const order = $('#mmm-rascunho-ordem', d);
    order.hidden = stage < 1;
    if (stage >= 1) {
      const mids = st.n % 2 ? [(st.n - 1) / 2] : [st.n / 2 - 1, st.n / 2];
      $('#mmm-rascunho-ordem-titulo', d).textContent = `Em ordem crescente (Dica 1) · ${st.n} dados`;
      const list = $('#mmm-rascunho-ordenados', d);
      list.replaceChildren(...chips(st.sorted, mids));
      list.setAttribute('aria-label', `Em ordem crescente: ${st.sorted.join(', ')}. ${mids.length === 1 ? 'A ficha do meio está marcada.' : 'As duas fichas do meio estão marcadas.'}`);
    }
    const mean = $('#mmm-rascunho-media', d);
    mean.hidden = stage < 2;
    if (stage >= 2) {
      mean.replaceChildren(htmlEl('strong', '', 'Média (Dica 2): '), `soma = ${st.sum} · ${st.n} dados · ${st.sum} ÷ ${st.n}`);
    }
  }

  function openScratch(s) {
    if (state.solved || locked(s)) return;
    fillScratch(s);
    ui.scratch.dataset.set = s;
    if (!ui.scratch.open) {
      opener = document.activeElement && ui.screen.contains(document.activeElement) ? document.activeElement : ui.sets[s].data;
      // showModal direto: o rascunho faz parte do jogo, então o cronômetro continua andando
      ui.scratch.showModal();
      $('[data-close]', ui.scratch)?.focus({ preventScroll: true });
    }
  }

  function closeScratch() {
    if (ui?.scratch?.open) ui.scratch.close();
  }

  function onScratchClose() {
    delete ui.scratch.dataset.set;
    const back = opener && opener.isConnected && !opener.disabled ? opener : null;
    opener = null;
    if (back) back.focus({ preventScroll: true });
    else if (state && !state.solved) focusFirst();
  }

  /* ---------- Dicas ---------- */
  /** 1ª ordena os dados; 2ª mostra a conta da média; 3ª (e as seguintes) pisca a peça certa e o seu espaço. */
  function useHint() {
    if (!state || state.solved) return false;
    const openSet = ui.scratch.open ? Number(ui.scratch.dataset.set) : null;
    let s = openSet !== null && !locked(openSet) ? openSet : null;
    if (s === null && state.pick && !locked(state.pick.set)) s = state.pick.set;
    if (s === null) s = range(state.count).find((i) => !locked(i));
    if (s === undefined || s === null) return false;
    const stage = state.hintStage[s];
    state.hintStage[s] = Math.min(stage + 1, 3);
    if (stage === 0) {
      flash = { html: `Dica 1: os dados do <b>conjunto ${s + 1}</b> em ordem.`, tone: '' };
      paint();
      openScratch(s);
    } else if (stage === 1) {
      flash = { html: `Dica 2: a conta da média do <b>conjunto ${s + 1}</b>.`, tone: '' };
      paint();
      openScratch(s);
    } else {
      // próximo espaço vazio do conjunto (ou um com peça errada)
      const k = [0, 1, 2].find((i) => state.slots[s][i] === null) ?? [0, 1, 2].find((i) => pieceValue(state.slots[s][i]) !== slotValue(s, i));
      const p = pieceId(k, s);
      state.blink = { piece: p, set: s, kind: k };
      state.selected = where(p) ? null : p;
      state.pick = null;
      flash = { html: 'A peça que pisca vai no espaço que pisca.', tone: '' };
      closeScratch();
      paint();
      JM.util.scrollNear(ui.trayArea.querySelector(`[data-piece="${p}"]`));
    }
    return true;
  }

  /* ---------- Teclado: setas entre peças e espaços ---------- */
  function navRows() {
    const rows = [];
    ui.sets.forEach((v) => {
      rows.push([v.data]);
      rows.push(v.slots);
    });
    ui.rows.forEach((row) => rows.push($$('.mm-piece', row)));
    return rows.map((r) => r.filter((b) => !b.disabled)).filter((r) => r.length);
  }

  function onArrow(event) {
    const rows = navRows();
    const cur = document.activeElement;
    let r = rows.findIndex((row) => row.includes(cur));
    if (r < 0) {
      rows[0]?.[0]?.focus();
      return;
    }
    let c = rows[r].indexOf(cur);
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      c += event.key === 'ArrowRight' ? 1 : -1;
      if (c < 0 && r > 0) { r -= 1; c = rows[r].length - 1; }
      else if (c >= rows[r].length && r < rows.length - 1) { r += 1; c = 0; }
      c = Math.max(0, Math.min(rows[r].length - 1, c));
      rows[r][c].focus();
      return;
    }
    const to = r + (event.key === 'ArrowDown' ? 1 : -1);
    if (to < 0 || to >= rows.length) return;
    const box = cur.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const best = rows[to].reduce((a, b) => {
      const da = Math.abs(a.getBoundingClientRect().left + a.getBoundingClientRect().width / 2 - x);
      const db = Math.abs(b.getBoundingClientRect().left + b.getBoundingClientRect().width / 2 - x);
      return db < da ? b : a;
    });
    best.focus();
  }

  /* ---------- Ouvintes ---------- */
  function slotUnder(x, y) {
    const el = document.elementFromPoint(x, y)?.closest?.('.mm-hit--slot');
    return el && ui.board.contains(el) ? el : null;
  }

  function bind() {
    const { signal } = ctrl;
    dragger = kit.createPointerDrag({
      signal,
      roots: [ui.board, ui.tray],
      selector: '[data-piece]:not(:disabled)',
      enabled: () => !state.solved,
      onTap: pieceAction,
      begin(d) {
        const rect = d.el.getBoundingClientRect();
        const ghost = htmlEl('div', 'mm-ghost');
        ghost.innerHTML = pieceSvg(d.piece, { sel: true });
        const w = state.count === 3 ? 84 : 64;
        ghost.style.width = `${w}px`;
        ghost.style.height = '50px';
        d.dx = w / 2;
        d.dy = 25;
        if (rect.width < w) d.dx = d.x0 - rect.left;
        ui.screen.appendChild(ghost);
        d.ghost = ghost;
        state.selected = d.piece;
        state.pick = null;
        flash = null;
        paint();
      },
      move(d) {
        d.ghost.style.transform = `translate(${(d.x - d.dx).toFixed(1)}px, ${(d.y - d.dy).toFixed(1)}px)`;
        const el = slotUnder(d.x, d.y);
        const s = el ? Number(el.dataset.set) : null;
        const k = el ? Number(el.dataset.kind) : null;
        d.target = el && k === kindOf(d.piece) && !locked(s) ? { set: s, kind: k } : null;
        const rect = ui.trayArea.getBoundingClientRect();
        d.overTray = !d.target && d.x >= rect.left && d.x <= rect.right && d.y >= rect.top && d.y <= rect.bottom;
        ui.sets.forEach((v, i) => v.slots.forEach((b, j) => b.classList.toggle('is-drop', !!d.target && d.target.set === i && d.target.kind === j)));
        ui.trayArea.classList.toggle('is-drop', d.overTray && where(d.piece) !== null);
      },
      clear() {
        ui.trayArea.classList.remove('is-drop');
        ui.sets.forEach((v) => v.slots.forEach((b) => b.classList.remove('is-drop')));
      },
      drop(d) {
        if (d.target) place(d.piece, d.target.set, d.target.kind);
        else if (d.overTray && where(d.piece)) giveBack(d.piece);
        else paint();
      },
    });

    ui.board.addEventListener('click', (event) => {
      if (dragger.suppressClick) return;
      const btn = event.target.closest('.mm-hit');
      if (!btn || btn.disabled) return;
      const s = Number(btn.dataset.set);
      if (btn.classList.contains('mm-hit--data')) {
        openScratch(s);
        return;
      }
      // toque de dedo/mouse numa peça encaixada já foi tratado pelo arraste (onTap)
      if (btn.dataset.piece !== undefined && event.detail !== 0) return;
      slotAction(s, Number(btn.dataset.kind));
    }, { signal });

    ui.tray.addEventListener('click', (event) => {
      const btn = event.target.closest('.mm-piece');
      if (!btn || btn.disabled || dragger.suppressClick) return;
      if (event.detail === 0) pieceAction(Number(btn.dataset.piece));   // teclado (Enter ou Espaço)
    }, { signal });

    ui.screen.addEventListener('keydown', (event) => {
      if (!event.target.closest?.('.mm-hit, .mm-piece')) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        event.preventDefault();
        onArrow(event);
      }
    }, { signal });

    document.addEventListener('keydown', (event) => {
      if (!state || state.solved || JM.dialogs.anyOpen() || event.key !== 'Escape') return;
      if (document.body.dataset.screen !== 'jogo-mmm') return;
      cancel();
    }, { signal });

    ui.scratch.addEventListener('close', onScratchClose, { signal });
  }

  /* ---------- Contrato ---------- */
  function init(config, h) {
    host = h;
    ctrl = new AbortController();
    const screen = h.screen;
    ui = {
      screen,
      status: $('#mmm-status', screen),
      board: $('#mmm-mesa', screen),
      trayArea: $('#mmm-bandeja-area', screen),
      tray: $('#mmm-bandeja', screen),
      left: $('#mmm-restantes', screen),
      rows: $$('.mm-row', screen),
      scratch: $('#mmm-rascunho'),
      sets: [],
    };
    flash = null;
    opener = null;
    const level = LEVELS[config.difficulty] ? config.difficulty : 'medio';
    state = newState(level, [], [[], [], []]);
    bind();
    if (!config.restoring) {
      const r = h.rng();
      const sets = makeSets(level, r);
      const trayOrder = KINDS.map(() => r.shuffle(range(sets.length)));
      state = newState(level, sets, trayOrder);
      build();
      clearProgress();
    }
  }

  function clearProgress() {
    dragger?.cancel();
    closeScratch();
    state.slots = range(state.count).map(() => [null, null, null]);
    state.hintStage = Array(state.count).fill(0);
    state.blink = null;
    state.selected = null;
    state.pick = null;
    state.solved = false;
    flash = null;
    ui.trayArea.hidden = false;
    paint();
  }

  function getState() {
    const { level, sets, trayOrder, slots, hintStage, blink, selected, pick } = state;
    return { puzzle: { level, sets }, trayOrder, slots, hintStage, blink, selected, pick };
  }

  /** Confere a partida salva; qualquer coisa estranha lança erro (a sessão começa uma nova). */
  function validate(saved) {
    const fail = (why) => { throw new Error(`Partida salva inválida: ${why}`); };
    if (!saved || typeof saved !== 'object' || !saved.puzzle || typeof saved.puzzle !== 'object') fail('sem partida');
    const { level, sets } = saved.puzzle;
    const L = LEVELS[level];
    if (!L || !Array.isArray(sets) || sets.length !== L.count) fail('conjuntos');
    const info = sets.map((data) => {
      if (!Array.isArray(data) || data.length < L.n[0] || data.length > L.n[1] || !data.every((v) => Number.isInteger(v) && v >= 1 && v <= L.max)) fail('dados');
      const st = stats(data);
      if (!goodSet(st, L)) fail('regras');
      return st;
    });
    const count = sets.length;
    const total = count * 3;
    const perm = (a) => Array.isArray(a) && a.length === count && [...a].sort((x, y) => x - y).every((v, i) => v === i);
    if (!Array.isArray(saved.trayOrder) || saved.trayOrder.length !== 3 || !saved.trayOrder.every(perm)) fail('bandeja');
    if (!Array.isArray(saved.slots) || saved.slots.length !== count) fail('espaços');
    const seen = new Set();
    saved.slots.forEach((row) => {
      if (!Array.isArray(row) || row.length !== 3) fail('espaços');
      row.forEach((p, k) => {
        if (p === null) return;
        if (!Number.isInteger(p) || p < 0 || p >= total || Math.floor(p / count) !== k || seen.has(p)) fail('peça');
        seen.add(p);
      });
    });
    const okIndex = (v, max) => Number.isInteger(v) && v >= 0 && v < max;
    const hintStage = Array.isArray(saved.hintStage) && saved.hintStage.length === count && saved.hintStage.every((v) => okIndex(v, 4)) ? saved.hintStage : Array(count).fill(0);
    const b = saved.blink;
    const blink = b && okIndex(b.piece, total) && okIndex(b.set, count) && okIndex(b.kind, 3) ? { piece: b.piece, set: b.set, kind: b.kind } : null;
    const selected = okIndex(saved.selected, total) && !seen.has(saved.selected) ? saved.selected : null;
    const pick = saved.pick && okIndex(saved.pick.set, count) && okIndex(saved.pick.kind, 3) ? { set: saved.pick.set, kind: saved.pick.kind } : null;
    return { level, sets: sets.map((d) => d.slice()), info, trayOrder: saved.trayOrder.map((a) => a.slice()), slots: saved.slots.map((r) => r.slice()), hintStage: hintStage.slice(), blink, selected, pick };
  }

  function restoreState(saved) {
    const v = validate(saved);
    state = newState(v.level, v.sets, v.trayOrder);
    Object.assign(state, { slots: v.slots, hintStage: v.hintStage, blink: v.blink, selected: v.selected, pick: v.pick });
    if (range(state.count).every(locked)) throw new Error('Partida salva já resolvida');
    flash = null;
    build();
    ui.trayArea.hidden = false;
    paint();
  }

  function destroy() {
    dragger?.cancel();
    closeScratch();
    ctrl?.abort();
    $$('.mm-ghost').forEach((g) => g.remove());
  }

  JM.registerGame({
    id: 'mmm',
    blurb: 'Cada conjunto de dados tem três encaixes: encontre a moda, a média e a mediana dele.',
    order: 9,
    slug: 'quebra-cabeca-estatistico',
    param: 'estatistico',
    code: 'QE',
    name: 'Quebra-cabeça estatístico',
    color: 'var(--mmm)',
    screen: 'jogo-mmm',
    help: 'ajuda-mmm',
    modes: [],
    levels: true,
    hintsLabel: 'Dicas usadas',
    levelHints: {
      facil: '3 conjuntos, números até 9, resultados inteiros.',
      medio: '4 conjuntos, números até 30, média e mediana podem ter meio (x,5).',
      dificil: '4 conjuntos maiores, números até 60, média e mediana com meio.',
    },
    cardNote: 'Fácil: 3 conjuntos, números até 9. Médio: 4 conjuntos, com média e mediana de meio em meio. Difícil: conjuntos maiores e números mais altos.',
    subtitle: (c) => (LEVELS[c.difficulty] ? `${LEVELS[c.difficulty].count} conjuntos` : ''),
    fullWinArt: true,
    restartMessage: 'Todas as peças voltaram para a mão.',
    describe: (c) => `Quebra-cabeça estatístico, ${JM.LEVELS[c.difficulty].toLowerCase()}`,
    winText: () => 'Você completou o Quebra-cabeça estatístico.',

    init,
    getState,
    restoreState,
    useHint,
    restart: clearProgress,
    destroy,

    internals: {
      LEVELS, KINDS, stats, goodSet, makeSets, valueOf, fmt,
      get state() { return state; },
      paint: () => paint(),
      place: (p, s, k) => place(p, s, k),
      pieceId: (k, s) => pieceId(k, s),
      setState: (s) => setState(s),
      openScratch: (s) => openScratch(s),
    },
  });
})(window.JM);
