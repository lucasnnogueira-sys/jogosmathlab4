"""Desafio do dia, modo professor (link + código em 2 aparelhos) e Meu Progresso (exportar/importar/zerar)."""
import json, re
from pathlib import Path
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
fails = []
def check(c, msg):
    print(("OK   " if c else "FALHA ") + msg)
    if not c: fails.append(msg)

PUZZLE = "JSON.stringify((s => s.puzzle || s.solution || s.questions)(JM.session.current.def.getState()))"

with sync_playwright() as p:
    b = launch(p)

    # ---------- Desafio do dia: igual em dois aparelhos
    puzzles = []
    for k in range(2):
        ctx, page, errors = new_page(b, 390 if k else 1366, 844 if k else 900, bool(k))
        page.goto(BASE + "index.html"); ready(page)
        info = page.evaluate("JM.challenges.daily()")
        page.click("#desafio-botao"); page.wait_for_timeout(400)
        puzzles.append((info, page.evaluate(PUZZLE), page.evaluate("JM.session.current.config")))
        if k == 1:
            check(page.text_content(".screen:not([hidden]) [data-tag-challenge]") == "Desafio do dia", "Etiqueta 'Desafio do dia' na partida")
            check(info["seed"] == f"DAILY-{info['challengeKey']}", f"Semente do dia no formato DAILY-AAAA-MM-DD ({info['seed']})")
            # conclui pelo próprio jogo (estado resolvido) e confere sequência
            page.evaluate("""(() => { const s = JM.session.current; s.host.solved({}); })()""")
            page.wait_for_timeout(900)
            check(page.is_visible("#vitoria") and "Desafio do dia concluído" in page.text_content("#vitoria-desafio"), "Vitória mostra 'Desafio do dia concluído' e a sequência")
            check(page.evaluate("JM.dailyLog.streak()") == 1 and page.evaluate("JM.dailyLog.best()") >= 1, "Sequência atual e recorde de dias atualizados")
            page.evaluate("JM.dialogs.closeAll(); location.hash = '#/'"); page.wait_for_timeout(300)
            check("Concluído" in page.text_content("#desafio-status") and page.locator("#desafio-botao").is_hidden() and page.is_visible("#desafio-trava"), "Tela inicial mostra o desafio concluído (sem jogar de novo)")
            # sequência: simula dias anteriores
            best = page.evaluate("""(() => { const all = JSON.parse(localStorage.getItem('jm:desafios') || '{}');
                const d = new Date(); for (const back of [1, 2, 5, 6, 7, 8]) { const x = new Date(d); x.setDate(d.getDate() - back);
                  const key = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); all[key] = { ms: 1000, hints: 0 }; }
                localStorage.setItem('jm:desafios', JSON.stringify(all)); return [JM.dailyLog.streak(), JM.dailyLog.best()]; })()""")
            check(best == [3, 4], f"Sequência atual 3 e recorde 4 com dias soltos ({best})")
        ctx.close()
    check(puzzles[0][0]["game"] == puzzles[1][0]["game"] and puzzles[0][1] == puzzles[1][1], f"Desafio do dia idêntico nos 2 aparelhos ({puzzles[0][0]['label']})")

    # ---------- Modo Professor: gera código + link
    ctx, page, errors = new_page(b)
    page.goto(BASE + "index.html#/professor"); ready(page)
    page.select_option("#prof-jogo", "sud"); page.select_option("#prof-modo", "6x6"); page.select_option("#prof-nivel", "dificil")
    page.click("#prof-form button[type=submit]")
    code = page.text_content("#prof-codigo"); link = page.input_value("#prof-link")
    check(re.fullmatch(r"SD-6X6-DIF-\d{4}", code) is not None, f"Código curto no formato SD-6X6-DIF-1234 ({code})")
    digits = code[-4:]
    check(link.endswith(f"?game=sudoku&mode=6x6&diff=dificil&seed=PROF{digits}"), f"Link direto com parâmetros ({link})")
    page.select_option("#prof-jogo", "tri")
    check(page.is_hidden("#prof-nivel-campo") and page.is_visible("#prof-modo-campo"), "Quebra-cabeça: sem dificuldade, com operação")
    page.select_option("#prof-jogo", "tab")
    check(page.is_hidden("#prof-modo-campo") and page.is_visible("#prof-nivel-campo"), "Tabuada: só dificuldade")
    page.click("#prof-form button[type=submit]")
    check(re.fullmatch(r"TT-(FAC|MED|DIF)-\d{4}", page.text_content("#prof-codigo")) is not None, "Código da tabuada sem modo (TT-MED-1234)")
    ctx.close()

    # dois alunos: um pelo link, outro digitando o código (minúsculo, sem hífens)
    got = []
    for k, how in enumerate(["link", "codigo"]):
        ctx, page, errors = new_page(b, 390 if k else 1366, 844 if k else 900, bool(k))
        if how == "link":
            page.goto(link); ready(page); page.wait_for_timeout(400)
            check("?" not in page.url and page.url.endswith(f"#/desafio/{code}"), f"Link vira #/desafio/{code} (endereço limpo)")
        else:
            page.goto(BASE + "index.html"); ready(page)
            page.click('#marcador'); page.click('#menu-gaveta [data-menu="codigo"]'); page.fill("#codigo-desafio", code.lower().replace("-", " "))
            page.click("#codigo-form button[type=submit]"); page.wait_for_timeout(400)
        check(page.evaluate("document.body.dataset.screen") == "jogo-sud", f"Aluno ({how}) abre o Sudoku do desafio")
        check(page.text_content(".screen:not([hidden]) [data-tag-challenge]") == f"Sala {code}", f"Etiqueta da sala ({how})")
        got.append(page.evaluate(PUZZLE))
        if k == 1:
            page.evaluate("JM.session.current.host.solved({})"); page.wait_for_timeout(900)
            check("professora" in page.text_content("#vitoria-desafio"), "Vitória lembra de mostrar o tempo à professora")
            check(page.evaluate(f"!!JM.teacherLog.result('{code}')"), "Resultado do desafio guardado no aparelho")
        check(not errors, f"Sem erros ({how}) {errors[:2]}")
        ctx.close()
    check(got[0] == got[1], "Link e código abrem exatamente a mesma partida")

    # códigos inválidos e link incompleto
    ctx, page, errors = new_page(b)
    page.goto(BASE + "index.html"); ready(page)
    page.click('#marcador'); page.click('#menu-gaveta [data-menu="codigo"]'); page.fill("#codigo-desafio", "QM-4X4-XYZ-12"); page.click("#codigo-form button[type=submit]")
    check(page.is_visible("#codigo-erro"), "Código inválido mostra erro na janela do código")
    page.keyboard.press("Escape")
    page.goto(BASE + "index.html?game=quadrado&mode=7x7&diff=medio&seed=PROF1234"); ready(page); page.wait_for_timeout(300)
    check(page.evaluate("document.body.dataset.screen") == "home" and "?" not in page.url, "Link incompleto/errado volta para a tela inicial")
    parse = page.evaluate("""[JM.challenges.parseCode('qm4x4med8492'), JM.challenges.parseCode('QT-MIS-1234'), JM.challenges.parseCode('PN-S6-DIF-0007'), JM.challenges.parseCode('DF-FIG-FAC-5555'), JM.challenges.parseCode('KK-9X9-MED-1000')].map(x => x && [x.game, x.mode, x.difficulty, x.seed])""")
    check(parse == [["ms", "4x4", "medio", "PROF8492"], ["tri", "misto", None, "PROF1234"], ["pyr", "soma-6", "dificil", "PROF0007"], ["dom", "figuras", "facil", "PROF5555"], ["kak", "9x9", "medio", "PROF1000"]], f"Leitura de códigos variados ({parse})")
    ctx.close()

    # ---------- Meu Progresso: números, exportar, zerar, importar
    ctx, page, errors = new_page(b)
    page.goto(BASE + "index.html"); ready(page)
    page.evaluate("""(() => { localStorage.clear();
        JM.records.submit('ms:4x4:medio', 61000, 2); JM.stats.record('ms', 61000, 2);
        JM.records.submit('tab:dificil', 99000, 3); JM.stats.record('tab', 99000, 3);
        JM.records.submit('sud:9x9:facil', 300000, 0); JM.stats.record('sud', 300000, 0);
        JM.dailyLog.complete(JM.util.dateKey(), 61000, 2); })()""")
    page.click('#marcador'); page.click('#menu-gaveta a:has-text("Meu progresso")'); page.wait_for_timeout(300)
    cards = page.evaluate("[...document.querySelectorAll('#progresso-resumo .stat-card strong')].map(s => s.textContent)")
    check(cards == ["3", "2", "8 min"], f"Resumo: 3 partidas, 2 dicas (sem os erros da tabuada), 8 min jogando ({cards})")
    seq = page.evaluate("[document.querySelector('#progresso-sequencia .streak-n').textContent, document.querySelector('#progresso-sequencia').textContent.includes('Recorde: 1 dia')]")
    check(seq == ["1", True], f"Sequência 1 e recorde 1 no cartão amarelo ({seq})")
    rows = page.evaluate("[...document.querySelectorAll('.record-table tbody tr')].map(r => [...r.children].map(c => c.textContent.trim()).join(' '))")
    check("4×4, médio 01:01 2" in rows and "Difícil 01:39 3" in rows and "9×9, fácil 05:00 0" in rows, f"Tabela de recordes por modo e dificuldade ({rows})")
    check(page.evaluate("!!document.querySelector('#progresso-dias .is-today.has-daily')"), "Calendário marca o desafio do dia de hoje")
    page.click('#progresso-jogos details:has-text("Quadrado mágico") summary'); page.wait_for_timeout(100)
    check(page.locator('#progresso-jogos details[open] .record-table').is_visible(), "Tocar no jogo abre a tabela de recordes")
    page.click('#marcador'); page.click('#menu-gaveta a:has-text("Estatísticas")'); page.wait_for_timeout(300)
    check(page.is_visible("#progresso-exportar") and page.text_content("#titulo-prog") == "Estatísticas", "Estatísticas mostra exportar, importar e zerar")
    with page.expect_download() as dl:
        page.click("#progresso-exportar")
    path = dl.value.path(); data = json.loads(Path(path).read_text())
    check(data["app"] == "jogos-matematicos" and "ms:4x4:medio" in data["data"]["recordes"], f"Exportar gera o arquivo .json ({dl.value.suggested_filename})")
    Path("/tmp/progresso.json").write_text(json.dumps(data))
    page.click("#progresso-zerar")
    check(page.is_visible("#pergunta") and "Zerar" in page.text_content("#pergunta-titulo"), "Zerar pede confirmação")
    page.click('#pergunta-botoes [data-value="nao"]'); page.wait_for_timeout(150)
    check(page.evaluate("Object.keys(JM.records.all()).length") == 3, "Cancelar não apaga nada")
    page.click("#progresso-zerar"); page.click('#pergunta-botoes [data-value="sim"]'); page.wait_for_timeout(200)
    check(page.evaluate("Object.keys(JM.records.all()).length") == 0 and page.text_content("#progresso-resumo .stat-card strong") == "0", "Zerar apaga recordes e estatísticas")
    page.set_input_files("#progresso-arquivo", "/tmp/progresso.json"); page.wait_for_timeout(300)
    check(page.is_visible("#pergunta") and "Importar" in page.text_content("#pergunta-titulo"), "Importar pede confirmação")
    page.click('#pergunta-botoes [data-value="sim"]'); page.wait_for_timeout(300)
    check(page.evaluate("Object.keys(JM.records.all()).length") == 3 and page.text_content("#progresso-resumo .stat-card strong") == "3", "Importar devolve o progresso")
    Path("/tmp/ruim.json").write_text('{"app":"outro"}')
    page.set_input_files("#progresso-arquivo", "/tmp/ruim.json"); page.wait_for_timeout(300)
    check(not page.is_visible("#pergunta") and "não é um progresso" in page.text_content("#aviso"), "Arquivo errado é recusado com aviso")
    check(not errors, f"Sem erros no console {errors[:3]}")
    print("\nFALHAS:", fails or "nenhuma")
