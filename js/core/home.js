/* =====================================================================
   js/core/home.js — tela inicial e tabuleiro de cada categoria
   ---------------------------------------------------------------------
   • Tabuleiro: as categorias (início) ou os jogos de uma categoria são
     casas de um tabuleiro com coordenadas (A1, B1…). Casas que sobram
     na última fileira ficam vazias, afundadas na madeira.
   • Desafio do Dia: jogo do dia, situação e sequência de dias.
   • "Tenho um código de desafio": janela aberta pelo menu.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, htmlEl, formatTime, plural } = JM.util;
  const C = JM.categories;

  /**
   * Monta um tabuleiro. items: { href, name, note, tone, art, empty, label }.
   * Lista de links (role list) para o leitor de tela; letras e números das
   * coordenadas são só decoração.
   */
  function board(root, items, cols = 2) {
    const rows = Math.max(1, Math.ceil(items.length / cols));
    const filled = items.concat(Array.from({ length: rows * cols - items.length }, () => ({ filler: true })));
    root.replaceChildren();
    const frame = htmlEl('div', 'board-frame');
    frame.style.setProperty('--cols', cols);
    frame.style.setProperty('--rows', rows);
    const letters = htmlEl('span', 'board-cols');
    const numbers = htmlEl('span', 'board-rows');
    letters.setAttribute('aria-hidden', 'true');
    numbers.setAttribute('aria-hidden', 'true');
    for (let c = 0; c < cols; c += 1) letters.appendChild(htmlEl('span', '', String.fromCharCode(65 + c)));
    for (let r = 0; r < rows; r += 1) numbers.appendChild(htmlEl('span', '', String(r + 1)));
    const tray = htmlEl('ul', 'board-tray');
    tray.setAttribute('role', 'list');
    filled.forEach((item, i) => {
      const li = htmlEl('li', 'board-slot');
      if (item.filler) {
        li.setAttribute('aria-hidden', 'true');
        li.appendChild(htmlEl('span', 'tile tile--empty'));
      } else if (item.empty) {
        const tile = htmlEl('p', 'tile tile--empty');
        tile.append(htmlEl('span', 'tile-name', item.name), htmlEl('span', 'tile-meta', item.note || ''));
        tile.appendChild(htmlEl('span', 'visually-hidden', ': ainda não tem jogos'));
        li.appendChild(tile);
      } else {
        const tile = htmlEl('a', `tile${item.art ? ' tile--game' : ''}`);
        tile.href = item.href;
        tile.setAttribute('style', C.toneStyle(item.tone));
        tile.dataset.coord = C.coord(i, cols);
        if (item.art) tile.insertAdjacentHTML('beforeend', `<span class="tile-art" aria-hidden="true">${item.art}</span>`);
        tile.appendChild(htmlEl('span', 'tile-name', item.name));
        if (item.label) tile.appendChild(htmlEl('span', 'visually-hidden', item.label));
        if (item.badge) {
          tile.insertAdjacentHTML('beforeend', `<span class="tile-badge" aria-hidden="true">${item.badge}</span>`);
          tile.appendChild(htmlEl('span', 'visually-hidden', ' (tem o desafio de hoje)'));
        }
        li.appendChild(tile);
      }
      tray.appendChild(li);
    });
    frame.append(letters, numbers, tray);
    root.appendChild(frame);
  }

  /** Início: as categorias, só com o nome. */
  function renderCategories() {
    const daily = JM.challenges.daily();
    board($('#inicio-tabuleiro'), C.list().map((cat) => {
      const games = C.gamesOf(cat.id);
      if (!games.length) return { name: cat.name, note: 'em breve', empty: true };
      return {
        href: `#/categoria/${cat.id}`,
        name: cat.name,
        tone: cat.tone,
        label: `, ${plural(games.length, 'jogo', 'jogos')}`,
        badge: games.some((g) => g.id === daily.game) ? '<span class="pawn" title="Desafio do dia"></span>' : '',
      };
    }));
  }

  /** Tabuleiro de uma categoria: os jogos dela, com nome completo e desenho. */
  function renderCategory(id) {
    const cat = C.byId(id);
    const games = cat ? C.gamesOf(id) : [];
    if (!games.length) return false;
    $('#cat-titulo').textContent = cat.name;
    const daily = JM.challenges.daily();
    board($('#cat-tabuleiro'), games.map((def) => ({
      href: `#/${def.slug}`,
      name: def.name,
      tone: def.tone,
      art: C.icon(def),
      badge: def.id === daily.game ? '<span class="pawn" title="Desafio do dia"></span>' : '',
    })));
    return true;
  }

  /** Cartão do Desafio do Dia. */
  function refresh() {
    const info = JM.challenges.daily();
    const def = JM.catalog.byId(info.game);
    const result = JM.dailyLog.result(info.challengeKey);
    const saved = JM.saves.get(JM.session.slotFor(def, info));
    $('#desafio-dia').textContent = info.day;
    $('#desafio-mes').textContent = info.month;
    $('#desafio-descricao').textContent = info.label;
    const streak = JM.dailyLog.streak();
    const best = JM.dailyLog.best();
    const parts = [];
    if (result) parts.push(`Concluído em ${formatTime(result.ms)}${def.hintsLabel === 'Erros' ? `, ${plural(result.hints, 'erro', 'erros')}` : `, ${plural(result.hints, 'dica', 'dicas')}`}.`);
    if (streak) parts.push(`Sequência: ${plural(streak, 'dia', 'dias')}${best > streak ? ` (recorde: ${best})` : ''}.`);
    $('#desafio-status').textContent = parts.join(' ');
    // Uma tentativa por dia: concluído, o botão dá lugar ao "Feito por hoje!".
    const button = $('#desafio-botao');
    button.hidden = !!result;
    button.setAttribute('style', C.toneStyle(def.tone));
    $('#desafio-arte').innerHTML = C.icon(def);
    $('#desafio-botao-texto').textContent = saved ? 'Continuar' : 'Jogar';
    button.setAttribute('aria-label', `${saved ? 'Continuar' : 'Jogar'} o desafio do dia: ${def.name}`);
    $('#desafio-trava').hidden = !result;
    $('#desafio-proximo').textContent = result ? `Próximo em ${untilTomorrow()}` : '';
    $('.daily').classList.toggle('is-done', !!result);
  }

  /** Tempo até a meia-noite (horário do aparelho): "5 h 12 min" ou "8 min". */
  function untilTomorrow(now = new Date()) {
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const minutes = Math.max(1, Math.ceil((midnight - now) / 60000));
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
  }

  // Na tela inicial, atualiza a contagem e troca para o desafio novo à meia-noite.
  setInterval(() => {
    if (document.body.dataset.screen === 'home' && !document.hidden) refresh();
  }, 30000);

  function refreshAll() {
    renderCategories();
    refresh();
  }

  // "Tenho um código de desafio"
  $('#codigo-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = $('#codigo-desafio');
    const error = $('#codigo-erro');
    const challenge = JM.challenges.parseCode(input.value);
    if (!challenge) {
      error.hidden = false;
      error.textContent = 'Código não encontrado. Confira as letras e os números com a professora (ex.: QM-4X4-MED-8492).';
      input.setAttribute('aria-invalid', 'true');
      JM.sound.play('error');
      return;
    }
    error.hidden = true;
    input.removeAttribute('aria-invalid');
    input.value = '';
    JM.dialogs.close('codigo-dialog');
    location.hash = `#/desafio/${challenge.code}`;
  });

  JM.home = { refresh: refreshAll, renderCategory, board, untilTomorrow };
})(window.JM);
