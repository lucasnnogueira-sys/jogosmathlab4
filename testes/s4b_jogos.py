"""Contrato dos 7 jogos pela tela: jogada → auto-save → recarregar → continuar (estado igual) → resolver → vitória e recorde."""
import json
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
fails = []
def check(c, msg):
    print(("OK   " if c else "FALHA ") + msg)
    if not c: fails.append(msg)

ST = "JSON.stringify(JM.session.current.def.getState())"

def move(page, gid):
    """Uma jogada de verdade pela interface."""
    if gid == 'ms':
        st = page.evaluate("JM.catalog.byId('ms').internals.state")
        i = next(k for k, f in enumerate(st["fixed"]) if not f)
        page.fill(f'#qm-tabuleiro input[data-index="{i}"]', str(st["solution"][i]))
    elif gid == 'pyr':
        st = page.evaluate("JM.catalog.byId('pyr').internals.state")
        i = next(k for k, f in enumerate(st["fixed"]) if not f)
        page.fill(f'#pn-tabuleiro input[data-index="{i}"]', str(st["solution"][i]))
    elif gid == 'tri':
        page.click("#qt-bandeja .tray-piece >> nth=0")
        page.click('#qt-tabuleiro [data-slot="0"]')
    elif gid == 'dom':
        page.click("#dm-bandeja .domino >> nth=0")
        page.click('#dm-trilha [data-slot="0"]')
    elif gid in ('sud', 'kak'):
        board = '#sd-tabuleiro' if gid == 'sud' else '#kk-tabuleiro'
        st = page.evaluate(f"JM.catalog.byId('{gid}').internals.engine.state")
        i = next(k for k, f in enumerate(st["puzzle"]["fixed"]) if not f)
        page.click(f'{board} .ng-cell[data-index="{i}"]')
        page.keyboard.press(str(st["puzzle"]["solution"][i]))
    elif gid == 'tab':
        page.click("#tt-comecar")
        answer(page)
    page.wait_for_timeout(450)

def answer(page, right=True):
    q = page.evaluate("(() => { const t = JM.catalog.byId('tab').internals; const s = t.state; return s.questions[s.index % t.QUESTIONS]; })()")
    if q["type"] == "comparar":
        key = {"esq": "ArrowLeft", "dir": "ArrowRight"}[q["answer"]] if right else {"esq": "ArrowRight", "dir": "ArrowLeft"}[q["answer"]]
        page.keyboard.press(key)
    else:
        val = q["answer"] if right else q["answer"] + (1 if q["answer"] < 9 else -1)
        page.keyboard.type(str(val))

def solve(page, gid):
    if gid == 'ms':
        st = page.evaluate("JM.catalog.byId('ms').internals.state")
        for i, f in enumerate(st["fixed"]):
            if not f: page.fill(f'#qm-tabuleiro input[data-index="{i}"]', str(st["solution"][i]))
    elif gid == 'pyr':
        st = page.evaluate("JM.catalog.byId('pyr').internals.state")
        for i, f in enumerate(st["fixed"]):
            if not f: page.fill(f'#pn-tabuleiro input[data-index="{i}"]', str(st["solution"][i]))
    elif gid == 'tri':
        page.evaluate("""(() => { const t = JM.catalog.byId('tri').internals, s = t.state;
            s.slotOf = Array(16).fill(null);
            s.puzzle.pieces.forEach((p, i) => { s.place[i] = p.solSlot; s.slotOf[p.solSlot] = i; s.rot[i] = p.solRot; });
            t.render(); })()""")
    elif gid == 'dom':
        page.evaluate("""(() => { const d = JM.catalog.byId('dom').internals, s = d.state;
            for (let i = 0; i < s.count; i++) { s.place[i] = i; s.slotOf[i] = i; s.flip[i] = false; }
            d.render(); })()""")
    elif gid in ('sud', 'kak'):
        board = '#sd-tabuleiro' if gid == 'sud' else '#kk-tabuleiro'
        keypad = '#sd-teclado' if gid == 'sud' else '#kk-teclado'
        st = page.evaluate(f"JM.catalog.byId('{gid}').internals.engine.state")
        for i, f in enumerate(st["puzzle"]["fixed"]):
            if f or st["values"][i] == st["puzzle"]["solution"][i]: continue
            page.click(f'{board} .ng-cell[data-index="{i}"]')
            page.click(f'{keypad} [data-key="{st["puzzle"]["solution"][i]}"]')
    elif gid == 'tab':
        if page.is_visible("#tt-comecar"): page.click("#tt-comecar")
        for _ in range(60):
            if page.evaluate("JM.catalog.byId('tab').internals.state.phase") == 'done': break
            page.wait_for_function("(() => { const t = JM.catalog.byId('tab').internals; return t.state.phase !== 'playing' || !t.locked; })()", timeout=5000)
            if page.evaluate("JM.catalog.byId('tab').internals.state.phase") != 'playing': break
            answer(page)
            page.wait_for_timeout(60)

