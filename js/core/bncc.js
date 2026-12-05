/* =====================================================================
   js/core/bncc.js — habilidades da BNCC trabalhadas em cada jogo
   ---------------------------------------------------------------------
   SKILLS guarda o texto oficial de cada habilidade (Matemática, Ensino
   Fundamental) e um resumo curto em linguagem simples. MAP diz quais
   habilidades cada jogo trabalha: "all" vale para qualquer partida,
   "modes" e "levels" acrescentam as de um modo ou de uma dificuldade.

   O Sudoku não usa contas (os números são só símbolos), então ele é
   ligado à Competência específica 2, e não a uma habilidade.

   Para revisar o alinhamento, mexa só neste arquivo.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { htmlEl } = JM.util;

  const SKILLS = {
    EF03MA03: {
      year: '3º ano',
      short: 'Fatos básicos da adição e da multiplicação',
      text: 'Construir e utilizar fatos básicos da adição e da multiplicação para o cálculo mental ou escrito.',
    },
    EF03MA05: {
      year: '3º ano',
      short: 'Cálculo mental e escrito com adição e subtração',
      text: 'Utilizar diferentes procedimentos de cálculo mental e escrito para resolver problemas significativos envolvendo adição e subtração com números naturais.',
    },
    EF03MA11: {
      year: '3º ano',
      short: 'Contas diferentes com o mesmo resultado',
      text: 'Compreender a ideia de igualdade para escrever diferentes sentenças de adições ou de subtrações de dois números naturais que resultem na mesma soma ou diferença.',
    },
    EF04MA04: {
      year: '4º ano',
      short: 'Usar a operação inversa para calcular',
      text: 'Utilizar as relações entre adição e subtração, bem como entre multiplicação e divisão, para ampliar as estratégias de cálculo.',
    },
    EF04MA15: {
      year: '4º ano',
      short: 'Descobrir o número que falta numa igualdade',
      text: 'Determinar o número desconhecido que torna verdadeira uma igualdade que envolve as operações fundamentais com números naturais.',
    },
    EF05MA03: {
      year: '5º ano',
      short: 'Fração como parte de um todo',
      text: 'Identificar e representar frações (menores e maiores que a unidade), associando-as ao resultado de uma divisão ou à ideia de parte de um todo, utilizando a reta numérica como recurso.',
    },
    EF05MA04: {
      year: '5º ano',
      short: 'Frações equivalentes',
      text: 'Identificar frações equivalentes.',
    },
    EF05MA06: {
      year: '5º ano',
      short: 'Porcentagens e suas frações',
      text: 'Associar as representações 10%, 25%, 50%, 75% e 100% respectivamente à décima parte, quarta parte, metade, três quartos e um inteiro, para calcular porcentagens, utilizando estratégias pessoais, cálculo mental e calculadora, em contextos de educação financeira, entre outros.',
    },
    EF06MA07: {
      year: '6º ano',
      short: 'Comparar frações e achar as equivalentes',
      text: 'Compreender, comparar e ordenar frações associadas às ideias de partes de inteiros e resultado de divisão, identificando frações equivalentes.',
    },
    EF06MA08: {
      year: '6º ano',
      short: 'A mesma quantidade em fração e em decimal',
      text: 'Reconhecer que os números racionais positivos podem ser expressos nas formas fracionária e decimal, estabelecer relações entre essas representações, passando de uma representação para outra, e relacioná-los a pontos na reta numérica.',
    },
    CE2: {
      label: 'Competência 2',
      year: 'Ensino Fundamental',
      short: 'Raciocínio lógico',
      text: 'Desenvolver o raciocínio lógico, o espírito de investigação e a capacidade de produzir argumentos convincentes, recorrendo aos conhecimentos matemáticos para compreender e atuar no mundo.',
    },
  };

  const MAP = {
    ms: { all: ['EF03MA05', 'EF03MA11', 'EF04MA15'] },
    tri: {
      all: [],
      modes: {
        soma: ['EF03MA03', 'EF03MA05'],
        subtracao: ['EF03MA05', 'EF04MA04'],
        multiplicacao: ['EF03MA03', 'EF04MA04'],
        divisao: ['EF03MA03', 'EF04MA04'],
        misto: ['EF03MA03', 'EF03MA05', 'EF04MA04'],
      },
    },
    pyr: {
      all: ['EF04MA04', 'EF04MA15'],
      modes: {
        'soma-4': ['EF03MA05'], 'soma-5': ['EF03MA05'], 'soma-6': ['EF03MA05'],
        'multiplicacao-4': ['EF03MA03'], 'multiplicacao-5': ['EF03MA03'], 'multiplicacao-6': ['EF03MA03'],
      },
    },
    dom: {
      all: [],
      modes: {
        equivalentes: ['EF05MA04', 'EF06MA07'],
        decimais: ['EF06MA08'],
        porcentagens: ['EF05MA06'],
        figuras: ['EF05MA03'],
      },
    },
    sud: {
      all: ['CE2'],
      note: 'O Sudoku não usa contas: os números funcionam como símbolos. Ele exercita o raciocínio lógico descrito numa das competências específicas de Matemática.',
    },
    kak: { all: ['EF03MA03', 'EF03MA11', 'EF04MA15'] },
    tab: {
      all: ['EF03MA03'],
      levels: { medio: ['EF04MA04', 'EF04MA15'], dificil: ['EF04MA04', 'EF04MA15'] },
    },
  };

  const label = (code) => SKILLS[code]?.label || code;
  const unique = (codes) => [...new Set(codes)].filter((code) => SKILLS[code]);
  const order = (codes) => unique(codes).sort((a, b) => (a === 'CE2') - (b === 'CE2') || a.localeCompare(b));

  /** Habilidades de uma partida (jogo + modo + dificuldade). */
  function forConfig(id, mode, difficulty) {
    const entry = MAP[id];
    if (!entry) return [];
    return order([...entry.all, ...(entry.modes?.[mode] || []), ...(entry.levels?.[difficulty] || [])]);
  }

  /**
   * Todas as habilidades do jogo. "where" diz em quais modos ou
   * dificuldades a habilidade aparece quando não vale para todas.
   */
  function forGame(def) {
    const entry = MAP[def.id];
    if (!entry) return [];
    let variants;
    if (def.modeGroups) {
      // Pirâmide: agrupa por operação (Soma, Multiplicação), não por andares.
      variants = def.modeGroups.map((g) => ({
        name: g.label,
        codes: order(def.modes.filter((m) => m.group === g.id).flatMap((m) => forConfig(def.id, m.id, null))),
      }));
    } else if (def.modes.length) {
      variants = def.modes.map((m) => ({ name: m.fullLabel || m.label, codes: forConfig(def.id, m.id, null) }));
    } else {
      variants = JM.LEVEL_IDS.map((lv) => ({ name: JM.LEVELS[lv], codes: forConfig(def.id, null, lv) }));
    }
    const codes = order(variants.flatMap((v) => v.codes));
    return codes.map((code) => {
      const inside = variants.filter((v) => v.codes.includes(code)).map((v) => v.name);
      if (inside.length === variants.length) return { code, where: null };
      const [one, many] = def.modes.length ? ['No modo', 'Nos modos'] : ['No nível', 'Nos níveis'];
      return { code, where: `${inside.length > 1 ? many : one} ${joinNames(inside)}` };
    });
  }

  /** Lista acessível: código, ano, resumo e texto oficial. */
  function list(items, { full = true } = {}) {
    const ul = htmlEl('ul', 'bncc-list');
    items.forEach((item) => {
      const { code, where } = typeof item === 'string' ? { code: item, where: null } : item;
      const skill = SKILLS[code];
      const li = htmlEl('li', 'bncc-item');
      const head = htmlEl('p', 'bncc-head');
      head.append(htmlEl('span', 'bncc-code', label(code)), htmlEl('span', 'bncc-year', skill.year));
      li.append(head, htmlEl('p', 'bncc-short', skill.short));
      if (where) li.appendChild(htmlEl('p', 'bncc-where', where));
      if (full) li.appendChild(htmlEl('p', 'bncc-text', skill.text));
      ul.appendChild(li);
    });
    return ul;
  }

  function joinNames(names) {
    return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
  }

  /** Códigos em uma linha, para textos compartilhados: "EF03MA05, EF04MA15". */
  const codesLine = (codes) => codes.map(label).join(', ');

  JM.bncc = { SKILLS, MAP, forConfig, forGame, list, codesLine, note: (id) => MAP[id]?.note || '' };
})(window.JM);
