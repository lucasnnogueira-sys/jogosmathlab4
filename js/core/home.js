/* =====================================================================
   js/core/home.js — tela inicial
   ---------------------------------------------------------------------
   • Carrossel com um cartão por jogo (setas "<" ">", bolinhas, deslizar
     com o dedo e setas do teclado).
   • Desafio do Dia: data, jogo do dia, situação e sequência de dias.
   • "Tenho um código de desafio": o aluno digita o código do professor.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, $$, htmlEl, formatTime, plural, reducedMotion } = JM.util;

  const Carousel = (() => {
    const root = $('#carrossel');
    const viewport = $('.carousel-viewport', root);
    const track = $('.carousel-track', root);
    const slides = $$('.slide', root);
    const dotsBox = $('#carrossel-pontos');
    const playButton = $('#btn-jogar');
    let index = 0;

    // Uma bolinha por cartão (geradas aqui para não repetir no HTML).
    const dots = slides.map((slide, i) => {
      const dot = htmlEl('button', 'carousel-dot');
      dot.type = 'button';
      dot.setAttribute('aria-label', `Ver ${slide.dataset.name}`);
      dot.addEventListener('click', () => show(i));
      dotsBox.appendChild(dot);
      return dot;
    });

    function show(newIndex, animate = true) {
      index = (newIndex + slides.length) % slides.length;
      track.style.transition = animate && !reducedMotion.matches ? '' : 'none';
      track.style.transform = `translateX(${-100 * index}%)`;
      slides.forEach((slide, i) => {
        const current = i === index;
        slide.inert = !current;
        slide.setAttribute('aria-hidden', String(!current));
        slide.setAttribute('aria-label', `${i + 1} de ${slides.length}: ${slide.dataset.name}`);
      });
      dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === index)));
      playButton.href = slides[index].dataset.href;
      playButton.setAttribute('aria-label', `Jogar ${slides[index].dataset.name}`);
      if (!animate) {
        void track.offsetWidth;
        track.style.transition = '';
      }
    }

    /** Mostra o cartão do jogo (pela rota), sem animação. */
    const showGame = (def) => {
      const i = slides.findIndex((slide) => slide.dataset.href === `#/${def.slug}`);
      if (i >= 0) show(i, false);
    };

    $$('.carousel-arrow', root).forEach((button) => {
      button.addEventListener('click', () => show(index + Number(button.dataset.step)));
    });

    document.addEventListener('keydown', (event) => {
      if (document.body.dataset.screen !== 'home' || JM.dialogs.anyOpen()) return;
      if (event.target.closest?.('input, select, textarea')) return;
      if (event.key === 'ArrowLeft') show(index - 1);
      if (event.key === 'ArrowRight') show(index + 1);
    });

    // Deslizar com o dedo (ou arrastar com o mouse)
    let startX = null;
    let startY = 0;
    let deltaX = 0;
    let swiping = false;
    let swiped = false;
    viewport.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      startX = event.clientX;
      startY = event.clientY;
      deltaX = 0;
      swiping = false;
      swiped = false;
    });
    viewport.addEventListener('pointermove', (event) => {
      if (startX === null) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (!swiping && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        swiping = true;
        viewport.setPointerCapture(event.pointerId);
        track.style.transition = 'none';
      }
      if (swiping) {
        deltaX = dx;
        swiped = true;
        track.style.transform = `translateX(calc(${-100 * index}% + ${dx}px))`;
      }
    });
    const endSwipe = () => {
      if (startX === null) return;
      if (swiping) {
        track.style.transition = '';
        show(Math.abs(deltaX) > 60 ? index + (deltaX < 0 ? 1 : -1) : index);
      }
      startX = null;
      swiping = false;
    };
    viewport.addEventListener('pointerup', endSwipe);
    viewport.addEventListener('pointercancel', endSwipe);
    // Depois de deslizar, o "clique" no cartão não abre o jogo.
    viewport.addEventListener('click', (event) => {
      if (swiped) {
        event.preventDefault();
        event.stopPropagation();
        swiped = false;
      }
    }, true);

    show(0, false);
    return { show, showGame };
  })();

  /** Cartão do Desafio do Dia. */
  function refresh() {
    const info = JM.challenges.daily();
    const def = JM.catalog.byId(info.game);
    const result = JM.dailyLog.result(info.challengeKey);
    const saved = JM.saves.get(JM.session.slotFor(def, info));
    $('#desafio-dia').textContent = info.day;
    $('#desafio-mes').textContent = info.month;
    $('#desafio-descricao').textContent = info.label;
    const streak = JM.dailyLog.streak();
    const best = JM.dailyLog.best();
    const parts = [];
    if (result) parts.push(`Concluído em ${formatTime(result.ms)}${def.hintsLabel === 'Erros' ? `, ${plural(result.hints, 'erro', 'erros')}` : `, ${plural(result.hints, 'dica', 'dicas')}`}.`);
    if (streak) parts.push(`Sequência: ${plural(streak, 'dia', 'dias')}${best > streak ? ` (recorde: ${best})` : ''}.`);
    $('#desafio-status').textContent = parts.join(' ');
    // Uma tentativa por dia: concluído, o botão dá lugar ao "Feito por hoje!".
    $('#desafio-botao').hidden = !!result;
    $('#desafio-botao').textContent = saved ? 'Continuar o desafio' : 'Jogar o desafio';
    $('#desafio-trava').hidden = !result;
    $('#desafio-proximo').textContent = result ? `Próximo em ${untilTomorrow()}` : '';
    $('.daily').classList.toggle('is-done', !!result);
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
    if (document.body.dataset.screen === 'home' && !document.hidden) refresh();
  }, 30000);

  // "Tenho um código de desafio"
  $('#codigo-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = $('#codigo-desafio');
    const error = $('#codigo-erro');
    const challenge = JM.challenges.parseCode(input.value);
    if (!challenge) {
      error.hidden = false;
      error.textContent = 'Código não encontrado. Confira as letras e os números com a professora (ex.: QM-4X4-MED-8492).';
      input.setAttribute('aria-invalid', 'true');
      JM.sound.play('error');
      return;
    }
    error.hidden = true;
    input.removeAttribute('aria-invalid');
    input.value = '';
    location.hash = `#/desafio/${challenge.code}`;
  });

  JM.home = { refresh, carousel: Carousel, untilTomorrow };
})(window.JM);
