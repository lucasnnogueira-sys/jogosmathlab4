"""Sessão comum: cabeçalho global, tema, som, pausa, ajuda, aba escondida, auto-save, continuar/nova, recomeçar."""
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
fails = []
def check(c, msg):
    print(("OK   " if c else "FALHA ") + msg)
    if not c: fails.append(msg)

def clock_ms(page):
    return page.evaluate("JM.session.current ? Math.round(JM.session.current.clock.ms) : -1")

with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b)
    ctx.add_init_script("navigator.vibrate = (p) => { (window.__vib = window.__vib || []).push(p); return true; };")
    page.goto(BASE + "index.html"); ready(page)

    # ---- menu das três listras em todas as telas (som e tema estão nele)
    for route in ["#/", "#/sudoku", "#/sudoku/4x4/facil", "#/professor", "#/progresso"]:
        page.evaluate(f"location.hash = {route!r}"); page.wait_for_timeout(150)
        vis = page.evaluate("[...document.querySelectorAll('[data-open-menu]')].some(e => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.top < 90; })")
        check(vis, f"Botão do menu visível no topo em {route}")
    check(page.locator(".theme-toggle, .sound-toggle").count() == 0, "Sem botões de tema/som repetidos por tela")
    def menu(): page.click('.topbar [data-open-menu]'); page.wait_for_timeout(150)
    page.evaluate("location.hash = '#/'"); page.wait_for_timeout(150)
    # tema
    menu(); page.click("#btn-tema")
    check(page.evaluate("document.documentElement.dataset.theme") == "dark", "Tema escuro pelo menu")
    page.reload(); ready(page)
    check(page.evaluate("document.documentElement.dataset.theme") == "dark", "Tema escuro continua após recarregar")
    menu(); page.click("#btn-tema")
    # som
    page.click("#btn-som")
    check(page.evaluate("localStorage.getItem('jm:som')") == "false" and page.get_attribute('#btn-som', 'aria-checked') == 'false', "Mudo pelo menu (guardado)")
    page.click("#btn-som")
    check(page.evaluate("localStorage.getItem('jm:som')") == "true", "Som ativado de novo")
    page.keyboard.press("Escape")

    # ---- pausa e ajuda seguram o cronômetro
    page.goto(BASE + "index.html#/quadrado-magico/3x3/facil"); ready(page); page.wait_for_timeout(300)
    a = clock_ms(page); page.wait_for_timeout(1100); b1 = clock_ms(page)
    check(b1 - a > 900, f"Cronômetro corre ({a} → {b1})")
    page.click('.screen:not([hidden]) [data-open-menu]'); page.click('#menu-gaveta [data-menu="pausar"]')
    check(page.is_visible("#pausa"), "Botão de pausa abre a janela 'Jogo pausado'")
    a = clock_ms(page); page.wait_for_timeout(1100); b1 = clock_ms(page)
    check(abs(b1 - a) < 30, f"Pausado: o cronômetro para ({a} → {b1})")
    page.click("#pausa [data-close]"); page.wait_for_timeout(100)
    a = clock_ms(page); page.wait_for_timeout(800); b1 = clock_ms(page)
    check(b1 - a > 600, "Ao continuar, o cronômetro volta a correr")
    page.click('.screen:not([hidden]) [data-open-menu]'); page.click('#menu-gaveta [data-menu="ajuda"]')
    a = clock_ms(page); page.wait_for_timeout(900); b1 = clock_ms(page)
    check(abs(b1 - a) < 30, "Janela de ajuda também pausa o cronômetro")
    page.keyboard.press("Escape"); page.wait_for_timeout(100)
    # aba escondida
    page.evaluate("Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))")
    a = clock_ms(page); page.wait_for_timeout(800); b1 = clock_ms(page)
    check(abs(b1 - a) < 30, "Aba escondida pausa o cronômetro")
    page.evaluate("Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))")
    a = clock_ms(page); page.wait_for_timeout(600); b1 = clock_ms(page)
    check(b1 - a > 400, "Aba de volta: cronômetro continua")

    # ---- auto-save a cada jogada e pergunta ao voltar
    st = page.evaluate("JM.catalog.byId('ms').internals.state")
    i = next(k for k, f in enumerate(st["fixed"]) if not f)
    page.fill(f'#qm-tabuleiro input[data-index="{i}"]', str(st["solution"][i]))
    page.wait_for_timeout(400)
    saved = page.evaluate("JSON.parse(localStorage.getItem('jm:partida:ms:3x3:facil'))")
    check(saved and saved["v"] == 4 and saved["state"]["values"][i] == st["solution"][i], "Auto-save guardou a jogada")
    seed1 = saved["config"]["seed"]
    page.click(".screen:not([hidden]) [data-hint]"); page.wait_for_timeout(400)
    page.reload(); ready(page); page.wait_for_timeout(300)
    check(page.is_visible("#pergunta") and "Partida em andamento" in page.text_content("#pergunta-titulo"), "Ao voltar, pergunta: continuar ou começar nova")
    a = clock_ms(page); page.wait_for_timeout(700); b1 = clock_ms(page)
    check(abs(b1 - a) < 30, "Cronômetro espera a resposta da pergunta")
    page.click('#pergunta-botoes [data-value="continuar"]'); page.wait_for_timeout(200)
    st2 = page.evaluate("JM.catalog.byId('ms').internals.state")
    check(st2["values"][i] == st["solution"][i] and page.input_value(f'#qm-tabuleiro input[data-index="{i}"]') == str(st["solution"][i]), "Continuar: volta exatamente de onde parou")
    check(page.text_content(".screen:not([hidden]) [data-hints]") == "1", "Continuar: contador de dicas restaurado")
    check(page.evaluate("JM.session.current.config.seed") == seed1, "Continuar: mesma semente")
    page.reload(); ready(page); page.wait_for_timeout(300)
    page.click('#pergunta-botoes [data-value="nova"]'); page.wait_for_timeout(200)
    check(page.evaluate("JM.session.current.config.seed") != seed1 and page.text_content(".screen:not([hidden]) [data-hints]") == "0", "Começar nova: outra semente e dicas zeradas")
    check(page.evaluate("localStorage.getItem('jm:partida:ms:3x3:facil')") is None, "Começar nova apaga o salvamento antigo")

    # ---- recomeçar: mesma semente, pede confirmação se já jogou
    st = page.evaluate("JM.catalog.byId('ms').internals.state")
    i = next(k for k, f in enumerate(st["fixed"]) if not f)
    page.fill(f'#qm-tabuleiro input[data-index="{i}"]', "1")
    seed = page.evaluate("JM.session.current.config.seed")
    sol = st["solution"]
    page.click(".screen:not([hidden]) [data-restart]"); page.wait_for_timeout(150)
    check(page.is_visible("#pergunta") and "Recomeçar" in page.text_content("#pergunta-titulo"), "Recomeçar pede confirmação")
    page.click('#pergunta-botoes [data-value="sim"]'); page.wait_for_timeout(200)
    st3 = page.evaluate("JM.catalog.byId('ms').internals.state")
    check(st3["solution"] == sol and page.evaluate("JM.session.current.config.seed") == seed and st3["values"][i] is None, "Recomeçar: mesma partida (mesma semente), do zero")
    check(clock_ms(page) < 1500, "Recomeçar zera o cronômetro")

    # ---- som/vibração ao preencher e errar
    page.evaluate("window.__vib = []")
    page.fill(f'#qm-tabuleiro input[data-index="{i}"]', str(sol[i]))
    errs = errors[:]
    check(not errs, f"Sem erros no console ({errs[:2]})")
    print("\nFALHAS:", fails or "nenhuma")
