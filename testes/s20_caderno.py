"""Visual "Caderno refinado": tela inicial com carrossel (setas, teclado, deslizar e árvore de acessibilidade), marcador do
menu, regra dos dois menus, cartas com as opções novas, nomes completos e nomes novos dos modos, Quebra-cabeça triangular
(5 operações, 16 encaixes, cor da moldura), Dominó dos gráficos (3 modos, trilha vertical), rotas antigas de categoria,
contraste medido, rolagem lateral (320 a 412 px), celular deitado, 1280 px, tema escuro, offline com a fonte nova e
partida salva retomando."""
import re
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready, CACHE_VERSION
fails = []
def check(ok, msg):
    print(("OK   " if ok else "FALHA ") + msg, flush=True)
    if not ok: fails.append(msg)

ORDER = ['Quadrado mágico', 'Quebra-cabeça triangular', 'Pirâmide de números', 'Dominó de frações', 'Sudoku', 'Kakuro',
         'Trilha da tabuada', 'Dominó dos gráficos', 'Pilhas em equilíbrio']
IN_GAME = ['Dica', 'Como jogar', 'Som', 'Tema escuro', 'Recomeçar', 'Pausar', 'Voltar ao início']
OUTSIDE = ['Estatísticas', 'Meu progresso', 'Modo professor', 'Tenho um código', 'Som', 'Tema escuro', 'Ajuda']
NEVER_IN_GAME = ['Estatísticas', 'Meu progresso', 'Modo professor', 'Tenho um código']
NEVER_OUTSIDE = ['Dica', 'Recomeçar', 'Pausar', 'Voltar ao início']
# legenda e opções de cada carta
CARDS = {
    'quadrado-magico': [('Tamanho', 'seg', ['3×3', '4×4', '5×5']), ('Dificuldade', 'seg', ['Fácil', 'Médio', 'Difícil'])],
    'quebra-cabeca-triangular': [('Operação', 'list', ['Soma', 'Subtração', 'Multiplicação', 'Divisão', 'Misto'])],
    'piramide': [('Operação', 'grid', ['Soma', 'Multiplicação']), ('Andares', 'seg', ['4', '5', '6']), ('Dificuldade', 'seg', ['Fácil', 'Médio', 'Difícil'])],
    'domino-de-fracoes': [('Valor igual a', 'grid', ['Equivalentes', 'Decimais', 'Porcentagens', 'Figuras']), ('Dificuldade', 'seg', ['Fácil', 'Médio', 'Difícil'])],
    'tabuada': [('Dificuldade', 'seg', ['Fácil', 'Médio', 'Difícil'])],
    'sudoku': [('Tamanho', 'seg', ['4×4', '6×6', '9×9']), ('Dificuldade', 'seg', ['Fácil', 'Médio', 'Difícil'])],
    'kakuro': [('Tamanho', 'seg', ['5×5', '7×7', '9×9']), ('Dificuldade', 'seg', ['Fácil', 'Médio', 'Difícil'])],
    'domino-dos-graficos': [('Combine', 'list', ['Gráfico e Gráfico', 'Gráfico e Tabela', 'Gráfico e Situação']), ('Dificuldade', 'seg', ['Fácil', 'Médio', 'Difícil'])],
    'pilhas-em-equilibrio': [('Descubra', 'list', ['Nivele a média', 'Ordene a mediana', 'Agrupe a moda']), ('Dificuldade', 'seg', ['Fácil', 'Médio', 'Difícil'])],
}
OPS = {'soma': '#f2b807', 'subtracao': '#2f6fe4', 'multiplicacao': '#8a4de0', 'divisao': '#f2782a', 'misto': '#4b5568'}

def menu_items(page):
    page.click('#marcador'); page.wait_for_timeout(300)
    items = page.evaluate("""[...document.querySelectorAll('#menu-gaveta .menu-item')]
      .filter((el) => el.getClientRects().length).map((el) => el.querySelector('.mi-text').textContent.trim())""")
    page.keyboard.press('Escape'); page.wait_for_timeout(150)
    return items

