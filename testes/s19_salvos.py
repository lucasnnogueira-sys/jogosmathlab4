"""Partida salva estragada (versão antiga do jogo, dado cortado) não trava a tela: começa uma nova."""
import sys
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
fails = []
def check(ok, msg):
    print(("OK   " if ok else "FALHA ") + msg, flush=True)
    if not ok: fails.append(msg)
ROUTES = {'ms': 'quadrado-magico/3x3/facil', 'tri': 'quebra-cabeca-triangular/soma', 'pyr': 'piramide/soma-4/facil', 'dom': 'domino-de-fracoes/decimais/facil',
          'sud': 'sudoku/4x4/facil', 'kak': 'kakuro/5x5/facil', 'tab': 'tabuada/facil', 'gra': 'domino-dos-graficos/dados/facil',
          'mmm': 'quebra-cabeca-estatistico/facil'}
with sync_playwright() as p:
    b = launch(p)
    for gid, route in ROUTES.items():
        for bad in ['{}', '{"puzzle": null}', '"lixo"']:
            ctx, page, errors = new_page(b); page.set_default_timeout(4000)
            page.goto(BASE); ready(page)
            slot = page.evaluate(f"(() => {{ const d = JM.catalog.byId('{gid}'); const [m, l] = '{route}'.split('/').slice(1); const c = {{ mode: d.modes.length ? m : null, difficulty: d.levels ? (d.modes.length ? l : m) : null, challengeType: 'livre' }}; return JM.session.slotFor(d, c); }})()")
            cfg = page.evaluate(f"(() => {{ const d = JM.catalog.byId('{gid}'); const [m, l] = '{route}'.split('/').slice(1); return {{ mode: d.modes.length ? m : null, difficulty: d.levels ? (d.modes.length ? l : m) : null, seed: 'X1', challengeType: 'livre', challengeKey: null }}; }})()")
            page.evaluate(f"JM.saves.set({slot!r}, {{ v: 4, game: '{gid}', config: {cfg}, ms: 5000, hints: 0, state: JSON.parse({bad!r}), savedAt: Date.now() }})".replace('True', 'true').replace('None', 'null').replace("'", "'"))
            page.evaluate(f"location.hash = '#/{route}'"); page.wait_for_timeout(400)
            btn = page.locator("#pergunta-botoes button", has_text="Continuar")
            if btn.count() and btn.is_visible(): btn.click(); page.wait_for_timeout(400)
            ok = page.evaluate("!!JM.session.current && document.body.dataset.screen.startsWith('jogo-')")
            playable = page.evaluate("document.querySelector('.screen:not([hidden])').querySelectorAll('button:not([disabled]), input, [data-piece], [data-slot]').length > 3")
            check(ok and playable and not errors, f"{gid} com estado {bad}: jogo abre e dá para jogar {errors[:1]}")
            ctx.close()
    # Faxina: desafio do dia de ontem e partida parada há 90 dias saem; a de hoje fica
    ctx, page, errors = new_page(b); page.goto(BASE); ready(page)
    page.evaluate("""(() => { const today = JM.util.dateKey(); const old = Date.now() - 90 * 864e5;
      JM.saves.set('diario:2020-01-01', { v: 4, savedAt: Date.now() }); JM.saves.set('diario:' + today, { v: 4, savedAt: Date.now() });
      JM.saves.set('professor:QM-3X3-FAC-1111', { v: 4, savedAt: old }); JM.saves.set('ms:3x3:facil', { v: 4, savedAt: Date.now() }); })()""")
    page.reload(); ready(page)
    left = page.evaluate("JM.store.keys().filter((k) => k.startsWith('partida:')).sort()")
    check(left == sorted([f"partida:diario:{page.evaluate('JM.util.dateKey()')}", 'partida:ms:3x3:facil']), f"Faxina das partidas salvas {left}")
    ctx.close()
    b.close()
print("\nFALHAS:", fails or "nenhuma")
