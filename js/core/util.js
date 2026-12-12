/* =====================================================================
   JOGOS MATEMÁTICOS — js/core/util.js
   ---------------------------------------------------------------------
   Cria o único objeto global do site (window.JM) e reúne utilitários
   usados por todos os módulos: seletores, criação de elementos, tempo,
   avisos (toast), confete e um pequeno barramento de eventos.

   Organização dos arquivos (todos carregados com "defer", nesta ordem):
     js/core/*.js   sistemas compartilhados (armazenamento, sons, sessão…)
     js/games/*.js  um arquivo por jogo, todos com o mesmo contrato
     js/main.js     liga as rotas e abre a primeira tela
   Nenhum arquivo cria variáveis globais além de window.JM.
   ===================================================================== */
(function () {
  'use strict';

  const JM = (window.JM = window.JM || {});

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const has = (table, key) => Object.prototype.hasOwnProperty.call(table, key);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const SVG_NS = 'http://www.w3.org/2000/svg';

  /** Cria um elemento SVG com atributos e, se informado, coloca dentro do pai. */
  function svgEl(tag, attrs = {}, parent = null) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) {
      if (value !== null && value !== undefined) el.setAttribute(name, value);
    }
    if (parent) parent.appendChild(el);
    return el;
  }

  /** Cria um elemento HTML com classe e texto opcionais. */
  function htmlEl(tag, className = '', text = '') {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== '') el.textContent = text;
    return el;
  }

  /** [[x, y], ...] → "x,y x,y ..." (formato do atributo points). */
  const toPoints = (points) => points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');

  /** 83 456 ms → "01:23" (ou "1:02:03" acima de uma hora). */
  function formatTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const two = (v) => String(v).padStart(2, '0');
    return h ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
  }

  /** Data local no formato AAAA-MM-DD. */
  function dateKey(date = new Date()) {
    const two = (v) => String(v).padStart(2, '0');
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  }

  /** 0.125 → "0,125" (vírgula decimal, sem zeros sobrando). */
  const decimal = (x) => String(Number(x.toFixed(4))).replace('.', ',');

  /** "1 dica" / "2 dicas". */
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  /** Rola até o elemento só o necessário (sem animação se o sistema pedir). */
  const scrollNear = (el) => el?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });

  /* ---------- Aviso rápido no rodapé (toast) ---------- */
  let toastTimer = 0;
  function toast(message, ms = 3200) {
    const el = $('#aviso');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), ms);
  }
  const hideToast = () => $('#aviso')?.classList.remove('is-visible');

  /* ---------- Confete de comemoração ---------- */
  function confetti() {
    if (reducedMotion.matches) return;
    const layer = htmlEl('div', 'confetti');
    layer.setAttribute('aria-hidden', 'true');
    const colors = ['#ff3a3a', '#f2b807', '#2f6fe4', '#8a4de0', '#f2782a', '#18a148', '#0f9f8f', '#e0457b'];
    for (let i = 0; i < 80; i++) {
      const bit = htmlEl('i');
      bit.style.left = `${Math.random() * 100}%`;
      bit.style.background = colors[Math.floor(Math.random() * colors.length)];
      bit.style.setProperty('--dx', `${Math.round(Math.random() * 280 - 140)}px`);
      bit.style.setProperty('--spin', `${Math.round(Math.random() * 1800 - 900)}deg`);
      bit.style.animationDelay = `${(Math.random() * 0.6).toFixed(2)}s`;
      bit.style.animationDuration = `${(2 + Math.random() * 1.6).toFixed(2)}s`;
      layer.appendChild(bit);
    }
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 4800);
  }

  /* ---------- Barramento de eventos entre os módulos ----------
     Ex.: JM.events.emit('dialog:open', 'ajuda-qm') avisa a sessão de jogo
     para pausar o cronômetro, sem que um módulo dependa do outro. */
  const handlers = {};
  const events = {
    on(name, fn) {
      (handlers[name] = handlers[name] || []).push(fn);
    },
    off(name, fn) {
      handlers[name] = (handlers[name] || []).filter((h) => h !== fn);
    },
    emit(name, data) {
      (handlers[name] || []).slice().forEach((fn) => fn(data));
    },
  };

  /* ---------- Tipo de tela ----------
     <html data-layout="phone | phone-land | wide" data-touch="1 | 0">
     phone       celular em pé (ou janela estreita)
     phone-land  celular deitado (tela de toque baixa)
     wide        computador e tablet
     O CSS usa esses atributos para a moldura dos jogos; os módulos
     ouvem o evento "layout" para mover botões (barra de baixo). */
  const mqPhone = window.matchMedia('(max-width: 700px)');
  const mqLand = window.matchMedia('(pointer: coarse) and (orientation: landscape) and (max-height: 520px)');
  const mqTouch = window.matchMedia('(pointer: coarse)');
  const layout = {
    get name() { return mqLand.matches ? 'phone-land' : mqPhone.matches ? 'phone' : 'wide'; },
    get phone() { return this.name !== 'wide'; },
    get touch() { return mqTouch.matches; },
  };
  function applyLayout() {
    const root = document.documentElement;
    const before = root.dataset.layout;
    root.dataset.layout = layout.name;
    root.dataset.touch = layout.touch ? '1' : '0';
    if (before && before !== root.dataset.layout) events.emit('layout', layout.name);
  }
  [mqPhone, mqLand, mqTouch].forEach((mq) => mq.addEventListener('change', applyLayout));
  applyLayout();

  JM.layout = layout;
  JM.util = {
    $, $$, range, has, reducedMotion, svgEl, htmlEl, toPoints, formatTime, dateKey,
    decimal, plural, scrollNear, toast, hideToast, confetti,
  };
  JM.events = events;

  /** Nomes das dificuldades (iguais em todos os jogos). */
  JM.LEVELS = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' };
  JM.LEVEL_IDS = ['facil', 'medio', 'dificil'];
  JM.MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
})();