# Contraste medido (WCAG): texto contra o fundo de verdade (sobe até achar um fundo sólido)
CONTRAST = """() => {
  const parse = (c) => { const m = c.match(/[\\d.]+/g).map(Number); return { rgb: m.slice(0, 3), a: m.length > 3 ? m[3] : 1 }; };
  const lum = (rgb) => { const v = rgb.map((x) => x / 255).map((x) => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const bg = (el) => { while (el) { const s = getComputedStyle(el); const c = parse(s.backgroundColor); if (c.a >= .5) return c.rgb; el = el.parentElement; }
    return parse(getComputedStyle(document.body).backgroundColor).rgb; };
  const out = [];
  const sel = '.carousel-title, .carousel-count, .carousel-desc, .btn-play, .daily-title, .daily-desc, .daily-date, .carta-title, .carta-lead, .choice-legend, .chip-label, .chip-note, .carta-record, .back-link, .page-title, .page-sub, .mi-text, .mi-sub, .drawer-title, .drawer-sub, .game-name, .game-tag, .bar-clock, .dock-label, .dock-badge, .btn, .key, .row-name, .row-sub, .stat-card span, .game-status, .tray-title, .dom-caption';
  document.querySelectorAll(sel).forEach((el) => {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height || el.closest('[hidden]') || !el.textContent.trim()) return;
    const s = getComputedStyle(el); if (s.visibility === 'hidden' || Number(s.opacity) < .5) return;
    if (el.disabled || el.closest('button:disabled')) return;
    const size = parseFloat(s.fontSize); const bold = Number(s.fontWeight) >= 700;
    const need = (size >= 24 || (bold && size >= 18.66)) ? 3 : 4.5;
    const v = ratio(parse(s.color).rgb, bg(el));
    if (v < need) out.push(`${el.className} "${el.textContent.trim().slice(0, 16)}" ${v.toFixed(2)}<${need}`);
  });
  return out;
}"""

