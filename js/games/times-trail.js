/* =====================================================================
   js/games/times-trail.js — JOGO 7: TRILHA DA TABUADA
   ---------------------------------------------------------------------
   Um tabuleiro de percurso da LARGADA até a CHEGADA. Cada pergunta
   rápida de multiplicação tem um cronômetro regressivo:
     • acertou → o marcador anda 1 casa (2 casas se respondeu rápido:
       bônus de velocidade);
     • errou ou o tempo acabou → a resposta certa aparece e o marcador
       fica parado (Fácil) ou volta 1 casa (Médio e Difícil).
   Dificuldades:
     Fácil   tabuadas de 1 a 5, 12 s, contas diretas (a × b = ?)
     Médio   tabuadas de 2 a 9, 9 s, inclui fator oculto (a × ? = c)
     Difícil tabuadas de 3 a 12, 7 s, fator oculto e comparações rápidas
             ("qual é maior: 6 × 7 ou 5 × 8?")
   O recorde é o menor tempo até a Chegada (e o menor número de erros).
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, $$, htmlEl, toast, plural, reducedMotion } = JM.util;
  const kit = JM.kit;

  const LEVELS = {
    facil: { tables: [1, 5], factors: [1, 10], seconds: 12, length: 15, back: 0, mix: { direto: 1 } },
    medio: { tables: [2, 9], factors: [2, 10], seconds: 9, length: 20, back: 1, mix: { direto: 0.65, oculto: 0.35 } },
    dificil: { tables: [3, 12], factors: [3, 12], seconds: 7, length: 25, back: 1, mix: { direto: 0.45, oculto: 0.3, comparar: 0.25 } },
  };
  const QUESTIONS = 200;     // sequência fixa (mesma semente = mesmas perguntas)
  const FAST = 0.4;          // respondeu em até 40% do tempo: anda 2 casas
  const narrow = window.matchMedia('(max-width: 600px)');
  const cols = () => (narrow.matches ? 7 : 6);   // casas por fileira no tabuleiro (em zigue-zague)

  function makeQuestions(level, r) {
    const cfg = LEVELS[level];
    const pair = () => {
      const t = r.int(...cfg.tables);
      const f = r.int(...cfg.factors);
      return r.chance() ? [t, f] : [f, t];
    };
    const kinds = Object.entries(cfg.mix);
    const pickKind = () => {
      let x = r.rnd();
      for (const [kind, share] of kinds) {
        if (x < share) return kind;
        x -= share;
      }
      return kinds[0][0];
    };
    const list = [];
    while (list.length < QUESTIONS) {
      const kind = pickKind();
      const [a, b] = pair();
      const last = list[list.length - 1];
      let q;
      if (kind === 'direto') {
        q = { type: 'direto', a, b, answer: a * b, text: `${a} × ${b}`, reveal: `${a} × ${b} = ${a * b}` };
      } else if (kind === 'oculto') {
        const hideFirst = r.chance();
        q = {
          type: 'oculto', a, b, answer: hideFirst ? a : b,
          text: hideFirst ? `? × ${b} = ${a * b}` : `${a} × ? = ${a * b}`,
          reveal: `${a} × ${b} = ${a * b}`,
        };
      } else {
        let c;
        let d;
        let tries = 0;
        do {
          [c, d] = pair();
          tries += 1;
        } while ((c * d === a * b || Math.abs(c * d - a * b) > 20) && tries < 60);
        if (c * d === a * b) continue;
        q = {
          type: 'comparar', left: [a, b], right: [c, d],
          answer: a * b > c * d ? 'esq' : 'dir',
          text: 'Qual é maior?',
          reveal: `${a} × ${b} = ${a * b} e ${c} × ${d} = ${c * d}`,
        };
      }
      if (last && last.reveal === q.reveal) continue;     // sem repetir a mesma conta seguida
      list.push(q);
    }
    return list;
  }

  /* ---------- Partida ---------- */
  let host = null;
  let ctrl = null;
  let ui = null;
  let state = null;
  let questionTimer = 0;
  let nextTimer = 0;
  let askedAt = 0;
  let typed = '';
  let locked = false;
  let interrupted = false;
  let setStatus = () => {};

  const cfg = () => LEVELS[state.level];
  const current = () => state.questions[state.index % QUESTIONS];

  function stopTimers() {
    clearTimeout(questionTimer);
    clearTimeout(nextTimer);
  }

  function init(config, h) {
    host = h;
    ctrl = new AbortController();
    const screen = h.screen;
    ui = {
      screen,
      board: $('#tt-trilha', screen),
      start: $('#tt-inicio', screen),
      startText: $('#tt-inicio-texto', screen),
      startButton: $('#tt-comecar', screen),
      card: $('#tt-cartao', screen),
      bar: $('#tt-barra', screen),
      question: $('#tt-pergunta', screen),
      answerBox: $('#tt-resposta-caixa', screen),
      answer: $('#tt-resposta', screen),
      compare: $('#tt-comparar', screen),
      feedback: $('#tt-retorno', screen),
      keypad: $('#tt-teclado', screen),
      score: $('#tt-acertos', screen),
      square: $('#tt-casa', screen),
      total: $('#tt-total', screen),
    };
    setStatus = kit.statusLine($('#tt-status', screen));
    state = { level: config.difficulty, questions: [], index: 0, position: 0, correct: 0, asked: 0, phase: 'ready' };
    bind();
    if (!config.restoring) {
      state.questions = makeQuestions(state.level, h.rng());
      reset();
    }
  }

  function reset() {
    stopTimers();
    Object.assign(state, { index: 0, position: 0, correct: 0, asked: 0, phase: 'ready' });
    host.hold('inicio');            // o cronômetro só começa no "Começar"
    buildBoard();
    showStart('Começar');
  }

  function getState() {
    const { level, questions, index, position, correct, asked } = state;
    return { level, questions, index, position, correct, asked };
  }

  function restoreState(saved) {
    stopTimers();
    Object.assign(state, {
      level: saved.level, questions: saved.questions, index: saved.index, position: saved.position,
      correct: saved.correct, asked: saved.asked, phase: 'ready',
    });
    host.hold('inicio');
    buildBoard();
    showStart(state.asked ? 'Continuar' : 'Começar');
  }

  /* ---------- Tabuleiro em zigue-zague ---------- */
  function buildBoard() {
    const total = cfg().length;
    const COLS = cols();
    ui.board.replaceChildren();
    ui.board.style.setProperty('--cols', COLS);
    for (let k = 0; k <= total; k++) {
      const row = Math.floor(k / COLS);
      const inRow = k % COLS;
      const col = row % 2 === 0 ? inRow : COLS - 1 - inRow;     // fileiras alternam o sentido
      const square = htmlEl('li', 'tt-square');
      square.style.gridRow = String(row + 1);
      square.style.gridColumn = String(col + 1);
      square.dataset.k = k;
      if (k === 0) {
        square.classList.add('is-start');
        square.appendChild(htmlEl('span', 'tt-label', 'Largada'));
      } else if (k === total) {
        square.classList.add('is-finish');
        square.appendChild(htmlEl('span', 'tt-label', 'Chegada'));
      } else {
        square.appendChild(htmlEl('span', 'tt-num', String(k)));
      }
      // setinha indicando o caminho até a próxima casa
      if (k < total) {
        const nextRow = Math.floor((k + 1) / COLS);
        square.dataset.next = nextRow !== row ? 'down' : row % 2 === 0 ? 'right' : 'left';
      }
      ui.board.appendChild(square);
    }
    const token = htmlEl('span', 'tt-token');
    token.setAttribute('aria-hidden', 'true');
    ui.token = token;
    ui.total.textContent = String(total);
    paintBoard(false);
  }

  function paintBoard(animate) {
    const total = cfg().length;
    const pos = Math.min(state.position, total);
    const target = $(`.tt-square[data-k="${pos}"]`, ui.board);
    const before = ui.token.isConnected ? ui.token.getBoundingClientRect() : null;
    $$('.tt-square', ui.board).forEach((sq) => {
      const k = Number(sq.dataset.k);
      sq.classList.toggle('is-passed', k < pos);
      sq.classList.toggle('is-here', k === pos);
      sq.setAttribute('aria-label', k === 0 ? 'Largada' : k === total ? 'Chegada' : `Casa ${k}`);
      if (k === pos) sq.setAttribute('aria-current', 'step');
      else sq.removeAttribute('aria-current');
    });
    target.appendChild(ui.token);
    if (animate && before && !reducedMotion.matches) {
      const after = ui.token.getBoundingClientRect();
      kit.animate(ui.token, [
        { transform: `translate(${before.left - after.left}px, ${before.top - after.top}px)` },
        { transform: 'translate(0, -10px) scale(1.15)', offset: 0.6 },
        { transform: 'none' },
      ], { duration: 420, easing: 'ease-out' });
    }
    ui.score.textContent = String(state.correct);
    ui.square.textContent = String(pos);
    ui.board.setAttribute('aria-label', `Trilha: você está na ${pos === 0 ? 'Largada' : pos >= total ? 'Chegada' : `casa ${pos}`} de ${total}`);
  }

  /* ---------- Perguntas ---------- */
  function showStart(label) {
    const c = cfg();
    ui.start.hidden = false;
    ui.card.hidden = true;
    ui.startButton.textContent = label;
    const kinds = c.mix.comparar ? 'contas diretas, fator escondido e comparações'
      : c.mix.oculto ? 'contas diretas e com fator escondido (a × ? = c)' : 'contas diretas';
    ui.startText.textContent = label === 'Continuar'
      ? `Você está na casa ${state.position} de ${c.length}. O tempo volta a correr quando você continuar.`
      : `Chegue do começo ao fim da trilha (${c.length} casas): ${kinds}, tabuadas do ${c.tables[0]} ao ${c.tables[1]}, ${c.seconds} segundos por pergunta. Respondeu rápido? Anda 2 casas!`;
    setStatus('');
  }

  function begin() {
    if (state.phase === 'done') return;
    state.phase = 'playing';
    ui.start.hidden = true;
    ui.card.hidden = false;
    host.release('inicio');
    ask();
  }

  function ask() {
    const q = current();
    const seconds = cfg().seconds;
    typed = '';
    locked = false;
    interrupted = false;
    ui.card.classList.remove('is-right', 'is-wrong');
    ui.feedback.textContent = '';
    const compare = q.type === 'comparar';
    ui.compare.hidden = !compare;
    ui.answerBox.hidden = compare;
    ui.keypad.hidden = compare;
    if (compare) {
      ui.question.textContent = q.text;
      const [left, right] = $$('[data-choice]', ui.compare);
      left.textContent = `${q.left[0]} × ${q.left[1]}`;
      right.textContent = `${q.right[0]} × ${q.right[1]}`;
      [left, right].forEach((b) => { b.disabled = false; b.classList.remove('is-right', 'is-wrong'); });
    } else {
      ui.question.textContent = q.type === 'oculto' ? q.text : `${q.text} = ?`;
      ui.answer.textContent = '?';
    }
    ui.bar.style.transition = 'none';
    ui.bar.style.width = '100%';
    void ui.bar.offsetWidth;
    ui.bar.style.transition = `width ${seconds}s linear`;
    ui.bar.style.width = '0%';
    askedAt = performance.now();
    clearTimeout(questionTimer);
    questionTimer = setTimeout(timeUp, seconds * 1000);
  }

  function freezeBar() {
    const width = getComputedStyle(ui.bar).width;
    ui.bar.style.transition = 'none';
    ui.bar.style.width = width;
  }

  function type(key) {
    if (state.phase !== 'playing' || locked || current().type === 'comparar') return;
    const q = current();
    if (key === 'apagar') typed = typed.slice(0, -1);
    else if (key === 'ok') {
      if (typed) check(Number(typed) === q.answer);
      return;
    } else if (typed.length < 3) {
      typed += key;
      host.sound('tick');
    }
    ui.answer.textContent = typed || '?';
    if (typed.length === String(q.answer).length) check(Number(typed) === q.answer);
  }

  function choose(side) {
    if (state.phase !== 'playing' || locked || current().type !== 'comparar') return;
    const q = current();
    const right = side === q.answer;
    $$('[data-choice]', ui.compare).forEach((b) => {
      b.disabled = true;
      if (b.dataset.choice === q.answer) b.classList.add('is-right');
      else if (b.dataset.choice === side) b.classList.add('is-wrong');
    });
    check(right);
  }

  function timeUp() {
    if (state.phase !== 'playing' || locked) return;
    finish(false, `Tempo esgotado! ${current().reveal}.`);
  }

  function check(right) {
    const q = current();
    const fast = (performance.now() - askedAt) / (cfg().seconds * 1000) <= FAST;
    if (right) finish(true, fast ? 'Rápido! +2 casas' : 'Certo! +1 casa', fast ? 2 : 1);
    else finish(false, `Quase! ${q.reveal}.`);
  }

  function finish(right, message, steps = 0) {
    clearTimeout(questionTimer);
    locked = true;
    freezeBar();
    state.asked += 1;
    state.index += 1;
    const c = cfg();
    const before = state.position;
    if (right) {
      state.correct += 1;
      state.position = Math.min(c.length, state.position + steps);
      host.sound(steps > 1 ? 'correct' : 'step');
    } else {
      state.position = Math.max(0, state.position - c.back);
      host.sound('error');
      host.countHint();             // na trilha, o contador da partida conta os erros
    }
    if (!right && state.position < before) message += ' Volta 1 casa.';
    ui.card.classList.add(right ? 'is-right' : 'is-wrong');
    ui.feedback.textContent = message;
    paintBoard(true);
    host.changed();
    if (state.position >= c.length) {
      nextTimer = setTimeout(win, 700);
      return;
    }
    nextTimer = setTimeout(() => {
      if (state.phase === 'playing') ask();
    }, right ? 650 : 1700);
  }

  function win() {
    state.phase = 'done';
    stopTimers();
    ui.card.hidden = true;
    ui.start.hidden = true;
    setStatus(`Chegou! ${plural(state.correct, 'acerto', 'acertos')} em ${plural(state.asked, 'pergunta', 'perguntas')}.`, 'ok');
    host.solved({ extraLabel: 'Acertos', extraValue: `${state.correct} de ${state.asked}` });
  }

  function bind() {
    const { signal } = ctrl;
    ui.startButton.addEventListener('click', begin, { signal });
    narrow.addEventListener('change', () => { if (state.questions.length) buildBoard(); }, { signal });
    ui.keypad.addEventListener('click', (event) => {
      const key = event.target.closest('[data-key]')?.dataset.key;
      if (key) type(key);
    }, { signal });
    ui.compare.addEventListener('click', (event) => {
      const side = event.target.closest('[data-choice]')?.dataset.choice;
      if (side) choose(side);
    }, { signal });
    document.addEventListener('keydown', (event) => {
      if (JM.dialogs.anyOpen() || event.ctrlKey || event.metaKey || event.altKey) return;
      if (state.phase === 'ready' && event.key === 'Enter' && document.activeElement !== ui.startButton) {
        event.preventDefault();
        begin();
        return;
      }
      if (state.phase !== 'playing') return;
      if (current().type === 'comparar') {
        if (event.key === 'ArrowLeft' || event.key === '1') choose('esq');
        else if (event.key === 'ArrowRight' || event.key === '2') choose('dir');
        else return;
      } else if (/^\d$/.test(event.key)) type(event.key);
      else if (event.key === 'Backspace') type('apagar');
      else if (event.key === 'Enter') type('ok');
      else return;
      event.preventDefault();
    }, { signal });
  }

  JM.registerGame({
    id: 'tab',
    category: 'operacoes',      // casa no tabuleiro da categoria (js/core/categories.js)
    tone: 'orange',          // cor da casa e da carta (par --c-*/--on-*)
    blurb: 'Responda contas rápidas de multiplicação e leve o marcador da Largada até a Chegada.',
    order: 7,
    slug: 'tabuada',
    param: 'tabuada',
    code: 'TT',
    name: 'Trilha da tabuada',
    color: 'var(--tab)',
    screen: 'jogo-tab',
    help: 'ajuda-tab',
    modes: [],
    levels: true,
    hintsLabel: 'Erros',
    menuText: 'Responda contas rápidas e leve o marcador da Largada até a Chegada.',
    modesTitle: 'Escolha a dificuldade',
    levelHints: {
      facil: 'tabuadas 1–5, 12 s, 15 casas',
      medio: '2–9, 9 s, fator escondido',
      dificil: '3–12, 7 s, comparações',
    },
    restartMessage: 'De volta à Largada!',
    tileArt: (level) => `<span class="mode-sample mode-sample--tab" aria-hidden="true">${{ facil: '3 × 4', medio: '7 × ?', dificil: '6×7 ou 5×8' }[level]}</span>`,
    describe: (c) => `Trilha da tabuada, ${JM.LEVELS[c.difficulty].toLowerCase()}`,
    winText: (c) => `Você chegou ao fim da trilha da tabuada (${JM.LEVELS[c.difficulty].toLowerCase()}).`,

    init,
    getState,
    restoreState,
    useHint() {
      toast('Na trilha não há dicas: se errar, a resposta certa aparece para você aprender.', 3500);
      return false;
    },
    restart: reset,
    destroy() {
      stopTimers();
      ctrl?.abort();
    },
    /** O cronômetro parou (janela aberta, aba escondida): a pergunta para e recomeça depois. */
    onPause() {
      if (state?.phase !== 'playing') return;
      stopTimers();
      if (!locked) freezeBar();
      interrupted = true;
    },
    onResume() {
      if (state?.phase !== 'playing' || !interrupted) return;
      interrupted = false;
      if (state.position >= cfg().length) win();
      else ask();               // a pergunta interrompida (ou a próxima) começa com o tempo cheio
    },

    internals: { makeQuestions, LEVELS, QUESTIONS, get state() { return state; }, get locked() { return locked; } },
  });
})(window.JM);
