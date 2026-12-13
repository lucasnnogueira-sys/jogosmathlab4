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
    $('#cor-tema')?.setAttribute('content', dark ? '#12302a' : '#bfe8d8');
    const value = $('#tema-valor');   // item "Tema" do menu
    if (value) value.textContent = dark ? 'Escuro' : 'Claro';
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