with sync_playwright() as p:
    b = launch(p)
    for scheme in ('light', 'dark'):
        ctx, page, errors = new_page(b, 360, 780, True, scheme=scheme); page.set_default_timeout(5000)
        page.goto(BASE); ready(page); page.wait_for_timeout(300)
        t = f"[{scheme}]"
        check(page.evaluate("document.documentElement.dataset.theme") == scheme, f"{t} tema segue o aparelho")
        # ---------- Início
        check(page.locator('.topbar, #relogio, .board, #inicio-tabuleiro').count() == 0, f"{t} sem barra do topo, relógio nem categorias")
        check(page.text_content('#titulo-inicio') == 'Jogos de matemática', f"{t} título da página para o leitor de tela")
        titles = []
        for i in range(9):
            titles.append(page.text_content('#carrossel-titulo'))
            if i < 8: page.click('#carrossel-proximo'); page.wait_for_timeout(280)
        check(titles == ORDER, f"{t} carrossel com os 9 jogos e os nomes completos {titles}")
        page.click('#carrossel-proximo'); page.wait_for_timeout(280)
        check(page.text_content('#carrossel-n') == '1 de 9' and page.text_content('#carrossel-titulo') == ORDER[0], f"{t} carrossel circular (9 → 1)")
        page.click('#carrossel-anterior'); page.wait_for_timeout(280)
        check(page.text_content('#carrossel-n') == '9 de 9', f"{t} Anterior volta para o último")
        page.keyboard.press('ArrowRight'); page.wait_for_timeout(280)
        page.keyboard.press('ArrowRight'); page.wait_for_timeout(280)
        check(page.text_content('#carrossel-n') == '2 de 9', f"{t} setas do teclado passam o carrossel")
        a11y = page.evaluate("""(() => { const c = document.querySelector('#carrossel'); const live = document.querySelector('#carrossel-contador');
          const nav = [...document.querySelectorAll('.carousel-nav')].map((b) => { const r = b.getBoundingClientRect(); return [b.getAttribute('aria-label'), Math.round(r.width), Math.round(r.height)]; });
          return { role: c.getAttribute('role'), rd: c.getAttribute('aria-roledescription'), live: live.getAttribute('aria-live'), said: live.textContent,
                   nav, dots: document.querySelector('#carrossel-pontos').getAttribute('aria-hidden'), track: document.querySelector('#carrossel-pecas').getAttribute('aria-hidden') }; })()""")
        check(a11y['role'] == 'group' and a11y['rd'] == 'carrossel' and a11y['live'] == 'polite' and a11y['said'] == '2 de 9: Quebra-cabeça triangular',
              f"{t} carrossel: role group, aria-roledescription e '2 de 9' educado {a11y['said']}")
        check(all(w >= 44 and h >= 44 for _, w, h in a11y['nav']) and a11y['nav'][0][0].startswith('Jogo anterior: ') and a11y['nav'][1][0].startswith('Próximo jogo: '),
              f"{t} Anterior e Próximo com nome e alvo de 44 px {a11y['nav']}")
        check(a11y['dots'] == 'true' and a11y['track'] == 'true', f"{t} pontinhos e peças decorativos (fora da árvore)")
        tree = page.locator('#carrossel').aria_snapshot()
        check('button "Jogo anterior: Quadrado mágico"' in tree and 'link "Jogar Quebra-cabeça triangular"' in tree and 'group "Jogos"' in tree,
              f"{t} árvore de acessibilidade do carrossel: " + " | ".join(l.strip() for l in tree.splitlines()[:7]))
        # deslizar com o dedo
        box = page.locator('#carrossel-palco').bounding_box()
        y = box['y'] + box['height'] / 2
        page.mouse.move(box['x'] + 250, y); page.mouse.down()
        for k in range(1, 9): page.mouse.move(box['x'] + 250 - k * 18, y); page.wait_for_timeout(16)
        page.mouse.up(); page.wait_for_timeout(300)
        check(page.text_content('#carrossel-n') == '3 de 9', f"{t} deslizar passa para o próximo ({page.text_content('#carrossel-n')})")
        check(page.get_attribute('#btn-jogar', 'href') == '#/piramide', f"{t} Jogar abre a carta do jogo do centro")
        check(page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 1, f"{t} início sem rolagem lateral")
        c = page.evaluate(CONTRAST); check(not c, f"{t} contraste no início {c[:4]}")
        mk = page.evaluate("(() => { const r = document.querySelector('#marcador').getBoundingClientRect(); return [Math.round(r.right), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; })()")
        check(mk[0] == 360 - 18 and mk[1] == 0 and mk[2] == 46 and mk[3] >= 78, f"{t} marcador pendurado no topo, a 18 px da direita {mk}")
        # menu fora do jogo
        items = menu_items(page)
        check(items == OUTSIDE, f"{t} menu fora do jogo {items}")
        page.click('#marcador'); page.wait_for_timeout(300)
        check(page.text_content('#gaveta-titulo') == 'Menu' and page.is_visible('#menu-gaveta .bookmark--open'), f"{t} folha do menu com o marcador amarelo")
        for _ in range(16): page.keyboard.press('Tab')
        check(page.evaluate("document.getElementById('menu-gaveta').contains(document.activeElement)"), f"{t} foco preso na folha do menu")
        c = page.evaluate(CONTRAST); check(not c, f"{t} contraste no menu {c[:4]}")
        page.keyboard.press('Escape'); page.wait_for_timeout(200)
        check(not page.evaluate("document.getElementById('menu-gaveta').open"), f"{t} Esc fecha o menu")
        # ---------- Cartas
        for slug, groups in CARDS.items():
            page.evaluate(f"location.hash = '#/{slug}'"); page.wait_for_timeout(250)
            got = page.evaluate("""[...document.querySelectorAll('#carta-opcoes fieldset')].map((f) => [f.querySelector('legend').textContent,
              f.querySelector('.chips').className.replace('chips chips--', ''), [...f.querySelectorAll('.chip-label')].map((l) => l.textContent)])""")
            check(got == [list(g) for g in groups], f"{t} carta {slug}: {got}")
            check(page.locator('#carta-jogar').is_visible() and page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 1, f"{t} carta {slug}: Jogar fixo e sem rolagem lateral")
        check(page.evaluate("document.querySelector('#carta-opcoes .chip-note') === null"), f"{t} Pilhas: modos sem subtexto")
        page.evaluate("location.hash = '#/quebra-cabeca-triangular'"); page.wait_for_timeout(250)
        check(page.locator('#carta-opcoes .chip-note').all_text_contents() == ['as quatro operações'], f"{t} Triângulo: Misto com 'as quatro operações'")
        c = page.evaluate(CONTRAST); check(not c, f"{t} contraste na carta {c[:4]}")
        page.evaluate("location.hash = '#/piramide'"); page.wait_for_timeout(250)
        page.click('#carta-opcoes label:has-text("Multiplicação")'); page.wait_for_timeout(150)
        page.click('#carta-opcoes .choice--seg label:has-text("6")'); page.wait_for_timeout(100)
        page.click('#carta-opcoes label:has-text("Difícil")'); page.wait_for_timeout(100)
        check(page.get_attribute('#carta-jogar', 'href') == '#/piramide/multiplicacao-6/dificil', f"{t} Jogar segue a escolha")
        items = menu_items(page)
        check(not any(x in items for x in NEVER_OUTSIDE), f"{t} menu na carta sem itens de partida {items}")
        page.evaluate("location.hash = '#/piramide/soma-4/medio'"); page.wait_for_timeout(500)
        # ---------- Partida
        check(page.text_content('.screen:not([hidden]) .game-name') == 'Pirâmide de números', f"{t} nome completo no cabeçalho")
        tags = page.evaluate("[...document.querySelectorAll('.screen:not([hidden]) .game-tag:not([hidden])')].map((e) => e.textContent).join(' · ')")
        check(tags == 'Soma · 4 andares · Médio', f"{t} subtítulo modo · nível ({tags})")
        geo = page.evaluate("""(() => { const s = document.querySelector('.screen:not([hidden])'); const c = s.querySelector('.bar-clock').getBoundingClientRect();
          const m = document.querySelector('#marcador').getBoundingClientRect(); return [Math.round(c.width), Math.round(c.height), Math.round(m.left - c.right)]; })()""")
        check(geo[0] == 74 and geo[1] == 36 and geo[2] >= 4, f"{t} cronômetro em pílula sem encostar no marcador {geo}")
        check(page.locator('.screen:not([hidden]) .game-bar [data-pause], .screen:not([hidden]) .game-bar [data-open-menu]').count() == 0, f"{t} pausa saiu da barra")
        items = menu_items(page)
        check(items == IN_GAME, f"{t} menu dentro do jogo {items}")
        page.click('#marcador'); page.wait_for_timeout(250)
        check(page.text_content('#gaveta-titulo') == 'Jogo' and page.text_content('#gaveta-sub') == 'Pirâmide de números', f"{t} menu do jogo com o nome")
        page.click('#menu-gaveta [data-menu="dica"]'); page.wait_for_timeout(300)
        check(page.text_content('.screen:not([hidden]) .dock-badge') == '1', f"{t} Dica do menu conta no dock")
        page.click('#marcador'); page.click('#menu-gaveta [data-menu="pausar"]'); page.wait_for_timeout(300)
        check(page.evaluate("document.getElementById('pausa').open"), f"{t} Pausar pelo menu abre a pausa")
        c = page.evaluate(CONTRAST); check(not c, f"{t} contraste na pausa {c[:4]}")
        page.click('#pausa [data-close]'); page.wait_for_timeout(200)
        c = page.evaluate(CONTRAST); check(not c, f"{t} contraste na partida {c[:4]}")
        page.click('#marcador'); page.click('#menu-gaveta [data-menu="voltar"]'); page.wait_for_timeout(400)
        check(page.evaluate("location.hash") == '#/' and page.text_content('#carrossel-titulo') == 'Pirâmide de números', f"{t} Voltar ao início (o carrossel lembra o último jogo)")
        page.evaluate("location.hash = '#/piramide'"); page.wait_for_timeout(300)
        page.click('#carta-opcoes label:has-text("Soma")'); page.wait_for_timeout(150)
        page.click('#carta-opcoes .choice--seg label:has-text("4")'); page.wait_for_timeout(100)
        page.click('#carta-opcoes label:has-text("Médio")'); page.wait_for_timeout(100)
        check(page.text_content('#carta-jogar').strip() == 'Continuar partida', f"{t} carta mostra Continuar partida")
        page.click('#carta-jogar'); page.wait_for_timeout(500)
        check(page.text_content('.screen:not([hidden]) .dock-badge') == '1', f"{t} partida salva retomada (dica mantida)")
        # ---------- Desafio do dia
        page.evaluate("location.hash = '#/'"); page.wait_for_timeout(300)
        d = page.evaluate("[document.querySelector('#desafio-dia').textContent, document.querySelector('#desafio-mes').textContent, document.querySelector('#desafio-botao').getAttribute('aria-label')]")
        check(d[0].isdigit() and len(d[1]) == 3 and d[2].startswith('Jogar o desafio do dia: '), f"{t} cartão do desafio do dia {d}")
        page.evaluate("JM.dailyLog.complete(JM.util.dateKey(), 61000, 1); JM.home.refresh()")
        check(page.text_content('#desafio-trava').strip().startswith('Feito por hoje!') and 'O próximo desafio chega amanhã.' in page.text_content('#desafio-trava')
              and page.locator('#desafio-botao').is_hidden() and page.is_visible('#desafio-feito'), f"{t} desafio feito: 'Feito por hoje!'")
        c = page.evaluate(CONTRAST); check(not c, f"{t} contraste do desafio feito {c[:4]}")
        # ---------- Páginas
        for route in ('progresso', 'progresso/estatisticas', 'professor'):
            page.evaluate(f"location.hash = '#/{route}'"); page.wait_for_timeout(300)
            c = page.evaluate(CONTRAST); check(not c, f"{t} contraste em #/{route} {c[:4]}")
        # ---------- Interruptores
        page.click('#marcador'); page.click('#btn-tema'); page.wait_for_timeout(150)
        other = 'dark' if scheme == 'light' else 'light'
        check(page.evaluate("document.documentElement.dataset.theme") == other and page.get_attribute('#btn-tema', 'aria-checked') == str(other == 'dark').lower(), f"{t} Tema escuro é um interruptor")
        page.click('#btn-tema'); page.keyboard.press('Escape')
        check(not [e for e in errors if 'favicon' not in e], f"{t} sem erros no console {errors[:3]}")
        ctx.close()

    # ---------- Rotas antigas de categoria
    ctx, page, errors = new_page(b, 360, 780, True); page.set_default_timeout(5000)
    for cat in ('operacoes', 'logica', 'estatistica', 'geometria', 'xyz'):
        page.goto(BASE + f"#/categoria/{cat}"); ready(page); page.wait_for_timeout(300)
        check(page.evaluate("document.body.dataset.screen") == 'home' and page.evaluate("location.hash") == '#/', f"#/categoria/{cat} volta para a tela inicial")
    check(not errors, f"rotas antigas sem erros {errors[:2]}")
    # ---------- Quebra-cabeça triangular: 5 operações, 16 encaixes, moldura na cor da operação
    for op, color in OPS.items():
        page.evaluate(f"location.hash = '#/quebra-cabeca-triangular/{op}'"); page.wait_for_timeout(450)
        b2 = page.locator("#pergunta-botoes button", has_text="Começar nova")
        if b2.count() and b2.is_visible(): b2.click(); page.wait_for_timeout(200)
        info = page.evaluate("""(() => { const s = document.querySelector('#qt-tabuleiro'); const f = s.querySelector('.board-frame');
          const nums = s.querySelectorAll('.border-number'); return { slots: s.querySelectorAll('.slot').length, nums: nums.length,
          frame: getComputedStyle(f).fill, stroke: getComputedStyle(f).stroke, thread: !!s.querySelector('.board-thread'),
          piece: [...document.querySelectorAll('#qt-bandeja .piece-shape')].every((p) => getComputedStyle(p).fill === 'rgb(255, 255, 255)') }; })()""")
        rgb = 'rgb(%d, %d, %d)' % tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))
        check(info['slots'] == 16 and info['nums'] == 12 and info['frame'] == rgb and info['stroke'] == rgb and info['thread'] and info['piece'],
              f"Triângulo {op}: 16 encaixes, 12 números, moldura {info['frame']}, peças brancas")
    # números todos à mesma distância dos encaixes (perpendicular da aresta)
    dist = page.evaluate("""(() => { const s = document.querySelector('#qt-tabuleiro'); const base = s.querySelector('.board-base').points;
      const P = [0, 1, 2].map((i) => [base.getItem(i).x, base.getItem(i).y]);
      const d = (p, a, b) => Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [...s.querySelectorAll('.border-number')].map((t) => { const m = t.transform.baseVal.consolidate().matrix; const p = [m.e, m.f];
        return Math.min(d(p, P[0], P[1]), d(p, P[1], P[2]), d(p, P[2], P[0])).toFixed(1); }); })()""")
    check(len(set(dist)) == 1, f"Triângulo: números à mesma distância dos encaixes {sorted(set(dist))}")
    # ---------- Dominó dos gráficos: 3 modos
    for mode, name in (('dados', 'Gráfico e Gráfico'), ('tabela', 'Gráfico e Tabela'), ('uso', 'Gráfico e Situação')):
        page.evaluate(f"location.hash = '#/domino-dos-graficos/{mode}/medio'"); page.wait_for_timeout(450)
        b2 = page.locator("#pergunta-botoes button", has_text="Começar nova")
        if b2.count() and b2.is_visible(): b2.click(); page.wait_for_timeout(200)
        info = page.evaluate("""(() => { const tr = document.querySelector('#gd-trilha'); const s = getComputedStyle(tr);
          return { tags: [...document.querySelectorAll('.screen:not([hidden]) .game-tag:not([hidden])')].map((e) => e.textContent).join(' · '),
            legend: !!document.querySelector('#gd-tema .gd-legend'), theme: document.querySelector('#gd-tema strong')?.textContent,
            dir: s.flexDirection, bg: s.backgroundColor, scroll: s.overflowY, next: tr.querySelectorAll('.dom-slot.is-next').length,
            top: tr.scrollTop }; })()""")
        ok = info['tags'] == f"{name} · Médio" and info['dir'] == 'column' and info['bg'] == 'rgb(234, 245, 236)' and info['scroll'] == 'auto' and info['next'] == 1 and info['top'] == 0
        ok = ok and (mode != 'uso' or (not info['legend'] and info['theme'] == 'Para que serve cada gráfico?'))
        check(ok, f"Dominó dos gráficos {mode}: {info}")
    # ---------- Larguras do celular: sem rolagem lateral
    ctx.close()
    for w, h in [(320, 640), (360, 780), (390, 844), (412, 915)]:
        ctx, page, errors = new_page(b, w, h, True); page.goto(BASE); ready(page)
        for route in ['', 'piramide', 'quebra-cabeca-triangular', 'domino-dos-graficos', 'progresso', 'progresso/estatisticas', 'professor',
                      'quebra-cabeca-triangular/misto', 'domino-dos-graficos/uso/medio', 'sudoku/9x9/medio']:
            page.evaluate(f"location.hash = '#/{route}'"); page.wait_for_timeout(250)
            b2 = page.locator("#pergunta-botoes button", has_text="Começar nova")
            if b2.count() and b2.is_visible(): b2.click(); page.wait_for_timeout(150)
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            check(over <= 1, f"{w}px #/{route}: sem rolagem lateral ({over})")
        ctx.close()

    # ---------- Celular deitado
    ctx, page, errors = new_page(b, 844, 390, True); page.goto(BASE); ready(page)
    for route in ['', 'piramide', 'quebra-cabeca-triangular/soma', 'domino-dos-graficos/dados/medio']:
        page.evaluate(f"location.hash = '#/{route}'"); page.wait_for_timeout(350)
        check(page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 1, f"deitado #/{route}: sem rolagem lateral")
        check(page.is_visible('#marcador'), f"deitado #/{route}: menu acessível")
    page.evaluate("location.hash = '#/'"); page.wait_for_timeout(300)
    n0 = int(page.text_content('#carrossel-n').split()[0])
    page.click('#carrossel-proximo'); page.wait_for_timeout(300)
    vis = page.evaluate("[...['#carrossel-palco', '#btn-jogar', '#desafio']].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; })")
    check(page.text_content('#carrossel-n') == f"{n0 % 9 + 1} de 9" and all(vis), f"deitado: carrossel utilizável e tudo à vista {vis}")
    ctx.close()

    # ---------- Computador (1280)
    ctx, page, errors = new_page(b, 1280, 800); page.goto(BASE); ready(page)
    r = page.evaluate("(() => { const r = document.querySelector('.screen-home').getBoundingClientRect(); return [r.left, r.width]; })()")
    check(r[1] <= 561 and abs(r[0] - (1280 - r[1]) / 2) < 2, f"computador: início centralizado com até 560 px {r}")
    page.evaluate("location.hash = '#/sudoku'"); page.wait_for_timeout(300)
    r = page.evaluate("(() => { const r = document.querySelector('.screen-menu').getBoundingClientRect(); return [r.left, r.width]; })()")
    check(r[1] <= 561 and abs(r[0] - (1280 - r[1]) / 2) < 2, f"computador: carta centralizada {r}")
    page.evaluate("location.hash = '#/sudoku/6x6/facil'"); page.wait_for_timeout(500)
    check(page.evaluate("document.documentElement.dataset.layout") == 'wide' and page.is_visible('.screen:not([hidden]) .game-dock'), "computador: jogo no layout wide com o dock")
    check(not errors, f"computador sem erros {errors[:3]}")
    ctx.close()

    # ---------- Offline com a fonte nova
    ctx, page, errors = new_page(b, 390, 844, True, sw="allow"); page.goto(BASE); ready(page)
    page.evaluate("navigator.serviceWorker.ready"); page.wait_for_timeout(2500)
    cached = page.evaluate("""(async () => { const keys = await caches.keys(); const mine = keys.filter((k) => k.startsWith('jogos-matematicos-'));
      for (const k of mine) { const c = await caches.open(k); const need = ['./assets/fonts/inter-900.woff2', './assets/fonts/inter-500.woff2', './js/core/icons.js', './js/core/home.js'];
        if ((await Promise.all(need.map((u) => c.match(u)))).every(Boolean) && !(await c.match('./js/core/categories.js'))) return k; } return null; })()""")
    check(bool(cached) and cached.endswith(CACHE_VERSION), f"offline: fonte Inter woff2 e ícones no cache ({cached})")
    page.evaluate("location.hash = '#/piramide/soma-4/medio'"); page.wait_for_timeout(500)
    page.click('.screen:not([hidden]) [data-hint]'); page.wait_for_timeout(300)
    page.reload(); ready(page)
    ctx.set_offline(True)
    page.goto(BASE); ready(page); page.wait_for_timeout(400)
    fonts = page.evaluate("Promise.all(['900 33px Inter', '500 15px Inter'].map((f) => document.fonts.load(f))).then(() => [document.fonts.check('900 33px Inter'), document.fonts.check('500 15px Inter')])")
    check(page.locator('#carrossel .carousel-tile').count() == 9 and all(fonts), f"offline: abre com o carrossel e a Inter ({fonts})")
    page.evaluate("location.hash = '#/piramide'"); page.wait_for_timeout(300)
    check(page.text_content('#carta-jogar').strip() == 'Continuar partida', f"offline: partida salva continua ({page.text_content('#carta-jogar').strip()})")
    check(page.text_content('#carrossel-titulo') == 'Pirâmide de números', "a tela inicial volta no último jogo")
    ctx.set_offline(False)
    ctx.close()
    b.close()

print("FALHAS:", "; ".join(fails) if fails else "nenhuma")
