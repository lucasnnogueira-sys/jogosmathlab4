"""Service worker convive com outros sites do mesmo domínio (usuario.github.io/outro-repositorio/):
não apaga os caches deles e só responde com arquivos do próprio cache."""
import sys, re, pathlib
from playwright.sync_api import sync_playwright
from base import new_page, launch, ready
from base import SIM_BASE as BASE, SIM
fails = []
def check(ok, msg):
    print(("OK   " if ok else "FALHA ") + msg, flush=True)
    if not ok: fails.append(msg)
def publish(version):
    sw = SIM / "sw.js"; sw.write_text(re.sub(r"CACHE_VERSION = '[^']+'", f"CACHE_VERSION = '{version}'", sw.read_text()))

publish('v30')
with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b, 390, 844, True, sw="allow")
    page.goto(BASE); ready(page)
    page.wait_for_function("navigator.serviceWorker.controller !== null", timeout=15000); page.wait_for_timeout(500)
    mine = page.evaluate("caches.keys()")
    check(len(mine) == 1 and mine[0].endswith('-v30'), f"Um cache do site ({mine})")
    # Outro site do mesmo domínio (ex.: /jogos-de-matematica/) e um cache "intruso" com um arquivo nosso antigo
    page.evaluate("""(async () => {
      const other = await caches.open('jogos-de-matematica-v1');
      await other.put('/jogos-de-matematica/index.html', new Response('<p>outro site</p>', { headers: { 'Content-Type': 'text/html' } }));
      const legacyMine = await caches.open('jogos-matematicos-v9');
      await legacyMine.put(location.origin + '/index.html', new Response('velho'));
      const legacyOther = await caches.open('jogos-matematicos-v2');
      await legacyOther.put(location.origin + '/jogoslabmath/index.html', new Response('outro'));
      const stale = await caches.open('aaa-velho');
      await stale.put(location.origin + '/js/main.js', new Response('window.ARQUIVO_VELHO = true;', { headers: { 'Content-Type': 'text/javascript' } }));
    })()""")
    publish('v31')
    page.evaluate("navigator.serviceWorker.getRegistration().then((r) => r.update())")
    page.wait_for_selector("#atualizacao:not([hidden])", timeout=15000)
    page.click("#atualizacao-agora"); page.wait_for_timeout(1500); ready(page); page.wait_for_timeout(500)
    keys = page.evaluate("caches.keys()")
    check('jogos-de-matematica-v1' in keys, f"Cache do outro site continua ({keys})")
    check('jogos-matematicos-v9' not in keys and 'jogos-matematicos-v2' in keys, f"Cache com nome antigo: apaga o deste site e mantém o do jogoslabmath ({keys})")
    check(not any(k.endswith('-v30') for k in keys) and any(k.endswith('-v31') for k in keys), f"Cache antigo deste site apagado ({keys})")
    check(page.evaluate("window.ARQUIVO_VELHO !== true"), "Arquivo de outro cache não é usado")
    check(not errors, f"Sem erros {errors[:2]}")
    ctx.close(); b.close()
print("\nFALHAS:", fails or "nenhuma")
