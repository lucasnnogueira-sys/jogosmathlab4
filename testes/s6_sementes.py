"""Mesma semente, mesma partida: o Desafio do dia e os links do professor precisam ser iguais para todo mundo,
inclusive em aparelhos com a versão anterior do site. Compara cada jogo com o resumo guardado em sementes.json.

Mudou o sorteio de um jogo de propósito? Avise no pull request e grave os resumos novos com:
    JM_GRAVAR=1 python3 testes/rodar.py s6
"""
import hashlib, json, os
from playwright.sync_api import sync_playwright
from base import BASE, HERE, new_page, launch, ready
fails = []
def check(ok, msg):
    print(("OK   " if ok else "FALHA ") + msg, flush=True)
    if not ok: fails.append(msg)

FILE = HERE / "sementes.json"
SEEDS = ["DAILY-2026-12-25", "DAILY-2027-02-08", "PROF1234", "PROF1752"]
JS = """([id, seeds]) => {
  const def = JM.catalog.byId(id), out = [];
  for (const mode of def.modes.length ? def.modes.map((m) => m.id) : [null])
    for (const difficulty of def.levels ? JM.LEVEL_IDS : [null])
      for (const seed of seeds) {
        JM.session.leave();
        JM.screens.show(def.screen);
        JM.session.open(def, { mode, difficulty, seed, challengeType: 'professor', challengeKey: 'TESTE' }, { forceNew: true });
        out.push([mode, difficulty, seed, JSON.stringify(def.getState())]);
      }
  JM.session.leave();
  return out;
}"""
DAILY = """() => Array.from({ length: 60 }, (_, k) => { const c = JM.challenges.daily(new Date(2027, 0, 1 + k)); return [c.game, c.mode, c.difficulty, c.seed].join('|'); })"""

with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b); page.goto(BASE); ready(page)
    digest = lambda data: hashlib.sha1(json.dumps(data, ensure_ascii=False).encode()).hexdigest()[:12]
    now = {"desafio do dia (jan e fev de 2027)": digest(page.evaluate(DAILY))}
    for gid in page.evaluate("JM.catalog.list().map((d) => d.id)"):
        for mode, level, seed, state in page.evaluate(JS, [gid, SEEDS]):
            key = " ".join(filter(None, [gid, mode, level]))
            now[key] = digest([now.get(key), seed, state])
    if os.environ.get("JM_GRAVAR"):
        FILE.write_text(json.dumps(now, ensure_ascii=False, indent=1) + "\n")
    saved = json.loads(FILE.read_text())
    changed = [k for k in saved if saved[k] != now.get(k)]
    check(not changed, f"{len(saved)} combinações com a mesma partida de antes {changed[:6]}")
    missing = [k for k in now if k not in saved]
    check(not missing, f"Jogo ou modo novo sem resumo guardado {missing[:6]}")
    check(not errors, f"Sem erros {errors[:2]}")
    b.close()
print("\nFALHAS:", fails or "nenhuma")
