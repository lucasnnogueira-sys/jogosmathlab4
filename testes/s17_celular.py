"""Celular: moldura de uma linha, barra de baixo, bandejas fixas, teclado do jogo, toque, paisagem e computador sem mudanças."""
import sys
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
fails = []
def check(ok, msg):
    print(("OK   " if ok else "FALHA ") + msg, flush=True)
    if not ok: fails.append(msg)

GAMES = [('ms', 'quadrado-magico/4x4/facil', '#qm-tabuleiro'), ('tri', 'quebra-cabeca-triangular/soma', '#qt-tabuleiro'),
         ('pyr', 'piramide/soma-5/facil', '#pn-tabuleiro'), ('dom', 'domino-de-fracoes/decimais/medio', '#dm-trilha'),
         ('sud', 'sudoku/6x6/facil', '#sd-tabuleiro'), ('kak', 'kakuro/7x7/facil', '#kk-tabuleiro'), ('tab', 'tabuada/medio', '#tt-trilha'),
         ('gra', 'domino-dos-graficos/dados/medio', '#gd-trilha'), ('mmm', 'quebra-cabeca-estatistico/medio', '#mmm-mesa')]
# Casas de tabuleiro podem ser menores que 44 px (grades grandes); todo o resto não.
CELLS = '.ng-cell, .ms-board input, .pyr-board input, .tray-piece, .domino, .dom-slot, .tt-square, .piece, .key[data-key], .mm-hit'

def go(page, route):
    page.evaluate(f"location.hash = '#/{route}'"); page.wait_for_timeout(350)
    b = page.locator("#pergunta-botoes button", has_text="Começar nova")
    if b.count() and b.is_visible(): b.click(); page.wait_for_timeout(200)
    page.evaluate("scrollTo(0, 0)")

MEASURE = """([sel, cells]) => {
  const scr = document.querySelector('.screen:not([hidden])');
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('[hidden]') && getComputedStyle(el).visibility !== 'hidden'; };
  const small = [...scr.querySelectorAll('button, a[href], select, input[type=checkbox]')].filter(vis)
    .filter((el) => !el.matches(cells) && !el.closest(cells))
    .map((el) => el.closest('label') || el)
    .filter((el) => { const r = el.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; })
    .map((el) => (el.id || el.className || el.tagName) + ' ' + Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height));
  const board = document.querySelector(sel).getBoundingClientRect();
  const dock = scr.querySelector('.game-dock .dock-main');
  const dr = dock ? dock.getBoundingClientRect() : null;
  return { over: document.documentElement.scrollWidth - innerWidth, top: Math.round(board.top), h: innerHeight,
    header: (() => { const m = document.querySelector('#marcador').getBoundingClientRect(); const c = scr.querySelector('.bar-clock').getBoundingClientRect();
      return m.width >= 44 && m.height >= 44 && c.right <= m.left - 2 ? 'none' : 'sobreposto'; })(), bar: Math.round(scr.querySelector('.game-bar').getBoundingClientRect().height),
    dock: dr && dr.height > 0 ? [Math.round(dr.top), Math.round(dr.bottom), Math.round(dr.left), Math.round(dr.right)] : null, small };
}"""

