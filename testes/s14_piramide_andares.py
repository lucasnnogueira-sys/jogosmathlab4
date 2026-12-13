"""Pirâmide: andares separados da dificuldade + migração v4 -> v5."""
import sys
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
fails = []
def check(ok, msg):
    print(("OK   " if ok else "FALHA ") + msg)
    if not ok: fails.append(msg)
with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b)
    page.goto(BASE + "#/"); page.wait_for_function("window.JM && JM.router")
    page.evaluate("""(() => { localStorage.clear();
      localStorage.setItem('jm:schema', '4');
      localStorage.setItem('jm:recordes', JSON.stringify({ 'pyr:soma:medio': { ms: 1, hints: 0 }, 'pyr:multiplicacao:facil': { ms: 2, hints: 0 }, 'dom:figuras:medio': { ms: 3, hints: 0 }, 'tab:facil': { ms: 4, hints: 1 } }));
      localStorage.setItem('jm:partida:pyr:soma:medio', JSON.stringify({ v: 4, game: 'pyr', config: { mode: 'soma', difficulty: 'medio' }, state: {} }));
      localStorage.setItem('jm:partida:diario:2026-12-05', JSON.stringify({ v: 4, game: 'pyr', config: { mode: 'soma', difficulty: 'medio' }, state: {} }));
      localStorage.setItem('jm:partida:ms:3x3:medio', JSON.stringify({ v: 4, game: 'ms', config: { mode: '3x3', difficulty: 'medio' }, state: {} }));
      localStorage.setItem('jm:desafios', JSON.stringify({ '2026-12-04': { ms: 5, hints: 0 } })); })()""")
    page.reload(); ready(page)
    r = page.evaluate("""({ schema: localStorage.getItem('jm:schema'), recs: Object.keys(JSON.parse(localStorage.getItem('jm:recordes'))).sort(),
      pyrSave: localStorage.getItem('jm:partida:pyr:soma:medio'), daily: localStorage.getItem('jm:partida:diario:2026-12-05'),
      msSave: !!localStorage.getItem('jm:partida:ms:3x3:medio'), desafios: localStorage.getItem('jm:desafios') })""")
    check(r["schema"] == "5", f"schema 5 ({r['schema']})")
    check(r["recs"] == ["dom:figuras:medio", "tab:facil"], f"Só os recordes antigos da Pirâmide saem {r['recs']}")
    check(r["pyrSave"] is None and r["daily"] is None, "Partidas antigas da Pirâmide saem (inclusive desafio do dia)")
    check(r["msSave"] and r["desafios"], "Outros jogos e desafios ficam")
    # Cada tamanho x dificuldade abre com os andares certos e mais/menos números prontos
    givens = {}
    for mode, rows in (("soma-4", 4), ("soma-5", 5), ("soma-6", 6), ("multiplicacao-4", 4), ("multiplicacao-5", 5), ("multiplicacao-6", 6)):
        for lv in ("facil", "medio", "dificil"):
            page.goto(BASE + f"#/piramide/{mode}/{lv}"); page.wait_for_timeout(300)
            if page.locator("#pergunta").is_visible(): page.locator("#pergunta-botoes button", has_text="Começar nova").click(); page.wait_for_timeout(300)
            st = page.evaluate("(s => ({ rows: s.rows, op: s.op, fixed: s.fixed.filter(Boolean).length }))(JM.catalog.byId('pyr').internals.state)")
            check(st["rows"] == rows, f"{mode}/{lv}: {st['rows']} andares")
            givens[(mode, lv)] = st["fixed"]
            check(page.locator(".screen:not([hidden]) .pyr-brick").count() == rows * (rows + 1) // 2, f"{mode}/{lv}: tijolos desenhados")
        check(givens[(mode, "facil")] > givens[(mode, "medio")] > givens[(mode, "dificil")], f"{mode}: Fácil > Médio > Difícil em números prontos {[givens[(mode, l)] for l in ('facil','medio','dificil')]}")
    # Carta: Operação → Andares → Nível → Jogar
    page.goto(BASE + "#/piramide"); page.wait_for_timeout(400)
    page.evaluate("localStorage.removeItem('jm:modo:pyr'); localStorage.removeItem('jm:nivel:pyr')"); page.reload(); page.wait_for_timeout(400)
    ops = page.eval_on_selector_all("#carta-opcoes input[name=carta-grupo]", "i => i.map(x => x.value)")
    check(ops == ["soma", "multiplicacao"], f"Carta: Soma e Multiplicação ({ops})")
    rows = page.eval_on_selector_all("#carta-opcoes input[name=carta-modo]", "i => i.map(x => x.value)")
    check(rows == ["soma-4", "soma-5", "soma-6"], f"Soma → 4, 5, 6 andares {rows}")
    check(page.get_attribute("#carta-jogar", "href") == "#/piramide/soma-4/medio", "Jogar começa em Soma, 4 andares, Médio")
    page.locator("#carta-opcoes label:has(input[value=dificil])").click(); page.wait_for_timeout(200)
    check(page.get_attribute("#carta-jogar", "href") == "#/piramide/soma-4/dificil", "Trocar o nível mantém a escolha")
    page.locator("#carta-opcoes label:has(input[value=soma-6])").click(); page.wait_for_timeout(150)
    page.locator("#carta-opcoes label:has(input[value=multiplicacao])").click(); page.wait_for_timeout(250)
    check(page.get_attribute("#carta-jogar", "href") == "#/piramide/multiplicacao-6/dificil", "Trocar a operação mantém os andares")
    page.click("#carta-jogar"); page.wait_for_timeout(600)
    check(page.evaluate("JM.session.current.config.mode") == "multiplicacao-6", "Multiplicação → 6 andares abre o jogo")
    st = page.evaluate("JM.catalog.byId('pyr').internals.state")
    check(st["solution"][0] <= 9999 and sum(1 for i in range(15, 21) if st["solution"][i] > 1) >= 3, f"Multiplicação 6: topo {st['solution'][0]} e base {st['solution'][15:21]}")
    # recorde no formato novo e painel de progresso legível
    page.goto(BASE + "#/piramide/soma-6/facil"); page.wait_for_timeout(300)
    page.evaluate("JM.session.current.host.solved({})"); page.wait_for_timeout(900)
    check(page.evaluate("!!JM.records.get('pyr:soma-6:facil')"), "Recorde guardado como pyr:soma-6:facil")
    check("6 andares" in page.text_content("#vitoria-texto"), "Vitória fala dos andares")
    page.keyboard.press("Escape"); page.goto(BASE + "#/progresso"); page.wait_for_timeout(400)
    check("Soma, 6 andares, fácil" in page.text_content("#progresso-jogos"), "Meu Progresso: 'Soma, 6 andares, fácil'")
    # Importar cópia antiga não traz recordes antigos da Pirâmide
    ok = page.evaluate("""JM.backup.import({ app: 'jogos-matematicos', schema: 4, data: { recordes: { 'pyr:soma:dificil': { ms: 9, hints: 0 }, 'ms:3x3:facil': { ms: 8, hints: 0 } } } })""")
    check(ok and sorted(page.evaluate("Object.keys(JM.records.all())")) == ["ms:3x3:facil"], "Importar cópia antiga descarta Pirâmide antiga")
    check(not errors, f"Sem erros {errors}")
    b.close()
print("\nFALHAS:", fails or "nenhuma")
