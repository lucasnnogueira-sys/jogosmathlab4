/* =====================================================================
   js/core/home.js — tela inicial
   ---------------------------------------------------------------------
   • Carrossel circular com os 9 jogos: a peça do centro e as vizinhas
     cortadas nas bordas. Passa com os botões Anterior e Próximo (que
     ficam sobre as peças vizinhas), com as setas do teclado e
     deslizando o dedo. "1 de 9" é anunciado de forma educada
     (aria-live="polite"). Jogar abre a carta do jogo do centro.
   • A tela inicial volta no último jogo aberto ("jm:ultimo-jogo").
   • Desafio do Dia: cartão fixo embaixo (data, jogo do dia e botão).
   • "Tenho um código": janela aberta pelo menu.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, htmlEl, formatTime, plural, reducedMotion } = JM.util;

  const Carousel = (() => {
    const root = $('#carrossel');
    const stage = $('#carrossel-palco');
    const track = $('#carrossel-pecas');
    const dotsBox = $('#carrossel-pontos');
    const play = $('#btn-jogar');
    const prev = $('#carrossel-anterior');
    const next = $('#carrossel-proximo');
    let games = [];
    let tiles = [];
    let dots = [];
    let index = 0;

    /** Monta as peças e os pontinhos (o catálogo só fica pronto depois dos jogos). */
    function build() {
      if (games.length) return;
      games = JM.catalog.list();
      tiles = games.map((def) => {
        const tile = htmlEl('div', 'carousel-tile');
        tile.setAttribute('style', JM.icons.style(def));
        tile.innerHTML = `<span class="carousel-art">${JM.icons.art(def)}</span>`;
        track.appendChild(tile);
        return tile;
      });
      dots = games.map(() => dotsBox.appendChild(htmlEl('i')));
      const saved = JM.store.get('ultimo-jogo', null);
      const start = Math.max(0, games.findIndex((def) => def.id === saved));
      show(start, false);
    }

    const offset = (i) => ((i - index + games.length * 2 + Math.floor(games.length / 2)) % games.length) - Math.floor(games.length / 2);

    function show(newIndex, animate = true) {
      if (!games.length) return;
      const n = games.length;
      index = ((newIndex % n) + n) % n;
      root.classList.toggle('no-anim', !animate || reducedMotion.matches);
      tiles.forEach((tile, i) => {
        const d = offset(i);
        tile.style.setProperty('--d', d);
        tile.dataset.pos = d === 0 ? 'center' : Math.abs(d) === 1 ? 'side' : 'far';
      });
      const def = games[index];
      const before = games[(index + n - 1) % n];
      const after = games[(index + 1) % n];
      $('#carrossel-titulo').textContent = def.name;
      $('#carrossel-descricao').textContent = def.blurb || '';
      $('#carrossel-n').textContent = `${index + 1} de ${n}`;
      $('#carrossel-nome').textContent = def.name;
      dots.forEach((dot, i) => dot.classList.toggle('is-on', i === index));
      prev.setAttribute('aria-label', `Jogo anterior: ${before.name}`);
      next.setAttribute('aria-label', `Próximo jogo: ${after.name}`);
      play.href = `#/${def.slug}`;
      play.setAttribute('aria-label', `Jogar ${def.name}`);
      if (!animate) {
        void track.offsetWidth;
        root.classList.remove('no-anim');
      }
    }

    const step = (k) => {
      show(index + k);
      JM.sound.play('place');
    };

    /** Mostra o jogo na peça do centro, sem animação. */
    const showGame = (def) => {
      build();
      const i = games.findIndex((g) => g.id === def.id);
      if (i >= 0) show(i, false);
    };

    [prev, next].forEach((button) => button.addEventListener('click', () => step(Number(button.dataset.step))));

    // Setas do teclado na tela inicial (fora de campos e janelas)
    document.addEventListener('keydown', (event) => {
      if (document.body.dataset.screen !== 'home' || JM.dialogs.anyOpen()) return;
      if (event.target.closest?.('input, select, textarea') || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1); }
      if (event.key === 'ArrowRight') { event.preventDefault(); step(1); }
    });

    // Deslizar com o dedo (ou arrastar com o mouse). Toque na peça do centro abre a carta.
    let startX = null;
    let startY = 0;
    let dx = 0;
    let swiping = false;
    let swiped = false;
    stage.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      startX = event.clientX;
      startY = event.clientY;
      dx = 0;
      swiping = false;
      swiped = false;
    });
    stage.addEventListener('pointermove', (event) => {
      if (startX === null) return;
      const mx = event.clientX - startX;
      const my = event.clientY - startY;
      if (!swiping && Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my)) {
        swiping = true;
        stage.setPointerCapture?.(event.pointerId);
        root.classList.add('is-dragging');
      }
      if (swiping) {
        dx = mx;
        swiped = true;
        track.style.setProperty('--drag', `${dx}px`);
      }
    });
    const endSwipe = () => {
      if (startX === null) return;
      if (swiping) {
        root.classList.remove('is-dragging');
        track.style.setProperty('--drag', '0px');
        if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
      }
      startX = null;
      swiping = false;
    };
    stage.addEventListener('pointerup', endSwipe);
    stage.addEventListener('pointercancel', endSwipe);
    // Depois de deslizar, o "clique" não abre nada nem passa o carrossel.
    stage.addEventListener('click', (event) => {
      if (swiped) {
        event.preventDefault();
        event.stopPropagation();
        swiped = false;
        return;
      }
      const tile = event.target.closest('.carousel-tile');
      if (tile && tile.dataset.pos === 'center') location.hash = `#/${games[index].slug}`;
    }, true);

    return { build, show, showGame, get index() { return index; } };
  })();

  /** "Quebra-cabeça triangular: multiplicação" ou "Sudoku: 6×6, médio". */
  function dailyText(def, info) {
    const parts = [];
    if (info.mode) parts.push(JM.catalog.modeName(def, info.mode));
    if (info.difficulty) parts.push(JM.LEVELS[info.difficulty]);
    return parts.length ? `${def.name}: ${parts.join(', ').toLowerCase()}` : def.name;
  }

  /** Cartão do Desafio do Dia. */
  function refreshDaily() {
    const info = JM.challenges.daily();
    const def = JM.catalog.byId(info.game);
    const result = JM.dailyLog.result(info.challengeKey);
    const saved = JM.saves.get(JM.session.slotFor(def, info));
    const text = dailyText(def, info);
    $('#desafio-dia').textContent = info.day;
    $('#desafio-mes').textContent = info.month;
    $('#desafio-descricao').textContent = text;
    const streak = JM.dailyLog.streak();
    const best = JM.dailyLog.best();
    const parts = [];
    if (result) parts.push(`Concluído em ${formatTime(result.ms)}${def.hintsLabel === 'Erros' ? `, ${plural(result.hints, 'erro', 'erros')}` : `, ${plural(result.hints, 'dica', 'dicas')}`}.`);
    if (streak) parts.push(`Sequência: ${plural(streak, 'dia', 'dias')}${best > streak ? ` (recorde: ${best})` : ''}.`);
    $('#desafio-status').textContent = parts.join(' ');
    // Uma tentativa por dia: concluído, o botão dá lugar ao "Feito por hoje!".
    const button = $('#desafio-botao');
    button.hidden = !!result;
    $('#desafio-aberto').hidden = !!result;
    $('#desafio-trava').hidden = !result;
    $('#desafio-feito').hidden = !result;
    $('#desafio-botao-texto').textContent = saved ? 'Continuar' : 'Jogar';
    button.setAttribute('aria-label', `${saved ? 'Continuar' : 'Jogar'} o desafio do dia: ${text}`);
    $('#desafio-proximo').textContent = result ? `Próximo em ${untilTomorrow()}` : '';
    $('#desafio').classList.toggle('is-done', !!result);
  }

  /** Tempo até a meia-noite (horário do aparelho): "5 h 12 min" ou "8 min". */
  function untilTomorrow(now = new Date()) {
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const minutes = Math.max(1, Math.ceil((midnight - now) / 60000));
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
  }

  // Na tela inicial, atualiza a contagem e troca para o desafio novo à meia-noite.
  setInterval(() => {
    if (document.body.dataset.screen === 'home' && !document.hidden) refreshDaily();
  }, 30000);

  function refresh() {
    Carousel.build();
    const last = JM.catalog.byId(JM.store.get('ultimo-jogo', null));
    if (last) Carousel.showGame(last);
    refreshDaily();
  }

  // "Tenho um código de desafio"
  $('#codigo-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = $('#codigo-desafio');
    const error = $('#codigo-erro');
    const challenge = JM.challenges.parseCode(input.value);
    if (!challenge) {
      error.hidden = false;
      error.textContent = 'Código não encontrado. Confira as letras e os números com o professor (ex.: QM-4X4-MED-8492).';
      input.setAttribute('aria-invalid', 'true');
      JM.sound.play('error');
      return;
    }
    error.hidden = true;
    input.removeAttribute('aria-invalid');
    input.value = '';
    JM.dialogs.close('codigo-dialog');
    location.hash = `#/desafio/${challenge.code}`;
  });

  JM.home = { refresh, carousel: Carousel, untilTomorrow, dailyText };
})(window.JM);
