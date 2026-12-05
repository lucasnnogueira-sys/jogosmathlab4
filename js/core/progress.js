/* =====================================================================
   js/core/progress.js — tela "Meu Progresso" (100% local)
   ---------------------------------------------------------------------
   Mostra partidas concluídas, dicas usadas, sequência atual e recorde de
   dias seguidos no Desafio do Dia, um calendário dos últimos 28 dias e
   os recordes de cada jogo, modo e dificuldade (menor tempo e menor nº
   de dicas). Permite exportar, importar e zerar, sempre com confirmação.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, htmlEl, formatTime, plural, dateKey, toast } = JM.util;
  const screen = $('.screen[data-screen="progresso"]');

  function statCard(value, label) {
    const card = htmlEl('div', 'stat-card');
    card.append(htmlEl('strong', '', String(value)), htmlEl('span', '', label));
    return card;
  }

  function render() {
    const stats = JM.stats.get();
    const games = JM.catalog.list();
    const totals = games.map((def) => ({ def, ...(stats.games[def.id] || { played: 0, hints: 0, ms: 0 }) }));
    const played = totals.reduce((sum, g) => sum + g.played, 0);
    const hints = totals.reduce((sum, g) => sum + (g.def.hintsLabel === 'Erros' ? 0 : g.hints), 0);
    const streak = JM.dailyLog.streak();
    const best = JM.dailyLog.best();
    $('#progresso-resumo', screen).replaceChildren(
      statCard(played, played === 1 ? 'partida concluída' : 'partidas concluídas'),
      statCard(hints, hints === 1 ? 'dica usada no total' : 'dicas usadas no total'),
      statCard(streak, `${streak === 1 ? 'dia seguido' : 'dias seguidos'} no desafio do dia`),
      statCard(best, 'recorde de dias seguidos no desafio'),
    );

    // Calendário: últimos 28 dias (quanto mais partidas, mais forte; ★ = desafio do dia)
    const calendar = $('#progresso-dias', screen);
    calendar.replaceChildren();
    const dailyDone = JM.dailyLog.results();
    const day = new Date();
    day.setDate(day.getDate() - 27);
    for (let i = 0; i < 28; i++) {
      const key = dateKey(day);
      const count = stats.days[key] || 0;
      const level = count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : 3;
      const cell = htmlEl('span', `lv${level}`);
      if (i === 27) cell.classList.add('is-today');
      if (dailyDone[key]) cell.classList.add('has-daily');
      const label = `${day.getDate()} de ${JM.MONTHS[day.getMonth()]}: ${plural(count, 'partida', 'partidas')}${dailyDone[key] ? ', desafio do dia concluído' : ''}`;
      cell.title = label;
      cell.setAttribute('aria-label', label);
      cell.setAttribute('role', 'img');
      calendar.appendChild(cell);
      day.setDate(day.getDate() + 1);
    }

    // Por jogo: partidas, dicas e recordes por modo e dificuldade
    const records = JM.records.all();
    $('#progresso-jogos', screen).replaceChildren(...totals.map(({ def, played: count, hints: used, ms }) => {
      const card = htmlEl('article', 'game-stat');
      card.style.setProperty('--c', def.color);
      card.appendChild(htmlEl('h3', '', def.name));
      const errors = def.hintsLabel === 'Erros';
      card.appendChild(htmlEl('p', '', count
        ? `${plural(count, 'partida concluída', 'partidas concluídas')}, ${plural(used, errors ? 'erro' : 'dica', errors ? 'erros' : 'dicas')}, ${formatTime(ms)} jogando`
        : 'Nenhuma partida concluída ainda.'));
      const mine = Object.entries(records)
        .filter(([key]) => key.split(':')[0] === def.id)
        .map(([key, rec]) => ({ key, rec, info: JM.catalog.describeKey(key) }))
        .filter((x) => x.info)
        .sort((a, b) => a.key.localeCompare(b.key));
      if (mine.length) {
        const table = htmlEl('table', 'record-table');
        table.innerHTML = '<caption class="visually-hidden">Recordes</caption><thead><tr><th scope="col">Modo</th><th scope="col">Tempo</th><th scope="col">' +
          (errors ? 'Erros' : 'Dicas') + '</th></tr></thead>';
        const body = htmlEl('tbody');
        mine.forEach(({ rec, info }) => {
          const tr = htmlEl('tr');
          tr.append(htmlEl('th', '', info.label), htmlEl('td', '', formatTime(rec.ms)), htmlEl('td', '', String(rec.hints)));
          tr.firstChild.scope = 'row';
          body.appendChild(tr);
        });
        table.appendChild(body);
        card.appendChild(table);
      }
      return card;
    }));
  }

  /* ---------- Exportar, importar e zerar ---------- */
  $('#progresso-exportar', screen).addEventListener('click', () => {
    const data = JSON.stringify(JM.backup.export(), null, 2);
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const a = htmlEl('a');
    a.href = url;
    a.download = `jogos-matematicos-progresso-${dateKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Arquivo de progresso salvo. Guarde-o para levar a outro aparelho.');
  });

  const fileInput = $('#progresso-arquivo', screen);
  $('#progresso-importar', screen).addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    let parsed = null;
    try {
      parsed = JSON.parse(await file.text());
    } catch (e) {
      parsed = null;
    }
    if (!JM.backup.validate(parsed)) {
      toast('Este arquivo não é um progresso exportado pelos Jogos Matemáticos.', 4500);
      JM.sound.play('error');
      return;
    }
    const ok = await JM.dialogs.confirm({
      title: 'Importar progresso?',
      text: 'Os recordes, estatísticas e desafios deste aparelho serão trocados pelos do arquivo. Esta ação não pode ser desfeita.',
      ok: 'Importar',
    });
    if (!ok) return;
    JM.backup.import(parsed);
    render();
    toast('Progresso importado!');
  });

  $('#progresso-zerar', screen).addEventListener('click', async () => {
    const ok = await JM.dialogs.confirm({
      title: 'Zerar estatísticas?',
      text: 'Recordes, partidas concluídas, dicas e a sequência do desafio do dia serão apagados deste aparelho. Se quiser guardar uma cópia, exporte antes. Esta ação não pode ser desfeita.',
      ok: 'Zerar tudo',
      danger: true,
    });
    if (!ok) return;
    JM.backup.reset();
    render();
    toast('Estatísticas zeradas.');
  });

  JM.progress = { render };
})(window.JM);
