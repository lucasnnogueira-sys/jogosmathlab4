/* =====================================================================
   js/core/categories.js — categorias do tabuleiro e desenho das casas
   ---------------------------------------------------------------------
   A tela inicial mostra as categorias como casas de um tabuleiro; cada
   categoria abre o tabuleiro dos seus jogos (#/categoria/<id>).
   Cada jogo diz a sua categoria (campo "category") e a cor da casa
   ("tone": coral, laranja, sol…, sempre um par de variáveis --c-cor e --on-cor que passa
   no contraste). O desenho de cada casa fica aqui, num lugar só.
   Uma categoria sem jogos aparece como casa vazia ("em breve").
   ===================================================================== */
(function (JM) {
  'use strict';

  const CATEGORIES = [
    { id: 'operacoes', name: 'Operações e frações', tone: 'coral' },
    { id: 'logica', name: 'Lógica e padrões', tone: 'grape' },
    { id: 'estatistica', name: 'Estatística', tone: 'sky' },
    { id: 'geometria', name: 'Geometria', tone: null },
  ];

  const grid = (cells) => `<span class="ti-grid">${cells.map((c) => `<i>${c}</i>`).join('')}</span>`;

  /** Desenho de cada jogo na casa do tabuleiro e na carta (decorativo). */
  const ICONS = {
    ms: () => grid([8, 1, 6, 3, 5, 7, 4, 9, 2]),
    sud: () => grid([5, '', 3, '', 7, '', 1, '', 9]),
    kak: () => '<span class="ti-kak"><i>9</i><i>4</i></span>',
    tri: () => '<span class="ti-tri"><i>12</i></span>',
    pyr: () => '<span class="ti-pyr"><i></i><i></i><i></i><i></i><i></i><i></i></span>',
    dom: () => '<span class="ti-dom"><i>1/2</i><i>3/4</i></span>',
    tab: () => '<span class="ti-times">×</span>',
    gra: () => '<span class="ti-bars"><i style="--h:.45"></i><i style="--h:.75"></i><i style="--h:.58"></i><i style="--h:1"></i></span>',
    pil: () => '<span class="ti-stacks"><i style="--n:3"></i><i style="--n:2"></i><i style="--n:4"></i></span>',
  };

  const list = () => CATEGORIES;
  const byId = (id) => CATEGORIES.find((c) => c.id === id) || null;
  const gamesOf = (id) => JM.catalog.list().filter((def) => def.category === id);
  const ofGame = (def) => byId(def.category);
  const icon = (def) => (ICONS[def.id] ? ICONS[def.id]() : '');

  /** Cor da peça: devolve o style com o par fundo/texto. */
  const toneStyle = (tone) => (tone ? `--c: var(--c-${tone}); --on: var(--on-${tone});` : '');

  /** Coordenada de jogo de tabuleiro: A1, B1, A2… (colunas = letras). */
  const coord = (i, cols) => `${String.fromCharCode(65 + (i % cols))}${Math.floor(i / cols) + 1}`;

  JM.categories = { list, byId, gamesOf, ofGame, icon, toneStyle, coord };
})(window.JM);
