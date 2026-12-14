"""Geradores e regras de todos os jogos (pela API interna de cada módulo, sem a tela)."""
import json
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready

JS = r"""
() => {
  const JMx = window.JM, out = {}, R = (s) => JMx.rng.fromSeed(s);
  const g = (id) => JMx.catalog.byId(id).internals;
  // ---------- Quadrado mágico
  { const ms = g('ms'); const res = {};
    for (const n of [3, 4, 5]) for (const level of JMx.LEVEL_IDS) {
      let ok = true, blanks = new Set();
      for (let k = 0; k < 30; k++) {
        const r = R(`ms${n}${level}${k}`);
        const sq = ms.generateSquare(n, r);
        if (!ms.isMagic(sq, n)) ok = false;
        const known = ms.chooseClues(n, level, r);
        if (!ms.solvableByLines(n, known)) ok = false;
        blanks.add(known.filter((x) => !x).length);
      }
      res[`${n}-${level}`] = { ok, blanks: [...blanks], esperado: ms.BLANKS[n][level] };
    }
    out.ms = res; }
  // ---------- Triângulo
  { const t = g('tri'); const res = {};
    for (const op of Object.keys(t.OPS)) {
      let ok = true;
      for (let k = 0; k < 30; k++) {
        const pz = t.createPuzzle(t.geo, op, R(`tri${op}${k}`));
        // cada lado interno: duas contas diferentes com o mesmo resultado (ou a conta e o número)
        for (const e of t.geo.internal) {
          const a = pz.slotLabels[e.a][e.da], b = pz.slotLabels[e.b][e.db];
          if (a.value !== b.value || (a.kind === 'num' && b.kind === 'num') || a.text === b.text) ok = false;
        }
        for (const b of pz.borders) if (pz.slotLabels[b.slot][b.dir].kind !== 'expr') ok = false;
        if (pz.pieces.length !== 16) ok = false;
        // contas corretas
        for (const labels of pz.slotLabels) for (const L of Object.values(labels)) {
          if (L.kind !== 'expr') continue;
          const m = /^(\d+)([+−×:])(\d+)$/.exec(L.text); if (!m) { ok = false; continue; }
          const [x, y] = [Number(m[1]), Number(m[3])];
          const v = { '+': x + y, '−': x - y, '×': x * y, ':': x / y }[m[2]];
          if (v !== L.value || v <= 0 || !Number.isInteger(v)) ok = false;
        }
      }
      res[op] = ok;
    }
    out.tri = res; }
  // ---------- Pirâmide
  { const p = g('pyr'); const res = {};
    for (const mode of Object.keys(p.MODES)) for (const level of JMx.LEVEL_IDS) {
      const { op, rows } = p.MODES[mode]; let ok = true; const given = []; let maxTop = 0;
      for (let k = 0; k < 40; k++) {
        const r = R(`pyr${mode}${level}${k}`);
        const v = p.generate(rows, r, op);
        for (const [top, a, b] of p.relations(rows)) if (v[top] !== p.OPS[op].combine(v[a], v[b])) ok = false;
        maxTop = Math.max(maxTop, v[0]);
        const known = p.chooseClues(rows, op, level, r);
        if (!p.solvable(rows, known)) ok = false;
        given.push(known.filter(Boolean).length);
      }
      res[`${mode}-${level}`] = { rows, ok, given: +(given.reduce((a, b) => a + b) / given.length).toFixed(1), maxTop };
    }
    out.pyr = res; }
  // ---------- Dominó
  { const d = g('dom'); const res = {};
    for (const mode of ['equivalentes', 'decimais', 'porcentagens', 'figuras']) for (const level of JMx.LEVEL_IDS) {
      let ok = true; const count = d.COUNTS[level]; let maxDen = 0;
      if (d.POOLS[mode][level].length < count + 1) ok = false;
      for (let k = 0; k < 30; k++) {
        const pz = d.createPuzzle(mode, level, R(`dom${mode}${level}${k}`));
        if (pz.pieces.length !== count) ok = false;
        let left = pz.start;
        for (const piece of pz.pieces) { if (!d.sameValue(left, piece.halves[0])) ok = false; left = piece.halves[1]; }
        if (!d.sameValue(left, pz.end)) ok = false;
        const vals = [pz.start, ...pz.pieces.map((x) => x.halves[1])];
        for (let i = 0; i < vals.length; i++) for (let j = i + 1; j < vals.length; j++) if (d.sameValue(vals[i], vals[j])) ok = false;
        pz.pieces.forEach((x) => x.halves.forEach((h) => { maxDen = Math.max(maxDen, h.d); if (h.kind !== 'frac' && h.kind !== 'dec' && h.kind !== 'pct' && h.kind !== 'fig') ok = false; }));
        // as duas metades de um mesmo encontro são escritas de formas diferentes
        let prev = pz.start;
        for (const piece of pz.pieces) { const a = piece.halves[0]; if (a.kind === prev.kind && a.n === prev.n && a.d === prev.d) ok = false; prev = piece.halves[1]; }
      }
      res[`${mode}-${level}`] = { ok, count, maxDen };
    }
    out.dom = res; }
  // ---------- Sudoku
  { const s = g('sud'); const res = {};
    for (const n of [4, 6, 9]) for (const level of JMx.LEVEL_IDS) {
      let ok = true, uniq = true; const givens = [];
      for (let k = 0; k < 20; k++) {
        const pz = s.makePuzzle(n, level, R(`sud${n}${level}${k}`));
        const vals = pz.solution.slice();
        if (s.conflicts(vals, pz).size) ok = false;
        if (Math.min(...vals) !== 1 || Math.max(...vals) !== n) ok = false;
        if (s.countSolutions(n, pz.solution.map((v, i) => (pz.fixed[i] ? v : 0)), 2) !== 1) uniq = false;
        givens.push(pz.fixed.filter(Boolean).length);
      }
      res[`${n}-${level}`] = { ok, uniq, givens: [Math.min(...givens), Math.max(...givens)], alvo: s.GIVENS[n][level] };
    }
    out.sud = res; }
  // ---------- Kakuro
  { const kk = g('kak'); const res = {};
    for (const size of [5, 7, 9]) for (const level of JMx.LEVEL_IDS) {
      let ok = true, uniq = true, maxMs = 0; const N = size + 1;
      for (let k = 0; k < 12; k++) {
        const t0 = performance.now();
        const pz = kk.makePuzzle(size, level, R(`kak${size}${level}${k}`));
        maxMs = Math.max(maxMs, performance.now() - t0);
        for (const run of pz.runs) {
          const v = run.cells.map((i) => pz.solution[i]);
          if (new Set(v).size !== v.length || v.some((x) => x < 1 || x > 9) || v.reduce((a, b) => a + b, 0) !== run.sum || run.cells.length < 2 || pz.white[run.clue]) ok = false;
        }
        const { runs, runOf } = kk.buildRuns(pz.white, N);
        runs.forEach((r) => { r.sum = r.cells.reduce((s, i) => s + pz.solution[i], 0); });
        const givens = new Map(); pz.fixed.forEach((f, i) => { if (f && pz.white[i]) givens.set(i, pz.solution[i]); });
        const sol = kk.solve(N, pz.white, runs, runOf, givens, 2);
        if (sol.aborted || sol.solutions.length !== 1) uniq = false;
      }
      res[`${size}-${level}`] = { ok, uniq, maxMs: Math.round(maxMs) };
    }
    out.kak = res; }
  // ---------- Trilha da tabuada
  { const t = g('tab'); const res = {};
    for (const level of JMx.LEVEL_IDS) {
      const cfg = t.LEVELS[level]; let ok = true; const kinds = {};
      for (let k = 0; k < 10; k++) {
        const qs = t.makeQuestions(level, R(`tab${level}${k}`));
        if (qs.length !== t.QUESTIONS) ok = false;
        qs.forEach((q, i) => {
          kinds[q.type] = (kinds[q.type] || 0) + 1;
          const inT = (x) => x >= cfg.tables[0] && x <= cfg.tables[1], inF = (x) => x >= cfg.factors[0] && x <= cfg.factors[1];
          const fits = (a, b) => (inT(a) && inF(b)) || (inT(b) && inF(a));
          if (q.type === 'direto' && (!fits(q.a, q.b) || q.answer !== q.a * q.b)) ok = false;
          if (q.type === 'oculto') {
            const m = /^(\?|\d+) × (\?|\d+) = (\d+)$/.exec(q.text);
            if (!m) ok = false;
            else { const x = m[1] === '?' ? q.answer : Number(m[1]); const y = m[2] === '?' ? q.answer : Number(m[2]); if (x * y !== Number(m[3])) ok = false; }
          }
          if (q.type === 'comparar') {
            const l = q.left[0] * q.left[1], r = q.right[0] * q.right[1];
            if (l === r || q.answer !== (l > r ? 'esq' : 'dir')) ok = false;
          }
          if (i && qs[i - 1].reveal === q.reveal) ok = false;
        });
      }
      res[level] = { ok, kinds };
    }
    out.tab = res; }
  return out;
}
"""
with sync_playwright() as p:
    b = launch(p); ctx, page, errors = new_page(b)
    page.goto(BASE + "index.html"); ready(page)
    res = page.evaluate(JS)
    bad = []
    for game, table in res.items():
        for k, v in table.items():
            good = v if isinstance(v, bool) else (v.get('ok', True) and v.get('uniq', True))
            if not good: bad.append((game, k, v))
    print(json.dumps(res, ensure_ascii=False)[:4000])
    print("\nFALHAS:", bad or "nenhuma", "| erros:", errors or "nenhum")
