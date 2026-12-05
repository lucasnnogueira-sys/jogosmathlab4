/* =====================================================================
   js/games/number-grid.js — motor das grades de algarismos (Sudoku e Kakuro)
   ---------------------------------------------------------------------
   Cuida do que os dois jogos têm em comum:
     • casas selecionáveis (toque, clique ou setas) e teclado numérico na
       tela (além do teclado físico: 1–9, Backspace/Delete, setas, N);
     • modo rascunho: anota candidatos pequenos dentro da casa;
     • destaque da linha, coluna e bloco (ou trechos) da casa selecionada
       e dos números iguais ao dela;
     • números repetidos em vermelho, dica "Revele um número", conclusão.
   Cada jogo informa: como desenhar a grade, quem são os "vizinhos" de uma
   casa e como achar conflitos. O resto é igual.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, range, htmlEl, toast, scrollNear } = JM.util;
  const kit = JM.kit;
  const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

  /**
   * spec = {
   *   ids: { board, keypad, status },
   *   cols(puzzle)             colunas da grade
   *   max(puzzle)              maior algarismo (4, 6 ou 9)
   *   isCell(puzzle, i)        false para as casas escuras do Kakuro
   *   label(puzzle, i)         "Linha 2, coluna 3"
   *   decorate(cell, puzzle, i) classes extras (bordas grossas dos blocos)
   *   blockEl(puzzle, i)       elemento das casas escuras (Kakuro)
   *   peers(puzzle, i)         casas da mesma linha/coluna/bloco (ou trechos)
   *   conflicts(values, puzzle) Set das casas com problema
   *   texts: { conflict, wrong }
   *   onPaint?(engine)         painel extra (combinações do Kakuro)
   *   countDigits?             true: apaga a tecla de um algarismo já completo
   * }
   */
  function create(spec) {
    let host = null;
    let ctrl = null;
    let ui = null;
    let state = null;
    let cells = [];
    let lastBad = 0;
    let setStatus = () => {};

    const valueAt = (i) => state.values[i];
    const editable = () => range(state.puzzle.solution.length).filter((i) => spec.isCell(state.puzzle, i) && !state.puzzle.fixed[i]);

    function init(h, puzzle) {
      host = h;
      ctrl = new AbortController();
      ui = {
        screen: h.screen,
        board: $(spec.ids.board, h.screen),
        keypad: $(spec.ids.keypad, h.screen),
      };
      setStatus = kit.statusLine($(spec.ids.status, h.screen));
      state = { puzzle: null, values: [], notes: [], hinted: [], selected: null, notesMode: false, solved: false };
      bind();
      if (puzzle) {
        state.puzzle = puzzle;
        clearProgress();
      }
    }

    function clearProgress() {
      const { solution, fixed } = state.puzzle;
      state.values = solution.map((v, i) => (fixed[i] ? v : null));
      state.notes = solution.map(() => 0);
      state.hinted = solution.map(() => false);
      state.selected = null;
      state.solved = false;
      build();
      lastBad = paint().size;
      setStatus('');
    }

    const getState = () => ({ puzzle: state.puzzle, values: state.values, notes: state.notes, hinted: state.hinted, notesMode: state.notesMode });

    function restoreState(saved) {
      Object.assign(state, {
        puzzle: saved.puzzle, values: saved.values, notes: saved.notes || saved.values.map(() => 0),
        hinted: saved.hinted, notesMode: !!saved.notesMode, selected: null, solved: false,
      });
      build();
      lastBad = paint().size;
      setStatus('');
    }

    /* ---------- Desenho ---------- */
    function build() {
      const p = state.puzzle;
      const cols = spec.cols(p);
      const max = spec.max(p);
      ui.board.replaceChildren();
      ui.board.classList.remove('is-solved', 'is-wrong');
      ui.board.dataset.n = cols;
      ui.board.style.setProperty('--n', cols);
      const grid = htmlEl('div', 'ng-grid');
      grid.setAttribute('role', 'group');
      cells = [];
      for (let i = 0; i < p.solution.length; i++) {
        if (!spec.isCell(p, i)) {
          cells[i] = null;
          grid.appendChild(spec.blockEl(p, i));
          continue;
        }
        const cell = htmlEl('button', 'ng-cell');
        cell.type = 'button';
        cell.dataset.index = i;
        cell.tabIndex = -1;
        cell.appendChild(htmlEl('span', 'ng-value'));
        if (p.fixed[i]) {
          cell.classList.add('is-fixed');
          cell.firstChild.textContent = p.solution[i];
          cell.setAttribute('aria-label', `${spec.label(p, i)}: ${p.solution[i]}, número fixo`);
        } else {
          const notes = htmlEl('span', 'ng-notes');
          notes.dataset.max = max;
          notes.setAttribute('aria-hidden', 'true');
          for (let d = 1; d <= max; d++) notes.appendChild(htmlEl('i'));
          const ghost = htmlEl('span', 'ghost');
          ghost.setAttribute('aria-hidden', 'true');
          cell.append(notes, ghost);
        }
        spec.decorate?.(cell, p, i);
        cells[i] = cell;
        grid.appendChild(cell);
      }
      ui.board.appendChild(grid);
      buildKeypad(max);
    }

    function buildKeypad(max) {
      ui.keypad.replaceChildren();
      ui.keypad.dataset.max = max;
      const digits = htmlEl('div', 'keypad-digits');
      for (let d = 1; d <= max; d++) {
        const key = htmlEl('button', 'key', String(d));
        key.type = 'button';
        key.dataset.key = String(d);
        key.setAttribute('aria-label', `Colocar ${d}`);
        digits.appendChild(key);
      }
      const tools = htmlEl('div', 'keypad-tools');
      const erase = htmlEl('button', 'key key--tool');
      erase.type = 'button';
      erase.dataset.key = 'apagar';
      erase.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/></svg><span>Apagar</span>';
      const notes = htmlEl('button', 'key key--tool key--notes');
      notes.type = 'button';
      notes.dataset.key = 'rascunho';
      notes.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 7l3 3"/></svg><span>Rascunho</span>';
      tools.append(erase, notes);
      ui.keypad.append(digits, tools);
    }

    /** Destaques, valores, rascunhos e silhuetas. Devolve as casas com problema. */
    function paint() {
      const p = state.puzzle;
      const bad = spec.conflicts(state.values, p);
      const sel = state.selected;
      const peers = sel !== null ? new Set(spec.peers(p, sel)) : new Set();
      const selValue = sel !== null ? valueAt(sel) : null;
      const firstCell = cells.findIndex((c) => c);
      cells.forEach((cell, i) => {
        if (!cell) return;
        const v = valueAt(i);
        cell.classList.toggle('is-selected', i === sel);
        cell.classList.toggle('is-peer', i !== sel && peers.has(i));
        cell.classList.toggle('is-same', i !== sel && selValue !== null && v === selValue);
        cell.classList.toggle('is-dup', bad.has(i));
        cell.tabIndex = i === (sel ?? firstCell) ? 0 : -1;
        if (p.fixed[i]) return;
        const ghostOn = state.hinted[i] && v === null;
        cell.firstChild.textContent = v === null ? '' : String(v);
        cell.classList.toggle('is-hinted', ghostOn);
        cell.querySelector('.ghost').textContent = ghostOn ? p.solution[i] : '';
        const notes = cell.querySelector('.ng-notes');
        const showNotes = v === null && !ghostOn && state.notes[i];
        notes.hidden = !showNotes;
        const marked = [];
        Array.from(notes.children).forEach((slot, k) => {
          const on = !!(state.notes[i] & (1 << (k + 1)));
          slot.textContent = on ? String(k + 1) : '';
          if (on) marked.push(k + 1);
        });
        cell.setAttribute('aria-label', `${spec.label(p, i)}: ${v === null ? 'vazia' : v}${v === null && marked.length ? `, rascunho ${marked.join(', ')}` : ''}`);
      });
      // Teclado: rascunho ligado e algarismos já completos (Sudoku)
      const notesKey = $('[data-key="rascunho"]', ui.keypad);
      notesKey.classList.toggle('is-on', state.notesMode);
      notesKey.setAttribute('aria-pressed', String(state.notesMode));
      ui.board.classList.toggle('is-notes', state.notesMode);
      if (spec.countDigits) {
        const max = spec.max(p);
        const count = Array(max + 1).fill(0);
        state.values.forEach((v) => { if (v) count[v] += 1; });
        for (let d = 1; d <= max; d++) $(`[data-key="${d}"]`, ui.keypad).classList.toggle('is-done', count[d] >= spec.cols(p));
      }
      spec.onPaint?.(api);
      return bad;
    }

    function check() {
      if (state.solved) return;
      const bad = paint();
      const newProblem = bad.size > lastBad;
      lastBad = bad.size;
      ui.board.classList.remove('is-wrong');
      if (state.values.some((v, i) => v === null && spec.isCell(state.puzzle, i))) {
        setStatus(bad.size ? spec.texts.conflict : '', bad.size ? 'bad' : '');
        if (newProblem) host.sound('error');
        return;
      }
      if (bad.size === 0) {
        state.solved = true;
        state.selected = null;
        ui.board.classList.add('is-solved');
        paint();
        setStatus('');
        host.solved({});
      } else {
        void ui.board.offsetWidth;
        ui.board.classList.add('is-wrong');
        setStatus(spec.texts.wrong, 'bad');
        host.sound('error');
      }
    }

    /* ---------- Ações ---------- */
    function select(i, focus = true) {
      if (i === null || !cells[i]) return;
      state.selected = i;
      paint();
      if (focus) cells[i].focus({ preventScroll: true });
    }

    function put(d) {
      if (state.solved) return;
      const i = state.selected;
      if (i === null) {
        toast('Toque numa casa primeiro.', 2000);
        return;
      }
      if (state.puzzle.fixed[i]) {
        toast('Essa casa já vem pronta.', 1800);
        return;
      }
      if (state.notesMode) {
        if (state.values[i] !== null) {
          toast('Apague o número da casa para fazer anotações nela.', 2400);
          return;
        }
        state.notes[i] ^= 1 << d;
        host.sound('tick');
        paint();
        host.changed();
        return;
      }
      if (state.values[i] === d) {
        state.values[i] = null;            // tocar no mesmo número apaga
      } else {
        state.values[i] = d;
        spec.peers(state.puzzle, i).forEach((j) => { state.notes[j] &= ~(1 << d); });   // limpa o rascunho dos vizinhos
        host.sound('tick');
      }
      if (state.hinted[i] && state.values[i] === state.puzzle.solution[i]) state.hinted[i] = false;
      check();
      host.changed();
    }

    function erase() {
      const i = state.selected;
      if (state.solved || i === null || state.puzzle.fixed[i]) return;
      if (state.values[i] === null && !state.notes[i]) return;
      state.values[i] = null;
      state.notes[i] = 0;
      check();
      host.changed();
    }

    function toggleNotes() {
      state.notesMode = !state.notesMode;
      paint();
      toast(state.notesMode ? 'Rascunho ligado: os números entram pequenos, como anotação.' : 'Rascunho desligado.', 2200);
      host.changed();
    }

    function move(key) {
      const p = state.puzzle;
      const cols = spec.cols(p);
      const rows = p.solution.length / cols;
      let i = state.selected ?? cells.findIndex((c) => c);
      let r = Math.floor(i / cols);
      let c = i % cols;
      const [dr, dc] = ARROWS[key];
      for (let step = 0; step < Math.max(rows, cols); step++) {
        r += dr;
        c += dc;
        if (r < 0 || r >= rows || c < 0 || c >= cols) return;
        if (cells[r * cols + c]) {
          select(r * cols + c);
          return;
        }
      }
    }

    function useHint() {
      if (state.solved) return false;
      const pick = kit.pickReveal({ editable: editable(), values: state.values, solution: state.puzzle.solution, hinted: state.hinted });
      if (!pick) {
        toast('Todas as casas vazias já mostram um número piscando. É só preencher!');
        return false;
      }
      const i = pick.index;
      if (pick.fromWrong) state.values[i] = null;
      state.hinted[i] = true;
      state.selected = i;
      check();
      scrollNear(cells[i]);
      cells[i].focus({ preventScroll: true });
      toast(pick.fromWrong
        ? 'Essa casa estava com um número errado. O certo está piscando nela.'
        : 'O número certo está piscando na casa selecionada.');
      return true;
    }

    function bind() {
      const { signal } = ctrl;
      ui.board.addEventListener('click', (event) => {
        const cell = event.target.closest('.ng-cell');
        if (cell && !state.solved) select(Number(cell.dataset.index));
      }, { signal });
      ui.keypad.addEventListener('click', (event) => {
        const key = event.target.closest('[data-key]')?.dataset.key;
        if (!key) return;
        if (key === 'apagar') erase();
        else if (key === 'rascunho') toggleNotes();
        else put(Number(key));
      }, { signal });
      document.addEventListener('keydown', (event) => {
        if (JM.dialogs.anyOpen() || event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.target.closest?.('input, select, textarea')) return;
        if (!state || state.solved) return;
        const max = spec.max(state.puzzle);
        if (/^[1-9]$/.test(event.key) && Number(event.key) <= max) {
          event.preventDefault();
          put(Number(event.key));
        } else if (['Backspace', 'Delete', '0'].includes(event.key)) {
          event.preventDefault();
          erase();
        } else if (ARROWS[event.key]) {
          event.preventDefault();
          move(event.key);
        } else if (event.key === 'n' || event.key === 'N') {
          toggleNotes();
        }
      }, { signal });
    }

    const api = {
      init,
      getState,
      restoreState,
      restart: clearProgress,
      useHint,
      destroy() {
        ctrl?.abort();
      },
      get state() { return state; },
      get selected() { return state ? state.selected : null; },
      get screen() { return ui ? ui.screen : null; },
      select,
      put,
      erase,
      toggleNotes,
    };
    return api;
  }

  JM.numberGrid = { create };
})(window.JM);