ROUTES = {'ms': '#/quadrado-magico/3x3/facil', 'tri': '#/quebra-cabeca-triangular/soma', 'pyr': '#/piramide/soma/medio',
          'dom': '#/domino-de-fracoes/porcentagens/facil', 'sud': '#/sudoku/4x4/facil', 'kak': '#/kakuro/5x5/facil', 'tab': '#/tabuada/facil'}
KEYS = {'ms': 'ms:3x3:facil', 'tri': 'tri:soma', 'pyr': 'pyr:soma-5:medio', 'dom': 'dom:porcentagens:facil',
        'sud': 'sud:4x4:facil', 'kak': 'kak:5x5:facil', 'tab': 'tab:facil'}

with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b)
    for gid, route in ROUTES.items():
        page.goto(BASE + "index.html" + route); ready(page); page.wait_for_timeout(250)
        move(page, gid)
        before = page.evaluate(ST)
        saved = page.evaluate(f"!!localStorage.getItem('jm:partida:{KEYS[gid]}')")
        check(saved, f"[{gid}] jogada salva automaticamente")
        page.reload(); ready(page); page.wait_for_timeout(300)
        check(page.is_visible("#pergunta"), f"[{gid}] pergunta continuar/nova ao voltar")
        page.click('#pergunta-botoes [data-value="continuar"]'); page.wait_for_timeout(250)
        after = page.evaluate(ST)
        a, b2 = json.loads(before), json.loads(after)
        for k in ('selected', 'notesMode', 'hintPiece', 'hintSlot'):
            a.pop(k, None); b2.pop(k, None)
        check(a == b2, f"[{gid}] getState → restoreState devolve o mesmo estado")
        solve(page, gid)
        page.wait_for_selector("#vitoria[open]", timeout=8000)
        rec = page.evaluate(f"JSON.parse(localStorage.getItem('jm:recordes'))['{KEYS[gid]}']")
        check(rec is not None and rec["plays"] == 1, f"[{gid}] vitória: janela aberta e recorde salvo ({rec})")
        check(page.evaluate(f"localStorage.getItem('jm:partida:{KEYS[gid]}')") is None, f"[{gid}] partida concluída apaga o auto-save")
        check(page.is_visible(".screen:not([hidden]) [data-done]"), f"[{gid}] painel CONCLUÍDO na tela")
        seed = page.evaluate("JM.session.current.config.seed")
        page.click('#vitoria [data-action="novamente"]'); page.wait_for_timeout(300)
        check(page.evaluate("JM.session.current.config.seed") != seed and page.evaluate("location.hash") == route and not page.is_visible(".screen:not([hidden]) [data-done]"),
              f"[{gid}] Jogar novamente: mesmo modo, partida nova")
        page.evaluate("JM.dialogs.closeAll()")
    # Novo modo
    page.goto(BASE + "index.html#/sudoku/4x4/facil"); ready(page); page.wait_for_timeout(200)
    page.click('.screen:not([hidden]) [data-open-menu]'); page.click('#menu-gaveta [data-menu="pausar"]'); page.click('#pausa [data-action="novo-modo"]'); page.wait_for_timeout(200)
    check(page.evaluate("document.body.dataset.screen") == "menu" and page.text_content("#menu-titulo") == "Sudoku", "Novo modo (pela pausa) volta para o submenu do jogo")

    # Recordes: menor tempo e menor nº de dicas guardados separadamente
    r = page.evaluate("""(() => { localStorage.removeItem('jm:recordes');
        JM.records.submit('ms:4x4:medio', 90000, 3); JM.records.submit('ms:4x4:medio', 60000, 5);
        const third = JM.records.submit('ms:4x4:medio', 120000, 1); return { rec: JM.records.get('ms:4x4:medio'), third }; })()""")
    check(r["rec"]["ms"] == 60000 and r["rec"]["hints"] == 1 and r["rec"]["plays"] == 3 and not r["third"]["newTime"] and r["third"]["newHints"],
          f"Recorde guarda o menor tempo e o menor nº de dicas por jogo+modo+dificuldade ({r['rec']})")
    check(not errors, f"Sem erros no console ({errors[:3]})")
    print("\nFALHAS:", fails or "nenhuma")
