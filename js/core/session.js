/* =====================================================================
   js/core/session.js — a partida em andamento (o "anfitrião" dos jogos)
   ---------------------------------------------------------------------
   Um único lugar cuida do que é igual em todos os jogos:
     • cronômetro: começa com a partida, pausa sozinho quando a aba fica
       escondida ou quando uma janela (ajuda, pausa) abre, e para no fim;
     • contador de dicas e botões "Recomeçar", "Jogar novamente", "Trocar modo";
     • auto-save: depois de cada jogada (e a cada 5 s, para o tempo);
       ao voltar, pergunta se quer continuar ou começar uma nova;
     • vitória: recordes (tempo e dicas), estatísticas, desafio do dia,
       desafio do professor, som, confete e janela de conclusão.
   O jogo só conversa com o anfitrião pelo objeto "host" que recebe no init.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, $$, htmlEl, formatTime, plural, toast, confetti, reducedMotion } = JM.util;
  let active = null;   // partida aberta agora

  /* ---------- Cronômetro ---------- */
  function createClock(onTick) {
    let base = 0;
    let since = null;
    let timer = 0;
    const value = () => base + (since === null ? 0 : performance.now() - since);
    const paint = () => onTick(value());
    return {
      reset(ms = 0) {
        base = ms;
        since = null;
        clearInterval(timer);
        paint();
      },
      run() {
        if (since !== null) return;
        since = performance.now();
        clearInterval(timer);
        timer = setInterval(paint, 500);
        paint();
      },
      stop() {
        if (since !== null) {
          base += performance.now() - since;
          since = null;
        }
        clearInterval(timer);
        paint();
      },
      get ms() {
        return value();
      },
    };
  }

  /* ---------- Vagas de salvamento ----------
     Partida comum: uma por jogo + modo + dificuldade ("ms:4x4:medio").
     Desafio do dia: uma por data. Desafio do professor: uma por código. */
  function slotFor(def, config) {
    if (config.challengeType === 'diario') return `diario:${config.challengeKey}`;
    if (config.challengeType === 'professor') return `professor:${config.challengeKey}`;
    return JM.catalog.recordKey(def, config);
  }

  const cleanConfig = (c) => ({
    mode: c.mode || null,
    difficulty: c.difficulty || null,
    seed: c.seed,
    challengeType: c.challengeType || 'livre',
    challengeKey: c.challengeKey || null,
  });

  function readSave(slot, def, config) {
    const saved = JM.saves.get(slot);
    if (!saved || saved.v !== 4 || saved.game !== def.id || !saved.state || !saved.config) return null;
    if ((saved.config.mode || null) !== (config.mode || null)) return null;
    if ((saved.config.difficulty || null) !== (config.difficulty || null)) return null;
    return saved;
  }

  /** O cronômetro anda só se ninguém pediu para segurar (aba escondida, janela, início…). */
  function sync(s) {
    const run = active === s && !s.solved && s.holds.size === 0;
    if (run && !s.running) {
      s.running = true;
      s.clock.run();
      s.def.onResume?.();
    } else if (!run && s.running) {
      s.running = false;
      s.clock.stop();
      if (!s.solved) s.def.onPause?.();
    }
  }

  function persist(s) {
    if (!s || active !== s || s.solved || !s.touched) return;
    clearTimeout(s.saveTimer);
    JM.saves.set(s.slot, {
      v: 4,
      game: s.def.id,
      config: cleanConfig(s.config),
      ms: Math.round(s.clock.ms),
      hints: s.hints,
      state: s.def.getState(),
      savedAt: Date.now(),
    });
  }

  function changed(s) {
    if (active !== s || s.solved) return;
    s.touched = true;
    clearTimeout(s.saveTimer);
    s.saveTimer = setTimeout(() => persist(s), 250);
  }

  const setHintButtons = (s, enabled) => $$('[data-hint]', s.screen).forEach((b) => { b.disabled = !enabled; });
  const hideDone = (s) => $$('[data-done]', s.screen).forEach((box) => { box.hidden = true; });

  /**
   * Desafio do dia concluído: não dá para jogar a mesma partida de novo.
   * Some "Recomeçar" e "Jogar novamente"; aparece "Voltar ao início".
   */
  function lockReplay(s, locked) {
    $$('[data-restart]', s.screen).forEach((b) => { b.hidden = locked; });
    [s.screen, $('#vitoria')].forEach((root) => {
      $$('[data-action="novamente"]', root).forEach((b) => { b.hidden = locked; });
      $$('[data-action="inicio"]', root).forEach((b) => { b.hidden = !locked; });
      $$('[data-action="sair"]', root).forEach((b) => { b.hidden = locked; });
    });
  }

  function hostFor(s) {
    return {
      screen: s.screen,
      get config() { return s.config; },
      /** Sorteio da partida: sempre o mesmo para a mesma semente, modo e dificuldade. */
      rng: () => JM.rng.fromSeed(JM.catalog.seedKey(s.def, s.config)),
      changed: () => changed(s),
      solved: (result) => solved(s, result),
      sound: (name) => JM.sound.play(name),
      toast,
      hold: (reason) => { s.holds.add(reason); sync(s); },
      release: (reason) => { s.holds.delete(reason); sync(s); },
      countHint: () => {
        s.hints += 1;
        JM.screens.paintHints(s.screen, s.hints);
        changed(s);
      },
      get elapsed() { return s.clock.ms; },
      get running() { return s.running; },
      isCurrent: () => active === s,
    };
  }

  /** Monta a partida (nova ou retomada). */
  function begin(def, config, saved = null) {
    const screen = $(`.screen[data-screen="${def.screen}"]`);
    const s = {
      def, config, screen,
      slot: slotFor(def, config),
      hints: 0, solved: false, touched: false, running: false,
      holds: new Set(), saveTimer: 0,
    };
    s.clock = createClock((ms) => JM.screens.paintClock(screen, ms));
    active = s;
    JM.screens.paintChrome(def, config);
    hideDone(s);
    setHintButtons(s, true);
    lockReplay(s, false);
    s.host = hostFor(s);
    def.init({ ...cleanConfig(config), restoring: !!saved }, s.host);
    if (saved) {
      try {
        def.restoreState(saved.state);
      } catch (e) {
        // Partida salva estragada (versão antiga do jogo, dado cortado): começa uma nova
        // em vez de travar a tela. Desafios mantêm a semente (mesma partida da turma).
        JM.saves.remove(s.slot);
        def.destroy();
        active = null;
        const seed = config.challengeType === 'livre' ? JM.rng.randomSeed() : config.seed;
        const fresh = begin(def, { ...config, seed });
        fresh.restoreFailed = true;
        return fresh;
      }
      s.hints = saved.hints || 0;
      s.clock.reset(saved.ms || 0);
      s.touched = true;
    } else {
      s.clock.reset(0);
    }
    JM.screens.paintHints(screen, s.hints);
    if (document.hidden) s.holds.add('oculta');
    if (JM.dialogs.anyOpen()) s.holds.add('janela');
    return s;
  }

  /**
   * Abre um jogo. base = { mode, difficulty, challengeType, challengeKey, seed? }.
   * Se houver partida salva naquela vaga, pergunta: continuar ou começar nova?
   */
  async function open(def, base, { forceNew = false } = {}) {
    leave();
    const slot = slotFor(def, base);
    if (forceNew) JM.saves.remove(slot);
    const saved = forceNew ? null : readSave(slot, def, base);
    if (!saved) {
      sync(begin(def, { ...base, seed: base.seed || JM.rng.randomSeed() }));
      return;
    }
    const s = begin(def, { ...base, seed: saved.config.seed }, saved);
    if (s.restoreFailed) {
      toast('Não deu para continuar a partida salva. Começamos uma nova.');
      sync(s);
      return;
    }
    s.holds.add('pergunta');
    const word = def.hintsLabel === 'Erros' ? ['erro', 'erros'] : ['dica', 'dicas'];
    const choice = await JM.dialogs.ask({
      title: 'Partida em andamento',
      text: `Você parou em ${formatTime(saved.ms || 0)}${saved.hints ? `, com ${plural(saved.hints, ...word)}` : ''}. Quer continuar de onde parou ou começar uma nova?`,
      buttons: [{ value: 'nova', label: 'Começar nova' }, { value: 'continuar', label: 'Continuar', primary: true }],
    });
    if (active !== s) return;               // saiu da tela enquanto a pergunta estava aberta
    if (choice === 'nova') {
      JM.saves.remove(s.slot);
      def.destroy();
      active = null;
      sync(begin(def, { ...base, seed: base.seed || JM.rng.randomSeed() }));   // desafios mantêm a semente
    } else {
      s.holds.delete('pergunta');
      sync(s);
    }
  }

  /** Sai da partida (troca de tela): salva, para tudo e chama destroy(). */
  function leave() {
    const s = active;
    if (!s) return;
    persist(s);
    clearTimeout(s.saveTimer);
    s.clock.stop();
    s.running = false;
    active = null;
    s.def.destroy();
  }

  /** Recomeça a mesma partida (mesma semente), do zero. Com jogadas feitas, confirma antes. */
  async function restart() {
    const s = active;
    if (!s || (s.solved && s.config.challengeType === 'diario')) return;
    if (s.touched && !s.solved) {
      const ok = await JM.dialogs.confirm({
        title: 'Recomeçar a partida?',
        text: 'O que você fez até agora e o tempo voltam ao início. A partida continua a mesma.',
        ok: 'Recomeçar',
      });
      if (!ok || active !== s) return;
    }
    s.clock.stop();
    s.running = false;
    s.solved = false;
    s.hints = 0;
    s.touched = false;
    s.clock.reset(0);
    JM.saves.remove(s.slot);
    s.def.restart();
    JM.screens.paintHints(s.screen, 0);
    hideDone(s);
    setHintButtons(s, true);
    sync(s);
    if (s.def.restartMessage) toast(s.def.restartMessage);
  }

  /** "Jogar novamente": mesmo modo e dificuldade, valores novos. */
  function again() {
    const s = active;
    if (!s) return;
    JM.dialogs.closeAll();
    const { def, config } = s;
    const base = { mode: config.mode, difficulty: config.difficulty, challengeType: 'livre', challengeKey: null };
    if (config.challengeType !== 'livre') {
      JM.router.goRegular(JM.catalog.routeFor(def, base));
      return;
    }
    leave();
    JM.saves.remove(slotFor(def, base));
    sync(begin(def, { ...base, seed: JM.rng.randomSeed() }));
    window.scrollTo(0, 0);
  }

  function useHint() {
    const s = active;
    if (!s || s.solved || s.holds.has('pergunta')) return;
    if (s.def.useHint()) {
      s.hints += 1;
      JM.screens.paintHints(s.screen, s.hints);
      JM.sound.play('hint');
      changed(s);
    }
  }

  /* ---------- Vitória ---------- */
  function solved(s, result = {}) {
    if (s.solved || active !== s) return;
    s.solved = true;
    sync(s);
    clearTimeout(s.saveTimer);
    JM.saves.remove(s.slot);
    const { def, config } = s;
    const ms = s.clock.ms;
    const hints = s.hints;
    const errorsLabel = def.hintsLabel === 'Erros';

    const rec = JM.records.submit(JM.catalog.recordKey(def, config), ms, hints);
    JM.stats.record(def.id, ms, hints);
    const badges = [];
    if (rec.newTime) badges.push(rec.prev ? 'Novo recorde de tempo!' : 'Primeiro recorde registrado!');
    if (rec.prev && rec.newHints) badges.push(errorsLabel ? 'Menos erros que antes!' : 'Menos dicas que antes!');

    let challenge = '';
    if (config.challengeType === 'diario') {
      JM.dailyLog.complete(config.challengeKey, ms, hints);
      challenge = `Desafio do dia concluído! Sequência: ${plural(JM.dailyLog.streak(), 'dia seguido', 'dias seguidos')} (recorde: ${plural(JM.dailyLog.best(), 'dia', 'dias')}). Amanhã tem um desafio novo.`;
      lockReplay(s, true);
    } else if (config.challengeType === 'professor') {
      JM.teacherLog.complete(config.challengeKey, ms, hints);
      challenge = `Desafio ${config.challengeKey} concluído! Mostre seu tempo para a professora.`;
    }

    setHintButtons(s, false);
    JM.screens.paintBest(def, config);
    JM.sound.play('win');
    confetti();

    $$('[data-done]', s.screen).forEach((box) => {
      box.hidden = false;
      const summary = $('[data-summary]', box);
      summary.replaceChildren(`Tempo: ${formatTime(ms)}. ${def.hintsLabel}: ${hints}.`);
      [...badges, challenge].filter(Boolean).forEach((text) => summary.appendChild(htmlEl('span', 'is-record', text)));
    });

    $('#vitoria-texto').textContent = result.text || def.winText?.(config) || `Você completou ${JM.catalog.describe(def, config)}.`;
    $('#vitoria-tempo').textContent = formatTime(ms);
    $('#vitoria-arte').setAttribute('style', JM.icons.style(def));
    $('#vitoria-arte').innerHTML = JM.icons.art(def, !def.fullWinArt);   // fullWinArt: desenho com números
    $$('[data-action="novo-modo"]', $('#vitoria')).forEach((b) => { b.textContent = def.modes.length ? 'Trocar modo' : 'Trocar dificuldade'; });
    $('#vitoria-dicas-rotulo').textContent = errorsLabel ? (hints === 1 ? 'erro' : 'erros') : (hints === 1 ? 'dica' : 'dicas');
    $('#vitoria-recorde').hidden = !rec.newTime;   // cartão amarelo ★ novo recorde
    $('#vitoria-dicas').textContent = String(hints);
    $('#vitoria-extra-caixa').hidden = !result.extraLabel;
    $('#vitoria-extra-rotulo').textContent = result.extraLabel || '';
    $('#vitoria-extra').textContent = result.extraValue ?? '';
    const list = $('#vitoria-selos');
    const others = badges.filter((text) => !/recorde/i.test(text));   // o recorde já tem o cartão ★
    list.replaceChildren(...others.map((text) => htmlEl('li', '', text)));
    list.hidden = !others.length;
    $('#vitoria-desafio').textContent = challenge;
    $('#vitoria-desafio').hidden = !challenge;
    setTimeout(() => {
      if (active === s && document.body.dataset.screen === def.screen) JM.dialogs.open('vitoria');
    }, reducedMotion.matches ? 0 : 700);
  }

  /* ---------- Botões comuns (em qualquer tela de jogo) ---------- */
  document.addEventListener('click', (event) => {
    const s = active;
    if (!s) return;
    if (event.target.closest('[data-hint]') && s.screen.contains(event.target)) {
      useHint();
    } else if (event.target.closest('[data-restart]') && s.screen.contains(event.target)) {
      restart();
    } else if (event.target.closest('[data-pause]')) {
      $('#pausa-tempo').textContent = formatTime(s.clock.ms);
      $('#pausa-jogo').textContent = JM.catalog.describe(s.def, s.config);
      $('#pausa-recorde').textContent = $('[data-best]', s.screen)?.textContent || 'ainda não tem';
      $('[data-action="recomecar"]', $('#pausa')).hidden = s.config.challengeType === 'diario' && s.solved;
      JM.dialogs.open('pausa');
    } else {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action === 'novamente') again();
      else if (action === 'inicio' || action === 'sair') {
        JM.dialogs.closeAll();
        location.hash = '#/';
      }
      else if (action === 'recomecar') {
        JM.dialogs.closeAll();
        restart();
      }
      else if (action === 'novo-modo') {
        JM.dialogs.closeAll();
        location.hash = `#/${s.def.slug}`;
      }
    }
  });

  // Janela aberta (ajuda, pausa…) segura o cronômetro; fechou todas, volta.
  JM.events.on('dialog:open', () => {
    if (active && !active.solved) {
      active.holds.add('janela');
      sync(active);
    }
  });
  JM.events.on('dialog:close', () => {
    if (active && !JM.dialogs.anyOpen()) {
      active.holds.delete('janela');
      sync(active);
    }
  });

  // Aba escondida (trocou de app, bloqueou a tela): pausa e salva.
  document.addEventListener('visibilitychange', () => {
    if (!active) return;
    if (document.hidden) {
      active.holds.add('oculta');
      sync(active);
      persist(active);
    } else {
      active.holds.delete('oculta');
      sync(active);
    }
  });
  window.addEventListener('pagehide', () => persist(active));
  setInterval(() => {
    if (active && active.running) persist(active);
  }, 5000);

  JM.session = {
    open,
    leave,
    restart,
    again,
    useHint,
    slotFor,
    get current() { return active; },
  };
})(window.JM);
