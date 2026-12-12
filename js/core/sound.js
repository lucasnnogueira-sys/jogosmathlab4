/* =====================================================================
   js/core/sound.js — sons sintetizados (Web Audio) e vibração
   ---------------------------------------------------------------------
   Nenhum arquivo de áudio: cada som é uma sequência curta de notas
   geradas na hora. A vibração (navigator.vibrate) só acontece nos
   aparelhos que permitem. O botão de alto-falante do cabeçalho liga e
   desliga os dois, e a escolha fica guardada ("jm:som").
   Sons: place (encaixar/preencher), tick (digitar), error, hint, win,
         correct (resposta certa) e step (andar na trilha).
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $ } = JM.util;
  let on = JM.store.get('som', true) !== false;
  let audio = null;

  const TONES = {           // [frequência (Hz), duração (s), forma da onda, volume]
    place: [[520, 0.07, 'triangle', 0.14]],
    tick: [[760, 0.04, 'square', 0.04]],
    step: [[600, 0.05, 'triangle', 0.1], [820, 0.06, 'triangle', 0.1]],
    correct: [[660, 0.08, 'sine', 0.14], [990, 0.14, 'sine', 0.14]],
    error: [[240, 0.12, 'sawtooth', 0.06], [170, 0.2, 'sawtooth', 0.06]],
    hint: [[880, 0.07, 'sine', 0.1], [1175, 0.1, 'sine', 0.1]],
    win: [[523, 0.11, 'triangle', 0.15], [659, 0.11, 'triangle', 0.15], [784, 0.11, 'triangle', 0.15], [1047, 0.32, 'triangle', 0.15]],
  };
  const VIBRATIONS = { place: 12, correct: 18, error: [70, 50, 70], hint: 20, win: [90, 60, 90, 60, 200] };

  function play(name) {
    if (!on) return;
    if (VIBRATIONS[name] && navigator.vibrate) {
      try { navigator.vibrate(VIBRATIONS[name]); } catch (e) { /* ignorado */ }
    }
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      let t = audio.currentTime + 0.01;
      for (const [freq, duration, type, volume] of TONES[name] || []) {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
        osc.connect(gain).connect(audio.destination);
        osc.start(t);
        osc.stop(t + duration + 0.03);
        t += duration * 0.85;
      }
    } catch (e) { /* navegador sem áudio */ }
  }

  function paint() {
    const inPause = $('#pausa-som');
    if (inPause) {
      inPause.textContent = on ? 'Som: ligado' : 'Som: desligado';
      inPause.setAttribute('aria-pressed', String(on));
    }
    const button = $('#btn-som');
    if (!button) return;
    button.classList.toggle('is-muted', !on);
    button.setAttribute('aria-pressed', String(!on));
    button.setAttribute('aria-label', on ? 'Som ativado. Tocar para deixar mudo' : 'Mudo. Tocar para ativar o som');
    button.title = on ? 'Som ativado' : 'Mudo';
  }

  function toggle() {
    on = !on;
    JM.store.set('som', on);
    paint();
    if (on) play('hint');
  }

  $('#btn-som')?.addEventListener('click', toggle);
  $('#pausa-som')?.addEventListener('click', toggle);
  paint();

  JM.sound = { play, toggle, isOn: () => on };
})(window.JM);
