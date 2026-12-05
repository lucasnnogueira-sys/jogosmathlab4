/* =====================================================================
   js/core/game-kit.js — peças reutilizadas pelos jogos
   ---------------------------------------------------------------------
   • numberInput / gridArrows: caixas de número (Quadrado mágico, Pirâmide)
   • pickReveal: escolhe a casa da dica "Revele um número" (casas erradas
     primeiro; depois uma vazia que ainda não tem dica)
   • createPointerDrag: arrastar e soltar com mouse e dedo (Quebra-cabeça
     triangular e Dominó), com toque para selecionar e rolagem automática
   • statusLine / banner: mensagens de estado e faixa "CONCLUÍDO!"
   Tudo recebe o "signal" do jogo: ao sair (destroy), os ouvintes somem.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { reducedMotion } = JM.util;

  /** Caixa de texto numérica (abre o teclado de números no celular). */
  function numberInput(label, index, maxLength = 3) {
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.maxLength = maxLength;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('pattern', '[0-9]*');
    input.setAttribute('enterkeyhint', 'next');
    input.setAttribute('aria-label', label);
    input.dataset.index = index;
    return input;
  }

  /** Mantém só algarismos (até "max") e tira zeros à esquerda. */
  const onlyDigits = (text, max = 3) => text.replace(/\D+/g, '').replace(/^0+(?=\d)/, '').slice(0, max);

  /**
   * Setas andam entre as caixas de uma grade; Enter vai para a próxima vazia.
   * neighbors(i, key) devolve o índice da próxima caixa na direção (ou null).
   */
  function gridArrows(board, { signal, neighbors, isEmpty, count }) {
    board.addEventListener('keydown', (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement)) return;
      const i = Number(input.dataset.index);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault();
        const j = neighbors(i, event.key);
        if (j !== null) board.querySelector(`input[data-index="${j}"]`)?.focus();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const total = count();
        for (let k = 1; k <= total; k++) {
          const j = (i + k) % total;
          const next = board.querySelector(`input[data-index="${j}"]`);
          if (next && isEmpty(j)) {
            next.focus();
            return;
          }
        }
        input.blur();
      }
    }, { signal });
    board.addEventListener('focusin', (event) => {
      if (event.target instanceof HTMLInputElement) event.target.select();
    }, { signal });
  }

  /**
   * Casa para a dica "Revele um número": primeiro uma casa com número
   * errado (é ela que trava o jogador); senão, uma vazia sem dica.
   */
  function pickReveal({ editable, values, solution, hinted }) {
    const wrong = editable.filter((i) => values[i] !== null && values[i] !== solution[i]);
    const empty = editable.filter((i) => values[i] === null && !hinted[i]);
    if (!wrong.length && !empty.length) return null;
    const fromWrong = wrong.length > 0;
    return { index: JM.rng.any.pick(fromWrong ? wrong : empty), fromWrong };
  }

  /** Linha de estado (aria-live) com tom: '', 'ok' ou 'bad'. */
  function statusLine(el) {
    let last = '';
    return (message, tone = '') => {
      if (message !== last) {
        el.textContent = message;
        last = message;
      }
      el.dataset.tone = tone;
    };
  }

  /** Faixa "CONCLUÍDO!" que aparece sobre o tabuleiro e depois fica discreta. */
  function banner(el) {
    let timer = 0;
    return {
      show(visible) {
        clearTimeout(timer);
        el.classList.remove('is-fading');
        el.hidden = !visible;
        if (visible) timer = setTimeout(() => el.classList.add('is-fading'), 2800);
      },
      stop() {
        clearTimeout(timer);
      },
    };
  }

  /** Rola a página quando o que está sendo arrastado chega perto da borda. */
  function createAutoScroll(onStep) {
    let frame = 0;
    return {
      update(y) {
        cancelAnimationFrame(frame);
        const edge = 70;
        let speed = 0;
        if (y < edge) speed = -Math.ceil((edge - y) / 4);
        else if (y > window.innerHeight - edge) speed = Math.ceil((y - (window.innerHeight - edge)) / 4);
        if (!speed) return;
        const step = () => {
          window.scrollBy(0, speed);
          onStep();
          frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      },
      stop() {
        cancelAnimationFrame(frame);
      },
    };
  }

  /**
   * Arrastar e soltar (mouse e toque) para peças com data-piece.
   *   roots       elementos onde o arraste pode começar
   *   selector    seletor da peça (ex.: '[data-piece]')
   *   enabled()   false quando a partida acabou
   *   onTap(p)    toque/clique curto na peça (sem arrastar)
   *   onRotate(p) clique direito do mouse (opcional)
   *   begin(d)    cria o "fantasma" (d.ghost) que segue o dedo
   *   move(d)     posiciona o fantasma e calcula d.target / d.overTray
   *   drop(d)     solta (depois que o fantasma sumiu)
   *   clear(d)    tira destaques do alvo
   */
  function createPointerDrag({ signal, roots, selector, enabled, onTap, onRotate, begin, move, drop, clear }) {
    let drag = null;
    let suppress = false;
    let pointerType = 'mouse';
    const scroller = createAutoScroll(() => { if (drag && drag.started) move(drag); });

    function stopListening() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      scroller.stop();
    }

    function finish(d) {
      d.ghost?.remove();
      d.el?.classList.remove('is-lifted');
      document.body.classList.remove('is-dragging');
      clear(d);
    }

    function onDown(event) {
      pointerType = event.pointerType || 'mouse';
      if (!enabled() || drag) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const el = event.target.closest(selector);
      if (!el) return;
      if (event.pointerType === 'mouse') event.preventDefault();   // evita selecionar texto
      drag = {
        piece: Number(el.dataset.piece), el, id: event.pointerId,
        x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY,
        started: false, target: null, overTray: false,
      };
      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
    }

    function onMove(event) {
      if (!drag || event.pointerId !== drag.id) return;
      drag.x = event.clientX;
      drag.y = event.clientY;
      if (!drag.started) {
        if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < 6) return;
        drag.started = true;
        drag.el.classList.add('is-lifted');
        document.body.classList.add('is-dragging');
        begin(drag);
      }
      event.preventDefault();
      move(drag);
      scroller.update(drag.y);
    }

    function onUp(event) {
      if (!drag || event.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      stopListening();
      if (d.started) {
        finish(d);
        drop(d);
        suppress = true;                       // o "click" que vem logo depois é ignorado
        setTimeout(() => { suppress = false; }, 0);
      } else {
        onTap(d.piece);
      }
    }

    function onCancel(event) {
      if (!drag || event.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      stopListening();
      if (d.started) {
        finish(d);
        d.target = null;
        d.overTray = false;
        drop(d);
      }
    }

    roots.forEach((root) => {
      root.addEventListener('pointerdown', onDown, { signal });
      root.addEventListener('contextmenu', (event) => {
        const el = event.target.closest(selector);
        if (!el) return;
        event.preventDefault();
        if (enabled() && pointerType === 'mouse' && onRotate) onRotate(Number(el.dataset.piece));
      }, { signal });
    });

    function cancel() {
      if (!drag) return;
      const d = drag;
      drag = null;
      stopListening();
      if (d.started) finish(d);
    }
    signal.addEventListener('abort', cancel);

    return {
      cancel,
      get active() { return drag; },
      get suppressClick() { return suppress; },
      get pointerType() { return pointerType; },
    };
  }

  /** Animação curta (Web Animations) que respeita "movimento reduzido". */
  function animate(el, keyframes, options) {
    if (!el || reducedMotion.matches || !el.animate) return null;
    return el.animate(keyframes, options);
  }

  JM.kit = { numberInput, onlyDigits, gridArrows, pickReveal, statusLine, banner, createAutoScroll, createPointerDrag, animate };
})(window.JM);
