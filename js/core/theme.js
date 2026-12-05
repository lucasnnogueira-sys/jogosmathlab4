/* =====================================================================
   js/core/theme.js — modo claro e modo escuro
   ---------------------------------------------------------------------
   O primeiro acesso segue o aparelho (prefers-color-scheme). Depois de
   tocar no botão do cabeçalho, a escolha fica guardada ("jm:tema").
   Um script pequeno no <head> do index.html aplica o tema antes de a
   página aparecer, para não "piscar" claro antes de ficar escuro.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $ } = JM.util;
  const root = document.documentElement;
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  const stored = () => {
    try { return localStorage.getItem('jm:tema'); } catch (e) { return null; }
  };

  function apply(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    $('#cor-tema')?.setAttribute('content', dark ? '#11151d' : '#ffffff');
    const button = $('#btn-tema');
    if (button) {
      button.setAttribute('aria-label', dark ? 'Modo escuro. Tocar para o modo claro' : 'Modo claro. Tocar para o modo escuro');
      button.title = dark ? 'Modo claro' : 'Modo escuro';
    }
  }

  function toggle() {
    const dark = root.dataset.theme !== 'dark';
    try { localStorage.setItem('jm:tema', dark ? 'escuro' : 'claro'); } catch (e) { /* ignorado */ }
    apply(dark);
  }

  $('#btn-tema')?.addEventListener('click', toggle);

  // Sem escolha guardada, acompanha o tema do aparelho.
  systemDark.addEventListener?.('change', (event) => {
    if (!stored()) apply(event.matches);
  });

  apply(root.dataset.theme === 'dark');
  JM.theme = { apply, toggle, isDark: () => root.dataset.theme === 'dark' };
})(window.JM);
