/* =====================================================================
   js/core/storage.js — tudo o que fica guardado no aparelho (localStorage)
   ---------------------------------------------------------------------
   Chaves (todas com o prefixo "jm:"):
     recordes            { "ms:4x4:medio": { ms, hints, date, plays } }
                         menor tempo e menor nº de dicas, guardados separados
     estatisticas        { games: { ms: { played, hints, ms } }, days: { "2026-12-05": 3 } }
     desafios            { "2026-12-05": { ms, hints } }   desafio do dia concluído
     sequencia-recorde   maior sequência de dias seguidos no desafio do dia
     desafios-professor  { "QM-4X4-MED-8492": { ms, hints } }
     partida:<vaga>      partida em andamento (auto-save), uma por vaga
     tema, som, nivel:<jogo>, combinacoes, codigos-professor   preferências
   Se o navegador bloquear o armazenamento (modo anônimo), tudo continua
   funcionando; só não fica guardado.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { dateKey } = JM.util;
  const PREFIX = 'jm:';
  const SCHEMA = 5;

  const store = {
    get(key, fallback = null) {
      try {
        const raw = localStorage.getItem(PREFIX + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },
    set(key, value) {
      try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) { /* cheio ou bloqueado */ }
    },
    remove(key) {
      try { localStorage.removeItem(PREFIX + key); } catch (e) { /* ignorado */ }
    },
    /** Lista as chaves do site (sem o prefixo). */
    keys() {
      const list = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith(PREFIX)) list.push(key.slice(PREFIX.length));
        }
      } catch (e) { /* bloqueado */ }
      return list;
    },
  };

  /** Recordes por jogo + modo + dificuldade: menor tempo e menor número de dicas. */
  const records = {
    all: () => store.get('recordes', {}),
    get(key) {
      return this.all()[key] || null;
    },
    /** Registra uma vitória. Devolve o recorde anterior e o que melhorou. */
    submit(key, ms, hints) {
      const all = this.all();
      const prev = all[key] || null;
      const time = Math.round(ms);
      const newTime = !prev || time < prev.ms;
      const newHints = !prev || hints < prev.hints;
      all[key] = {
        ms: newTime ? time : prev.ms,
        hints: newHints ? hints : prev.hints,
        date: newTime ? dateKey() : prev.date,
        plays: (prev ? prev.plays || 1 : 0) + 1,
      };
      store.set('recordes', all);
      return { prev, newTime, newHints };
    },
  };

  /** Partidas em andamento (auto-save): uma por vaga (modo, desafio do dia ou do professor). */
  const saves = {
    get: (slot) => store.get(`partida:${slot}`),
    set: (slot, data) => store.set(`partida:${slot}`, data),
    remove: (slot) => store.remove(`partida:${slot}`),
  };

  /** Partidas concluídas, dicas usadas e dias com partida (painel de progresso). */
  const stats = {
    get() {
      const s = store.get('estatisticas', null);
      return s && s.games && s.days ? s : { games: {}, days: {} };
    },
    record(game, ms, hints) {
      const s = this.get();
      const g = s.games[game] || (s.games[game] = { played: 0, hints: 0, ms: 0 });
      g.played += 1;
      g.hints += hints;
      g.ms += Math.round(ms);
      const today = dateKey();
      s.days[today] = (s.days[today] || 0) + 1;
      store.set('estatisticas', s);
    },
  };

  /** Dias seguidos (terminando hoje ou ontem) em que "done(dia)" é verdadeiro. */
  function streakOf(done) {
    const day = new Date();
    if (!done(dateKey(day))) day.setDate(day.getDate() - 1);
    let count = 0;
    while (done(dateKey(day))) {
      count += 1;
      day.setDate(day.getDate() - 1);
    }
    return count;
  }

  /** Maior sequência de dias seguidos dentro de uma lista de datas. */
  function longestRun(dates) {
    const sorted = [...new Set(dates)].sort();
    let best = 0;
    let run = 0;
    let previous = null;
    for (const key of sorted) {
      const [y, m, d] = key.split('-').map(Number);
      const day = Date.UTC(y, m - 1, d) / 86400000;
      run = previous !== null && day - previous === 1 ? run + 1 : 1;
      best = Math.max(best, run);
      previous = day;
    }
    return best;
  }

  /** Desafio do dia: datas concluídas, sequência atual e recorde de dias seguidos. */
  const dailyLog = {
    results: () => store.get('desafios', {}),
    result(date) {
      return this.results()[date] || null;
    },
    complete(date, ms, hints) {
      const all = this.results();
      if (!all[date] || ms < all[date].ms) all[date] = { ms: Math.round(ms), hints };
      store.set('desafios', all);
      store.set('sequencia-recorde', Math.max(this.best(), longestRun(Object.keys(all))));
    },
    streak() {
      const all = this.results();
      return streakOf((key) => !!all[key]);
    },
    best() {
      return Math.max(store.get('sequencia-recorde', 0) || 0, longestRun(Object.keys(this.results())));
    },
  };

  /** Desafios do professor concluídos neste aparelho (pelo código). */
  const teacherLog = {
    results: () => store.get('desafios-professor', {}),
    result(code) {
      return this.results()[code] || null;
    },
    complete(code, ms, hints) {
      const all = this.results();
      if (!all[code] || ms < all[code].ms) all[code] = { ms: Math.round(ms), hints };
      store.set('desafios-professor', all);
    },
  };

  /* ---------- Exportar, importar e zerar o progresso ---------- */
  const BACKUP_KEYS = ['recordes', 'estatisticas', 'desafios', 'sequencia-recorde', 'desafios-professor'];
  const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

  const backup = {
    /** Objeto pronto para virar o arquivo .json. */
    export() {
      const data = {};
      BACKUP_KEYS.forEach((key) => {
        const value = store.get(key, null);
        if (value !== null) data[key] = value;
      });
      return { app: 'jogos-matematicos', schema: SCHEMA, exportedAt: new Date().toISOString(), data };
    },
    /** Confere se o arquivo parece mesmo um progresso exportado por este site. */
    validate(file) {
      if (!isObject(file) || file.app !== 'jogos-matematicos' || !isObject(file.data)) return false;
      const d = file.data;
      if (d.recordes !== undefined && !isObject(d.recordes)) return false;
      if (d.estatisticas !== undefined && !(isObject(d.estatisticas) && isObject(d.estatisticas.games) && isObject(d.estatisticas.days))) return false;
      if (d.desafios !== undefined && !isObject(d.desafios)) return false;
      if (d['desafios-professor'] !== undefined && !isObject(d['desafios-professor'])) return false;
      if (d['sequencia-recorde'] !== undefined && typeof d['sequencia-recorde'] !== 'number') return false;
      return Object.values(d.recordes || {}).every((r) => isObject(r) && typeof r.ms === 'number' && typeof r.hints === 'number');
    },
    /** Substitui o progresso deste aparelho pelo do arquivo. */
    import(file) {
      if (!this.validate(file)) return false;
      BACKUP_KEYS.forEach((key) => {
        if (file.data[key] !== undefined) store.set(key, file.data[key]);
        else store.remove(key);
      });
      // Cópias antigas: recordes da Pirâmide no formato de antes da v5 não valem mais.
      const recs = store.get('recordes', {});
      Object.keys(recs).forEach((key) => { if (/^pyr:(soma|multiplicacao):/.test(key)) delete recs[key]; });
      store.set('recordes', recs);
      return true;
    },
    /** Zera recordes, estatísticas e desafios (preferências e partidas em andamento ficam). */
    reset() {
      BACKUP_KEYS.forEach((key) => store.remove(key));
    },
  };

  /* ---------- Migração das versões anteriores (um único script.js) ----------
     As partidas salvas mudaram de formato e três jogos mudaram de regra
     (Pirâmide, Dominó e Tabuada): os recordes desses três recomeçam. */
  (function migrate() {
    const version = store.get('schema', 0);
    if (version >= SCHEMA) return;
    if (version === 4) {
      // v5: na Pirâmide, os andares viraram escolha própria (modos soma-4, soma-5, soma-6,
      // multiplicacao-4) e a dificuldade passou a mudar só os números prontos.
      // Recordes e partidas da Pirâmide no formato antigo saem.
      const recs = store.get('recordes', {});
      Object.keys(recs).forEach((key) => { if (/^pyr:(soma|multiplicacao):/.test(key)) delete recs[key]; });
      store.set('recordes', recs);
      store.keys().forEach((key) => {
        if (!key.startsWith('partida:')) return;
        const saved = store.get(key);
        if (saved && saved.game === 'pyr') store.remove(key);
      });
      store.set('schema', SCHEMA);
      return;
    }
    store.keys().forEach((key) => {
      if (key.startsWith('partida:') || ['turmas', 'codigos-professor', 'qm-nivel', 'pyr-nivel', 'dom-nivel',
        'sud-nivel', 'kak-nivel', 'pyr-op'].includes(key)) store.remove(key);
    });
    const old = store.get('recordes', {});
    const kept = {};
    Object.entries(old).forEach(([key, rec]) => {
      const [game, size, level] = key.split(':');
      if (['pyr', 'dom', 'tab'].includes(game) || key.startsWith('daily')) return;
      // Sudoku e Kakuro passaram de "sud:4:facil" para "sud:4x4:facil"
      const newKey = ['sud', 'kak'].includes(game) && /^\d$/.test(size) ? `${game}:${size}x${size}:${level}` : key;
      if (rec && typeof rec.ms === 'number') kept[newKey] = { ms: rec.ms, hints: rec.hints || 0, date: rec.date || dateKey(), plays: 1 };
    });
    store.set('recordes', kept);
    store.set('sequencia-recorde', longestRun(Object.keys(store.get('desafios', {}))));
    store.set('schema', SCHEMA);
  })();

  /* ---------- Faxina das partidas salvas ----------
     Cada desafio do professor e cada desafio do dia guarda uma vaga; sem
     faxina, elas se acumulam e podem encher o armazenamento do aparelho
     (e aí nada mais fica salvo). Saem: desafios do dia de outros dias
     (não dá mais para jogá-los) e partidas paradas há mais de 60 dias. */
  (function prune() {
    const today = dateKey();
    const old = Date.now() - 60 * 24 * 60 * 60 * 1000;
    store.keys().forEach((key) => {
      if (!key.startsWith('partida:')) return;
      const saved = store.get(key);
      const day = /^partida:diario:(\d{4}-\d{2}-\d{2})$/.exec(key);
      if (!saved || typeof saved !== 'object' || (day && day[1] < today) || (saved.savedAt && saved.savedAt < old)) store.remove(key);
    });
  })();

  JM.store = store;
  JM.records = records;
  JM.saves = saves;
  JM.stats = stats;
  JM.dailyLog = dailyLog;
  JM.teacherLog = teacherLog;
  JM.backup = backup;
  JM.streakOf = streakOf;
})(window.JM);
