/* =====================================================================
   js/core/teacher.js — tela "Modo Professor"
   ---------------------------------------------------------------------
   A professora escolhe jogo, modo e dificuldade e toca em "Criar
   sala". Aparecem o código curto (QM-4X4-MED-8492) e o link direto
   (…/?game=quadrado&mode=4x4&diff=medio&seed=PROF8492), cada um com o
   seu botão de copiar. Os últimos desafios gerados ficam listados.
   Abaixo das escolhas aparecem as habilidades da BNCC daquela partida.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, htmlEl, toast } = JM.util;
  const screen = $('.screen[data-screen="professor"]');
  const ui = {
    form: $('#prof-form', screen),
    game: $('#prof-jogo', screen),
    modeField: $('#prof-modo-campo', screen),
    modeLabel: $('#prof-modo-rotulo', screen),
    mode: $('#prof-modo', screen),
    levelField: $('#prof-nivel-campo', screen),
    level: $('#prof-nivel', screen),
    result: $('#prof-resultado', screen),
    code: $('#prof-codigo', screen),
    description: $('#prof-descricao', screen),
    link: $('#prof-link', screen),
    open: $('#prof-abrir', screen),
    share: $('#prof-compartilhar', screen),
    history: $('#prof-historico', screen),
    bnccNote: $('#prof-bncc-nota', screen),
    bnccList: $('#prof-bncc-lista', screen),
    bnccLine: $('#prof-bncc-codigos', screen),
  };
  let filled = false;

  function fillGames() {
    if (filled) return;
    filled = true;
    JM.catalog.list().forEach((def) => ui.game.add(new Option(def.name, def.id)));
    JM.LEVEL_IDS.forEach((id) => ui.level.add(new Option(JM.LEVELS[id], id)));
    ui.level.value = 'medio';
  }

  function fillModes() {
    const def = JM.catalog.byId(ui.game.value);
    const art = $('#prof-jogo-arte', screen);
    art.setAttribute('style', JM.icons.style(def));
    art.innerHTML = JM.icons.art(def, true);
    ui.mode.replaceChildren();
    def.modes.forEach((m) => ui.mode.add(new Option(m.fullLabel || m.label, m.id)));
    ui.modeField.hidden = !def.modes.length;
    ui.modeLabel.textContent = def.modeTitle || 'Modo';
    ui.levelField.hidden = !def.levels;
    renderSkills();
  }

  /** Habilidades da BNCC da combinação escolhida no formulário. */
  function renderSkills() {
    const def = JM.catalog.byId(ui.game.value);
    const codes = JM.bncc.forConfig(def.id, def.modes.length ? ui.mode.value : null, def.levels ? ui.level.value : null);
    const note = JM.bncc.note(def.id);
    ui.bnccNote.textContent = note;
    ui.bnccNote.hidden = !note;
    ui.bnccList.replaceChildren(JM.bncc.list(codes));
  }

  function skillsOf(challenge) {
    return JM.bncc.forConfig(challenge.game, challenge.mode, challenge.difficulty);
  }

  async function copy(text, done) {
    try {
      await navigator.clipboard.writeText(text);
      toast(done);
    } catch (e) {
      ui.link.select();
      toast('Não deu para copiar sozinho. Selecione o texto e copie (Ctrl+C ou tocar e segurar).', 4500);
    }
  }

  function showChallenge(challenge) {
    ui.code.textContent = challenge.code;
    ui.description.textContent = challenge.label;
    const codes = skillsOf(challenge);
    ui.bnccLine.textContent = codes.length ? `BNCC: ${JM.bncc.codesLine(codes)}` : '';
    ui.bnccLine.hidden = !codes.length;
    ui.link.value = challenge.url;
    ui.open.href = `#/desafio/${challenge.code}`;
    ui.share.hidden = !navigator.share;
    ui.result.hidden = false;
    $('#prof-criar', screen).textContent = 'Criar nova sala';
  }

  function renderHistory() {
    const codes = JM.store.get('codigos-professor', []);
    ui.history.replaceChildren();
    const challenges = codes.map((code) => JM.challenges.parseCode(code)).filter(Boolean);
    ui.history.hidden = !challenges.length;
    if (!challenges.length) return;
    ui.history.appendChild(htmlEl('h2', 'section-title', 'Salas criadas neste aparelho'));
    const list = htmlEl('ul', 'code-list');
    challenges.forEach((challenge) => {
      const item = htmlEl('li');
      const button = htmlEl('button', 'code-chip', challenge.code);
      button.type = 'button';
      button.setAttribute('aria-label', `Mostrar de novo o desafio ${challenge.code}`);
      button.addEventListener('click', () => {
        showChallenge(challenge);
        JM.util.scrollNear(ui.result);
      });
      item.append(button, htmlEl('span', '', challenge.label));
      list.appendChild(item);
    });
    ui.history.appendChild(list);
  }

  ui.game.addEventListener('change', () => {
    fillModes();
    ui.result.hidden = true;
    $('#prof-criar', screen).textContent = 'Criar sala';
  });

  ui.mode.addEventListener('change', renderSkills);
  ui.level.addEventListener('change', renderSkills);

  ui.form.addEventListener('submit', (event) => {
    event.preventDefault();
    const def = JM.catalog.byId(ui.game.value);
    const challenge = JM.challenges.make(def.id, def.modes.length ? ui.mode.value : null, def.levels ? ui.level.value : null);
    const codes = [challenge.code, ...JM.store.get('codigos-professor', []).filter((c) => c !== challenge.code)].slice(0, 8);
    JM.store.set('codigos-professor', codes);
    showChallenge(challenge);
    renderHistory();
    JM.sound.play('hint');
    JM.util.scrollNear(ui.result);
  });

  $('#prof-copiar-codigo', screen).addEventListener('click', () => copy(ui.code.textContent, 'Código copiado!'));
  $('#prof-copiar-link', screen).addEventListener('click', () => copy(ui.link.value, 'Link copiado! Agora é só enviar para a turma.'));
  ui.share.addEventListener('click', () => {
    navigator.share?.({
      title: 'Desafio de matemática',
      text: [`${ui.description.textContent}. Código: ${ui.code.textContent}`, ui.bnccLine.textContent].filter(Boolean).join('\n'),
      url: ui.link.value,
    }).catch(() => { /* cancelado */ });
  });

  JM.teacher = {
    show() {
      fillGames();
      fillModes();
      renderHistory();
    },
  };
})(window.JM);
