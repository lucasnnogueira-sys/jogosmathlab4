/* =====================================================================
   js/core/challenges.js — Desafio do Dia e Modo Professor (sem servidor)
   ---------------------------------------------------------------------
   Desafio do Dia
     semente "DAILY-AAAA-MM-DD". O jogo do dia muda em rodízio (um por
     dia, na ordem do carrossel); modo e dificuldade são sorteados com a
     mesma semente. Todo aparelho calcula o mesmo desafio no mesmo dia.

   Modo Professor
     a professora escolhe jogo, modo e dificuldade; o site sorteia 4
     algarismos (a semente "PROF8492") e gera, ao mesmo tempo:
       • link direto:  ./?game=quadrado&mode=4x4&diff=medio&seed=PROF8492
       • código curto: QM-4X4-MED-8492
     O aluno abre o link ou digita o código na tela inicial e recebe
     exatamente a mesma partida. Nada passa por servidor.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { dateKey } = JM.util;
  const DIFF_TOKENS = { facil: 'FAC', medio: 'MED', dificil: 'DIF' };
  const TOKEN_DIFF = Object.fromEntries(Object.entries(DIFF_TOKENS).map(([k, v]) => [v, k]));

  /* ---------- Desafio do Dia ---------- */
  function daily(date = new Date()) {
    const key = dateKey(date);
    const [y, m, d] = key.split('-').map(Number);
    const seed = `DAILY-${key}`;
    const games = JM.catalog.list();
    const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
    const def = games[dayNumber % games.length];
    const r = JM.rng.fromSeed(`${seed}|escolha`);
    const mode = def.modes.length ? r.pick(def.modes).id : null;
    const difficulty = def.levels ? r.pick(JM.LEVEL_IDS) : null;
    const config = { game: def.id, mode, difficulty, seed, challengeType: 'diario', challengeKey: key };
    return { ...config, label: JM.catalog.describe(def, config), day: d, month: JM.MONTHS[m - 1] };
  }

  /* ---------- Modo Professor ---------- */
  function buildCode(def, mode, difficulty, digits) {
    const parts = [def.code];
    if (mode) parts.push(JM.catalog.findMode(def, mode).token);
    if (difficulty) parts.push(DIFF_TOKENS[difficulty]);
    parts.push(digits);
    return parts.join('-');
  }

  function teacherChallenge(def, mode, difficulty, digits) {
    const config = {
      game: def.id,
      mode: mode || null,
      difficulty: difficulty || null,
      seed: `PROF${digits}`,
      challengeType: 'professor',
      challengeKey: buildCode(def, mode, difficulty, digits),
    };
    return { ...config, code: config.challengeKey, label: JM.catalog.describe(def, config), url: link(def, config) };
  }

  /** Novo desafio do professor (4 algarismos sorteados agora). */
  function make(gameId, mode, difficulty) {
    const def = JM.catalog.byId(gameId);
    const digits = String(JM.rng.any.int(1000, 9999));
    return teacherChallenge(def, mode, difficulty, digits);
  }

  /** Link direto com os parâmetros na URL (funciona dentro de usuario.github.io/repositorio/). */
  function link(def, config) {
    const params = new URLSearchParams({ game: def.param });
    if (config.mode) params.set('mode', config.mode);
    if (config.difficulty) params.set('diff', config.difficulty);
    params.set('seed', config.seed);
    return `${location.origin}${location.pathname}?${params.toString()}`;
  }

  /**
   * Lê um código digitado pelo aluno. Aceita maiúsculas ou minúsculas,
   * com ou sem hífens e espaços: "qm 4x4 med 8492" também vale.
   */
  function parseCode(text) {
    const raw = String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    for (const def of JM.catalog.list()) {
      if (!raw.startsWith(def.code)) continue;
      const modes = def.modes.length ? def.modes : [null];
      const levels = def.levels ? JM.LEVEL_IDS : [null];
      for (const mode of modes) {
        for (const level of levels) {
          const head = def.code + (mode ? mode.token : '') + (level ? DIFF_TOKENS[level] : '');
          const match = raw.length === head.length + 4 && raw.startsWith(head) && /^\d{4}$/.test(raw.slice(head.length));
          if (match) return teacherChallenge(def, mode ? mode.id : null, level, raw.slice(head.length));
        }
      }
    }
    return null;
  }

  /** Lê o link (?game=…&mode=…&diff=…&seed=PROF8492). */
  function fromParams(params) {
    const def = JM.catalog.byParam((params.get('game') || '').toLowerCase());
    if (!def) return null;
    const mode = def.modes.length ? JM.catalog.findMode(def, (params.get('mode') || '').toLowerCase())?.id : null;
    const difficulty = def.levels ? (params.get('diff') || '').toLowerCase() : null;
    const seed = (params.get('seed') || '').toUpperCase();
    if ((def.modes.length && !mode) || (def.levels && !JM.LEVELS[difficulty])) return null;
    const digits = /^PROF(\d{4})$/.exec(seed);
    if (!digits) return null;
    return teacherChallenge(def, mode, difficulty, digits[1]);
  }

  JM.challenges = { daily, make, parseCode, fromParams, link, DIFF_TOKENS, TOKEN_DIFF };
})(window.JM);
