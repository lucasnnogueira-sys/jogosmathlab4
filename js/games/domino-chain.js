/* =====================================================================
   js/games/domino-chain.js — motor dos dominós em fila
   ---------------------------------------------------------------------
   Usado pelo Dominó de frações e pelo Dominó dos gráficos. Uma fila vai
   do "Início" ao "Fim"; o lado direito de cada dominó encosta no lado
   esquerdo do próximo, e as pontas que se tocam precisam "valer o mesmo"
   (quem diz o que vale o mesmo é cada jogo, pela função same).

   Montagem (valores v0..vN, todos diferentes, então só há uma fila certa):
     Início = v0 (forma A) | dominó i = [v_i (forma B) | v_i+1 (forma A)] | Fim = vN (forma B)

   O jogo informa, em JM.dominoChain(spec):
     ids          ids dos elementos da tela (fila, bandeja, botões, status…)
     count(cfg)   quantos dominós a partida tem
     create(cfg, r)  monta { start, end, pieces: [{ halves: [a, b] }] }
     same(a, b)   true se as duas pontas combinam
     repEl(rep)   desenha uma ponta; repText(rep) a descreve para leitores de tela
     messages     { ok, bad } textos da linha de status
     onPuzzle(p)  (opcional) chamado quando uma partida é montada ou retomada
   e recebe de volta init, getState, restoreState, useHint, restart e destroy
   no formato do contrato dos jogos (veja js/core/registry.js).
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, $$, range, htmlEl, toast, scrollNear } = JM.util;
  const kit = JM.kit;

  JM.dominoChain = function dominoChain(spec) {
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
        if (!spec.same(left, a)) return 'bad';
        left = b;
      }
      return spec.same(left, state.puzzle.end) ? 'ok' : 'bad';
    }

    function init(config, h) {
      host = h;
      ctrl = new AbortController();
      const screen = h.screen;
      const id = spec.ids;
      ui = {
        screen,
        track: $(`#${id.track}`, screen),
        tray: $(`#${id.tray}`, screen),
        trayArea: $(`#${id.trayArea}`, screen),
        flip: $(`#${id.flip}`, screen),
        giveBack: $(`#${id.giveBack}`, screen),
      };
      setStatus = kit.statusLine($(`#${id.status}`, screen));
      bannerCtl = kit.banner($(`#${id.banner}`, screen));
      const count = spec.count(config);
      state = { mode: config.mode, level: config.difficulty, count, puzzle: null, place: [], slotOf: [], flip: [], initialFlip: [], trayOrder: [], selected: null, hintPiece: null, solved: false };
      ui.track.dataset.count = count;
      bind();
      if (!config.restoring) {
        const r = h.rng();
        state.puzzle = spec.create(config, r);
        state.trayOrder = r.shuffle(range(count));
        state.initialFlip = range(count).map(() => r.chance());
        spec.onPuzzle?.(state.puzzle);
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
      ui.track.dataset.count = state.count;
      state.slotOf = Array(state.count).fill(null);
      state.place.forEach((slot, piece) => { if (slot !== null) state.slotOf[slot] = piece; });
      spec.onPuzzle?.(state.puzzle);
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
        half.appendChild(spec.repEl(rep));
        button.appendChild(half);
      });
      button.setAttribute('aria-label', `Dominó: ${spec.repText(halves[0])} e ${spec.repText(halves[1])}`);
      button.setAttribute('aria-pressed', String(state.selected === piece));
      if (state.selected === piece) button.classList.add('is-selected');
      if (state.hintPiece === piece) button.classList.add('is-hint');
      if (state.solved) button.tabIndex = -1;
      return button;
    }

    function endEl(caption, rep, label) {
      const item = htmlEl('li', 'dom-item');
      if (caption) item.appendChild(htmlEl('span', 'dom-caption', caption));
      const tile = htmlEl('div', 'dom-end');
      tile.setAttribute('role', 'img');
      tile.setAttribute('aria-label', `${label}: ${spec.repText(rep)}`);
      tile.appendChild(spec.repEl(rep));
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
      const active = document.activeElement;
      const focused = active && (ui.track.contains(active) || ui.tray.contains(active))
        ? active.closest('[data-piece], [data-slot]') : null;
      const focusKey = focused ? (focused.dataset.piece !== undefined ? `p${focused.dataset.piece}` : `s${focused.dataset.slot}`) : null;

      ui.track.replaceChildren(endEl('Início', state.puzzle.start, 'Início da fila'));
      slotEls = [];
      const next = state.solved ? -1 : state.slotOf.findIndex((p) => p === null);   // encaixe da vez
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
        if (slot === next) box.classList.add('is-next');
        if (piece !== null) box.appendChild(dominoEl(piece));
        slotEls[slot] = box;
        item.appendChild(box);
        ui.track.appendChild(item);
      }
      if (spec.endLabelBelow) {
        // peça fixa de Fim no último encaixe, com "Fim" embaixo (espelho do "Início" em cima)
        ui.track.appendChild(endEl('', state.puzzle.end, 'Fim da fila'));
        const fim = htmlEl('li', 'dom-fim', 'Fim');
        fim.setAttribute('aria-hidden', 'true');
        ui.track.appendChild(fim);
      } else ui.track.appendChild(endEl('Fim', state.puzzle.end, 'Fim da fila'));

      ui.tray.replaceChildren();
      const inTray = state.trayOrder.filter((piece) => state.place[piece] === null);
      inTray.forEach((piece) => ui.tray.appendChild(dominoEl(piece)));
      ui.tray.classList.toggle('is-empty', inTray.length === 0);

      ui.track.classList.toggle('is-wrong', result === 'bad');
      ui.track.classList.toggle('is-solved', result === 'ok');
      if (result === 'ok') setStatus(spec.messages.ok, 'ok');
      else if (result === 'bad') setStatus(spec.messages.bad, 'bad');
      else if (spec.quietStatus) setStatus('');   // sem texto de instrução: a trilha sobe e cabe inteira
      else if (state.selected === null) setStatus('Arraste um dominó até um espaço ou toque nele e depois no espaço.');
      else setStatus('Toque num espaço vazio para colocar o dominó. Dois toques nele fazem virar.');
      const selectedActive = state.selected !== null && !state.solved;
      ui.flip.disabled = !selectedActive;
      ui.giveBack.disabled = !(selectedActive && state.place[state.selected] !== null);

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

    function slotIn(el) {
      const slotEl = el?.closest?.('[data-slot]');
      return slotEl && ui.track.contains(slotEl) ? slotEl : null;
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
          const slotEl = slotIn(document.elementFromPoint(d.x, d.y));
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
        const slotEl = slotIn(event.target);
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
        const slotEl = slotIn(event.target);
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

    return {
      init,
      getState,
      restoreState,
      useHint,
      restart: clearProgress,
      destroy() {
        ctrl?.abort();
        bannerCtl?.stop();
      },
      evaluate: () => evaluate(),
      render: () => render(),
      get state() { return state; },
    };
  };
})(window.JM);
