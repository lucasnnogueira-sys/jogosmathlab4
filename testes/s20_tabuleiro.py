"""Design "tabuleiro": as seis telas, regra dos dois menus, nomes completos, Geometria inativa, relógio,
contraste, rolagem lateral, celular deitado, computador, tema escuro, offline com a fonte nova e partida salva."""
import sys, re
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready, CACHE_VERSION
fails = []
def check(ok, msg):
    print(("OK   " if ok else "FALHA ") + msg, flush=True)
    if not ok: fails.append(msg)

NAMES = {'operacoes': ['Quebra-cabeça triangular', 'Pirâmide de números', 'Dominó de frações', 'Trilha da tabuada'],
         'logica': ['Quadrado mágico', 'Sudoku', 'Kakuro'],
         'estatistica': ['Dominó dos gráficos', 'Pilhas em equilíbrio']}
IN_GAME = ['Dica', 'Recomeçar', 'Pausar', 'Som', 'Tema', 'Ajuda', 'Voltar à categoria']
OUTSIDE = ['Estatísticas', 'Meu progresso', 'Modo professor', 'Tenho um código', 'Som', 'Tema', 'Ajuda']
FORBIDDEN_IN_GAME = ['Estatísticas', 'Meu progresso', 'Modo professor', 'Tenho um código']
FORBIDDEN_OUT = ['Dica', 'Recomeçar', 'Pausar', 'Voltar à categoria']

def menu_items(page):
    page.click('.screen:not([hidden]) [data-open-menu], body:not([data-screen^="jogo-"]) .topbar [data-open-menu]')
    page.wait_for_timeout(250)
    items = page.evaluate("""[...document.querySelectorAll('#menu-gaveta .menu-item')]
      .filter((el) => el.getBoundingClientRect().height > 0).map((el) => el.querySelector('.mi-text').textContent.trim())""")
    page.keyboard.press('Escape'); page.wait_for_timeout(150)
    return items

CONTRAST = """() => {
  const lum = (c) => { const m = c.match(/[\\d.]+/g).slice(0, 3).map(Number).map((v) => v / 255)
    .map((v) => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * m[0] + .7152 * m[1] + .0722 * m[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const alpha = (c) => { const m = c.match(/rgba\\([^)]*,\\s*([\\d.]+)\\)/); return m ? Number(m[1]) : 1; };
  const bg = (el) => { while (el) { const c = getComputedStyle(el).backgroundColor; if (c && c !== 'transparent' && alpha(c) >= .5) return c; el = el.parentElement; } return 'rgb(255,255,255)'; };
  const out = [];
  document.querySelectorAll('.tile-name, .tile-meta, .carta-title, .chip-face, .choice-legend, .tag, .carta-lead, .page-sub, .daily-desc, .mi-text, .mi-value, .drawer-label, .btn-play, .crumb, .game-tags, .dock-btn').forEach((el) => {
    const r = el.getBoundingClientRect(); if (!r.width || el.closest('[hidden]')) return;
    const s = getComputedStyle(el); const size = parseFloat(s.fontSize); const bold = Number(s.fontWeight) >= 700 || s.fontFamily.includes('Archivo');
    const need = (size >= 24 || (bold && size >= 18.66)) ? 3 : 4.5;
    const v = ratio(s.color, bg(el));
    if (v < need) out.push(`${el.className} "${el.textContent.trim().slice(0, 18)}" ${v.toFixed(2)}<${need}`);
  });
  return out;
}"""

