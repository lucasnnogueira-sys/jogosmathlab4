"""Jogo retirado do site (Pilhas em equilíbrio): dados antigos no aparelho, links e códigos antigos não geram erro."""
import sys
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
fails = []
def check(ok, msg):
    print(("OK   " if ok else "FALHA ") + msg, flush=True)
    if not ok: fails.append(msg)

with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b); page.set_default_timeout(4000)
    page.goto(BASE); ready(page)
    page.evaluate("""(() => { JM.store.set('ultimo-jogo', 'pil');
      JM.store.set('recordes', { 'pil:nivele:facil': { ms: 40000, hints: 0, date: JM.util.dateKey(), plays: 3 }, 'ms:3x3:facil': { ms: 30000, hints: 0, date: JM.util.dateKey(), plays: 1 } });
      JM.saves.set('pil:nivele:facil', { v: 4, game: 'pil', config: { mode: 'nivele', difficulty: 'facil' }, ms: 5000, hints: 0, state: {}, savedAt: Date.now() }); })()""")
    page.reload(); ready(page)
    check(page.is_visible('#carrossel') and page.evaluate("document.body.dataset.screen") == 'home', "Início abre com dados antigos do jogo retirado")
    titles = page.evaluate("[...document.querySelectorAll('#carrossel [data-game]')].length")
    check(page.evaluate("JM.catalog.list().length") == 9 and not page.evaluate("!!JM.catalog.byId('pil')"), "Catálogo com 9 jogos e sem 'pil'")
    for route in ['#/progresso', '#/progresso/estatisticas', '#/pilhas-em-equilibrio', '#/pilhas-em-equilibrio/nivele/facil', '#/desafio/PILNIVFAC1234', '#/turma/PILNIVFAC1234']:
        page.evaluate(f"location.hash = '{route}'"); page.wait_for_timeout(300)
        shown = page.evaluate("document.body.dataset.screen")
        check(shown in ('home', 'progresso') and not errors, f"{route}: sem erro (tela {shown}) {errors[:1]}")
    page.goto(BASE + "?game=pilhas&mode=nivele&diff=facil"); ready(page)
    check(page.evaluate("document.body.dataset.screen") == 'home' and not errors, f"?game=pilhas: volta ao início sem erro {errors[:1]}")
    page.evaluate("location.hash = '#/progresso/estatisticas'"); page.wait_for_timeout(300)
    check(page.evaluate("!document.body.innerText.includes('Pilhas')") and not errors, "Estatísticas não citam o jogo retirado")
    ctx.close(); b.close()
print("\nFALHAS:", fails or "nenhuma")
sys.exit(1 if fails else 0)
