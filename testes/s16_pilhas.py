"""Pilhas em equilíbrio: partidas completas em todos os modos e níveis, toque, arraste, teclado, dicas, salvar/retomar, professor, BNCC e layout."""
import sys, json
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
fails = []
def check(ok, msg):
    print(("OK   " if ok else "FALHA ") + msg)
    if not ok: fails.append(msg)

I = "JM.catalog.byId('pil').internals"
S = f"{I}.state"

def col(page, pos):
    page.click(f"#pe-quadro .pe-col[data-piece='{pos}']")
    page.wait_for_timeout(30)

def answer_right(page):
    ans = page.evaluate(f"{S}.puzzle.questions[{S}.phase].answer")
    page.click(f"#pe-opcoes [data-option='{ans}']"); page.wait_for_timeout(60)

def level_cols(page, restrict=False):
    for _ in range(60):
        mv = page.evaluate(f"""(() => {{ const g = {I}; const s = g.state; const v = s.cols.map((c) => c.pieces.reduce((a, p) => a + p.h, 0));
          if (!['mover', 'nivelar'].includes(s.phase)) return null;
          const allowed = s.phase === 'nivelar' ? s.chosen : null;
          const t = s.phase === 'nivelar' ? g.mean(s.chosen.map((i) => v[i])) : s.puzzle.target;
          return g.nextLevelMove(v, t, allowed); }})()""")
        if not mv: return
        if mv["amount"] < 1:
            page.click("#pe-partir"); page.wait_for_timeout(30)
        col(page, mv["from"]); col(page, mv["to"])

def sort_cols(page):
    for _ in range(20):
        ij = page.evaluate(f"""(() => {{ const s = {S}; if (s.phase !== 'ordenar') return null;
          const v = s.cols.map((c) => c.pieces.length); const goal = [...v].sort((a, b) => a - b);
          const i = v.findIndex((x, k) => x !== goal[k]);
          const c = v.map((_, j) => j).filter((j) => j > i && v[j] === goal[i]);
          return [i, c.find((k) => v[i] === goal[k]) ?? c[0]]; }})()""")
        if not ij: return
        col(page, ij[0]); col(page, ij[1])

def play(page, mode, lv):
    page.goto(BASE + "#/"); page.wait_for_timeout(150)
    page.goto(BASE + f"#/pilhas-em-equilibrio/{mode}/{lv}"); page.wait_for_timeout(350)
    phases = []
    for _ in range(12):
        ph = page.evaluate(f"{S}.phase")
        phases.append(ph)
        if ph == "fim": break
        if ph in ("prever", "media", "comparar", "mediana"): answer_right(page)
        elif ph in ("mover", "nivelar"): level_cols(page)
        elif ph == "ordenar": sort_cols(page)
        elif ph == "meio":
            mids = page.evaluate(f"(() => {{ const n = {S}.cols.length; return n % 2 ? [(n - 1) / 2] : [n / 2 - 1, n / 2]; }})()")
            for m in mids: col(page, m)
        elif ph == "agrupar":
            for _ in range(20):
                nxt = page.evaluate(f"(() => {{ const s = {S}; const i = s.puzzle.tokens.findIndex((_, k) => !s.placed.includes(k)); return i < 0 ? null : [i, s.puzzle.tokens[i].value - s.puzzle.lo]; }})()")
                if not nxt: break
                page.click(f"#pe-bandeja .pe-chip[data-piece='{nxt[0]}']"); page.wait_for_timeout(20)
                page.click(f"#pe-quadro .pe-slot[data-piece='{nxt[1]}']"); page.wait_for_timeout(20)
        elif ph == "moda":
            for m in page.evaluate(f"{S}.puzzle.modes.map((x) => x - {S}.puzzle.lo)"):
                page.click(f"#pe-quadro .pe-slot[data-piece='{m}']"); page.wait_for_timeout(20)
            page.click("#pe-confirmar"); page.wait_for_timeout(60)
        page.wait_for_timeout(60)
        print("   ", mode, lv, ph, flush=True)
    return phases

