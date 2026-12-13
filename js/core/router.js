/* =====================================================================
   js/core/router.js — navegação por rotas com "#"
   ---------------------------------------------------------------------
     #/                                tela inicial (categorias)
     #/categoria/<id>                  tabuleiro de uma categoria
     #/desafio-do-dia                  partida do dia
     #/desafio/QM-4X4-MED-8492         desafio do professor
     #/professor                       gerar desafio para a turma
     #/progresso[/estatisticas]        painel "Meu Progresso" (ou direto nos recordes)
     #/<jogo>                          carta do jogo (modo, nível e Jogar)
     #/<jogo>/<modo>/<dificuldade>     partida (ex.: #/sudoku/6x6/facil)
   O "#" mantém tudo funcionando no GitHub Pages (sem servidor) e faz o
   botão voltar do navegador e do celular funcionar.
   O link do professor chega como ?game=…&mode=…&diff=…&seed=… e é
   convertido em #/desafio/<código> ao abrir (veja js/main.js).
   ===================================================================== */
(function (JM) {
  'use strict';

  const { toast, hideToast } = JM.util;
  let pendingNew = false;   // "Jogar novamente" depois de um desafio: começa do zero
  let firstRoute = true;

  /** Modo e dificuldade a partir das partes da rota (ou null se não for uma partida). */
  function parseGame(def, parts) {
    const list = parts.filter(Boolean);
    let k = 0;
    let mode = null;
    let difficulty = null;
    if (def.modes.length) {
      const found = JM.catalog.findMode(def, list[k]);
      if (!found) return null;
      mode = found.id;
      k += 1;
      if (/^\d+$/.test(list[k] || '')) k += 1;          // rotas antigas: #/piramide/soma/4/medio
    }
    if (def.levels) {
      if (JM.LEVELS[list[k]]) difficulty = list[k];
      else if (def.modes.length) difficulty = JM.menu.level(def);
      else return null;
    }
    return { mode, difficulty };
  }

  function play(def, config, moveFocus, forceNew = false) {
    JM.screens.show(def.screen, moveFocus);
    JM.session.open(def, config, { forceNew });
  }

  function router() {
    JM.dialogs.closeAll();
    hideToast();
    JM.session.leave();
    const [route = '', ...rest] = location.hash.replace(/^#\/?/, '').split('/').map((p) => {
      try { return decodeURIComponent(p); } catch (e) { return p; }
    });
    const forceNew = pendingNew;
    pendingNew = false;
    const moveFocus = !firstRoute;
    firstRoute = false;

    if (route === 'desafio-do-dia') {
      const info = JM.challenges.daily();
      if (JM.dailyLog.result(info.challengeKey)) {
        // Já concluído hoje: uma tentativa por dia.
        home(moveFocus);
        toast('Você já fez o desafio de hoje. Amanhã tem outro!', 4000);
        return;
      }
      play(JM.catalog.byId(info.game), info, moveFocus);
    } else if (route === 'desafio' || route === 'turma') {
      const challenge = JM.challenges.parseCode(rest[0]);
      if (challenge) {
        play(JM.catalog.byId(challenge.game), challenge, moveFocus);
      } else {
        home(moveFocus);
        toast('Código de desafio não encontrado. Confira as letras e os números com a professora.', 4500);
      }
    } else if (route === 'professor') {
      JM.screens.show('professor', moveFocus);
      JM.teacher.show();
    } else if (route === 'progresso') {
      JM.screens.show('progresso', moveFocus && rest[0] !== 'estatisticas');
      JM.progress.render();
      if (rest[0] === 'estatisticas') {
        const target = document.getElementById('progresso-jogos-titulo');
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: 'start' });
      }
    } else if (route === 'categoria') {
      if (JM.home.renderCategory(rest[0])) JM.screens.show('categoria', moveFocus);
      else home(moveFocus);
    } else {
      const def = JM.catalog.bySlug(route);
      if (!def) {
        home(moveFocus);
        return;
      }
      const parsed = parseGame(def, rest);
      if (parsed) {
        play(def, { ...parsed, challengeType: 'livre', challengeKey: null }, moveFocus, forceNew);
      } else {
        JM.screens.show('menu', false);
        JM.menu.render(def);
        if (moveFocus) document.getElementById('menu-titulo').focus({ preventScroll: true });
      }
    }
  }

  function home(moveFocus) {
    JM.screens.show('home', moveFocus);
    JM.home.refresh();
  }

  /** Vai para uma partida comum começando do zero (usado depois dos desafios). */
  function goRegular(hash) {
    pendingNew = true;
    if (location.hash === hash) router();
    else location.hash = hash;
  }

  JM.router = { start: router, goRegular, parseGame };
})(window.JM);
