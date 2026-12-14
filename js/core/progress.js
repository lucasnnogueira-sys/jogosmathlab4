/* =====================================================================
   js/core/progress.js — Estatísticas e Meu progresso (100% local)
   ---------------------------------------------------------------------
   Uma tela com duas vistas (data-view):
     • Estatísticas (#/progresso/estatisticas): partidas, dicas e tempo
       jogando, as partidas desta semana, partidas por jogo, o calendário
       dos últimos 28 dias e exportar, importar ou zerar.
     • Meu progresso (#/progresso): sequência do Desafio do Dia, uma
       bolinha por nível concluído em cada jogo e o melhor tempo; tocando
       no jogo, abre a tabela de recordes por modo e dificuldade.
   Nada muda nas regras: os dados são os mesmos de antes.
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

  /** 11 520 000 ms → "3h12"; 600 000 → "10 min". */
  function playedTime(ms) {
    const minutes = Math.round(ms / 60000);
    if (minutes < 60) return `${minutes} min`;
    return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;
  }

  const thumb = (def) => {
    const box = htmlEl('span', 'game-tile game-tile--row');
    box.setAttribute('style', JM.icons.style(def));
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = JM.icons.art(def, true);
    return box;
  };

  const WEEK = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

  /**
   * view: 'estatisticas' (números, semana, partidas por jogo, calendário,
   * exportar) ou 'progresso' (sequência, bolinhas por nível e recordes).
   */
  function render(view = screen.dataset.view || 'progresso') {
    screen.dataset.view = view;
    const stats = view === 'estatisticas';
    $('#titulo-prog', screen).textContent = stats ? 'Estatísticas' : 'Meu progresso';
    $('#progresso-sub', screen).textContent = stats ? 'Seus números nos jogos' : 'Bolinhas: Fácil, Médio e Difícil';

    const data = JM.stats.get();
    const games = JM.catalog.list();
    const totals = games.map((def) => ({ def, ...(data.games[def.id] || { played: 0, hints: 0, ms: 0 }) }));
    const played = totals.reduce((sum, g) => sum + g.played, 0);
    const hints = totals.reduce((sum, g) => sum + (g.def.hintsLabel === 'Erros' ? 0 : g.hints), 0);
    const time = totals.reduce((sum, g) => sum + g.ms, 0);
    $('#progresso-resumo', screen).replaceChildren(
      statCard(played, played === 1 ? 'partida' : 'partidas'),
      statCard(hints, hints === 1 ? 'dica' : 'dicas'),
      statCard(playedTime(time), 'jogando'),
    );

    // Esta semana: partidas em cada um dos últimos 7 dias (hoje em azul)
    const week = $('#progresso-semana', screen);
    week.replaceChildren();
    const counts = [];
    const day = new Date();
    day.setDate(day.getDate() - 6);
    for (let i = 0; i < 7; i++) {
      counts.push({ n: data.days[dateKey(day)] || 0, name: WEEK[day.getDay()], date: `${day.getDate()} de ${JM.MONTHS[day.getMonth()]}`, today: i === 6 });
      day.setDate(day.getDate() + 1);
    }
    const max = Math.max(1, ...counts.map((c) => c.n));
    counts.forEach((c) => {
      const col = htmlEl('span', `week-day${c.today ? ' is-today' : ''}`);
      col.setAttribute('role', 'img');
      col.setAttribute('aria-label', `${c.today ? 'Hoje, ' : ''}${c.date}: ${plural(c.n, 'partida', 'partidas')}`);
      const bar = htmlEl('i');
      bar.style.setProperty('--h', c.n / max);
      col.append(bar, htmlEl('span', '', c.name));
      week.appendChild(col);
    });

    // Calendário: últimos 28 dias (quanto mais partidas, mais forte; ★ = desafio do dia)
    const calendar = $('#progresso-dias', screen);
    calendar.replaceChildren();
    const dailyDone = JM.dailyLog.results();
    const cal = new Date();
    cal.setDate(cal.getDate() - 27);
    for (let i = 0; i < 28; i++) {
      const key = dateKey(cal);
      const count = data.days[key] || 0;
      const level = count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : 3;
      const cell = htmlEl('span', `lv${level}`);
      if (i === 27) cell.classList.add('is-today');
      if (dailyDone[key]) cell.classList.add('has-daily');
      const label = `${cal.getDate()} de ${JM.MONTHS[cal.getMonth()]}: ${plural(count, 'partida', 'partidas')}${dailyDone[key] ? ', desafio do dia concluído' : ''}`;
      cell.title = label;
      cell.setAttribute('aria-label', label);
      cell.setAttribute('role', 'img');
      calendar.appendChild(cell);
      cal.setDate(cal.getDate() + 1);
    }

    // Partidas por jogo (Estatísticas): da que mais jogou para a que menos jogou
    const most = Math.max(1, ...totals.map((g) => g.played));
    $('#progresso-partidas', screen).replaceChildren(...totals.slice().sort((a, b) => b.played - a.played).map(({ def, played: count }) => {
      const li = htmlEl('li', 'row');
      const text = htmlEl('span', 'row-text');
      text.append(htmlEl('strong', 'row-name', def.name), htmlEl('span', 'row-sub', count ? plural(count, 'partida', 'partidas') : 'nenhuma partida ainda'));
      const bar = htmlEl('span', 'row-bar');
      bar.setAttribute('aria-hidden', 'true');
      bar.setAttribute('style', JM.icons.style(def));
      const fill = htmlEl('i');
      fill.style.width = `${Math.round((count / most) * 100)}%`;
      bar.appendChild(fill);
      li.append(thumb(def), text, bar);
      return li;
    }));

    // Sequência do desafio do dia (Meu progresso): dias seguidos e os últimos 7 dias
    const streak = JM.dailyLog.streak();
    const best = JM.dailyLog.best();
    const seq = $('#progresso-sequencia', screen);
    seq.replaceChildren();
    const big = htmlEl('strong', 'streak-n', String(streak));
    const label = htmlEl('p', 'streak-text', `${streak === 1 ? 'dia' : 'dias'} de sequência`);
    label.appendChild(htmlEl('span', 'visually-hidden', ` no desafio do dia. Recorde: ${plural(best, 'dia', 'dias')}.`));
    const days = htmlEl('span', 'streak-days');
    const last = new Date();
    last.setDate(last.getDate() - 6);
    const done = [];
    for (let i = 0; i < 7; i++) {
      done.push(!!dailyDone[dateKey(last)]);
      last.setDate(last.getDate() + 1);
    }
    days.setAttribute('role', 'img');
    days.setAttribute('aria-label', `Desafio do dia nos últimos 7 dias: ${plural(done.filter(Boolean).length, 'feito', 'feitos')}`);
    done.forEach((f) => days.appendChild(htmlEl('i', f ? 'is-done' : '')));
    seq.append(big, label, days);

    // Por jogo (Meu progresso): bolinhas de Fácil, Médio e Difícil, melhor tempo e a tabela de recordes
    const records = JM.records.all();
    $('#progresso-jogos', screen).replaceChildren(...totals.map(({ def, played: count, hints: used, ms }) => {
      const errors = def.hintsLabel === 'Erros';
      const mine = Object.entries(records)
        .filter(([key]) => key.split(':')[0] === def.id)
        .map(([key, rec]) => ({ key, rec, info: JM.catalog.describeKey(key) }))
        .filter((x) => x.info)
        .sort((a, b) => a.key.localeCompare(b.key));
      const levelsDone = JM.LEVEL_IDS.map((lv) => mine.some(({ key }) => key.split(':').pop() === lv));
      const bestMs = mine.length ? Math.min(...mine.map((x) => x.rec.ms)) : null;

      const item = htmlEl('details', 'row row--progress');
      item.style.setProperty('--c', JM.icons.color(def));
      const summary = htmlEl('summary', 'row-summary');
      const text = htmlEl('span', 'row-text');
      text.appendChild(htmlEl('strong', 'row-name', def.name));
      const dots = htmlEl('span', 'level-dots');
      if (def.levels) {
        levelsDone.forEach((ok, i) => dots.appendChild(htmlEl('i', ok ? 'is-done' : '')));
        dots.appendChild(htmlEl('span', 'visually-hidden', `Níveis concluídos: ${JM.LEVEL_IDS.filter((lv, i) => levelsDone[i]).map((lv) => JM.LEVELS[lv]).join(', ') || 'nenhum'}.`));
      } else {
        dots.appendChild(htmlEl('i', mine.length ? 'is-done' : ''));
        dots.appendChild(htmlEl('span', 'visually-hidden', mine.length ? 'Já concluído.' : 'Ainda não concluído.'));
      }
      text.appendChild(dots);
      const rec = htmlEl('span', 'row-record');
      rec.append(htmlEl('strong', '', bestMs === null ? '—' : formatTime(bestMs)), htmlEl('span', '', 'recorde'));
      summary.append(thumb(def), text, rec);
      item.appendChild(summary);

      const body = htmlEl('div', 'row-body');
      body.appendChild(htmlEl('p', '', count
        ? `${plural(count, 'partida concluída', 'partidas concluídas')}, ${plural(used, errors ? 'erro' : 'dica', errors ? 'erros' : 'dicas')}, ${formatTime(ms)} jogando.`
        : 'Nenhuma partida concluída ainda.'));
      if (mine.length) {
        const table = htmlEl('table', 'record-table');
        table.innerHTML = '<caption class="visually-hidden">Recordes</caption><thead><tr><th scope="col">Modo</th><th scope="col">Tempo</th><th scope="col">' +
          (errors ? 'Erros' : 'Dicas') + '</th></tr></thead>';
        const tbody = htmlEl('tbody');
        mine.forEach(({ rec: r, info }) => {
          const tr = htmlEl('tr');
          tr.append(htmlEl('th', '', info.label), htmlEl('td', '', formatTime(r.ms)), htmlEl('td', '', String(r.hints)));
          tr.firstChild.scope = 'row';
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        body.appendChild(table);
      }
      item.appendChild(body);
      return item;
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