with sync_playwright() as p:
    b = launch(p)
    for scheme in ('light', 'dark'):
        ctx, page, errors = new_page(b, 390, 844, True, scheme=scheme); page.set_default_timeout(5000)
        page.goto(BASE); ready(page); page.wait_for_timeout(300)
        t = f"[{scheme}]"
        # 1. Início
        check(page.locator('#titulo-inicio').inner_text().replace('\n', ' ').upper() == 'JOGOS DE MATEMÁTICA', f"{t} título grande na tela inicial")
        check(page.locator('.topbar .brand, .topbar svg.brand-mark').count() == 0 and 'Jogos de matemática' not in page.locator('.topbar').inner_text(), f"{t} barra do topo sem ícone nem nome do site")
        clock = page.locator('#relogio').inner_text()
        check(re.fullmatch(r'(Dom|Seg|Ter|Qua|Qui|Sex|Sáb), \d{1,2} [a-zç]{3} · \d{2}:\d{2}', clock) is not None, f"{t} pílula com dia e hora ({clock})")
        cats = page.locator('#inicio-tabuleiro .tile-name').all_inner_texts()
        check(cats == ['Operações e frações', 'Lógica e padrões', 'Estatística', 'Geometria'], f"{t} categorias no tabuleiro {cats}")
        check(page.locator('#inicio-tabuleiro a.tile').count() == 3 and page.locator('#inicio-tabuleiro p.tile--empty').count() == 1, f"{t} Geometria não é clicável")
        check('ainda não tem jogos' in page.locator('#inicio-tabuleiro p.tile--empty').inner_text() or page.evaluate("document.querySelector('#inicio-tabuleiro p.tile--empty').textContent.includes('ainda não tem jogos')"), f"{t} Geometria anunciada como indisponível")
        check(page.locator('#inicio-tabuleiro .tile-art').count() == 0, f"{t} categorias só com o nome, sem ícone")
        geo = page.evaluate("""(() => { const t = document.querySelector('#inicio-tabuleiro .board-tray').getBoundingClientRect();
           return [...document.querySelectorAll('#inicio-tabuleiro .tile')].map((e) => e.getBoundingClientRect()).map((r) => [Math.round(r.left - t.left), Math.round(t.right - r.right)]); })()""")
        check(all(l >= 10 and r >= 10 for l, r in geo) and abs(geo[0][0] - geo[1][1]) <= 2, f"{t} casas centralizadas na bandeja {geo}")
        check(page.is_visible('#desafio-botao') or page.is_visible('#desafio-trava'), f"{t} cartão do desafio do dia")
        check(page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 1, f"{t} início sem rolagem para o lado")
        c = page.evaluate(CONTRAST); check(not c, f"{t} contraste no início {c[:4]}")
        items = menu_items(page)
        check(all(x in items for x in OUTSIDE) and not any(x in items for x in FORBIDDEN_OUT), f"{t} menu fora do jogo {items}")
        # 2. Categorias
        for cid, names in NAMES.items():
            page.click(f'#inicio-tabuleiro a[href="#/categoria/{cid}"]'); page.wait_for_timeout(300)
            got = page.locator('#cat-tabuleiro .tile-name').all_inner_texts()
            check(got == names, f"{t} {cid}: nomes completos {got}")
            check(page.locator('#cat-tabuleiro .tile-art').count() == len(names), f"{t} {cid}: desenho em cada casa")
            check(page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 1, f"{t} {cid}: sem rolagem lateral")
            c = page.evaluate(CONTRAST); check(not c, f"{t} {cid}: contraste {c[:4]}")
            page.click('.screen-cat .crumb'); page.wait_for_timeout(250)
        # 3. Carta
        page.evaluate("location.hash = '#/piramide'"); page.wait_for_timeout(350)
        check(page.locator('#menu-titulo').inner_text() == 'Pirâmide de números', f"{t} carta com o nome completo")
        legends = page.locator('#carta-opcoes legend').all_inner_texts()
        check([l.upper() for l in legends] == ['OPERAÇÃO', 'QUANTIDADE DE ANDARES', 'NÍVEL'], f"{t} escolhas da Pirâmide {legends}")
        page.click('#carta-opcoes label:has-text("Multiplicação")'); page.wait_for_timeout(150)
        page.click('#carta-opcoes label:has-text("6 andares")'); page.wait_for_timeout(100)
        page.click('#carta-opcoes label:has-text("Difícil")'); page.wait_for_timeout(100)
        check(page.get_attribute('#carta-jogar', 'href') == '#/piramide/multiplicacao-6/dificil', f"{t} Jogar segue a escolha ({page.get_attribute('#carta-jogar', 'href')})")
        check(page.locator('#carta-bncc .tag').count() >= 1, f"{t} códigos da BNCC na carta")
        check(page.locator('#menu-voltar').get_attribute('href') == '#/categoria/operacoes', f"{t} voltar leva à categoria do jogo")
        c = page.evaluate(CONTRAST); check(not c, f"{t} contraste na carta {c[:4]}")
        items = menu_items(page)
        check(not any(x in items for x in FORBIDDEN_OUT), f"{t} menu na carta sem itens de partida {items}")
        page.click('#carta-jogar'); page.wait_for_timeout(600)
        # 4. Jogo
        check(page.evaluate("document.body.dataset.screen") == 'jogo-pyr', f"{t} Jogar abre a partida")
        check(page.locator('.screen:not([hidden]) .game-name').inner_text().upper() == 'PIRÂMIDE DE NÚMEROS', f"{t} nome completo na barra do jogo")
        check(page.is_hidden('.topbar'), f"{t} barra do topo some dentro do jogo")
        check(page.is_visible('.screen:not([hidden]) .game-dock') and page.is_visible('.screen:not([hidden]) .bar-clock'), f"{t} barra de baixo e cronômetro")
        items = menu_items(page)
        check(all(x in items for x in IN_GAME) and not any(x in items for x in FORBIDDEN_IN_GAME), f"{t} menu dentro do jogo {items}")
        # Dica pelo menu conta na barra de baixo
        before = page.locator('.screen:not([hidden]) .dock-badge').inner_text()
        page.click('.screen:not([hidden]) [data-open-menu]'); page.click('#menu-gaveta [data-menu="dica"]'); page.wait_for_timeout(300)
        check(page.locator('.screen:not([hidden]) .dock-badge').inner_text() != before, f"{t} Dica do menu funciona")
        # Pausar pelo menu
        page.click('.screen:not([hidden]) [data-open-menu]'); page.click('#menu-gaveta [data-menu="pausar"]'); page.wait_for_timeout(300)
        check(page.evaluate("document.getElementById('pausa').open") and not page.evaluate("document.getElementById('menu-gaveta').open"), f"{t} Pausar pelo menu abre a pausa e fecha a gaveta")
        page.keyboard.press('Escape'); page.wait_for_timeout(150)
        # Gaveta: Esc fecha e o foco fica preso
        page.click('.screen:not([hidden]) [data-open-menu]'); page.wait_for_timeout(200)
        for _ in range(14): page.keyboard.press('Tab')
        check(page.evaluate("document.getElementById('menu-gaveta').contains(document.activeElement)"), f"{t} foco fica dentro da gaveta")
        page.keyboard.press('Escape'); page.wait_for_timeout(200)
        check(not page.evaluate("document.getElementById('menu-gaveta').open"), f"{t} Esc fecha a gaveta")
        # Voltar à categoria
        page.click('.screen:not([hidden]) [data-open-menu]'); page.click('#menu-gaveta [data-menu="voltar"]'); page.wait_for_timeout(400)
        check(page.evaluate("location.hash") == '#/categoria/operacoes', f"{t} Voltar à categoria")
        # Partida salva continua
        page.evaluate("location.hash = '#/piramide'"); page.wait_for_timeout(300)
        check(page.locator('#carta-jogar').inner_text().strip().upper() == 'CONTINUAR PARTIDA', f"{t} carta mostra Continuar partida")
        page.click('#carta-jogar'); page.wait_for_timeout(500)
        check(page.locator('.screen:not([hidden]) .dock-badge').inner_text() != '0', f"{t} partida salva retomada (dicas mantidas)")
        # Trilha: sem Dica no menu
        page.evaluate("location.hash = '#/tabuada/facil'"); page.wait_for_timeout(500)
        b2 = page.locator("#pergunta-botoes button", has_text="Começar nova")
        if b2.count() and b2.is_visible(): b2.click()
        items = menu_items(page)
        check('Dica' not in items and 'Recomeçar' in items, f"{t} Trilha: menu sem Dica {items}")
        # Código do professor pelo menu
        page.evaluate("location.hash = '#/'"); page.wait_for_timeout(300)
        page.click('.topbar [data-open-menu]'); page.click('#menu-gaveta [data-menu="codigo"]'); page.wait_for_timeout(200)
        check(page.evaluate("document.getElementById('codigo-dialog').open && document.activeElement.id === 'codigo-desafio'"), f"{t} Tenho um código abre a janela com o campo em foco")
        page.keyboard.press('Escape')
        # Estatísticas leva aos recordes
        page.click('.topbar [data-open-menu]'); page.click('#menu-gaveta a:has-text("Estatísticas")'); page.wait_for_timeout(400)
        check(page.evaluate("location.hash") == '#/progresso/estatisticas' and page.evaluate("document.activeElement.id") == 'progresso-jogos-titulo', f"{t} Estatísticas abre os recordes")
        # Tema pelo menu
        page.evaluate("location.hash = '#/'"); page.wait_for_timeout(250)
        page.click('.topbar [data-open-menu]'); page.click('#btn-tema'); page.wait_for_timeout(150)
        other = 'dark' if scheme == 'light' else 'light'
        check(page.evaluate("document.documentElement.dataset.theme") == other and page.locator('#tema-valor').inner_text() == ('Escuro' if other == 'dark' else 'Claro'), f"{t} Tema troca pelo menu")
        page.click('#btn-tema'); page.click('#btn-som'); page.wait_for_timeout(100)
        check(page.get_attribute('#btn-som', 'aria-checked') == 'false' and page.evaluate("localStorage.getItem('jm:som')") == 'false', f"{t} Som desliga pelo menu (interruptor)")
        page.click('#btn-som'); page.keyboard.press('Escape')
        check(not [e for e in errors if 'favicon' not in e], f"{t} sem erros no console {errors[:3]}")
        ctx.close()

    # Larguras do celular
    for w, h in [(320, 640), (360, 740), (412, 915)]:
        ctx, page, errors = new_page(b, w, h, True); page.goto(BASE); ready(page)
        for route in ['', 'categoria/operacoes', 'categoria/logica', 'piramide', 'quebra-cabeca-triangular', 'domino-dos-graficos']:
            page.evaluate(f"location.hash = '#/{route}'"); page.wait_for_timeout(250)
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            check(over <= 1, f"{w}px #/{route}: sem rolagem lateral ({over})")
        ctx.close()

    # Celular deitado
    ctx, page, errors = new_page(b, 844, 390, True); page.goto(BASE); ready(page)
    for route in ['', 'categoria/operacoes', 'piramide']:
        page.evaluate(f"location.hash = '#/{route}'"); page.wait_for_timeout(300)
        check(page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 1, f"deitado #/{route}: sem rolagem lateral")
        check(page.is_visible('.topbar [data-open-menu]'), f"deitado #/{route}: menu acessível")
    page.evaluate("location.hash = '#/piramide/soma-4/facil'"); page.wait_for_timeout(500)
    dock = page.evaluate("(() => { const r = document.querySelector('.screen:not([hidden]) .game-dock').getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom]; })()")
    check(dock[0] > 844 - 130 and dock[1] <= 844, f"deitado: barra vira coluna à direita {dock}")
    check(page.is_visible('.screen:not([hidden]) [data-open-menu]'), "deitado: menu no jogo")
    ctx.close()

    # Computador
    ctx, page, errors = new_page(b, 1280, 800); page.goto(BASE); ready(page)
    w = page.evaluate("document.querySelector('#inicio-tabuleiro .board-frame').getBoundingClientRect().width")
    check(w <= 561, f"computador: tabuleiro com largura máxima ({w})")
    left = page.evaluate("document.querySelector('#inicio-tabuleiro .board-frame').getBoundingClientRect().left")
    check(abs(left - (1280 - w) / 2) < 30, f"computador: tabuleiro centralizado ({left})")
    page.evaluate("location.hash = '#/sudoku/6x6/facil'"); page.wait_for_timeout(500)
    check(page.evaluate("document.documentElement.dataset.layout") == 'wide' and page.is_visible('.screen:not([hidden]) .game-dock'), "computador: jogo com layout wide e barra de baixo")
    check(not errors, f"computador sem erros {errors[:3]}")
    ctx.close()

    # Offline com a fonte nova
    ctx, page, errors = new_page(b, 390, 844, True, sw="allow"); page.goto(BASE); ready(page)
    page.wait_for_function("navigator.serviceWorker.controller !== null || navigator.serviceWorker.ready.then(() => true)")
    page.wait_for_timeout(2500)
    cached = page.evaluate("""(async () => { const keys = await caches.keys(); const mine = keys.filter((k) => k.startsWith('jogos-matematicos-'));
      for (const k of mine) { const c = await caches.open(k); if (await c.match('./assets/fonts/archivo-black-400.woff') && await c.match('./js/core/drawer.js') && await c.match('./js/core/categories.js')) return k; } return null; })()""")
    check(bool(cached) and cached.endswith(CACHE_VERSION), f"offline: fonte e scripts novos no cache ({cached})")
    page.reload(); ready(page)
    ctx.set_offline(True)
    page.reload(); ready(page); page.wait_for_timeout(400)
    fam = page.evaluate("document.fonts.check('400 20px \"Archivo Black\"')")
    check(page.locator('#inicio-tabuleiro .tile').count() == 4 and fam, f"offline: abre com o tabuleiro e a fonte ({fam})")
    ctx.close()
    b.close()

print("FALHAS:", "; ".join(fails) if fails else "nenhuma")
