/* =====================================================================
   js/games/balance-stacks.js — JOGO 9: PILHAS EM EQUILÍBRIO
   ---------------------------------------------------------------------
   Média, mediana e moda com material concreto: colunas de blocos e
   bolinhas empilhadas numa reta.

   Modos:
     Nivele (média)    mova blocos até todas as colunas ficarem iguais.
                       O total nunca muda: a altura final é a média.
     Ordene (mediana)  troque colunas de lugar até ficarem da menor para
                       a maior e toque na do meio. Com quantidade par,
                       nivele só as duas do meio.
     Agrupe (moda)     empilhe cada bolinha no seu valor da reta (um
                       gráfico de pontos). A pilha mais alta é a moda.

   Dificuldades:
     Fácil    poucas colunas, números até 9; no Nivele, a pergunta
              "qual é a média?" vem depois de nivelar.
     Médio    mais colunas e valores repetidos; no Nivele, o jogador
              prevê a média antes de mexer; no Agrupe pode haver duas modas.
     Difícil  um valor bem diferente dos outros, meio bloco (média ou
              mediana com ,5) e a pergunta "média ou mediana: qual fica
              mais perto da maioria?"; no Agrupe, a mediana no gráfico.

   Estrelas: menos movimentos (e nenhuma resposta errada) = mais estrelas.
   O "mínimo" de movimentos é o de uma estratégia gulosa: sempre do mais
   alto para o mais baixo (no Ordene, o menor número de trocas).
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, $$, range, htmlEl, decimal } = JM.util;
  const kit = JM.kit;

  /* ---------- Dados ---------- */
  const COLORS = ['#4c8ef7', '#f5a524', '#36b37e', '#e85d9a', '#8f6bf2', '#f06a3c', '#1fb5c4', '#9bb02a'];
  const NAMES = ['Ana', 'Bia', 'Caio', 'Davi', 'Enzo', 'Gabi', 'Hugo', 'Iara', 'João', 'Lia', 'Malu', 'Nina', 'Otto', 'Pedro', 'Rafa', 'Sofia', 'Théo', 'Vini', 'Yara', 'Zeca'];
  const DAYS = [['Segunda', 'Seg'], ['Terça', 'Ter'], ['Quarta', 'Qua'], ['Quinta', 'Qui'], ['Sexta', 'Sex'], ['Sábado', 'Sáb'], ['Domingo', 'Dom']];

  /** Temas das colunas (Nivele e Ordene). who: como se chamam as colunas. */
  const COL_THEMES = {
    figurinhas: { title: 'Figurinhas de cada amigo', text: 'Cada coluna mostra as figurinhas de um amigo.', unit: ['figurinha', 'figurinhas'], who: 'pessoas', per: 'para cada amigo' },
    livros: { title: 'Livros lidos nas férias', text: 'Cada coluna mostra quantos livros uma criança leu.', unit: ['livro', 'livros'], who: 'pessoas', per: 'para cada criança' },
    gols: { title: 'Gols do time em cada jogo', text: 'Cada coluna mostra os gols do time em um jogo.', unit: ['gol', 'gols'], who: 'jogos', per: 'em cada jogo' },
    pontos: { title: 'Pontos em cada rodada', text: 'Cada coluna mostra os pontos feitos em uma rodada.', unit: ['ponto', 'pontos'], who: 'rodadas', per: 'em cada rodada' },
    agua: { title: 'Copos de água por dia', text: 'Cada coluna mostra quantos copos de água a Malu bebeu em um dia.', unit: ['copo', 'copos'], who: 'dias', per: 'em cada dia' },
  };

  /** Temas das bolinhas (Agrupe): lo = menor valor da reta [mín, máx]. */
  const DOT_THEMES = {
    irmaos: { title: 'Irmãos de cada colega', text: 'Cada bolinha é um colega. Empilhe no número de irmãos que ele tem.', unit: ['irmão', 'irmãos'], axis: 'Número de irmãos', lo: [0, 0], levels: ['facil', 'medio'] },
    pets: { title: 'Animais de estimação', text: 'Cada bolinha é um colega. Empilhe no número de animais de estimação que ele tem.', unit: ['animal', 'animais'], axis: 'Número de animais', lo: [0, 0], levels: ['facil', 'medio'] },
    leitura: { title: 'Livros lidos no mês', text: 'Cada bolinha é um colega. Empilhe no número de livros que ele leu no mês.', unit: ['livro', 'livros'], axis: 'Número de livros', lo: [0, 1], levels: ['facil', 'medio', 'dificil'] },
    calcado: { title: 'Número do calçado da turma', text: 'Cada bolinha é um colega. Empilhe no número do calçado dele.', unit: null, axis: 'Número do calçado', lo: [30, 32], levels: ['dificil'] },
    nota: { title: 'Notas na prova', text: 'Cada bolinha é um aluno. Empilhe na nota que ele tirou na prova.', unit: null, axis: 'Nota (de 0 a 10)', lo: [1, 2], levels: ['dificil'] },
  };

  const DOT_LEVEL = {
    facil: { count: [6, 8], span: 5, top: [3, 3], bimodal: 0 },
    medio: { count: [10, 12], span: 6, top: [3, 4], bimodal: 0.5 },
    dificil: { count: [14, 16], span: 9, top: [3, 5], bimodal: 0.4 },
  };

  const MODES = {
    nivele: { name: 'Nivele', measure: 'média' },
    ordene: { name: 'Ordene', measure: 'mediana' },
    agrupe: { name: 'Agrupe', measure: 'moda' },
  };

  /* ---------- Contas ---------- */
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  const sorted = (a) => [...a].sort((x, y) => x - y);
  const mean = (a) => sum(a) / a.length;
  function median(a) {
    const s = sorted(a);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  const fmt = (x) => decimal(x);
  /** "1 figurinha", "6,5 livros", "34" (sem unidade). */
  function fmtU(x, unit) {
    if (!unit) return fmt(x);
    return `${fmt(x)} ${x === 1 ? unit[0] : unit[1]}`;
  }
  const isSorted = (a) => a.every((x, i) => i === 0 || a[i - 1] <= x);

  /**
   * Próximo movimento da estratégia "do mais alto para o mais baixo".
   * values em blocos (podem ter ,5); devolve { from, to, amount } ou null.
   */
  function nextLevelMove(values, target, allowed = null) {
    const idx = allowed || range(values.length);
    const v = values.map((x) => Math.round(x * 2));
    const t = Math.round(target * 2);
    let a = -1;
    let b = -1;
    idx.forEach((i) => {
      if (v[i] > t && (a < 0 || v[i] > v[a])) a = i;
      if (v[i] < t && (b < 0 || v[i] < v[b])) b = i;
    });
    if (a < 0 || b < 0) return null;
    return { from: a, to: b, amount: Math.min(2, v[a] - t, t - v[b]) / 2 };
  }

  /** Quantos movimentos a estratégia gulosa usa para nivelar. */
  function levelMoves(values, target) {
    const v = values.slice();
    let moves = 0;
    for (let guard = 0; guard < 500; guard++) {
      const mv = nextLevelMove(v, target);
      if (!mv) return moves;
      v[mv.from] -= mv.amount;
      v[mv.to] += mv.amount;
      moves += 1;
    }
    return moves;
  }

  /**
   * Menor número de trocas para pôr em ordem (busca em largura). Só tenta
   * trocas que colocam algum valor no lugar certo: sempre existe uma
   * sequência mínima feita só dessas trocas.
   */
  function minSwaps(values) {
    const goal = sorted(values);
    const goalKey = goal.join(',');
    if (values.join(',') === goalKey) return 0;
    const seen = new Set([values.join(',')]);
    let frontier = [values];
    for (let depth = 1; depth <= 12; depth++) {
      const next = [];
      for (const v of frontier) {
        for (let i = 0; i < v.length; i++) {
          if (v[i] === goal[i]) continue;
          for (let j = i + 1; j < v.length; j++) {
            if (v[j] !== goal[i]) continue;
            const w = v.slice();
            [w[i], w[j]] = [w[j], w[i]];
            const key = w.join(',');
            if (key === goalKey) return depth;
            if (!seen.has(key)) {
              seen.add(key);
              next.push(w);
            }
          }
        }
      }
      frontier = next;
    }
    return 12;
  }

  /** Quatro opções em volta da resposta (em ordem crescente). */
  function numberOptions(answer, r, extra = []) {
    const half = answer % 1 !== 0;
    const pool = [...extra, answer - 1, answer + 1, half ? answer - 0.5 : answer + 2, half ? answer + 0.5 : answer - 2]
      .filter((x) => x >= 0 && x !== answer);
    const others = r.shuffle([...new Set(pool)]).slice(0, 3);
    return sorted([answer, ...others]).map((x) => ({ id: String(x), label: fmt(x) }));
  }

  /* ---------- Geração das partidas ---------- */
  function labelsFor(who, n, r) {
    if (who === 'pessoas') return r.shuffle(NAMES.slice()).slice(0, n).map((name) => [name, name]);
    if (who === 'jogos') return range(n).map((i) => [`Jogo ${i + 1}`, `J${i + 1}`]);
    if (who === 'rodadas') return range(n).map((i) => [`Rodada ${i + 1}`, `R${i + 1}`]);
    return DAYS.slice(0, n);
  }

  function pickColTheme(n, r) {
    const keys = Object.keys(COL_THEMES).filter((k) => COL_THEMES[k].who !== 'dias' || n <= 7);
    return r.pick(keys);
  }

  /** Um grupo parecido e um valor bem maior (Difícil). nice(S, n) aceita a soma? */
  function withOutlier(n, r, center, spread, nice) {
    for (let tries = 0; tries < 60; tries++) {
      const base = range(n - 1).map(() => Math.max(1, center + r.int(-spread, spread)));
      const top = Math.max(...base);
      const options = [];
      for (let o = top + 6; o <= Math.min(18, top + 12); o++) if (nice(sum(base) + o)) options.push(o);
      if (!options.length) continue;
      const values = r.shuffle([...base, r.pick(options)]);
      if (mean(values) - median(values) < 1.5) continue;
      return values;
    }
    return null;
  }

  function compareQuestion(values, labels, unit, r) {
    const m = mean(values);
    const md = median(values);
    const big = Math.max(...values);
    const who = labels[values.indexOf(big)][0];
    const options = r.shuffle([
      { id: 'mediana', label: `A mediana (${fmt(md)})` },
      { id: 'media', label: `A média (${fmt(m)})` },
    ]);
    return {
      id: 'comparar',
      text: `Nestes dados, a média é ${fmt(m)} e a mediana é ${fmt(md)}. Qual das duas fica mais perto da maioria dos valores?`,
      options,
      answer: 'mediana',
      right: `Isso! O ${fmt(big)} (${who}) é bem maior que os outros e puxa a média para cima. A mediana quase não muda com ele.`,
      wrong: `Olhe os dados: a maioria fica perto de ${fmt(md)}. O ${fmt(big)} é um valor muito diferente dos outros (${fmtU(big, unit)}).`,
    };
  }

  function makeNivele(level, r) {
    for (let tries = 0; tries < 400; tries++) {
      let values;
      let half = false;
      if (level === 'dificil') {
        const n = r.int(6, 7);
        half = n === 6 && r.chance(0.6);
        values = withOutlier(n, r, r.int(3, 6), 2, (S) => (half ? (2 * S) % n === 0 && ((2 * S) / n) % 2 === 1 : S % n === 0));
        if (!values) continue;
      } else {
        const easy = level === 'facil';
        const n = easy ? r.int(3, 4) : 5;
        const m = easy ? r.int(2, 5) : r.int(4, 8);
        const max = easy ? 8 : 12;
        values = Array(n).fill(m);
        const steps = easy ? r.int(3, 6) : r.int(8, 14);
        for (let s = 0; s < steps; s++) {
          const i = r.int(0, n - 1);
          const j = r.int(0, n - 1);
          if (i !== j && values[i] > 1 && values[j] < max) {
            values[i] -= 1;
            values[j] += 1;
          }
        }
        if (!easy && new Set(values).size === n) continue;      // Médio: algum valor repetido
      }
      const target = mean(values);
      const min = levelMoves(values, target);
      if (min < { facil: 2, medio: 5, dificil: 6 }[level]) continue;
      const n = values.length;
      const theme = pickColTheme(n, r);
      const labels = labelsFor(COL_THEMES[theme].who, n, r);
      const unit = COL_THEMES[theme].unit;
      const questions = {};
      const q = (id, text) => ({
        id, text, options: numberOptions(target, r, [Math.round(sum(values) / (n - 1))]), answer: String(target),
      });
      if (level === 'facil') {
        questions.media = { ...q('media', 'Todas as colunas ficaram iguais. Com quantos blocos cada uma ficou? Essa é a média.'),
          right: `Isso! A média é ${fmtU(target, unit)} ${COL_THEMES[theme].per}.`,
          wrong: 'Ainda não. Conte os blocos de uma das colunas.' };
      } else {
        questions.prever = q('prever', `Antes de mexer: quando todas as colunas ficarem iguais, com quantos blocos cada uma vai ficar? Dica: são ${sum(values)} blocos em ${n} colunas.`);
      }
      if (level === 'dificil') questions.comparar = compareQuestion(values, labels, unit, r);
      return { mode: 'nivele', level, theme, labels, values, target, cap: Math.max(...values), min, half, questions };
    }
    return null;
  }

  function makeOrdene(level, r) {
    for (let tries = 0; tries < 400; tries++) {
      let values;
      if (level === 'facil') {
        values = r.shuffle(range(9).map((i) => i + 1)).slice(0, 5);
      } else if (level === 'medio') {
        const n = r.int(6, 7);
        values = range(n).map(() => r.int(1, 12));
        if (new Set(values).size === n) continue;               // algum valor repetido
        const s = sorted(values);
        if (n % 2 === 0 && (s[n / 2 - 1] + s[n / 2]) % 2) continue;   // mediana inteira no Médio
      } else {
        const n = r.int(6, 8);
        values = withOutlier(n, r, r.int(3, 7), 3, (S) => S % n === 0 || (2 * S) % n === 0);
        if (!values) continue;
      }
      r.shuffle(values);
      const swaps = minSwaps(values);
      if (swaps < { facil: 2, medio: 3, dificil: 4 }[level]) continue;
      const n = values.length;
      const s = sorted(values);
      const mids = n % 2 ? [(n - 1) / 2] : [n / 2 - 1, n / 2];
      const midValues = mids.map((i) => s[i]);
      const levelMin = mids.length === 2 ? levelMoves(midValues, mean(midValues)) : 0;
      const theme = pickColTheme(n, r);
      const labels = labelsFor(COL_THEMES[theme].who, n, r);
      const questions = {};
      if (level === 'dificil') questions.comparar = compareQuestion(values, labels, COL_THEMES[theme].unit, r);
      return {
        mode: 'ordene', level, theme, labels, values, cap: Math.max(...values), min: swaps + levelMin,
        median: median(values), questions,
      };
    }
    return null;
  }

  function makeAgrupe(level, r) {
    const cfg = DOT_LEVEL[level];
    const themes = Object.keys(DOT_THEMES).filter((k) => DOT_THEMES[k].levels.includes(level));
    for (let tries = 0; tries < 400; tries++) {
      const theme = r.pick(themes);
      const lo = r.int(...DOT_THEMES[theme].lo);
      const N = r.int(...cfg.count);
      const two = r.chance(cfg.bimodal);
      const top = r.int(...cfg.top);
      const slots = range(cfg.span);
      const modes = r.shuffle(slots.slice()).slice(0, two ? 2 : 1);
      const counts = Array(cfg.span).fill(0);
      modes.forEach((m) => { counts[m] = top; });
      let left = N - top * modes.length;
      if (left < 0) continue;
      const others = slots.filter((s) => !modes.includes(s));
      for (let guard = 0; left > 0 && guard < 300; guard++) {
        const s = r.pick(others);
        if (counts[s] < top - 1) {
          counts[s] += 1;
          left -= 1;
        }
      }
      if (left) continue;
      if (counts[0] === 0 && counts[cfg.span - 1] === 0) continue;   // a reta não fica sobrando nas pontas
      const values = r.shuffle(counts.flatMap((c, i) => Array(c).fill(lo + i)));
      const names = r.shuffle(NAMES.slice()).slice(0, N);
      const tokens = values.map((value, i) => ({ name: names[i], value }));
      const unit = DOT_THEMES[theme].unit;
      const questions = {};
      if (level === 'dificil') {
        const md = median(values);
        const s = sorted(values);
        const odd = N % 2 === 1;
        questions.mediana = {
          id: 'mediana',
          text: `Agora a mediana: as ${N} bolinhas já estão em ordem no gráfico. Qual é o valor do meio?`,
          options: numberOptions(md, r, [modes[0] + lo, Math.round(mean(values))]),
          answer: String(md),
          right: odd
            ? `Isso! Contando da esquerda, a ${(N + 1) / 2}ª bolinha é o meio: ${fmtU(md, unit)}.`
            : `Isso! As bolinhas do meio são a ${N / 2}ª e a ${N / 2 + 1}ª (${fmt(s[N / 2 - 1])} e ${fmt(s[N / 2])}). A mediana é ${fmt(md)}.`,
          wrong: `Ainda não. Conte as bolinhas da esquerda para a direita, pilha por pilha, até chegar ao meio (são ${N}).`,
        };
      }
      return {
        mode: 'agrupe', level, theme, lo, span: cfg.span, tokens, top,
        modes: modes.map((m) => m + lo).sort((a, b) => a - b), questions,
      };
    }
    return null;
  }

  function createPuzzle(mode, level, r) {
    const make = { nivele: makeNivele, ordene: makeOrdene, agrupe: makeAgrupe }[mode];
    return make(level, r);
  }

  /** Ordem das etapas de cada modo. */
  function phasesFor(p) {
    if (p.mode === 'nivele') return [...(p.questions.prever ? ['prever'] : []), 'mover', ...(p.questions.media ? ['media'] : []), ...(p.questions.comparar ? ['comparar'] : [])];
    if (p.mode === 'ordene') return ['ordenar', 'meio', 'nivelar', ...(p.questions.comparar ? ['comparar'] : [])];
    return ['agrupar', 'moda', ...(p.questions.mediana ? ['mediana'] : [])];
  }
  const QUESTION_PHASES = ['prever', 'media', 'comparar', 'mediana'];

  /* ---------- Partida ---------- */
  let host = null;
  let ctrl = null;
  let ui = null;
  let state = null;
  let setStatus = () => {};
  let banner = null;
  let flash = { keys: [], timer: 0 };
  let flipBefore = null;
  let shakeKey = null;

  const P = () => state.puzzle;
  const colTheme = () => COL_THEMES[P().theme];
  const dotTheme = () => DOT_THEMES[P().theme];
  const unit = () => (P().mode === 'agrupe' ? dotTheme().unit : colTheme().unit);
  const value = (col) => sum(col.pieces.map((pc) => pc.h));
  const values = () => state.cols.map(value);
  const label = (col) => P().labels[col.id];
  const say = (text, tone = '') => setStatus(text, tone);

  function fresh(puzzle) {
    const s = {
      puzzle, phase: phasesFor(puzzle)[0], moves: 0, mistakes: 0, picked: null, halfArmed: false,
      chosen: [], predicted: null, placed: [], wrong: [], nextKey: 0, cols: [],
    };
    if (puzzle.mode !== 'agrupe') {
      s.cols = puzzle.values.map((v, id) => ({ id, pieces: range(v).map(() => ({ k: s.nextKey++, o: id, h: 1 })) }));
    }
    return s;
  }

  function init(config, h) {
    host = h;
    ctrl = new AbortController();
    const screen = h.screen;
    ui = {
      screen,
      theme: $('#pe-tema', screen),
      task: $('#pe-tarefa', screen),
      board: $('#pe-quadro', screen),
      tray: $('#pe-bandeja', screen),
      question: $('#pe-pergunta', screen),
      questionText: $('#pe-pergunta-texto', screen),
      options: $('#pe-opcoes', screen),
      half: $('#pe-partir', screen),
      confirm: $('#pe-confirmar', screen),
    };
    setStatus = kit.statusLine($('#pe-status', screen));
    banner = kit.banner($('#pe-banner', screen));
    screen.dataset.mode = config.mode;
    bind();
    if (!config.restoring) {
      state = fresh(createPuzzle(config.mode, config.difficulty, h.rng()));
      start();
    }
  }

  function start() {
    banner.show(false);
    say('');
    render();
  }

  function getState() {
    const { puzzle, phase, moves, mistakes, chosen, predicted, placed, wrong, nextKey, cols } = state;
    return JSON.parse(JSON.stringify({ puzzle, phase, moves, mistakes, chosen, predicted, placed, wrong, nextKey, cols }));
  }

  function restoreState(saved) {
    state = { ...fresh(saved.puzzle), ...JSON.parse(JSON.stringify(saved)), picked: null, halfArmed: false };
    start();
  }

  function restart() {
    state = fresh(state.puzzle);
    start();
  }

  /* ---------- Etapas ---------- */
  const isQuestion = () => QUESTION_PHASES.includes(state.phase);
  const middles = () => {
    const n = state.cols.length;
    return n % 2 ? [(n - 1) / 2] : [n / 2 - 1, n / 2];
  };

  function advance() {
    const order = phasesFor(P());
    let next = order[order.indexOf(state.phase) + 1];
    if (next === 'nivelar') {
      const [a, b] = state.chosen;
      if (b === undefined || value(state.cols[a]) === value(state.cols[b])) next = order[order.indexOf('nivelar') + 1];
    }
    state.phase = next || 'fim';
    state.picked = null;
    state.halfArmed = false;
    state.wrong = [];
    if (state.phase === 'fim') win();
    else render();
  }

  function stars() {
    const p = P();
    let n;
    if (p.mode === 'agrupe') n = state.mistakes === 0 ? 3 : state.mistakes <= 2 ? 2 : 1;
    else {
      n = state.moves <= p.min ? 3 : state.moves <= p.min + Math.max(2, Math.ceil(p.min / 2)) ? 2 : 1;
      if (state.mistakes > 0) n -= 1;
    }
    return Math.max(1, n);
  }

  function win() {
    state.phase = 'fim';
    const p = P();
    const u = unit();
    const n = stars();
    let text;
    if (p.mode === 'nivele') {
      text = `Você nivelou as pilhas em ${state.moves} movimentos (o mínimo era ${p.min}). A média é ${fmtU(p.target, u)} ${colTheme().per}.`;
    } else if (p.mode === 'ordene') {
      text = `Você ordenou as colunas e achou a mediana: ${fmtU(p.median, u)}. Foram ${state.moves} movimentos (o mínimo era ${p.min}).`;
    } else {
      const m = p.modes.map((x) => fmtU(x, u));
      text = `Você montou o gráfico de pontos e achou ${m.length > 1 ? `as modas: ${m.join(' e ')}` : `a moda: ${m[0]}`}.`;
    }
    render();
    banner.show(true);
    say(`${'★'.repeat(n)}${'☆'.repeat(3 - n)} ${text}`, 'ok');
    host.solved({ text, extraLabel: 'Estrelas', extraValue: `${'★'.repeat(n)}${'☆'.repeat(3 - n)}` });
  }

  /* ---------- Ações: colunas ---------- */
  function movable(pos) {
    if (state.phase === 'nivelar') return state.chosen.includes(pos);
    return state.phase === 'mover' || state.phase === 'ordenar';
  }

  function tapColumn(pos) {
    const phase = state.phase;
    if (phase === 'meio') {
      chooseMiddle(pos);
      return;
    }
    if (!['mover', 'ordenar', 'nivelar'].includes(phase)) return;
    if (!movable(pos)) {
      say('Agora só as duas colunas do meio podem mudar.', 'bad');
      shake(`c${state.cols[pos].id}`);
      return;
    }
    if (state.picked === null) {
      if (phase !== 'ordenar' && value(state.cols[pos]) === 0) {
        say('Essa coluna está vazia.', 'bad');
        return;
      }
      state.picked = pos;
      host.sound('tick');
      say(phase === 'ordenar' ? 'Agora toque na coluna que vai trocar de lugar com ela.' : 'Agora toque na coluna que vai receber o bloco.');
      render();
      return;
    }
    const from = state.picked;
    state.picked = null;
    if (from === pos) {
      say('');
      render();
      return;
    }
    if (phase === 'ordenar') swap(from, pos);
    else moveBlock(from, pos);
  }

  function moveBlock(from, to) {
    const p = P();
    const src = state.cols[from];
    const dst = state.cols[to];
    const top = src.pieces[src.pieces.length - 1];
    if (!top) return;
    const amount = state.halfArmed && top.h === 1 ? 0.5 : top.h;
    if (value(dst) + amount > p.cap) {
      say(`Não cabe mais na coluna de ${label(dst)[0]}: ela já está na altura máxima.`, 'bad');
      host.sound('error');
      shake(`c${dst.id}`);
      render();
      return;
    }
    capture('.pe-block');
    let piece;
    if (amount < top.h) {
      top.h = 0.5;
      piece = { k: state.nextKey++, o: top.o, h: 0.5 };
      if (flipBefore?.has(`b${top.k}`)) flipBefore.set(`b${piece.k}`, flipBefore.get(`b${top.k}`));
    } else {
      piece = src.pieces.pop();
    }
    dst.pieces.push(piece);
    state.moves += 1;
    state.halfArmed = false;
    host.sound('place');
    say('');
    host.changed();
    afterMove();
  }

  function afterMove() {
    const p = P();
    if (state.phase === 'mover' && values().every((v) => v === p.target)) {
      const u = unit();
      if (p.questions.media) say('Todas as colunas ficaram iguais!', 'ok');
      else {
        const guess = state.predicted;
        say(`Todas iguais: ${fmtU(p.target, u)} ${colTheme().per}. Essa é a média. ${guess === p.target ? 'Sua previsão estava certa!' : `Você tinha previsto ${fmt(guess)}.`}`, 'ok');
      }
      host.sound('correct');
      advance();
      return;
    }
    if (state.phase === 'nivelar') {
      const [a, b] = state.chosen.map((i) => value(state.cols[i]));
      if (a === b) {
        say(`As duas colunas do meio ficaram com ${fmt(a)}: essa é a mediana.`, 'ok');
        host.sound('correct');
        advance();
        return;
      }
    }
    render();
  }

  function swap(a, b) {
    capture('.pe-col');
    [state.cols[a], state.cols[b]] = [state.cols[b], state.cols[a]];
    state.moves += 1;
    host.sound('place');
    say('');
    host.changed();
    if (isSorted(values())) {
      say('Em ordem, da menor para a maior!', 'ok');
      host.sound('correct');
      advance();
      return;
    }
    render();
  }

  function chooseMiddle(pos) {
    const mids = middles();
    const col = state.cols[pos];
    if (state.chosen.includes(pos)) return;
    if (!mids.includes(pos)) {
      state.mistakes += 1;
      host.sound('error');
      say('Essa não está no meio. Conte quantas colunas ficam de cada lado.', 'bad');
      shake(`c${col.id}`);
      host.changed();
      render();
      return;
    }
    state.chosen.push(pos);
    host.sound('step');
    host.changed();
    const u = unit();
    if (mids.length === 1) {
      const side = (state.cols.length - 1) / 2;
      say(`A mediana é ${fmtU(value(col), u)}: ${side} colunas de cada lado.`, 'ok');
      advance();
      return;
    }
    if (state.chosen.length < 2) {
      say('Isso! Falta a outra coluna do meio.');
      render();
      return;
    }
    const [x, y] = state.chosen.map((i) => value(state.cols[i]));
    if (x === y) say(`As duas do meio têm ${fmt(x)}: a mediana é ${fmtU(x, u)}.`, 'ok');
    else say('Agora nivele só essas duas colunas. A altura em que elas ficarem iguais é a mediana.');
    advance();
  }

  /* ---------- Ações: bolinhas ---------- */
  function tapToken(i) {
    if (state.phase !== 'agrupar' || state.placed.includes(i)) return;
    state.picked = state.picked === i ? null : i;
    if (state.picked !== null) {
      host.sound('tick');
      const t = P().tokens[i];
      say(`${t.name}: toque no ${fmt(t.value)} na reta.`);
    } else say('');
    render();
  }

  function tapSlot(s) {
    if (state.phase === 'moda') {
      const at = state.chosen.indexOf(s);
      if (at >= 0) state.chosen.splice(at, 1);
      else state.chosen.push(s);
      host.sound('tick');
      say('');
      render();
      return;
    }
    if (state.phase !== 'agrupar') return;
    if (state.picked === null) {
      say('Primeiro toque numa bolinha da mão (ou arraste a bolinha até o número).');
      return;
    }
    place(state.picked, s);
  }

  function place(i, s) {
    const p = P();
    const t = p.tokens[i];
    state.picked = null;
    if (t.value !== p.lo + s) {
      state.mistakes += 1;
      host.sound('error');
      say(`${t.name} tem ${fmtU(t.value, unit())}. Procure o ${fmt(t.value)} na reta.`, 'bad');
      shake(`s${s}`);
      host.changed();
      render();
      return;
    }
    capture('.pe-chip, .pe-dot');
    state.placed.push(i);
    host.sound('place');
    host.changed();
    if (state.placed.length === p.tokens.length) {
      say('Todas no lugar! Isso é um gráfico de pontos.', 'ok');
      host.sound('correct');
      advance();
      return;
    }
    say('');
    render();
  }

  function confirmMode() {
    if (state.phase !== 'moda') return;
    const p = P();
    const picked = state.chosen.map((s) => p.lo + s).sort((a, b) => a - b);
    const u = unit();
    if (picked.length === p.modes.length && picked.every((x, k) => x === p.modes[k])) {
      say(p.modes.length > 1
        ? `Duas modas: ${p.modes.map(fmt).join(' e ')}. Os dois valores apareceram ${p.top} vezes.`
        : `A moda é ${fmtU(p.modes[0], u)}: apareceu ${p.top} vezes, mais que qualquer outro valor.`, 'ok');
      host.sound('correct');
      host.changed();
      advance();
      return;
    }
    state.mistakes += 1;
    host.sound('error');
    host.changed();
    const allTop = picked.length > 0 && picked.every((x) => p.modes.includes(x));
    if (!picked.length) say('Toque na pilha mais alta antes de confirmar.', 'bad');
    else if (allTop) say('Quase! Tem outra pilha tão alta quanto essa.', 'bad');
    else say('Ainda não: a moda é o valor que aparece mais vezes. Compare a altura das pilhas.', 'bad');
    render();
  }

  /* ---------- Ações: perguntas ---------- */
  function answer(id) {
    const q = P().questions[state.phase];
    if (!q || state.wrong.includes(id)) return;
    if (q.id === 'prever') {
      state.predicted = Number(id);
      const right = id === q.answer;
      if (!right) state.mistakes += 1;
      host.sound(right ? 'correct' : 'step');
      say(right ? 'Boa previsão! Agora confira: nivele as colunas.' : 'Vamos conferir: nivele as colunas e veja onde elas param.');
      host.changed();
      advance();
      return;
    }
    if (id !== q.answer) {
      state.wrong.push(id);
      state.mistakes += 1;
      host.sound('error');
      say(q.wrong, 'bad');
      host.changed();
      render();
      return;
    }
    host.sound('correct');
    say(q.right, 'ok');
    host.changed();
    advance();
  }

  /* ---------- Dicas ---------- */
  function useHint() {
    const p = P();
    const phase = state.phase;
    if (phase === 'fim') return false;
    if (phase === 'prever' || phase === 'media') {
      say(`Some todos os blocos (${sum(p.values)}) e divida pelo número de colunas (${p.values.length}).`);
      return true;
    }
    if (phase === 'comparar') {
      say('Procure um valor bem diferente dos outros. Ele muda mais a média ou a mediana?');
      return true;
    }
    if (phase === 'mediana') {
      say(`São ${p.tokens.length} bolinhas. Conte da esquerda para a direita, pilha por pilha, até chegar ao meio.`);
      return true;
    }
    if (phase === 'mover' || phase === 'nivelar') {
      const v = values();
      const allowed = phase === 'nivelar' ? state.chosen : null;
      const target = phase === 'nivelar' ? mean(state.chosen.map((i) => v[i])) : p.target;
      const mv = nextLevelMove(v, target, allowed);
      if (!mv) return false;
      const [a, b] = [state.cols[mv.from], state.cols[mv.to]];
      flashKeys([`c${a.id}`, `c${b.id}`]);
      say(mv.amount < 1
        ? `Leve meio bloco da coluna ${label(a)[0]} para a coluna ${label(b)[0]} (use ½ Partir bloco).`
        : `Leve um bloco da coluna ${label(a)[0]} para a coluna ${label(b)[0]}.`);
      return true;
    }
    if (phase === 'ordenar') {
      const v = values();
      const goal = sorted(v);
      const i = v.findIndex((x, k) => x !== goal[k]);
      const cands = range(v.length).filter((j) => j > i && v[j] === goal[i]);
      const j = cands.find((k) => v[i] === goal[k]) ?? cands[0];
      flashKeys([`c${state.cols[i].id}`, `c${state.cols[j].id}`]);
      say(`Troque as colunas ${label(state.cols[i])[0]} e ${label(state.cols[j])[0]} de lugar.`);
      return true;
    }
    if (phase === 'meio') {
      const mids = middles().filter((m) => !state.chosen.includes(m));
      flashKeys(mids.map((m) => `c${state.cols[m].id}`));
      say(middles().length === 1 ? 'A coluna do meio está piscando.' : 'As colunas do meio estão piscando.');
      return true;
    }
    if (phase === 'agrupar') {
      const i = state.picked ?? p.tokens.findIndex((_, k) => !state.placed.includes(k));
      const t = p.tokens[i];
      flashKeys([`t${i}`, `s${t.value - p.lo}`]);
      say(`${t.name} tem ${fmtU(t.value, unit())}: leve a bolinha até o ${fmt(t.value)}.`);
      return true;
    }
    if (phase === 'moda') {
      flashKeys(p.modes.map((m) => `s${m - p.lo}`));
      say(p.modes.length > 1 ? 'As pilhas mais altas estão piscando.' : 'A pilha mais alta está piscando.');
      return true;
    }
    return false;
  }

  function flashKeys(keys) {
    clearTimeout(flash.timer);
    flash.keys = keys;
    render();
    flash.timer = setTimeout(() => {
      flash.keys = [];
      if (state) render();
    }, 2800);
  }

  function shake(key) {
    shakeKey = key;
  }

  /* ---------- Desenho ---------- */
  function capture(selector) {
    flipBefore = new Map();
    $$(selector, ui.screen).forEach((el) => flipBefore.set(el.dataset.key, el.getBoundingClientRect()));
  }

  function playFlip() {
    if (!flipBefore) return;
    const before = flipBefore;
    flipBefore = null;
    before.forEach((rect, key) => {
      const el = ui.screen.querySelector(`[data-key="${key}"]`);
      if (!el) return;
      const now = el.getBoundingClientRect();
      const dx = rect.left - now.left;
      const dy = rect.top - now.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      kit.animate(el, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    });
  }

  function render() {
    if (!state || !ui) return;
    const focusKey = ui.screen.contains(document.activeElement) ? document.activeElement.dataset?.key : null;
    ui.screen.dataset.phase = state.phase;
    renderHead();
    renderTask();
    if (P().mode === 'agrupe') renderDots();
    else renderColumns();
    renderQuestion();
    renderTools();
    if (focusKey) {
      const el = ui.screen.querySelector(`[data-key="${focusKey}"]`);
      if (el) el.focus({ preventScroll: true });
    }
    playFlip();
    if (shakeKey) {
      const el = ui.screen.querySelector(`[data-key="${shakeKey}"]`);
      kit.animate(el, [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 360 });
      shakeKey = null;
    }
  }

  function renderHead() {
    const p = P();
    const th = p.mode === 'agrupe' ? dotTheme() : colTheme();
    const facts = [];
    if (p.mode === 'nivele') {
      facts.push(`Total: ${fmtU(sum(p.values), th.unit)}`, `${p.values.length} colunas`, `Movimentos: ${state.moves}`);
    } else if (p.mode === 'ordene') {
      facts.push(`${p.values.length} colunas`, `Movimentos: ${state.moves}`);
    } else {
      const left = p.tokens.length - state.placed.length;
      facts.push(`${p.tokens.length} bolinhas`, left ? `Faltam ${left}` : 'Todas no lugar');
    }
    const head = htmlEl('div', 'pe-head-text');
    head.append(htmlEl('p', 'pe-title', th.title), htmlEl('p', 'pe-text', th.text));
    const list = htmlEl('p', 'pe-facts');
    facts.forEach((f) => list.appendChild(htmlEl('span', 'pe-fact', f)));
    const parts = [head, list];
    if (p.mode !== 'agrupe' && (p.mode === 'nivele' || state.phase === 'comparar')) {
      parts.push(htmlEl('p', 'pe-data', `Dados: ${p.values.map((v, i) => `${p.labels[i][1]} ${fmt(v)}`).join(' · ')}`));
    }
    ui.theme.replaceChildren(...parts);
  }

  const TASKS = {
    prever: 'Antes de mexer nos blocos, faça a sua previsão.',
    mover: 'Mova blocos até todas as colunas ficarem da mesma altura. Toque numa coluna para pegar o bloco de cima e toque em outra para colocar.',
    media: 'Agora responda: qual é a média?',
    ordenar: 'Coloque as colunas em ordem, da menor para a maior. Toque numa coluna e depois em outra para trocar as duas de lugar.',
    nivelar: 'Nivele só as duas colunas do meio. A altura em que elas ficarem iguais é a mediana.',
    comparar: 'Para pensar: média ou mediana?',
    agrupar: 'Toque numa bolinha e depois no número dela na reta. As bolinhas do mesmo número ficam empilhadas.',
    moda: 'Qual valor apareceu mais vezes? Toque na pilha mais alta (pode haver mais de uma) e depois em Confirmar.',
    mediana: 'Agora responda: qual é a mediana?',
    fim: '',
  };

  function renderTask() {
    let text = TASKS[state.phase] || '';
    if (state.phase === 'meio') {
      const n = state.cols.length;
      text = n % 2
        ? `São ${n} colunas. Toque na coluna do meio: a mesma quantidade de colunas fica de cada lado.`
        : `São ${n} colunas, um número par: toque nas duas colunas do meio.`;
    }
    if (needsHalf()) text += ' Para meio bloco, toque em ½ Partir bloco antes de mover.';
    ui.task.textContent = text;
    ui.task.hidden = !text;
  }

  function needsHalf() {
    if (state.phase === 'mover') return P().half;
    if (state.phase === 'nivelar') return sum(state.chosen.map((i) => value(state.cols[i]))) % 2 === 1;
    return false;
  }

  /** Linha tracejada na altura v, com o rótulo na margem direita ("média" / "7"). */
  function lineEl(v, text, kind) {
    const line = htmlEl('div', `pe-line pe-line--${kind}`);
    line.style.setProperty('--v', v);
    const [word, num] = text.split(' ');
    const tag = htmlEl('span', 'pe-line-label');
    tag.append(htmlEl('span', '', word), htmlEl('strong', '', num));
    line.appendChild(tag);
    return line;
  }

  function renderColumns() {
    const p = P();
    const board = ui.board;
    board.className = 'pe-board';
    board.style.setProperty('--n', state.cols.length);
    board.style.setProperty('--cap', p.cap);
    board.setAttribute('role', 'group');
    board.setAttribute('aria-label', 'Colunas de blocos');
    const plot = htmlEl('div', 'pe-plot');
    const names = htmlEl('div', 'pe-names');
    names.setAttribute('aria-hidden', 'true');
    const order = phasesFor(p);
    const past = (phase) => order.indexOf(state.phase) > order.indexOf(phase) || state.phase === 'fim';
    const active = ['mover', 'ordenar', 'nivelar', 'meio'].includes(state.phase);
    const u = unit();
    state.cols.forEach((col, pos) => {
      const v = value(col);
      const btn = htmlEl('button', 'pe-col');
      btn.type = 'button';
      btn.dataset.piece = pos;
      btn.dataset.key = `c${col.id}`;
      btn.style.setProperty('--c', COLORS[col.id % COLORS.length]);
      btn.disabled = !active;
      btn.classList.toggle('is-picked', state.picked === pos);
      btn.classList.toggle('is-chosen', state.chosen.includes(pos) && (state.phase === 'meio' || state.phase === 'nivelar' || past('meio')));
      btn.classList.toggle('is-off', state.phase === 'nivelar' && !state.chosen.includes(pos));
      btn.classList.toggle('is-hint', flash.keys.includes(btn.dataset.key));
      btn.setAttribute('aria-pressed', String(state.picked === pos));
      btn.setAttribute('aria-label', `${label(col)[0]}: ${fmtU(v, u)}`);
      const stack = htmlEl('span', 'pe-stack');
      col.pieces.forEach((pc) => {
        const b = htmlEl('span', `pe-block${pc.h < 1 ? ' is-half' : ''}`);
        b.dataset.key = `b${pc.k}`;
        b.style.setProperty('--c', COLORS[pc.o % COLORS.length]);
        stack.appendChild(b);
      });
      btn.append(htmlEl('span', 'pe-count', fmt(v)), stack);
      plot.appendChild(btn);
      names.appendChild(htmlEl('span', 'pe-name', label(col)[1]));
    });
    if (p.mode === 'nivele') {
      if (past('mover')) plot.appendChild(lineEl(p.target, state.phase === 'media' ? 'média ?' : `média ${fmt(p.target)}`, 'mean'));
      else if (state.predicted !== null) plot.appendChild(lineEl(state.predicted, `previsão ${fmt(state.predicted)}`, 'guess'));
    } else if (past('meio') && state.phase !== 'nivelar') {
      plot.appendChild(lineEl(p.median, `mediana ${fmt(p.median)}`, 'mean'));
    }
    board.replaceChildren(plot, names);
  }

  function renderDots() {
    const p = P();
    const board = ui.board;
    const th = dotTheme();
    board.className = 'pe-board pe-board--dots';
    board.style.setProperty('--n', p.span);
    board.style.setProperty('--cap', p.top + 1);
    board.setAttribute('role', 'group');
    board.setAttribute('aria-label', `Reta de ${th.axis.toLowerCase()}`);
    const plot = htmlEl('div', 'pe-plot');
    const names = htmlEl('div', 'pe-names');
    names.setAttribute('aria-hidden', 'true');
    const done = state.phase !== 'agrupar' && state.phase !== 'moda';
    range(p.span).forEach((s) => {
      const v = p.lo + s;
      const here = state.placed.filter((i) => p.tokens[i].value === v);
      const btn = htmlEl('button', 'pe-slot');
      btn.type = 'button';
      btn.dataset.piece = s;
      btn.dataset.key = `s${s}`;
      btn.disabled = !(state.phase === 'agrupar' || state.phase === 'moda');
      btn.classList.toggle('is-chosen', state.phase === 'moda' && state.chosen.includes(s));
      btn.classList.toggle('is-mode', done && p.modes.includes(v));
      btn.classList.toggle('is-hint', flash.keys.includes(btn.dataset.key));
      btn.setAttribute('aria-label', `${fmt(v)}: ${here.length} ${here.length === 1 ? 'bolinha' : 'bolinhas'}`);
      if (state.phase === 'moda') btn.setAttribute('aria-pressed', String(state.chosen.includes(s)));
      const stack = htmlEl('span', 'pe-stack');
      here.forEach((i) => {
        const dot = htmlEl('span', 'pe-dot', p.tokens[i].name[0]);
        dot.dataset.key = `t${i}`;
        dot.title = p.tokens[i].name;
        dot.style.setProperty('--c', COLORS[i % COLORS.length]);
        stack.appendChild(dot);
      });
      btn.appendChild(stack);
      plot.appendChild(btn);
      names.appendChild(htmlEl('span', 'pe-name', fmt(v)));
    });
    board.replaceChildren(plot, names, htmlEl('p', 'pe-axis', th.axis));

    const tray = ui.tray;
    tray.hidden = state.phase !== 'agrupar';
    const chips = p.tokens.map((t, i) => ({ t, i })).filter(({ i }) => !state.placed.includes(i)).map(({ t, i }) => {
      const chip = htmlEl('button', 'pe-chip');
      chip.type = 'button';
      chip.dataset.piece = i;
      chip.dataset.key = `t${i}`;
      chip.style.setProperty('--c', COLORS[i % COLORS.length]);
      chip.classList.toggle('is-picked', state.picked === i);
      chip.classList.toggle('is-hint', flash.keys.includes(chip.dataset.key));
      chip.setAttribute('aria-pressed', String(state.picked === i));
      chip.setAttribute('aria-label', `${t.name}: ${fmtU(t.value, th.unit)}`);
      const dot = htmlEl('span', 'pe-chip-dot', t.name[0]);
      dot.setAttribute('aria-hidden', 'true');
      chip.append(dot, htmlEl('span', 'pe-chip-name', t.name), htmlEl('strong', 'pe-chip-value', fmt(t.value)));
      return chip;
    });
    tray.replaceChildren(...chips);
  }

  function renderQuestion() {
    const q = isQuestion() ? P().questions[state.phase] : null;
    ui.question.hidden = !q;
    if (!q) {
      ui.options.replaceChildren();
      return;
    }
    ui.questionText.textContent = q.text;
    ui.options.replaceChildren(...q.options.map((o) => {
      const b = htmlEl('button', 'btn pe-option', o.label);
      b.type = 'button';
      b.dataset.option = o.id;
      b.dataset.key = `o${o.id}`;
      const wrong = state.wrong.includes(o.id);
      b.disabled = wrong;
      b.classList.toggle('is-wrong', wrong);
      return b;
    }));
  }

  function renderTools() {
    const half = needsHalf();
    ui.half.hidden = !half;
    ui.half.setAttribute('aria-pressed', String(state.halfArmed));
    ui.half.classList.toggle('is-on', state.halfArmed);
    ui.tray.hidden = P().mode !== 'agrupe' || state.phase !== 'agrupar';
    ui.confirm.hidden = state.phase !== 'moda';
    if (P().mode !== 'agrupe') ui.tray.replaceChildren();
  }

  /* ---------- Arrastar, tocar e teclado ---------- */
  function boardTarget(x, y) {
    const el = document.elementFromPoint(x, y)?.closest('[data-piece]');
    return el && ui.board.contains(el) ? Number(el.dataset.piece) : null;
  }

  function makeGhost(d, el, html) {
    const rect = el.getBoundingClientRect();
    const ghost = htmlEl('div', 'drag-ghost pe-ghost');
    ghost.innerHTML = html;
    document.body.appendChild(ghost);
    d.ghost = ghost;
    d.w = Math.min(rect.width, 80);
    d.h = ghost.getBoundingClientRect().height || 30;
  }

  function moveGhost(d) {
    if (!d.ghost) return;
    d.ghost.style.transform = `translate(${d.x - d.w / 2}px, ${d.y - d.h / 2}px)`;
    $$('.is-target', ui.board).forEach((el) => el.classList.remove('is-target'));
    d.target = boardTarget(d.x, d.y);
    if (d.target !== null) ui.board.querySelector(`[data-piece="${d.target}"]`)?.classList.add('is-target');
  }

  function bind() {
    const { signal } = ctrl;
    const playing = () => !!state && state.phase !== 'fim' && !isQuestion();

    kit.createPointerDrag({
      signal,
      roots: [ui.board],
      selector: '.pe-col, .pe-slot',
      enabled: playing,
      onTap: (piece) => (P().mode === 'agrupe' ? tapSlot(piece) : tapColumn(piece)),
      begin(d) {
        const phase = state.phase;
        const ok = ['mover', 'ordenar', 'nivelar'].includes(phase) && movable(d.piece)
          && (phase === 'ordenar' || value(state.cols[d.piece]) > 0);
        if (!ok) {
          d.invalid = true;
          return;
        }
        state.picked = null;
        const col = state.cols[d.piece];
        if (phase === 'ordenar') {
          makeGhost(d, d.el, `<div class="pe-ghost-col" style="--c:${COLORS[col.id % COLORS.length]}"><span>${fmt(value(col))}</span></div>`);
        } else {
          const top = col.pieces[col.pieces.length - 1];
          makeGhost(d, d.el, `<span class="pe-ghost-block" style="--c:${COLORS[top.o % COLORS.length]}"></span>`);
        }
        d.el.classList.add('is-source');
        moveGhost(d);
      },
      move(d) {
        if (!d.invalid) moveGhost(d);
      },
      drop(d) {
        d.el?.classList.remove('is-source');
        if (d.invalid || d.target === null || d.target === d.piece) {
          render();
          return;
        }
        if (state.phase === 'ordenar') swap(d.piece, d.target);
        else if (!movable(d.target)) {
          say('Agora só as duas colunas do meio podem mudar.', 'bad');
          render();
        } else moveBlock(d.piece, d.target);
      },
      clear() {
        $$('.is-target', ui.board).forEach((el) => el.classList.remove('is-target'));
      },
    });

    kit.createPointerDrag({
      signal,
      roots: [ui.tray],
      selector: '.pe-chip',
      enabled: () => !!state && state.phase === 'agrupar',
      onTap: tapToken,
      begin(d) {
        state.picked = null;
        makeGhost(d, d.el, d.el.outerHTML);
        moveGhost(d);
      },
      move: moveGhost,
      drop(d) {
        if (d.target === null) {
          render();
          return;
        }
        place(d.piece, d.target);
      },
      clear() {
        $$('.is-target', ui.board).forEach((el) => el.classList.remove('is-target'));
      },
    });

    // Teclado: Enter/Espaço chegam como "click" sem ponteiro (detail 0).
    const keyboardTap = (root, fn) => root.addEventListener('click', (event) => {
      if (event.detail !== 0) return;
      const el = event.target.closest('[data-piece]');
      if (el && root.contains(el)) fn(Number(el.dataset.piece));
    }, { signal });
    keyboardTap(ui.board, (piece) => (P().mode === 'agrupe' ? tapSlot(piece) : tapColumn(piece)));
    keyboardTap(ui.tray, tapToken);

    [ui.board, ui.tray].forEach((root) => root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && state.picked !== null) {
        state.picked = null;
        say('');
        render();
        return;
      }
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const items = $$('[data-piece]', root).filter((el) => !el.disabled);
      const at = items.indexOf(document.activeElement);
      if (at < 0) return;
      event.preventDefault();
      items[(at + (event.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length].focus();
    }, { signal }));

    ui.options.addEventListener('click', (event) => {
      const id = event.target.closest('[data-option]')?.dataset.option;
      if (id && state.phase !== 'fim') answer(id);
    }, { signal });
    ui.half.addEventListener('click', () => {
      state.halfArmed = !state.halfArmed;
      say(state.halfArmed ? 'O próximo bloco que você mover será partido ao meio.' : '');
      renderTools();
    }, { signal });
    ui.confirm.addEventListener('click', confirmMode, { signal });
  }

  /* ---------- "Aprenda a jogar!" e miniaturas ---------- */
  function miniBoard(cols, line) {
    const board = htmlEl('div', 'pe-board pe-board--mini');
    board.style.setProperty('--n', cols.length);
    board.style.setProperty('--cap', 6);
    const plot = htmlEl('div', 'pe-plot');
    cols.forEach((pieces, i) => {
      const col = htmlEl('span', 'pe-col');
      const stack = htmlEl('span', 'pe-stack');
      pieces.forEach((o) => {
        const b = htmlEl('span', 'pe-block');
        b.style.setProperty('--c', COLORS[o]);
        stack.appendChild(b);
      });
      col.append(htmlEl('span', 'pe-count', String(pieces.length)), stack);
      col.style.setProperty('--c', COLORS[i]);
      plot.appendChild(col);
    });
    if (line) plot.appendChild(lineEl(4, 'média 4', 'mean'));
    board.appendChild(plot);
    return board;
  }

  function illustrate() {
    const root = $('#ajuda-pil-exemplo');
    if (!root || root.childElementCount) return;
    const arrow = htmlEl('span', 'pe-help-arrow', '→');
    arrow.setAttribute('aria-hidden', 'true');
    root.append(
      miniBoard([[0, 0], [1, 1, 1, 1, 1, 1], [2, 2, 2, 2]], false),
      arrow,
      miniBoard([[0, 0, 1, 1], [1, 1, 1, 1], [2, 2, 2, 2]], true),
    );
  }

  const SAMPLES = {
    nivele: '<svg viewBox="0 0 64 30" aria-hidden="true"><path class="ms-axis" d="M2 27h24M38 27h24"/><rect x="4" y="21" width="5" height="5"/><rect x="11" y="21" width="5" height="5"/><rect x="11" y="15" width="5" height="5"/><rect x="11" y="9" width="5" height="5"/><rect x="18" y="21" width="5" height="5"/><rect x="18" y="15" width="5" height="5"/><path class="ms-arrow" d="M28 15h6m-2-3 2 3-2 3"/><rect x="40" y="21" width="5" height="5"/><rect x="40" y="15" width="5" height="5"/><rect x="47" y="21" width="5" height="5"/><rect x="47" y="15" width="5" height="5"/><rect x="54" y="21" width="5" height="5"/><rect x="54" y="15" width="5" height="5"/><path class="ms-dash" d="M38 13.5h24"/></svg>',
    ordene: '<svg viewBox="0 0 64 30" aria-hidden="true"><path class="ms-axis" d="M3 27h58"/><rect class="ms-soft" x="7" y="20" width="7" height="6"/><rect class="ms-soft" x="17" y="16" width="7" height="10"/><rect x="27" y="12" width="7" height="14"/><rect class="ms-soft" x="37" y="8" width="7" height="18"/><rect class="ms-soft" x="47" y="4" width="7" height="22"/><path class="ms-arrow" d="M30.5 3v6m-2.5-2.5 2.5 2.5 2.5-2.5"/></svg>',
    agrupe: '<svg viewBox="0 0 64 30" aria-hidden="true"><path class="ms-axis" d="M4 26h56"/><circle cx="12" cy="21" r="3.4"/><circle cx="25" cy="21" r="3.4"/><circle cx="25" cy="13.6" r="3.4"/><circle class="ms-top" cx="25" cy="6.2" r="3.4"/><circle cx="38" cy="21" r="3.4"/><circle cx="38" cy="13.6" r="3.4"/><circle cx="51" cy="21" r="3.4"/></svg>',
  };

  JM.registerGame({
    id: 'pil',
    order: 9,
    slug: 'pilhas-em-equilibrio',
    param: 'pilhas',
    code: 'PE',
    name: 'Pilhas em equilíbrio',
    category: 'estatistica',      // casa no tabuleiro da categoria (js/core/categories.js)
    tone: 'mint',          // cor da casa e da carta (par --c-*/--on-*)
    blurb: 'Equilibre colunas de blocos e descubra a média, a mediana e a moda.',
    color: 'var(--pil)',
    screen: 'jogo-pil',
    help: 'ajuda-pil',
    modesTitle: 'Modos',
    modes: [
      { id: 'nivele', label: 'Nivele', note: 'Média', token: 'NIV' },
      { id: 'ordene', label: 'Ordene', note: 'Mediana', token: 'ORD' },
      { id: 'agrupe', label: 'Agrupe', note: 'Moda', token: 'AGR' },
    ],
    levels: true,
    levelHints: {
      facil: 'Poucas colunas e números até 9.',
      medio: 'Mais colunas e valores repetidos. No Nivele, você prevê a média antes.',
      dificil: 'Um valor bem diferente dos outros, meio bloco e a pergunta: média ou mediana?',
    },
    restartMessage: 'Os blocos voltaram para o começo.',
    tileArt: (mode) => `<span class="mode-sample pe-sample" aria-hidden="true">${SAMPLES[mode]}</span>`,
    describe: (c) => `Pilhas em equilíbrio: ${MODES[c.mode].name} (${MODES[c.mode].measure}), ${JM.LEVELS[c.difficulty].toLowerCase()}`,
    winText: (c) => `Você completou Pilhas em equilíbrio: ${MODES[c.mode].name} (${MODES[c.mode].measure}).`,

    init,
    getState,
    restoreState,
    useHint,
    restart,
    destroy() {
      clearTimeout(flash.timer);
      flash = { keys: [], timer: 0 };
      banner?.stop();
      ctrl?.abort();
      $$('.pe-ghost').forEach((g) => g.remove());
    },
    illustrate,

    internals: {
      createPuzzle, phasesFor, nextLevelMove, levelMoves, minSwaps, median, mean, numberOptions,
      COL_THEMES, DOT_THEMES, DOT_LEVEL,
      tapColumn, tapSlot, tapToken, answer, confirmMode,
      get state() { return state; },
    },
  });
})(window.JM);
