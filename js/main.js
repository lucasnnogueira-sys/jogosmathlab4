/* =====================================================================
   js/main.js — inicialização (último arquivo carregado)
   ---------------------------------------------------------------------
   1. Monta a moldura comum de cada tela de jogo e as ilustrações.
   2. Se a página abriu por um link do professor (?game=…&seed=…),
      troca o endereço por #/desafio/<código> (o link fica limpo e o
      botão voltar funciona).
   3. Liga as rotas e abre a primeira tela.
   ===================================================================== */
(function (JM) {
  'use strict';

  JM.catalog.list().forEach((def) => {
    JM.screens.buildChrome(def);
    def.illustrate?.();
  });

  const params = new URLSearchParams(location.search);
  if (params.has('game')) {
    const challenge = JM.challenges.fromParams(params);
    const hash = challenge ? `#/desafio/${challenge.code}` : '#/';
    history.replaceState(null, '', `${location.pathname}${hash}`);
    if (!challenge) JM.util.toast('O link do desafio está incompleto. Confira com a professora.', 5000);
  }

  window.addEventListener('hashchange', JM.router.start);
  JM.router.start();
})(window.JM);
