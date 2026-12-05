/* =====================================================================
   js/core/registry.js — catálogo de jogos e contrato de ciclo de vida
   ---------------------------------------------------------------------
   Cada arquivo em js/games/ chama JM.registerGame({...}) com:

   1) Informações do jogo (usadas por menus, rotas, códigos e painel):
      id         código curto (recordes e estatísticas): 'ms', 'tri', …
      order      posição no carrossel e no rodízio do desafio do dia
      slug       rota: #/quadrado-magico
      param      nome no link do professor: ?game=quadrado
      code       sigla do código curto: QM-4X4-MED-8492
      name       nome para mostrar
      screen     data-screen da tela do jogo
      help       id da janela "Aprenda a jogar!"
      modes      [{ id, label, token, note?, fullLabel? }]  (vazio se o jogo não tem modos)
      modeTitle  rótulo dos modos ('Tamanho', 'Operação', …)
      levels     true se o jogo tem Fácil / Médio / Difícil
      levelHints texto que explica cada dificuldade
      hintsLabel 'Dicas usadas' (padrão) ou outro nome para o contador

   2) O contrato que TODO jogo implementa (chamado pela sessão, js/core/session.js):
      init(config, host)   config = { mode, difficulty, seed, challengeType }
                           monta a partida a partir da semente (sempre a mesma
                           partida para a mesma semente). Com config.restoring,
                           o jogo pode pular a geração: restoreState vem em seguida.
      getState()           objeto JSON com tudo que é preciso para retomar
      restoreState(state)  volta exatamente para aquele ponto
      useHint()            dá uma dica; devolve true se deu (a sessão conta)
      restart()            recomeça a MESMA partida (mesma semente), do zero
      destroy()            remove ouvintes, timers e animações ao sair
      onPause?/onResume?   opcionais: o cronômetro parou / voltou
   ===================================================================== */
(function (JM) {
  'use strict';

  const CONTRACT = ['init', 'getState', 'restoreState', 'useHint', 'restart', 'destroy'];
  const games = {};

  function registerGame(def) {
    const missing = CONTRACT.filter((name) => typeof def[name] !== 'function');
    if (missing.length) throw new Error(`O jogo "${def.id}" não implementa: ${missing.join(', ')}`);
    def.modes = def.modes || [];
    def.levels = !!def.levels;
    def.hintsLabel = def.hintsLabel || 'Dicas usadas';
    def.aliases = def.aliases || {};
    games[def.id] = def;
    return def;
  }

  const list = () => Object.values(games).sort((a, b) => a.order - b.order);
  const byId = (id) => games[id] || null;
  const bySlug = (slug) => list().find((g) => g.slug === slug) || null;
  const byParam = (param) => list().find((g) => g.param === param || g.slug === param || g.id === param) || null;
  const byCode = (code) => list().find((g) => g.code === code) || null;

  /** Modo pelo id (aceita apelidos antigos, ex.: "4" → "4x4"). */
  function findMode(def, id) {
    const real = def.aliases[id] || id;
    return def.modes.find((m) => m.id === real) || null;
  }

  /** Nome do modo para mostrar sozinho (fullLabel quando o label repete, ex.: "Soma, 5 andares"). */
  function modeName(def, id) {
    const mode = findMode(def, id);
    return mode ? mode.fullLabel || mode.label : id;
  }

  /** Chave dos recordes: jogo + modo + dificuldade (ex.: "ms:4x4:medio"). */
  const recordKey = (def, config) => [def.id, config.mode, config.difficulty].filter(Boolean).join(':');

  /** "Quadrado mágico 4x4, médio" */
  function describe(def, config) {
    if (def.describe) return def.describe(config);
    const mode = config.mode ? ` ${modeName(def, config.mode)}` : '';
    const level = config.difficulty ? `, ${JM.LEVELS[config.difficulty].toLowerCase()}` : '';
    return `${def.name}${mode}${level}`;
  }

  /** Texto curto de uma chave de recorde, para o painel: "4x4, médio". */
  function describeKey(key) {
    const [id, ...rest] = key.split(':');
    const def = byId(id);
    if (!def) return null;
    const parts = [];
    let k = 0;
    if (def.modes.length) parts.push(modeName(def, rest[k++]));
    if (def.levels && rest[k]) parts.push(JM.LEVELS[rest[k]] ? JM.LEVELS[rest[k]].toLowerCase() : rest[k]);
    const label = parts.filter(Boolean).join(', ') || def.name;
    return { def, label: label.charAt(0).toUpperCase() + label.slice(1) };
  }

  /** Confere se modo e dificuldade existem no jogo. */
  function validConfig(def, mode, difficulty) {
    if (def.modes.length && !findMode(def, mode)) return false;
    if (!def.modes.length && mode) return false;
    if (def.levels && !JM.LEVELS[difficulty]) return false;
    if (!def.levels && difficulty) return false;
    return true;
  }

  /** Rota de uma partida comum: #/quadrado-magico/4x4/medio */
  function routeFor(def, config) {
    return `#/${[def.slug, config.mode, config.difficulty].filter(Boolean).join('/')}`;
  }

  /** Texto da semente completa de uma partida (mesmo texto = mesmo tabuleiro). */
  const seedKey = (def, config) => `${config.seed}|${def.id}|${config.mode || '-'}|${config.difficulty || '-'}`;

  JM.registerGame = registerGame;
  JM.catalog = { list, byId, bySlug, byParam, byCode, findMode, modeName, recordKey, describe, describeKey, validConfig, routeFor, seedKey };
})(window.JM);
