/* =====================================================================
   js/games/graph-domino.js — JOGO 8: DOMINÓ DOS GRÁFICOS
   ---------------------------------------------------------------------
   A fila de dominós (motor em domino-chain.js) com peças grandes: cada
   ponta é um gráfico, uma tabela ou uma situação. As pontas que se
   encostam precisam combinar:
     • Mesmos dados       dois gráficos diferentes com os mesmos números
                          (colunas e pictórico, barras e setores…)
     • Gráfico e tabela   o gráfico e a tabela com os mesmos números
     • Para que serve     o gráfico e a situação em que ele é o mais indicado

   Nos dois primeiros modos a partida tem um tema (Fruta preferida,
   Livros lidos na semana…); cada gráfico é de uma turma, semana, escola
   ou sorveteria diferente, e os conjuntos de números são escolhidos para
   que só uma fila dê certo:
     Fácil    4 peças, 3 categorias, valores de 1 a 6, uma figura = 1
     Médio    6 peças, 4 categorias, escala de 2 em 2, setores sem números
     Difícil  8 peças, escala de 5 em 5, setores com porcentagem
   No "Para que serve", o Fácil e o Médio trazem situações do dia a dia e
   o Difícil, descrições gerais, com histograma, dispersão e empilhado.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, range, htmlEl, svgEl } = JM.util;

  const COUNTS = { facil: 4, medio: 6, dificil: 8 };
  const MODES = {
    dados: { name: 'Mesmos dados' },
    tabela: { name: 'Gráfico e tabela' },
    uso: { name: 'Para que serve' },
  };
  // Cores das categorias (paleta Okabe-Ito, pensada para daltônicos).
  const COLORS = ['#0072b2', '#e69f00', '#009e73', '#cc79a7', '#d55e00'];
  const ONE_COLOR = '#2347d9';
  const INK = '#1b1f2a';

  /* ---------- Temas (nomes completos e curtos das categorias) ---------- */
  const THEMES = [
    { id: 'frutas', time: false, title: 'Fruta preferida', each: 'a votação de uma turma', icon: 'pessoa', head: ['Fruta', 'Votos'],
      cats: [['Maçã', 'Maçã'], ['Banana', 'Ban.'], ['Uva', 'Uva'], ['Manga', 'Manga']] },
    { id: 'animais', time: false, title: 'Animal de estimação preferido', each: 'a votação de uma turma', icon: 'pessoa', head: ['Animal', 'Votos'],
      cats: [['Cachorro', 'Cão'], ['Gato', 'Gato'], ['Peixe', 'Peixe'], ['Coelho', 'Coel.']] },
    { id: 'esportes', time: false, title: 'Esporte preferido', each: 'a votação de uma turma', icon: 'pessoa', head: ['Esporte', 'Votos'],
      cats: [['Futebol', 'Fut.'], ['Vôlei', 'Vôlei'], ['Natação', 'Nat.'], ['Basquete', 'Basq.']] },
    { id: 'transporte', time: false, title: 'Como os alunos vão à escola', each: 'uma turma', icon: 'pessoa', head: ['Transporte', 'Alunos'],
      cats: [['A pé', 'A pé'], ['Ônibus', 'Ônib.'], ['Carro', 'Carro'], ['Bicicleta', 'Bike']] },
    { id: 'livros', time: true, title: 'Livros emprestados na biblioteca', each: 'uma semana', icon: 'livro', head: ['Dia', 'Livros'],
      cats: [['Segunda', 'Seg'], ['Terça', 'Ter'], ['Quarta', 'Qua'], ['Quinta', 'Qui']] },
    { id: 'garrafas', time: true, title: 'Garrafas recicladas por semana', each: 'uma escola', icon: 'garrafa', head: ['Semana', 'Garrafas'],
      cats: [['Semana 1', 'S1'], ['Semana 2', 'S2'], ['Semana 3', 'S3'], ['Semana 4', 'S4']] },
    { id: 'sorvetes', time: true, title: 'Caixas de sorvete vendidas por mês', each: 'uma sorveteria', icon: 'sorvete', head: ['Mês', 'Caixas'],
      cats: [['Janeiro', 'Jan'], ['Fevereiro', 'Fev'], ['Março', 'Mar'], ['Abril', 'Abr']] },
  ];

  /* Cada nível: categorias, passo da escala, maior valor (em passos), marca da escala e quanto vale uma figura. */
  const LEVEL = {
    facil: { cats: 3, step: 1, maxU: 6, max: 6, tick: 1, label: 1, icon: 1, minGap: 2 },
    medio: { cats: 4, step: 2, maxU: 6, max: 12, tick: 2, label: 2, icon: 2, minGap: 2 },
    dificil: { cats: 4, step: 5, maxU: 8, max: 40, tick: 5, label: 10, icon: 10, minGap: 1 },
  };

  /* Tipos de gráfico de cada modo e nível (temas de categorias e temas de tempo). */
  const TYPES = {
    dados: {
      facil: { cat: ['col', 'bar', 'pict'], time: ['col', 'pict'] },
      medio: { cat: ['col', 'bar', 'pict', 'pie'], time: ['col', 'line', 'pict'] },
      dificil: { cat: ['col', 'bar', 'pict', 'pie'], time: ['col', 'line', 'pict'] },
    },
    tabela: {
      facil: { cat: ['col', 'bar', 'pict'], time: ['col', 'pict'] },
      medio: { cat: ['col', 'bar', 'pict', 'pie'], time: ['col', 'line', 'pict'] },
      dificil: { cat: ['col', 'bar', 'pie', 'pie'], time: ['col', 'line', 'line'] },
    },
  };

  const TYPE_NAMES = {
    col: 'colunas', bar: 'barras', line: 'linhas', pie: 'setores', pict: 'pictórico',
    col2: 'colunas agrupadas', line2: 'duas linhas', hist: 'histograma', scatter: 'dispersão', stack: 'colunas empilhadas',
  };

  /* ---------- "Para que serve": cada gráfico e a situação em que ele é o mais indicado ---------- */
  const USES = {
    col: {
      concrete: ['Comparar quantos alunos escolheram cada sabor de sorvete.', 'Comparar quantas latinhas cada turma recolheu.'],
      general: 'Comparar quantidades entre categorias.',
    },
    line: {
      concrete: ['Mostrar como a temperatura mudou durante a semana.', 'Mostrar como a altura de uma planta cresceu mês a mês.'],
      general: 'Mostrar como um valor muda ao longo do tempo.',
    },
    pie: {
      concrete: ['Mostrar que parte da mesada foi gasta com cada coisa.', 'Mostrar que parte do dia vai para dormir, estudar e brincar.'],
      general: 'Mostrar quanto cada parte representa de um único total (100%).',
    },
    pict: {
      concrete: ['Mostrar com desenhos quantos livros cada turma leu.', 'Mostrar com figuras quantas árvores cada escola plantou.'],
      general: 'Representar quantidades com figuras, cada uma valendo um número.',
    },
    col2: {
      concrete: ['Comparar meninos e meninas em cada esporte preferido.', 'Comparar, em cada turma, quem vem de ônibus e quem vem a pé.'],
      general: 'Comparar dois grupos dentro de cada categoria.',
    },
    line2: {
      concrete: ['Comparar, mês a mês, o crescimento de duas plantas.', 'Comparar como a temperatura de duas cidades mudou na semana.'],
      general: 'Comparar como duas coisas mudam ao longo do tempo.',
    },
    hist: {
      concrete: ['Mostrar quantos alunos têm altura em cada faixa: de 120 a 130 cm, de 130 a 140 cm…', 'Mostrar quantas pessoas há em cada faixa de idade: de 0 a 10 anos, de 10 a 20…'],
      general: 'Mostrar quantos dados caem em cada intervalo de valores.',
    },
    scatter: {
      concrete: ['Ver se quem dorme mais horas também tira notas maiores.'],
      general: 'Ver se duas medidas estão relacionadas.',
    },
    stack: {
      concrete: ['Mostrar o total de alunos de cada turma, separando meninos e meninas.'],
      general: 'Comparar os totais de várias categorias e as partes de cada um.',
    },
  };
  const USE_SETS = {
    facil: ['col', 'line', 'pie', 'pict', 'col2'],
    medio: ['col', 'line', 'pie', 'pict', 'col2', 'line2', 'hist'],
    dificil: ['col', 'line', 'pie', 'pict', 'col2', 'line2', 'hist', 'scatter', 'stack'],
  };

  /* ---------- Conjuntos de números ---------- */
  const sum = (list) => list.reduce((a, b) => a + b, 0);
  const rankOf = (u) => u.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((p) => p[1]).join(',');
  const sameShare = (a, b) => a.every((v, i) => v * sum(b) === b[i] * sum(a));

  /** k números entre min e max que somam total (ou null). */
  function composition(total, k, min, max, r) {
    for (let t = 0; t < 200; t++) {
      const parts = range(k - 1).map(() => r.int(min, max));
      const last = total - sum(parts);
      if (last >= min && last <= max) return r.shuffle([...parts, last]);
    }
    return null;
  }

  /**
   * n conjuntos de números bem diferentes entre si (em "passos" da escala).
   * Médio com setores: sem empates e com ordens diferentes (setores sem números
   * se comparam pelo tamanho). Difícil com setores: total de 50 ou 100, para as
   * porcentagens serem exatas, e proporções diferentes.
   */
  function datasets(theme, level, n, r) {
    const L = LEVEL[level];
    const withPie = !theme.time && level !== 'facil';
    const exact = withPie && level === 'dificil';
    const ordered = withPie && level === 'medio';
    const list = [];
    for (let guard = 0; list.length < n && guard < 20000; guard++) {
      const u = exact ? composition(r.pick([10, 20]), L.cats, 1, L.maxU, r) : range(L.cats).map(() => r.int(1, L.maxU));
      if (!u) continue;
      if (ordered && new Set(u).size < L.cats) continue;
      const clash = list.some((o) => {
        const gap = sum(o.map((v, i) => Math.abs(v - u[i])));
        if (gap < L.minGap) return true;
        if (ordered && rankOf(o) === rankOf(u)) return true;
        return exact && sameShare(o, u);
      });
      if (!clash) list.push(u);
    }
    if (list.length < n) throw new Error('Dominó dos gráficos: não deu para sortear os dados');
    return list.map((u) => u.map((v) => v * L.step));
  }

  /* ---------- Montagem da partida ---------- */
  function dataPuzzle(mode, level, r) {
    const n = COUNTS[level];
    const theme = r.pick(THEMES);
    const L = LEVEL[level];
    const cats = theme.cats.slice(0, L.cats);
    const kind = theme.time ? 'time' : 'cat';
    const sets = datasets(theme, level, n + 1, r);
    const forms = sets.map((values, key) => {
      const data = {
        key, labels: cats.map((c) => c[1]), names: cats.map((c) => c[0]), values,
        level, icon: theme.icon, colored: !theme.time,
      };
      if (mode === 'dados') {
        const [a, b] = r.shuffle(TYPES.dados[level][kind].slice()).slice(0, 2);
        return [{ kind: 'chart', type: a, ...data }, { kind: 'chart', type: b, ...data }];
      }
      const type = r.pick(TYPES.tabela[level][kind]);
      return [
        { kind: 'chart', type, ...data },
        { kind: 'table', style: level === 'facil' ? 'tally' : 'num', head: theme.head, total: level === 'dificil' && !theme.time, ...data },
      ];
    }).map((pair) => (r.chance() ? pair : [pair[1], pair[0]]));
    return {
      theme: {
        title: theme.title, each: theme.each, time: theme.time,
        legend: theme.time ? [] : cats.map((c, i) => ({ name: c[0], color: COLORS[i] })),
      },
      start: forms[0][0],
      end: forms[n][1],
      pieces: range(n).map((i) => ({ halves: [forms[i][1], forms[i + 1][0]] })),
    };
  }

  /** Dados de enfeite para os gráficos do "Para que serve". */
  function sampleData(type, r) {
    const walk = (len, start) => {
      const out = [start];
      while (out.length < len) out.push(Math.max(1, Math.min(9, out[out.length - 1] + r.int(-2, 3))));
      return out;
    };
    if (type === 'col' || type === 'pie') return { values: r.shuffle([2, 3, 5, 7].map((v) => v + r.int(0, 2))) };
    if (type === 'pict') return { values: [r.int(2, 5), r.int(1, 5), r.int(2, 5)] };
    if (type === 'line') return { values: walk(6, r.int(1, 4)) };
    if (type === 'line2') return { values: walk(6, r.int(1, 3)), second: walk(6, r.int(5, 8)) };
    if (type === 'col2' || type === 'stack') return { values: range(3).map(() => r.int(2, 7)), second: range(3).map(() => r.int(1, 6)) };
    if (type === 'hist') return { values: r.chance() ? [1, 3, 6, 8, 5, 2] : [2, 4, 7, 6, 3, 1] };
    return { points: range(11).map((i) => [8 + i * 8 + r.int(-3, 3), Math.max(4, Math.min(92, 14 + i * 7 + r.int(-12, 12)))]) };
  }

  function usePuzzle(level, r) {
    const n = COUNTS[level];
    const ids = r.shuffle(USE_SETS[level].slice()).slice(0, n + 1);
    const forms = ids.map((id) => {
      const use = USES[id];
      const text = level === 'dificil' ? use.general : r.pick(use.concrete);
      const pair = [{ kind: 'chart', type: id, key: id, sample: true, ...sampleData(id, r) }, { kind: 'use', key: id, text }];
      return r.chance() ? pair : [pair[1], pair[0]];
    });
    return {
      theme: { uso: true },
      start: forms[0][0],
      end: forms[n][1],
      pieces: range(n).map((i) => ({ halves: [forms[i][1], forms[i + 1][0]] })),
    };
  }

  const createPuzzle = (mode, level, r) => (mode === 'uso' ? usePuzzle(level, r) : dataPuzzle(mode, level, r));
  const same = (a, b) => a.key === b.key;

  /* ---------- Desenho dos gráficos (SVG 150 × 120) ---------- */
  let uid = 0;
  const fmt = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
  const pct = (rep, i) => Math.round((rep.values[i] * 100) / sum(rep.values));
  const colorOf = (rep, i) => (rep.colored ? COLORS[i % COLORS.length] : ONE_COLOR);

  function newSvg(label) {
    const svg = svgEl('svg', { class: 'gd-chart', viewBox: '0 0 150 120', 'aria-hidden': 'true' });
    if (label) svg.dataset.chart = label;
    return svg;
  }
  function text(svg, x, y, str, attrs = {}) {
    const t = svgEl('text', { x, y, ...attrs }, svg);
    t.textContent = str;
    return t;
  }

  /** Eixos com linhas de grade e números da escala (vertical). */
  function vAxis(svg, box, max, tick, every) {
    for (let v = 0; v <= max + 1e-9; v += tick) {
      const y = box.y1 - (v / max) * (box.y1 - box.y0);
      svgEl('path', { class: 'gd-grid', d: `M${box.x0} ${y.toFixed(1)}H${box.x1}` }, svg);
      if (every && Math.abs(v / every - Math.round(v / every)) < 1e-9) text(svg, box.x0 - 3, y + 3, fmt(v), { class: 'gd-tick', 'text-anchor': 'end' });
    }
    svgEl('path', { class: 'gd-axis', d: `M${box.x0} ${box.y0 - 2}V${box.y1}H${box.x1}` }, svg);
  }

  function drawCol(svg, rep, L) {
    const box = { x0: 24, x1: 146, y0: 8, y1: 98 };
    vAxis(svg, box, L ? L.max : 10, L ? L.tick : 2, L ? L.label : 0);
    const n = rep.values.length;
    const slot = (box.x1 - box.x0) / n;
    const max = L ? L.max : 10;
    rep.values.forEach((v, i) => {
      const bw = slot * 0.58;
      const h = (v / max) * (box.y1 - box.y0);
      svgEl('rect', { class: 'gd-bar', x: (box.x0 + slot * i + (slot - bw) / 2).toFixed(1), y: (box.y1 - h).toFixed(1), width: bw.toFixed(1), height: h.toFixed(1), fill: colorOf(rep, i) }, svg);
      if (rep.labels) text(svg, box.x0 + slot * (i + 0.5), 110, rep.labels[i], { class: 'gd-label', 'text-anchor': 'middle' });
    });
  }

  function drawBar(svg, rep, L) {
    const box = { x0: 40, x1: 144, y0: 6, y1: 100 };
    for (let v = 0; v <= L.max + 1e-9; v += L.tick) {
      const x = box.x0 + (v / L.max) * (box.x1 - box.x0);
      svgEl('path', { class: 'gd-grid', d: `M${x.toFixed(1)} ${box.y0}V${box.y1}` }, svg);
      if (Math.abs(v / L.label - Math.round(v / L.label)) < 1e-9) text(svg, x, 111, fmt(v), { class: 'gd-tick', 'text-anchor': 'middle' });
    }
    svgEl('path', { class: 'gd-axis', d: `M${box.x0} ${box.y0}V${box.y1}H${box.x1 + 2}` }, svg);
    const n = rep.values.length;
    const slot = (box.y1 - box.y0) / n;
    rep.values.forEach((v, i) => {
      const bh = slot * 0.56;
      const w = (v / L.max) * (box.x1 - box.x0);
      svgEl('rect', { class: 'gd-bar', x: box.x0, y: (box.y0 + slot * i + (slot - bh) / 2).toFixed(1), width: w.toFixed(1), height: bh.toFixed(1), fill: colorOf(rep, i) }, svg);
      text(svg, box.x0 - 4, box.y0 + slot * (i + 0.5) + 3.5, rep.labels[i], { class: 'gd-label', 'text-anchor': 'end' });
    });
  }

  function drawLine(svg, rep, L, series) {
    const box = { x0: 24, x1: 146, y0: 8, y1: 98 };
    const max = L ? L.max : 10;
    vAxis(svg, box, max, L ? L.tick : 2, L ? L.label : 0);
    const n = rep.values.length;
    const slot = (box.x1 - box.x0) / n;
    const lines = series || [{ values: rep.values, color: ONE_COLOR }];
    lines.forEach((s) => {
      const pts = s.values.map((v, i) => [box.x0 + slot * (i + 0.5), box.y1 - (v / max) * (box.y1 - box.y0)]);
      svgEl('polyline', { class: 'gd-line', points: pts.map((p) => p.map((c) => c.toFixed(1)).join(',')).join(' '), stroke: s.color }, svg);
      pts.forEach(([x, y]) => svgEl('circle', { class: 'gd-dot', cx: x.toFixed(1), cy: y.toFixed(1), r: 3.2, stroke: s.color }, svg));
    });
    if (rep.labels) rep.labels.forEach((lab, i) => text(svg, box.x0 + slot * (i + 0.5), 110, lab, { class: 'gd-label', 'text-anchor': 'middle' }));
  }

  function drawPie(svg, rep, withLabels, withPct) {
    const cx = 75;
    const cy = 60;
    const radius = withLabels ? 33 : 44;
    const total = sum(rep.values);
    const labels = [];
    let angle = -Math.PI / 2;
    rep.values.forEach((v, i) => {
      const a2 = angle + (2 * Math.PI * v) / total;
      const p1 = [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
      const p2 = [cx + radius * Math.cos(a2), cy + radius * Math.sin(a2)];
      const large = a2 - angle > Math.PI ? 1 : 0;
      const d = v === total
        ? `M${cx} ${cy - radius}A${radius} ${radius} 0 1 1 ${cx - 0.01} ${cy - radius}Z`
        : `M${cx} ${cy}L${p1[0].toFixed(2)} ${p1[1].toFixed(2)}A${radius} ${radius} 0 ${large} 1 ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}Z`;
      svgEl('path', { class: 'gd-slice', d, fill: COLORS[i % COLORS.length] }, svg);
      const mid = (angle + a2) / 2;
      labels.push({ i, mid, right: Math.cos(mid) >= 0, y: cy + (radius + 6) * Math.sin(mid) });
      angle = a2;
    });
    svgEl('circle', { class: 'gd-pie-rim', cx, cy, r: radius }, svg);
    if (!withLabels) return;
    // Rótulos dos dois lados, um embaixo do outro, sem encostar; linha-guia até a fatia.
    const lineH = withPct ? 20 : 11;
    [true, false].forEach((right) => {
      const side = labels.filter((l) => l.right === right).sort((a, b) => a.y - b.y);
      side.forEach((l, k) => { if (k) l.y = Math.max(l.y, side[k - 1].y + lineH); });
      for (let k = side.length - 1; k >= 0; k--) {
        const limit = k === side.length - 1 ? 118 - lineH : side[k + 1].y - lineH;
        side[k].y = Math.max(4 + lineH / 2, Math.min(side[k].y, limit));
      }
      side.forEach((l) => {
        const x = right ? cx + radius + 10 : cx - radius - 10;
        const top = l.y - lineH / 2;
        const edge = [cx + radius * Math.cos(l.mid), cy + radius * Math.sin(l.mid)];
        svgEl('path', { class: 'gd-leader', d: `M${edge[0].toFixed(1)} ${edge[1].toFixed(1)}L${(x + (right ? -2 : 2)).toFixed(1)} ${l.y.toFixed(1)}` }, svg);
        const anchor = right ? 'start' : 'end';
        text(svg, x, top + 8, rep.labels[l.i], { class: 'gd-label', 'text-anchor': anchor });
        if (withPct) text(svg, x, top + 18, `${pct(rep, l.i)}%`, { class: 'gd-pct', 'text-anchor': anchor });
      });
    });
  }

  const ICONS = {
    pessoa: '<circle cx="0" cy="-3.7" r="2.9"/><path d="M-4.6 6.2v-3.4a4.6 4.1 0 0 1 9.2 0v3.4z"/>',
    livro: '<path d="M-5 -6h8.5a1.5 1.5 0 0 1 1.5 1.5V6h-8.5A1.5 1.5 0 0 1-5 4.5z"/><path d="M-3.2 -6V6" class="gd-icon-line"/>',
    garrafa: '<path d="M-1.6 -6.5h3.2v2.2l2 2.3V6.5h-7.2V-2l2-2.3z"/>',
    sorvete: '<path class="gd-cone" d="M-3.8 -1.2h7.6L0 7.2z"/><path class="gd-cone-line" d="M-2.2 1.6 1.6 -1M-1 4.2l2.6-2"/><circle cx="0" cy="-2.8" r="4.1"/>',
  };

  function iconEl(svg, x, y, kind, color, half) {
    const g = svgEl('g', { class: 'gd-icon', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, fill: color }, svg);
    g.innerHTML = ICONS[kind] || ICONS.pessoa;
    if (half) {
      const id = `gd-meia-${++uid}`;
      const clip = svgEl('clipPath', { id }, svg);
      svgEl('rect', { x: x - 8, y: y - 9, width: 8, height: 18 }, clip);
      g.setAttribute('clip-path', `url(#${id})`);
      svgEl('g', { class: 'gd-icon gd-icon-ghost', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, svg).innerHTML = ICONS[kind] || ICONS.pessoa;
    }
  }

  function drawPict(svg, rep, L) {
    const each = L ? L.icon : 1;
    const n = rep.values.length;
    const top = 6;
    const bottom = rep.labels ? 96 : 110;
    const slot = (bottom - top) / n;
    rep.values.forEach((v, i) => {
      const y = top + slot * (i + 0.5);
      if (rep.labels) text(svg, 34, y + 3.5, rep.labels[i], { class: 'gd-label', 'text-anchor': 'end' });
      const whole = Math.floor(v / each);
      const half = v % each !== 0;
      for (let k = 0; k < whole + (half ? 1 : 0); k++) iconEl(svg, 46 + k * 16, y, rep.icon || 'pessoa', colorOf(rep, i), half && k === whole);
    });
    if (rep.labels) {
      const key = svgEl('g', { class: 'gd-key' }, svg);
      iconEl(key, 52, 110, rep.icon || 'pessoa', INK, false);
      text(key, 62, 113.5, `= ${each}`, { class: 'gd-label' });
    }
    svgEl('path', { class: 'gd-axis', d: `M38 ${top}V${bottom}` }, svg);
  }

  /** Colunas agrupadas (dois grupos) ou empilhadas, só no "Para que serve". */
  function drawPairs(svg, rep, stacked) {
    const box = { x0: 24, x1: 146, y0: 8, y1: 104 };
    const max = stacked ? 14 : 8;
    vAxis(svg, box, max, 2, 0);
    const slot = (box.x1 - box.x0) / rep.values.length;
    rep.values.forEach((v, i) => {
      const w = rep.second[i];
      const scale = (x) => (x / max) * (box.y1 - box.y0);
      const left = box.x0 + slot * i;
      if (stacked) {
        const bw = slot * 0.56;
        const x = left + (slot - bw) / 2;
        svgEl('rect', { class: 'gd-bar', x, y: box.y1 - scale(v), width: bw, height: scale(v), fill: COLORS[0] }, svg);
        svgEl('rect', { class: 'gd-bar', x, y: box.y1 - scale(v) - scale(w), width: bw, height: scale(w), fill: COLORS[1] }, svg);
      } else {
        const bw = slot * 0.3;
        const x = left + slot * 0.18;
        svgEl('rect', { class: 'gd-bar', x, y: box.y1 - scale(v), width: bw, height: scale(v), fill: COLORS[0] }, svg);
        svgEl('rect', { class: 'gd-bar', x: x + bw + 2, y: box.y1 - scale(w), width: bw, height: scale(w), fill: COLORS[1] }, svg);
      }
    });
  }

  function drawHist(svg, rep) {
    const box = { x0: 24, x1: 146, y0: 8, y1: 98 };
    vAxis(svg, box, 8, 2, 0);
    const slot = (box.x1 - box.x0) / rep.values.length;
    rep.values.forEach((v, i) => {
      const h = (v / 8) * (box.y1 - box.y0);
      svgEl('rect', { class: 'gd-bar', x: box.x0 + slot * i, y: box.y1 - h, width: slot, height: h, fill: COLORS[0] }, svg);
    });
    for (let i = 0; i <= rep.values.length; i += 2) text(svg, box.x0 + slot * i, 110, String(120 + i * 5), { class: 'gd-tick', 'text-anchor': 'middle' });
  }

  function drawScatter(svg, rep) {
    const box = { x0: 24, x1: 146, y0: 8, y1: 104 };
    svgEl('path', { class: 'gd-axis', d: `M${box.x0} ${box.y0 - 2}V${box.y1}H${box.x1}` }, svg);
    rep.points.forEach(([x, y]) => svgEl('circle', { class: 'gd-point', cx: box.x0 + (x / 100) * (box.x1 - box.x0), cy: box.y1 - (y / 100) * (box.y1 - box.y0), r: 3.4 }, svg));
  }

  function chartEl(rep) {
    const svg = newSvg(rep.type);
    const L = rep.sample ? null : LEVEL[rep.level];
    if (rep.type === 'col') drawCol(svg, rep, L);
    else if (rep.type === 'bar') drawBar(svg, rep, L);
    else if (rep.type === 'line') drawLine(svg, rep, L);
    else if (rep.type === 'pie') drawPie(svg, rep, !rep.sample, rep.level === 'dificil');
    else if (rep.type === 'pict') drawPict(svg, rep, L);
    else if (rep.type === 'line2') drawLine(svg, rep, null, [{ values: rep.values, color: COLORS[0] }, { values: rep.second, color: COLORS[1] }]);
    else if (rep.type === 'col2') drawPairs(svg, rep, false);
    else if (rep.type === 'stack') drawPairs(svg, rep, true);
    else if (rep.type === 'hist') drawHist(svg, rep);
    else if (rep.type === 'scatter') drawScatter(svg, rep);
    return svg;
  }

  /** Tabela: categoria e quantidade (em tracinhos no Fácil). */
  function tableEl(rep) {
    const svg = newSvg('tabela');
    const rows = rep.values.length + 1 + (rep.total ? 1 : 0);
    const top = 6;
    const rowH = Math.min(24, 108 / rows);
    const x0 = 6;
    const xm = 80;
    const x1 = 144;
    svgEl('rect', { class: 'gd-table-head', x: x0, y: top, width: x1 - x0, height: rowH }, svg);
    text(svg, (x0 + xm) / 2, top + rowH / 2 + 4, rep.head[0], { class: 'gd-th', 'text-anchor': 'middle' });
    text(svg, (xm + x1) / 2, top + rowH / 2 + 4, rep.head[1], { class: 'gd-th', 'text-anchor': 'middle' });
    const line = (i) => (top + rowH * (i + 1) + rowH / 2 + 4);
    rep.values.forEach((v, i) => {
      if (rep.colored) svgEl('rect', { x: x0 + 5, y: line(i) - 9, width: 7, height: 7, rx: 1.5, fill: COLORS[i] }, svg);
      text(svg, x0 + (rep.colored ? 16 : 6), line(i), rep.names[i], { class: 'gd-td' });
      if (rep.style === 'tally') tally(svg, xm + 10, line(i) - 11, v);
      else text(svg, (xm + x1) / 2, line(i), String(v), { class: 'gd-td gd-num', 'text-anchor': 'middle' });
    });
    if (rep.total) {
      const i = rep.values.length;
      svgEl('rect', { class: 'gd-table-total', x: x0, y: top + rowH * (i + 1), width: x1 - x0, height: rowH }, svg);
      text(svg, x0 + 6, line(i), 'Total', { class: 'gd-th' });
      text(svg, (xm + x1) / 2, line(i), String(sum(rep.values)), { class: 'gd-th', 'text-anchor': 'middle' });
    }
    for (let i = 1; i < rows; i++) svgEl('path', { class: 'gd-table-line', d: `M${x0} ${top + rowH * i}H${x1}` }, svg);
    svgEl('path', { class: 'gd-table-line', d: `M${xm} ${top}V${top + rowH * rows}` }, svg);
    svgEl('rect', { class: 'gd-table-frame', x: x0, y: top, width: x1 - x0, height: rowH * rows, rx: 3 }, svg);
    return svg;
  }

  /** Tracinhos de contagem: grupos de 5 (quatro em pé e um atravessado). */
  function tally(svg, x, y, n) {
    let left = x;
    for (let g = 0; g < Math.ceil(n / 5); g++) {
      const count = Math.min(5, n - g * 5);
      for (let k = 0; k < Math.min(4, count); k++) svgEl('path', { class: 'gd-tally', d: `M${left + k * 5} ${y}v13` }, svg);
      if (count === 5) svgEl('path', { class: 'gd-tally', d: `M${left - 2} ${y + 11}L${left + 17} ${y + 2}` }, svg);
      left += 26;
    }
  }

  function repEl(rep) {
    if (rep.kind === 'use') return htmlEl('span', 'gd-use', rep.text);
    if (rep.kind === 'table') return tableEl(rep);
    return chartEl(rep);
  }

  /** Texto para leitores de tela. */
  function repText(rep) {
    if (rep.kind === 'use') return `Situação: ${rep.text}`;
    const pairs = (fn) => rep.values.map((v, i) => `${(rep.names || [])[i] || ''} ${fn(v, i)}`.trim()).join(', ');
    if (rep.kind === 'table') return `${rep.style === 'tally' ? 'Tabela de contagem' : 'Tabela'}: ${pairs((v) => v)}${rep.total ? `, total ${sum(rep.values)}` : ''}`;
    if (rep.sample) return `Gráfico de ${TYPE_NAMES[rep.type]}`;
    if (rep.type === 'pie') return `Gráfico de setores: ${pairs((v, i) => `${pct(rep, i)}%`)}`;
    const extra = rep.type === 'pict' ? ` (cada figura vale ${LEVEL[rep.level].icon})` : '';
    return `Gráfico de ${TYPE_NAMES[rep.type]}${extra}: ${pairs((v) => v)}`;
  }

  /* ---------- Faixa do tema, acima da fila ---------- */
  function showTheme(puzzle) {
    const box = $('#gd-tema');
    if (!box) return;
    box.replaceChildren();
    const theme = puzzle.theme || {};
    const mode = $('#gd-tema').closest('.screen')?.dataset.mode;
    if (theme.uso) {
      box.appendChild(htmlEl('p', 'gd-theme-text', 'Encoste cada gráfico na situação em que ele é o mais indicado.'));
      return;
    }
    const line = htmlEl('p', 'gd-theme-text');
    line.append(htmlEl('strong', '', theme.title), document.createTextNode(` · Cada ${mode === 'tabela' ? 'gráfico ou tabela' : 'gráfico'} mostra ${theme.each}. `),
      document.createTextNode(mode === 'tabela' ? 'Encoste cada gráfico na tabela com os mesmos números.' : 'Encoste os gráficos que mostram os mesmos números.'));
    box.appendChild(line);
    if (theme.legend.length) {
      const legend = htmlEl('ul', 'gd-legend');
      legend.setAttribute('aria-label', 'Cores das categorias');
      theme.legend.forEach((item) => {
        const li = htmlEl('li');
        const sw = htmlEl('span', 'gd-swatch');
        sw.style.background = item.color;
        li.append(sw, document.createTextNode(item.name));
        legend.appendChild(li);
      });
      box.appendChild(legend);
    }
  }

  /* ---------- Partida (o motor da fila fica em domino-chain.js) ---------- */
  const chain = JM.dominoChain({
    ids: { track: 'gd-trilha', tray: 'gd-bandeja', trayArea: 'gd-bandeja-area', flip: 'gd-virar', giveBack: 'gd-devolver', status: 'gd-status', banner: 'gd-banner' },
    count: (c) => COUNTS[c.difficulty],
    create: (c, r) => createPuzzle(c.mode, c.difficulty, r),
    same,
    repEl,
    repText,
    onPuzzle: showTheme,
    messages: {
      ok: 'Todos os encontros combinam!',
      bad: 'Algum encontro não combina. Troque ou vire os dominós para corrigir.',
    },
  });

  function init(config, host) {
    host.screen.dataset.mode = config.mode;
    chain.init(config, host);
  }

  /** "Aprenda a jogar!": colunas no Início e um dominó [pictórico | colunas]. */
  function illustrate() {
    const root = $('#ajuda-gra-exemplo');
    if (!root || root.childElementCount) return;
    const base = { key: 0, labels: ['Maçã', 'Ban.', 'Uva'], names: ['Maçã', 'Banana', 'Uva'], level: 'facil', icon: 'pessoa', colored: true };
    const start = htmlEl('div', 'dom-end');
    start.appendChild(repEl({ kind: 'chart', type: 'col', ...base, values: [3, 5, 2] }));
    const domino = htmlEl('div', 'domino');
    [{ kind: 'chart', type: 'pict', ...base, values: [3, 5, 2] }, { kind: 'table', style: 'num', head: ['Fruta', 'Votos'], ...base, values: [4, 1, 6] }].forEach((rep) => {
      const part = htmlEl('span', 'dom-half');
      part.appendChild(repEl(rep));
      domino.appendChild(part);
    });
    root.append(start, domino);
  }

  const SAMPLES = {
    dados: '<svg viewBox="0 0 64 30" aria-hidden="true"><path d="M3 27h22" class="ms-axis"/><rect x="5" y="14" width="5" height="13"/><rect x="12" y="6" width="5" height="21"/><rect x="19" y="18" width="5" height="9"/><path d="M29 15h6m-2-3 2 3-2 3" class="ms-arrow"/><circle cx="51" cy="15" r="11"/><path d="M51 15V4a11 11 0 0 1 9.5 16.5z" class="ms-cut"/></svg>',
    tabela: '<svg viewBox="0 0 64 30" aria-hidden="true"><path d="M3 27h22" class="ms-axis"/><rect x="5" y="14" width="5" height="13"/><rect x="12" y="6" width="5" height="21"/><rect x="19" y="18" width="5" height="9"/><path d="M29 15h6m-2-3 2 3-2 3" class="ms-arrow"/><rect x="40" y="4" width="22" height="22" rx="2" class="ms-table"/><path d="M40 11h22M40 18h22M51 4v22" class="ms-axis"/></svg>',
    uso: '<svg viewBox="0 0 64 30" aria-hidden="true"><path d="M3 4v23h24" class="ms-axis"/><path d="M5 22l6-7 6 3 8-11" class="ms-line"/><path d="M31 15h6m-2-3 2 3-2 3" class="ms-arrow"/><text x="51" y="22" text-anchor="middle">?</text></svg>',
  };

  JM.registerGame({
    id: 'gra',
    category: 'estatistica',      // casa no tabuleiro da categoria (js/core/categories.js)
    tone: 'sky',          // cor da casa e da carta (par --c-*/--on-*)
    blurb: 'Encoste os gráficos que mostram os mesmos números, a tabela certa ou a situação em que cada gráfico é usado.',
    order: 8,
    slug: 'domino-dos-graficos',
    param: 'graficos',
    code: 'DG',
    name: 'Dominó dos gráficos',
    color: 'var(--gra)',
    screen: 'jogo-gra',
    help: 'ajuda-gra',
    modesTitle: 'Modos',
    modes: [
      { id: 'dados', label: 'Mesmos dados', note: 'Gráfico com gráfico', token: 'DAD' },
      { id: 'tabela', label: 'Gráfico e tabela', note: 'Gráfico com os números', token: 'TAB' },
      { id: 'uso', label: 'Para que serve', note: 'Gráfico com a situação', token: 'USO' },
    ],
    levels: true,
    levelHints: {
      facil: '4 peças grandes, 3 categorias e números até 6.',
      medio: '6 peças, escala de 2 em 2, gráfico de setores e mais tipos de gráfico.',
      dificil: '8 peças, escala de 5 em 5, porcentagens e gráficos mais avançados.',
    },
    restartMessage: 'Todos os dominós voltaram para a bandeja.',
    tileArt: (mode) => `<span class="mode-sample gd-sample" aria-hidden="true">${SAMPLES[mode]}</span>`,
    describe: (c) => `Dominó dos gráficos: ${MODES[c.mode].name.toLowerCase()}, ${COUNTS[c.difficulty]} peças (${JM.LEVELS[c.difficulty].toLowerCase()})`,
    winText: (c) => `Você montou o dominó dos gráficos (${MODES[c.mode].name.toLowerCase()}) com ${COUNTS[c.difficulty]} peças.`,

    init,
    getState: chain.getState,
    restoreState: chain.restoreState,
    useHint: chain.useHint,
    restart: chain.restart,
    destroy: chain.destroy,
    illustrate,

    internals: { createPuzzle, same, datasets, repEl, repText, THEMES, LEVEL, USES, USE_SETS, COUNTS, evaluate: chain.evaluate, render: chain.render, get state() { return chain.state; } },
  });
})(window.JM);