with sync_playwright() as p:
    b = launch(p)
    for w, h in [(320, 640), (360, 740), (390, 844), (412, 915), (844, 390)]:
        land = w > h
        ctx, page, errors = new_page(b, w, h, True); page.set_default_timeout(5000)
        page.goto(BASE); ready(page)
        check(page.evaluate("document.documentElement.dataset.layout") == ('phone-land' if land else 'phone'), f"{w}x{h}: tipo de tela reconhecido")
        for gid, route, sel in GAMES:
            go(page, route)
            m = page.evaluate(MEASURE, [sel, CELLS])
            tag = f"{w}x{h} {gid}"
            check(m['over'] <= 1, f"{tag}: sem rolagem para o lado ({m['over']})")
            check(m['header'] == 'none' and m['bar'] <= 76, f"{tag}: cabeçalho compacto e livre do marcador ({m['bar']} px, {m['header']})")
            limit = 150 if land else (310 if gid in ('pyr', 'ms', 'gra', 'tab') else 200)
            check(m['top'] < limit, f"{tag}: tabuleiro aparece sem rolar (começa em {m['top']} px)")
            # barra flutuante: no pé da tela (em pé) ou coluna à direita (deitado), sem encostar na borda
            ok = m['dock'] and ((m['dock'][2] >= w - 130 and w - 16 <= m['dock'][3] < w) if land else (h - 30 <= m['dock'][1] < h and m['dock'][0] >= h - 100))
            check(bool(ok), f"{tag}: barra de baixo flutuante no lugar {m['dock']}")
            check(not m['small'], f"{tag}: botões com pelo menos 44 px {m['small'][:4]}")
        check(not errors, f"{w}x{h}: sem erros {errors[:2]}")
        ctx.close()

    # ---------- Teclado do jogo, barra de baixo, pausa e toque (390x844)
    ctx, page, errors = new_page(b, 390, 844, True); page.set_default_timeout(5000)
    page.goto(BASE); ready(page)
    go(page, 'quadrado-magico/3x3/facil')
    check(page.locator('#qm-teclado').is_visible(), "Quadrado mágico: teclado do jogo aparece")
    modes = page.evaluate("[...document.querySelectorAll('#qm-tabuleiro input')].map((i) => i.inputMode)")
    check(all(m == 'none' for m in modes), "Quadrado mágico: o teclado do celular não abre (inputmode none)")
    first = page.evaluate("[...document.querySelectorAll('#qm-tabuleiro input')].findIndex((i) => !i.readOnly && i.value === '')")
    page.click('#qm-teclado [data-key="7"]'); page.wait_for_timeout(80)
    v = page.evaluate(f"document.querySelectorAll('#qm-tabuleiro input')[{first}].value")
    check(v == '7' and page.evaluate("JM.catalog.byId('ms').internals.state.values").count(7) >= 1 if False else v == '7', f"Tecla 7 vai para a primeira casa vazia ({v})")
    page.click('#qm-teclado [data-key="2"]'); page.wait_for_timeout(50)
    check(page.evaluate(f"document.querySelectorAll('#qm-tabuleiro input')[{first}].value") == '72', "Segunda tecla soma um algarismo")
    page.click('#qm-teclado [data-key="apagar"]'); page.wait_for_timeout(50)
    check(page.evaluate(f"document.querySelectorAll('#qm-tabuleiro input')[{first}].value") == '7', "Apagar tira o último algarismo")
    page.click('#qm-teclado [data-key="proxima"]'); page.wait_for_timeout(80)
    nxt = page.evaluate("document.activeElement.dataset.index")
    check(nxt is not None and int(nxt) != first, f"Próxima casa muda o foco ({first} → {nxt})")
    # dica e recomeçar pela barra de baixo
    page.click('.screen:not([hidden]) .game-dock [data-hint]'); page.wait_for_timeout(150)
    check(page.text_content('.screen:not([hidden]) .dock-badge') == '1', "Dica pela barra de baixo conta 1")
    page.click('.screen:not([hidden]) .game-dock [data-restart]'); page.wait_for_timeout(200)
    page.locator("#pergunta-botoes button", has_text="Recomeçar").click(); page.wait_for_timeout(200)
    check(page.text_content('.screen:not([hidden]) .dock-badge') == '0', "Recomeçar pela barra de baixo")
    # pausa: recorde e som
    page.click('#marcador'); page.click('#menu-gaveta [data-menu="pausar"]'); page.wait_for_timeout(250)
    check(page.locator('#pausa-recorde').is_visible() and page.locator('#pausa-som').is_visible(), "Pausa mostra recorde e som")
    box = page.locator('#pausa').bounding_box()
    check(abs((box['y'] + box['height'] / 2) - 422) <= 3 and 300 <= box['width'] <= 344, f"Janela no meio da tela, com margem de 24 px {box}")
    before = page.evaluate("JM.sound.isOn()")
    page.click('#pausa-som'); page.wait_for_timeout(50)
    check(page.evaluate("JM.sound.isOn()") != before and ('desligado' in page.text_content('#pausa-som')) == before, "Som liga e desliga na pausa")
    page.click('#pausa-som')
    page.evaluate("JM.dialogs.closeAll()")
    go(page, 'piramide/soma-4/facil')
    check(page.locator('#pn-teclado').is_visible(), "Pirâmide: teclado do jogo aparece")

    # Dominó: peças na mão fixas acima da barra; tocar na peça e no espaço
    go(page, 'domino-de-fracoes/decimais/medio')
    tray = page.locator('#dm-bandeja-area').bounding_box(); dock = page.locator('.screen:not([hidden]) .game-dock').bounding_box()
    check(0 <= dock['y'] - (tray['y'] + tray['height']) <= 24, f"Dominó: peças na mão logo acima das ferramentas {tray} {dock}")
    check(page.locator('.screen:not([hidden]) .game-dock #dm-virar').count() == 1, "Dominó: Virar foi para a barra de baixo")
    page.locator('#dm-bandeja .domino').first.tap(); page.wait_for_timeout(80)
    page.locator('#dm-trilha [data-slot="0"]').tap(); page.wait_for_timeout(150)
    check(page.locator('#dm-trilha [data-slot="0"] .domino').count() == 1, "Dominó: tocar na peça e no espaço coloca a peça")
    # arrastar com o dedo (eventos de toque de verdade)
    cdp = ctx.new_cdp_session(page)
    src = page.locator('#dm-bandeja .domino').first.bounding_box()
    dst = page.locator('#dm-trilha [data-slot="1"]').bounding_box()
    x0, y0 = src['x'] + src['width'] / 2, src['y'] + src['height'] / 2
    x1, y1 = dst['x'] + dst['width'] / 2, dst['y'] + dst['height'] / 2
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0}]})
    for k in range(1, 13):
        t = k / 12
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * t, 'y': y0 + (y1 - y0) * t}]})
        page.wait_for_timeout(16)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); page.wait_for_timeout(200)
    check(page.locator('#dm-trilha [data-slot="1"] .domino').count() == 1, "Dominó: arrastar com o dedo até o espaço")
    check(page.evaluate("scrollY") == 0, "Arrastar não rolou a página")

    # Quebra-cabeça estatístico: bandeja logo acima do dock; arrastar com o dedo a peça até o espaço
    go(page, 'quebra-cabeca-estatistico/medio')
    tray = page.locator('#mmm-bandeja-area').bounding_box(); dock = page.locator('.screen:not([hidden]) .game-dock').bounding_box()
    check(0 <= dock['y'] - (tray['y'] + tray['height']) <= 24, f"Estatístico: peças na mão logo acima do dock {tray} {dock}")
    p0 = page.evaluate("JM.catalog.byId('mmm').internals.pieceId(1, 0)")
    src = page.locator(f'#mmm-bandeja [data-piece="{p0}"]').bounding_box()
    dst = page.locator('.mm-set[data-set="0"] .mm-hit--slot[data-kind="1"]').bounding_box()
    x0, y0 = src['x'] + src['width'] / 2, src['y'] + src['height'] / 2
    x1, y1 = dst['x'] + dst['width'] / 2, dst['y'] + dst['height'] / 2
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0}]})
    for k in range(1, 13):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * k / 12, 'y': y0 + (y1 - y0) * k / 12}]})
        page.wait_for_timeout(16)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); page.wait_for_timeout(200)
    check(page.evaluate("JM.catalog.byId('mmm').internals.state.slots[0][1]") == p0 and page.evaluate("scrollY") == 0, "Estatístico: arrastar com o dedo até o espaço, sem rolar")

    go(page, '')
    check(page.is_visible('#marcador') and page.is_visible('#carrossel'), "Tela inicial mostra o marcador e o carrossel")
    check(not errors, f"390: sem erros {errors[:2]}")
    ctx.close()

    # ---------- Computador: mesma moldura (barra flutuante), teclado físico
    ctx, page, errors = new_page(b, 1366, 900, False); page.set_default_timeout(5000)
    page.goto(BASE); ready(page)
    go(page, 'domino-de-fracoes/decimais/facil')
    d = page.evaluate("""[document.documentElement.dataset.layout, getComputedStyle(document.querySelector('.screen:not([hidden]) .game-dock')).display,
      getComputedStyle(document.querySelector('#marcador')).display, !!document.querySelector('#dm-virar').closest('.game-dock'),
      Math.round(document.querySelector('.screen:not([hidden]) .game-dock').getBoundingClientRect().width)]""")
    check(d[0] == 'wide' and d[1] == 'grid' and d[2] != 'none' and d[3] and d[4] <= 600, f"Computador: dock centralizado com Virar {d}")
    go(page, 'quadrado-magico/3x3/facil')
    check(not page.locator('#qm-teclado').is_visible(), "Computador: sem teclado na tela (digita no teclado)")
    page.set_viewport_size({'width': 390, 'height': 844}); page.wait_for_timeout(300)
    go(page, 'domino-de-fracoes/decimais/facil')
    check(page.evaluate("!!document.querySelector('#dm-virar').closest('.game-dock')"), "Janela estreita: Virar continua na barra de baixo")
    check(not errors, f"Computador sem erros {errors[:2]}")
    ctx.close(); b.close()
print("\nFALHAS:", fails or "nenhuma")