with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b)
    page.set_default_timeout(4000)
    page.goto(BASE); ready(page)

    same = page.evaluate(f"JSON.stringify({I}.createPuzzle('ordene', 'dificil', JM.rng.fromSeed('a'))) === JSON.stringify({I}.createPuzzle('ordene', 'dificil', JM.rng.fromSeed('a')))")
    check(same, "Mesma semente gera a mesma partida")

    expect = {
        ("nivele", "facil"): ["mover", "media"], ("nivele", "medio"): ["prever", "mover"], ("nivele", "dificil"): ["prever", "mover", "comparar"],
        ("ordene", "facil"): ["ordenar", "meio"], ("agrupe", "facil"): ["agrupar", "moda"], ("agrupe", "dificil"): ["agrupar", "moda", "mediana"],
    }
    for mode in ["nivele", "ordene", "agrupe"]:
        for lv in ["facil", "medio", "dificil"]:
            for rep in range(3 if (mode, lv) in [("nivele", "dificil"), ("ordene", "dificil"), ("ordene", "medio")] else 1):
                phases = play(page, mode, lv)
                try:
                    page.wait_for_selector("#vitoria", state="visible", timeout=3000); won = True
                except Exception:
                    won = False
                stars = page.text_content("#vitoria-extra") if won else ""
                tag = f"{mode}/{lv}#{rep}"
                check(won and phases[-1] == "fim", f"{tag}: vitória ({' → '.join(phases)})")
                if (mode, lv) in expect and rep == 0: check(phases[:-1] == expect[(mode, lv)], f"{tag}: etapas certas")
                if mode != "ordene": check(stars == "★★★", f"{tag}: 3 estrelas jogando no mínimo ({stars})")
                page.evaluate("JM.dialogs.closeAll()")
    check(page.evaluate("JM.records.get('pil:nivele:facil')") is not None, "Recorde guardado")

    # Meio bloco: Nivele difícil com média ,5 e Ordene difícil com mediana ,5
    for mode, key in [("nivele", "half"), ("ordene", "median")]:
        found = page.evaluate(f"""(() => {{ for (let s = 0; s < 200; s++) {{ const p = {I}.createPuzzle('{mode}', 'dificil', JM.rng.fromSeed(`m${{s}}`));
            if ('{key}' === 'half' ? p.half : p.median % 1) return true; }} return false; }})()""")
        check(found, f"{mode} difícil: existem partidas com meio bloco")

    # Erros: posição errada, moda errada, resposta errada → menos estrelas
    page.goto(BASE + "#/pilhas-em-equilibrio/agrupe/facil"); page.wait_for_timeout(300)
    wrong = page.evaluate(f"(() => {{ const s = {S}; const t = s.puzzle.tokens[0]; return t.value - s.puzzle.lo === 0 ? 1 : 0; }})()")
    page.click("#pe-bandeja .pe-chip[data-piece='0']"); page.click(f"#pe-quadro .pe-slot[data-piece='{wrong}']"); page.wait_for_timeout(100)
    check(page.evaluate(f"{S}.mistakes") == 1 and page.locator("#pe-status").get_attribute("data-tone") == "bad", "Bolinha no número errado: volta e conta erro")
    check(page.locator("#pe-bandeja .pe-chip").count() == page.evaluate(f"{S}.puzzle.tokens.length"), "Bolinha errada continua na mão")
    page.click(".screen:not([hidden]) [data-hint]"); page.wait_for_timeout(150)
    check(page.locator(".pe-chip.is-hint").count() == 1 and page.locator(".pe-slot.is-hint").count() == 1, "Dica: bolinha e número piscam")

    page.goto(BASE + "#/pilhas-em-equilibrio/nivele/medio"); page.wait_for_timeout(300)
    check(page.locator("#pe-pergunta").is_visible() and page.locator("#pe-opcoes button").count() == 4, "Médio: previsão com 4 opções antes de mexer")
    check(page.locator("#pe-quadro .pe-col").first.is_disabled(), "Colunas travadas durante a pergunta")
    wrong = page.evaluate(f"{S}.puzzle.questions.prever.options.find((o) => o.id !== {S}.puzzle.questions.prever.answer).id")
    page.click(f"#pe-opcoes [data-option='{wrong}']"); page.wait_for_timeout(100)
    check(page.locator(".pe-line--guess").count() == 1, "Previsão vira linha azul")
    # coluna cheia
    cap = page.evaluate(f"{S}.puzzle.cap")
    full = page.evaluate(f"{S}.cols.findIndex((c) => c.pieces.length === {cap})")
    other = 0 if full != 0 else 1
    col(page, other); col(page, full)
    check("Não cabe" in page.text_content("#pe-status"), "Coluna na altura máxima não recebe bloco")
    check(page.evaluate(f"{S}.moves") == 0 and page.evaluate(f"{S}.picked") is None, "Movimento recusado não conta")
    # teclado: Enter na coluna mais alta, seta, Enter
    mv = page.evaluate(f"(() => {{ const v = {S}.cols.map((c) => c.pieces.length); return {I}.nextLevelMove(v, {S}.puzzle.target); }})()")
    page.focus(f"#pe-quadro .pe-col[data-piece='{mv['from']}']"); page.keyboard.press("Enter"); page.wait_for_timeout(50)
    check(page.evaluate(f"{S}.picked") == mv["from"], "Teclado: Enter pega o bloco")
    steps = mv["to"] - mv["from"]
    for _ in range(abs(steps)): page.keyboard.press("ArrowRight" if steps > 0 else "ArrowLeft")
    page.keyboard.press("Enter"); page.wait_for_timeout(120)
    check(page.evaluate(f"{S}.moves") == 1, "Teclado: setas e Enter movem o bloco")
    # arrastar com o mouse
    mv = page.evaluate(f"(() => {{ const v = {S}.cols.map((c) => c.pieces.length); return {I}.nextLevelMove(v, {S}.puzzle.target); }})()")
    a = page.locator(f"#pe-quadro .pe-col[data-piece='{mv['from']}'] .pe-block >> nth=-1").bounding_box()
    t = page.locator(f"#pe-quadro .pe-col[data-piece='{mv['to']}']").bounding_box()
    page.mouse.move(a["x"] + a["width"] / 2, a["y"] + a["height"] / 2); page.mouse.down()
    page.mouse.move(a["x"] + 20, a["y"] - 20, steps=4)
    page.mouse.move(t["x"] + t["width"] / 2, t["y"] + t["height"] - 20, steps=8)
    check(page.locator(".pe-ghost").count() == 1, "Arrastar: bloco acompanha o mouse")
    page.mouse.up(); page.wait_for_timeout(150)
    check(page.evaluate(f"{S}.moves") == 2 and page.locator(".pe-ghost").count() == 0, "Arrastar: bloco solto na outra coluna")
    # dica no mover
    page.click(".screen:not([hidden]) [data-hint]"); page.wait_for_timeout(150)
    check(page.locator(".pe-col.is-hint").count() == 2, "Dica: duas colunas piscam")
    # salvar e retomar
    before = page.evaluate(f"JSON.stringify({S}.cols)")
    page.wait_for_timeout(400)
    page.reload(); ready(page); page.wait_for_timeout(500)
    page.locator("#pergunta-botoes button", has_text="Continuar").click(); page.wait_for_timeout(300)
    after = page.evaluate(f"JSON.stringify({S}.cols)")
    check(before == after and page.evaluate(f"{S}.phase") == "mover", "Partida retomada depois de recarregar")
    check(page.locator(".pe-line--guess").count() == 1, "Previsão reaparece ao retomar")
    # recomeçar
    page.click(".screen:not([hidden]) [data-restart]"); page.wait_for_timeout(200)
    page.locator("#pergunta-botoes button", has_text="Recomeçar").click(); page.wait_for_timeout(300)
    check(page.evaluate(f"{S}.phase") == "prever" and page.evaluate(f"{S}.moves") == 0, "Recomeçar volta ao início da mesma partida")

    # Ordene: meio errado conta erro; meio bloco aparece
    seed = page.evaluate(f"""(() => {{ for (let d = 1000; d < 1400; d++) {{ const p = {I}.createPuzzle('ordene', 'dificil', JM.rng.fromSeed(JM.catalog.seedKey(JM.catalog.byId('pil'), {{ seed: `PROF${{d}}`, mode: 'ordene', difficulty: 'dificil' }})));
      if (p.median % 1) return d; }} return null; }})()""")
    page.goto(BASE + f"#/desafio/PE-ORD-DIF-{seed}"); page.wait_for_timeout(500)
    if page.evaluate(f"{S} && {S}.puzzle.median % 1 !== 0"):
        sort_cols(page)
        check(page.evaluate(f"{S}.phase") == "meio", "Ordene: colunas em ordem levam à etapa do meio")
        col(page, 0)
        check(page.evaluate(f"{S}.mistakes") == 1, "Ordene: coluna errada no meio conta erro")
        n = page.evaluate(f"{S}.cols.length")
        col(page, n // 2 - 1); col(page, n // 2)
        check(page.evaluate(f"{S}.phase") == "nivelar" and page.locator("#pe-partir").is_visible(), "Ordene: mediana com ,5 mostra ½ Partir bloco")
        check(page.locator(".pe-col.is-off").count() == n - 2, "Ordene: só as duas do meio ficam ativas")
        level_cols(page)
        check(page.locator(".pe-block.is-half").count() >= 2, "Meio bloco desenhado")
        info = page.evaluate(f"[{S}.phase, document.querySelectorAll('#pe-quadro .pe-line--mean').length, {S}.cols.map((c) => c.pieces.reduce((a, p) => a + p.h, 0)).join(' ')]")
        check(info[0] == "comparar" and info[1] == 1, f"Linha da mediana e pergunta média × mediana {info}")
    else:
        check(False, f"link do professor com semente não abriu a partida ({seed})")

    # Menu, BNCC, professor, desafio do dia, carrossel
    page.goto(BASE + "#/pilhas-em-equilibrio"); page.wait_for_timeout(300)
    tiles = page.evaluate("[...document.querySelectorAll('#carta-opcoes input[name=carta-modo]')].map(i => i.nextElementSibling.querySelector('.chip-label').textContent)")
    check(tiles == ["Nivele a média", "Ordene a mediana", "Agrupe a moda"], f"Modos na carta {tiles}")
    codes = page.locator("#menu-bncc .bncc-code").all_text_contents()
    check(codes == ["EF07MA35", "EF08MA25"], f"BNCC do jogo {codes}")
    page.goto(BASE + "#/professor"); page.wait_for_timeout(300)
    page.select_option("#prof-jogo", "pil"); page.wait_for_timeout(100)
    page.select_option("#prof-modo", "agrupe"); page.select_option("#prof-nivel", "medio")
    page.click("#prof-form button[type=submit]"); page.wait_for_timeout(250)
    code = page.text_content("#prof-codigo")
    check(code.startswith("PE-AGR-MED-"), f"Código do professor ({code})")
    page.goto(BASE + f"#/desafio/{code}"); page.wait_for_timeout(400)
    check(page.evaluate("JM.session.current.config.mode") == "agrupe", "Código abre a partida certa")
    days = page.evaluate("[...Array(9)].map((_, k) => JM.challenges.daily(new Date(2026, 0, 1 + k)).game)")
    check("pil" in days and len(set(days)) == 9, f"Entra no rodízio do desafio do dia {days}")
    page.goto(BASE); ready(page)
    # Sem categorias: o jogo está no carrossel da tela inicial, com o nome completo
    page.evaluate("location.hash = '#/categoria/estatistica'"); page.wait_for_timeout(250)
    check(page.evaluate("document.body.dataset.screen") == "home" and page.evaluate("location.hash") in ("#/", ""), "Rota antiga de categoria volta para a tela inicial")
    for _ in range(9):
        if page.text_content("#carrossel-titulo") == "Pilhas em equilíbrio": break
        page.click("#carrossel-proximo"); page.wait_for_timeout(120)
    check(page.text_content("#carrossel-titulo") == "Pilhas em equilíbrio" and page.get_attribute("#btn-jogar", "href") == "#/pilhas-em-equilibrio", "Peça no carrossel da tela inicial")
    check(not errors, f"Sem erros no console {errors[:3]}")
    ctx.close()

    for w, h in [(320, 640), (390, 844), (768, 1024), (1366, 900)]:
        ctx, page, errors = new_page(b, w, h, w < 700)
        page.goto(BASE); ready(page)
        for route in ["#/pilhas-em-equilibrio", "#/pilhas-em-equilibrio/nivele/dificil", "#/pilhas-em-equilibrio/ordene/dificil", "#/pilhas-em-equilibrio/agrupe/dificil"]:
            page.evaluate(f"location.hash = '{route}'"); page.wait_for_timeout(300)
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            check(over <= 1, f"{w}px {route}: sem rolagem para o lado ({over})")
            if route.endswith("dificil"):
                inside = page.evaluate("""(() => { const b = document.querySelector('#pe-quadro').getBoundingClientRect();
                  return [...document.querySelectorAll('#pe-quadro .pe-col, #pe-quadro .pe-slot')].every((c) => { const r = c.getBoundingClientRect(); return r.left >= b.left - 1 && r.right <= b.right + 1; }); })()""")
                check(inside, f"{w}px {route}: colunas dentro do quadro")
        page.evaluate("JM.dialogs.open('ajuda-pil')"); page.wait_for_timeout(200)
        box = page.evaluate("(() => { const r = document.querySelector('#ajuda-pil-exemplo').getBoundingClientRect(); return [r.left, r.right]; })()")
        check(box[0] >= -1 and box[1] <= w + 1, f"{w}px ajuda: exemplo cabe {box}")
        check(not errors, f"{w}px sem erros {errors[:2]}")
        ctx.close()
    b.close()
print("\nFALHAS:", fails or "nenhuma")
