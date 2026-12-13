"""Mecânicas específicas: Sudoku (teclado, rascunho, destaques), Kakuro (combinações), Pirâmide (dica dedutível),
Trilha (bônus, volta casa, tempo, comparação, pausa), Dominó (24 peças, dica), Quadrado (Número Mágico), Triângulo (dica)."""
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
fails = []
def check(c, msg):
    print(("OK   " if c else "FALHA ") + msg)
    if not c: fails.append(msg)

with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b)

    # ---------- Sudoku
    page.goto(BASE + "index.html#/sudoku/9x9/facil"); ready(page); page.wait_for_timeout(300)
    st = page.evaluate("JM.catalog.byId('sud').internals.engine.state")
    sol, fixed = st["puzzle"]["solution"], st["puzzle"]["fixed"]
    i = next(k for k, f in enumerate(fixed) if not f)
    page.click(f'#sd-tabuleiro .ng-cell[data-index="{i}"]')
    peers = page.locator("#sd-tabuleiro .ng-cell.is-peer").count()
    check(peers == 20, f"Destaque da linha, coluna e bloco da casa selecionada (20 vizinhos: {peers})")
    page.click('#sd-teclado [data-key="rascunho"]')
    check(page.get_attribute('#sd-teclado [data-key="rascunho"]', "aria-pressed") == "true", "Rascunho liga pelo teclado da tela")
    for d in ("1", "2"): page.click(f'#sd-teclado [data-key="{d}"]')
    notes = page.evaluate(f"[...document.querySelectorAll('#sd-tabuleiro .ng-cell[data-index=\"{i}\"] .ng-notes i')].map(x => x.textContent).join('')")
    check(notes == "12", f"Rascunho anota números pequenos na casa ({notes})")
    page.keyboard.press("n")
    check(page.get_attribute('#sd-teclado [data-key="rascunho"]', "aria-pressed") == "false", "Tecla N desliga o rascunho")
    # coloca o valor certo: some o rascunho desta casa (fica escondido) e o número aparece
    page.click(f'#sd-teclado [data-key="{sol[i]}"]')
    check(page.text_content(f'#sd-tabuleiro .ng-cell[data-index="{i}"] .ng-value') == str(sol[i]), "Teclado da tela coloca o número")
    same = page.locator("#sd-tabuleiro .ng-cell.is-same").count()
    check(same >= 1, f"Números iguais ao da casa ficam destacados ({same})")
    # repetido na mesma linha
    row = i // 9
    j = next(k for k in range(row * 9, row * 9 + 9) if not fixed[k] and k != i)
    page.click(f'#sd-tabuleiro .ng-cell[data-index="{j}"]'); page.keyboard.press(str(sol[i]))
    check(page.locator("#sd-tabuleiro .ng-cell.is-dup").count() >= 2 and page.get_attribute("#sd-status", "data-tone") == "bad", "Número repetido fica vermelho e avisa")
    page.keyboard.press("Backspace")
    check(page.locator("#sd-tabuleiro .ng-cell.is-dup").count() == 0, "Backspace apaga a casa")
    page.keyboard.press("ArrowRight")
    sel = page.evaluate("JM.catalog.byId('sud').internals.engine.selected")
    check(sel == j + 1, f"Setas movem a seleção ({sel})")
    page.click(".screen:not([hidden]) [data-hint]")
    check(page.locator("#sd-tabuleiro .ng-cell.is-hinted").count() == 1 and page.text_content(".screen:not([hidden]) [data-hints]") == "1", "Dica revela a silhueta de um número e conta")

    # ---------- Kakuro: combinações
    page.goto(BASE + "index.html#/kakuro/5x5/dificil"); ready(page); page.wait_for_timeout(300)
    check("Toque numa casa" in page.text_content("#kk-combos"), "Combinações: instrução antes de selecionar")
    pz = page.evaluate("JM.catalog.byId('kak').internals.engine.state.puzzle")
    run = next(r for r in pz["runs"] if r["dir"] == "across" and sum(1 for c in r["cells"] if not pz["fixed"][c]) >= 2)
    i = next(c for c in run["cells"] if not pz["fixed"][c])
    page.click(f'#kk-tabuleiro .ng-cell[data-index="{i}"]')
    title = page.text_content("#kk-combos .combo-group .combo-title")
    check(f"{len(run['cells'])} casas somam {run['sum']}" in title, f"Combinações da soma selecionada ({title})")
    combos = page.locator("#kk-combos .combo-group >> nth=0").locator(".combo").count()
    page.keyboard.press(str(pz["solution"][i]))
    off = page.locator("#kk-combos .combo-group >> nth=0").locator(".combo.is-off").count()
    page.keyboard.press("Backspace")
    check(combos >= 1, f"Lista de combinações ({combos})")
    page.uncheck("#kk-combos-ligado")
    check(page.is_hidden("#kk-combos") and page.evaluate("localStorage.getItem('jm:combinacoes')") == "false", "Painel de combinações pode ser desligado (e fica guardado)")
    page.check("#kk-combos-ligado")

    # ---------- Pirâmide: dica do próximo tijolo dedutível
    page.goto(BASE + "index.html#/piramide/soma/dificil"); ready(page); page.wait_for_timeout(300)
    page.click(".screen:not([hidden]) [data-hint]"); page.wait_for_timeout(150)
    info = page.evaluate("""(() => { const s = JM.catalog.byId('pyr').internals.state, rel = JM.catalog.byId('pyr').internals.relations(s.rows);
        const t = s.hinted.findIndex(Boolean);
        const ok = rel.some((trio) => trio.includes(t) && trio.filter((i) => i !== t).every((i) => s.fixed[i]));
        return { t, ok, clue: s.clue && s.clue.from.length }; })()""")
    check(info["ok"] and info["clue"] == 2, f"Dica mostra um tijolo que já dá para deduzir ({info})")
    toast = page.text_content("#aviso")
    check(("+" in toast or "−" in toast) and "piscando" in toast, f"A dica explica a conta ({toast[:70]}…)")
    check(page.locator("#pn-tabuleiro .pyr-brick.is-clue").count() == 2, "Os dois tijolos da conta ficam destacados")

    # ---------- Trilha da tabuada
    page.goto(BASE + "index.html#/tabuada/medio"); ready(page); page.wait_for_timeout(300)
    t0 = page.evaluate("Math.round(JM.session.current.clock.ms)"); page.wait_for_timeout(600)
    check(page.evaluate("Math.round(JM.session.current.clock.ms)") == t0, "Cronômetro espera o 'Começar'")
    check(page.locator("#tt-trilha .tt-square").count() == 21, "Tabuleiro de 20 casas + Largada (Médio)")
    page.click("#tt-comecar")
    q = page.evaluate("(() => { const t = JM.catalog.byId('tab').internals; return t.state.questions[t.state.index]; })()")
    page.keyboard.type(str(q["answer"]) if q["type"] != "comparar" else "")
    page.wait_for_timeout(250)
    pos = page.evaluate("JM.catalog.byId('tab').internals.state.position")
    check(pos == 2 and "Rápido" in page.text_content("#tt-retorno"), f"Resposta rápida: anda 2 casas (bônus) ({pos})")
    page.wait_for_function("!JM.catalog.byId('tab').internals.locked")
    q = page.evaluate("(() => { const t = JM.catalog.byId('tab').internals; return t.state.questions[t.state.index]; })()")
    wrong = q["answer"] + 1 if q["answer"] < 9 else q["answer"] - 1
    page.keyboard.type(str(wrong)); page.keyboard.press("Enter"); page.wait_for_timeout(250)
    pos2 = page.evaluate("JM.catalog.byId('tab').internals.state.position")
    check(pos2 == 1 and "Volta 1 casa" in page.text_content("#tt-retorno") and page.text_content(".screen:not([hidden]) [data-hints]") == "1",
          f"Erro no Médio: mostra a resposta e volta 1 casa ({pos2}: {page.text_content('#tt-retorno')})")
    # pausa no meio da pergunta e retoma com tempo cheio
    page.wait_for_function("!JM.catalog.byId('tab').internals.locked")
    page.wait_for_timeout(1500)
    page.click('.screen:not([hidden]) [data-open-menu]'); page.click('#menu-gaveta [data-menu="pausar"]'); page.wait_for_timeout(1500)
    idx = page.evaluate("JM.catalog.byId('tab').internals.state.index")
    page.click("#pausa [data-close]"); page.wait_for_timeout(200)
    check(page.evaluate("JM.catalog.byId('tab').internals.state.index") == idx and page.evaluate("getComputedStyle(document.querySelector('#tt-barra')).width") != "0px",
          "Pausa no meio da pergunta: ela volta com o tempo cheio")
    # tempo esgotado (9 s no Médio)
    page.wait_for_timeout(9400)
    check("Tempo esgotado" in page.text_content("#tt-retorno"), "Tempo esgotado mostra a resposta certa")
    # comparação no Difícil
    page.goto(BASE + "index.html#/tabuada/dificil"); ready(page); page.wait_for_timeout(300)
    page.evaluate("""(() => { const s = JM.catalog.byId('tab').internals.state; const k = s.questions.findIndex((q) => q.type === 'comparar'); s.index = k; })()""")
    page.click("#tt-comecar"); page.wait_for_timeout(150)
    check(page.is_visible("#tt-comparar") and page.is_hidden("#tt-teclado"), "Difícil: comparação mostra duas contas para escolher")
    q = page.evaluate("(() => { const t = JM.catalog.byId('tab').internals; return t.state.questions[t.state.index]; })()")
    page.click(f'#tt-comparar [data-choice="{q["answer"]}"]'); page.wait_for_timeout(200)
    check(page.evaluate("JM.catalog.byId('tab').internals.state.correct") == 1, "Escolher a conta maior conta como acerto")

    # ---------- Dominó difícil (24 peças) e dica
    page.goto(BASE + "index.html#/domino-de-fracoes/decimais/dificil"); ready(page); page.wait_for_timeout(300)
    check(page.locator("#dm-trilha .dom-slot").count() == 24 and page.locator("#dm-bandeja .domino").count() == 24, "Dominó difícil: 24 peças")
    page.click(".screen:not([hidden]) [data-hint]")
    check(page.locator("#dm-bandeja .domino.is-hint").count() == 1 and page.locator("#dm-trilha .dom-slot.is-hint").count() == 1, "Dica: uma peça da mão e o espaço dela piscam")
    check(page.evaluate("[...document.querySelectorAll('#dm-trilha .dom-end .dec, #dm-bandeja .dec')].every(e => !e.textContent.includes('.'))"), "Decimais com vírgula")

    # ---------- Quadrado: Número Mágico escondido e botão mostrar/ocultar
    page.goto(BASE + "index.html#/quadrado-magico/3x3/medio"); ready(page); page.wait_for_timeout(300)
    check(page.text_content("#qm-numero") == "???", "Número Mágico começa escondido (???)")
    page.click("#qm-mostrar")
    check(page.text_content("#qm-numero").isdigit() and page.text_content("#qm-mostrar-texto") == "Ocultar Número Mágico", "Mostrar/Ocultar Número Mágico")
    # ---------- Triângulo: dica
    page.goto(BASE + "index.html#/quebra-cabeca-triangular/misto"); ready(page); page.wait_for_timeout(300)
    page.click(".screen:not([hidden]) [data-hint]")
    check(page.locator("#qt-bandeja .tray-piece.is-hint").count() == 1 and page.locator("#qt-tabuleiro .hint-slot").count() == 1, "Triângulo: peça e encaixe piscam juntos")
    check(not errors, f"Sem erros no console {errors[:3]}")
    print("\nFALHAS:", fails or "nenhuma")
