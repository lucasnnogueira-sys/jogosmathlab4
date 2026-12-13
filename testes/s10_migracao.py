from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
with sync_playwright() as p:
    b = launch(p); ctx, page, errors = new_page(b)
    page.goto(BASE + "index.html"); ready(page)
    page.evaluate("""(() => { localStorage.clear();
      localStorage.setItem('jm:recordes', JSON.stringify({ 'ms:4x4:medio': { ms: 50000, hints: 1, date: '2026-12-04' }, 'pyr:soma:4:medio': { ms: 1, hints: 0 }, 'dom:figuras:medio': { ms: 2, hints: 0 }, 'tab:facil': { ms: 3, hints: 0 }, 'sud:4:facil': { ms: 9000, hints: 0 } }));
      localStorage.setItem('jm:partida:ms:3x3:medio', JSON.stringify({ v: 1, n: 3 }));
      localStorage.setItem('jm:turmas', '{}'); localStorage.setItem('jm:qm-nivel', '"facil"'); localStorage.setItem('jm:tema', 'claro');
      localStorage.setItem('jm:desafios', JSON.stringify({ '2026-12-01': { ms: 1, hints: 0 }, '2026-12-02': { ms: 1, hints: 0 } })); })()""")
    page.reload(); ready(page)
    r = page.evaluate("""({ schema: localStorage.getItem('jm:schema'), recs: Object.keys(JSON.parse(localStorage.getItem('jm:recordes'))), save: localStorage.getItem('jm:partida:ms:3x3:medio'),
        turmas: localStorage.getItem('jm:turmas'), nivel: localStorage.getItem('jm:qm-nivel'), tema: localStorage.getItem('jm:tema'), best: localStorage.getItem('jm:sequencia-recorde') })""")
    print(r)
    ok = r["schema"] == "5" and sorted(r["recs"]) == ["ms:4x4:medio", "sud:4x4:facil"] and r["save"] is None and r["turmas"] is None and r["nivel"] is None and r["tema"] == "claro" and r["best"] == "2"
    print("MIGRAÇÃO", "OK" if ok else "FALHA", errors)
