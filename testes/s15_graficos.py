"""Dominó dos gráficos: geradores (fila única, dados distintos), partida, salvar/retomar, dicas, professor, BNCC e layout."""
import sys, json
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
fails = []
def check(ok, msg):
    print(("OK   " if ok else "FALHA ") + msg)
    if not ok: fails.append(msg)

with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b)
    page.goto(BASE); ready(page)

    # ---------- Geradores: 60 sementes × 3 modos × 3 níveis
    res = page.evaluate("""(() => {
      const g = JM.catalog.byId('gra').internals;
      const out = { bad: [], total: 0, types: {}, themes: {} };
      const sum = (l) => l.reduce((a, b) => a + b, 0);
      for (const mode of ['dados', 'tabela', 'uso']) for (const lv of ['facil', 'medio', 'dificil']) for (let s = 0; s < 60; s++) {
        out.total++;
        const pz = g.createPuzzle(mode, lv, JM.rng.fromSeed(`t${s}${mode}${lv}`));
        const n = g.COUNTS[lv];
        const all = [pz.start, pz.end, ...pz.pieces.flatMap((p) => p.halves)];
        const tag = `${mode}/${lv}/${s}`;
        if (pz.pieces.length !== n) out.bad.push(`${tag}: ${pz.pieces.length} peças`);
        const keys = {};
        all.forEach((r) => { keys[r.key] = (keys[r.key] || 0) + 1; });
        if (Object.keys(keys).length !== n + 1 || Object.values(keys).some((c) => c !== 2)) out.bad.push(`${tag}: cada valor deve aparecer 2 vezes`);
        // a fila na ordem montada fecha
        let left = pz.start;
        pz.pieces.forEach((p, i) => { if (!g.same(left, p.halves[0])) out.bad.push(`${tag}: encontro ${i}`); left = p.halves[1]; });
        if (!g.same(left, pz.end)) out.bad.push(`${tag}: fim`);
        // as duas formas de cada valor são diferentes
        const byKey = {};
        all.forEach((r) => (byKey[r.key] = byKey[r.key] || []).push(r));
        Object.values(byKey).forEach(([a, c]) => {
          if (a.kind === c.kind && a.type === c.type) out.bad.push(`${tag}: duas formas iguais (${a.type})`);
          if (mode === 'tabela' && !(a.kind === 'table') !== (c.kind === 'table')) {}
          if (mode === 'tabela' && [a, c].filter((r) => r.kind === 'table').length !== 1) out.bad.push(`${tag}: precisa de 1 tabela`);
          if (mode === 'uso' && [a, c].filter((r) => r.kind === 'use').length !== 1) out.bad.push(`${tag}: precisa de 1 situação`);
          if (mode === 'dados' && (a.kind !== 'chart' || c.kind !== 'chart')) out.bad.push(`${tag}: só gráficos`);
          (out.types[`${mode}/${lv}`] = out.types[`${mode}/${lv}`] || new Set());
          [a, c].forEach((r) => out.types[`${mode}/${lv}`].add(r.kind === 'chart' ? r.type : r.kind + (r.style ? ':' + r.style : '')));
        });
        if (mode !== 'uso') {
          const L = g.LEVEL[lv];
          const sets = Object.values(byKey).map((pair) => pair[0].values);
          out.themes[pz.theme.title] = 1;
          sets.forEach((v) => {
            if (v.length !== L.cats) out.bad.push(`${tag}: categorias`);
            if (v.some((x) => x < L.step || x > L.max || x % L.step)) out.bad.push(`${tag}: valor fora da escala ${v}`);
          });
          for (let i = 0; i < sets.length; i++) for (let j = i + 1; j < sets.length; j++) {
            const a = sets[i], c = sets[j];
            const gap = sum(a.map((v, k) => Math.abs(v - c[k]))) / L.step;
            if (gap < L.minGap) out.bad.push(`${tag}: conjuntos parecidos demais`);
            const hasPie = all.some((r) => r.type === 'pie');
            if (hasPie && a.every((v, k) => v * sum(c) === c[k] * sum(a))) out.bad.push(`${tag}: setores iguais`);
            if (hasPie && lv === 'medio') {
              const rank = (u) => u.map((v, k) => [v, k]).sort((x, y) => y[0] - x[0]).map((q) => q[1]).join();
              if (rank(a) === rank(c)) out.bad.push(`${tag}: setores com a mesma ordem`);
            }
          }
          all.filter((r) => r.type === 'pie' && lv === 'dificil').forEach((r) => {
            if (![50, 100].includes(sum(r.values))) out.bad.push(`${tag}: total da pizza ${sum(r.values)}`);
          });
        }
      }
      Object.keys(out.types).forEach((k) => { out.types[k] = [...out.types[k]].sort(); });
      out.themes = Object.keys(out.themes);
      // mesma semente, mesma partida
      const a = JSON.stringify(g.createPuzzle('tabela', 'medio', JM.rng.fromSeed('igual')));
      const c = JSON.stringify(g.createPuzzle('tabela', 'medio', JM.rng.fromSeed('igual')));
      out.same = a === c;
      return out;
    })()""")
    check(not res["bad"], f"{res['total']} partidas sorteadas sem problema {res['bad'][:5]}")
    check(res["same"], "Mesma semente gera a mesma partida")
    print("     tipos:", json.dumps(res["types"], ensure_ascii=False))
    check("pie" in res["types"]["dados/medio"] and "pie" not in res["types"]["dados/facil"], "Setores só a partir do Médio")
    check("table:tally" in res["types"]["tabela/facil"] and "table:num" in res["types"]["tabela/dificil"], "Tabela de contagem no Fácil, com números depois")
    check(set(res["types"]["uso/dificil"]) >= {"hist", "scatter", "stack", "use"}, "Para que serve (Difícil): histograma, dispersão e empilhado")
    check(len(res["themes"]) == 7, f"Os 7 temas aparecem ({len(res['themes'])})")

    # ---------- Partida: montar a fila certa, vitória e recorde
    for mode in ["dados", "tabela", "uso"]:
        page.goto(BASE + f"#/domino-dos-graficos/{mode}/facil"); page.wait_for_timeout(400)
        n = page.locator("#gd-trilha .dom-slot").count()
        check(n == 4 and page.locator("#gd-bandeja .domino").count() == 4, f"{mode}: 4 espaços e 4 peças na mão")
        check(page.locator("#gd-tema").inner_text().strip() != "", f"{mode}: faixa do tema com instrução")
        charts = page.locator("#gd-trilha .gd-chart, #gd-bandeja .gd-chart").count()
        check(charts >= 4, f"{mode}: gráficos desenhados ({charts})")
        # coloca tudo pelo clique: seleciona a peça certa e toca no espaço
        for slot in range(n):
            page.evaluate(f"""(() => {{ const g = JM.catalog.byId('gra').internals; const s = g.state;
              s.selected = {slot}; if (s.flip[{slot}]) s.flip[{slot}] = false; g.render(); }})()""")
            page.click(f"#gd-trilha [data-slot='{slot}']")
            page.wait_for_timeout(60)
        page.wait_for_timeout(900)
        check(page.locator("#vitoria").is_visible(), f"{mode}: vitória ao fechar a fila")
        page.evaluate("JM.dialogs.closeAll()")
    rec = page.evaluate("JM.records.get('gra:dados:facil')")
    check(rec is not None, "Recorde guardado")

    # ---------- Fila errada acende vermelha; dica; salvar e retomar
    page.goto(BASE + "#/domino-dos-graficos/tabela/medio"); page.wait_for_timeout(400)
    page.evaluate("""(() => { const g = JM.catalog.byId('gra').internals; const s = g.state;
      const n = s.count; for (let p = 0; p < n; p++) { s.place[p] = (p + 1) % n; s.slotOf[(p + 1) % n] = p; } g.render(); })()""")
    check(page.locator("#gd-trilha").evaluate("e => e.classList.contains('is-wrong')"), "Fila errada fica vermelha")
    page.click("#gd-trilha .dom-slot .domino >> nth=0"); page.wait_for_timeout(80)
    page.click("#gd-devolver"); page.wait_for_timeout(100)
    check(page.locator("#gd-bandeja .domino").count() == 1, "Devolver à mão")
    page.click(".screen:not([hidden]) [data-hint]"); page.wait_for_timeout(200)
    check(page.locator("#gd-bandeja .domino.is-hint, #gd-trilha .domino.is-hint").count() == 1, "Dica faz uma peça piscar")
    before = page.evaluate("JSON.stringify(JM.catalog.byId('gra').internals.state.puzzle)")
    page.reload(); ready(page); page.wait_for_timeout(500)
    page.locator("#pergunta-botoes button", has_text="Continuar").click(); page.wait_for_timeout(400)
    after = page.evaluate("JSON.stringify(JM.catalog.byId('gra').internals.state.puzzle)")
    check(before == after, "Partida retomada depois de recarregar (mesmos gráficos)")
    check(page.locator("#gd-tema strong").count() == 1, "Tema reaparece ao retomar")

    # ---------- Menu, BNCC e professor
    page.goto(BASE + "#/domino-dos-graficos"); page.wait_for_timeout(300)
    tiles = page.evaluate("[...document.querySelectorAll('#carta-opcoes input[name=carta-modo]')].map(i => i.nextElementSibling.querySelector('.chip-label').textContent)")
    check(tiles == ["Gráfico e Gráfico", "Gráfico e Tabela", "Gráfico e Situação"], f"Modos na carta {tiles}")
    codes = page.locator("#menu-bncc .bncc-code").all_text_contents()
    check(codes == ["EF03MA27", "EF03MA28", "EF04MA27", "EF05MA24", "EF06MA32", "EF07MA37", "EF08MA23"], f"BNCC do jogo {codes}")
    where = page.locator("#menu-bncc .bncc-where").all_text_contents()
    check("Nos níveis Médio e Difícil" in where and "No nível Difícil" in where, f"Habilidades por nível {where}")
    page.goto(BASE + "#/professor"); page.wait_for_timeout(300)
    page.select_option("#prof-jogo", "gra"); page.wait_for_timeout(100)
    page.select_option("#prof-modo", "uso"); page.select_option("#prof-nivel", "dificil")
    page.click("#prof-form button[type=submit]"); page.wait_for_timeout(250)
    code = page.text_content("#prof-codigo")
    check(code.startswith("DG-USO-DIF-"), f"Código do professor ({code})")
    page.goto(BASE + f"#/desafio/{code}"); page.wait_for_timeout(400)
    check(page.evaluate("JM.session.current.config.mode") == "uso" and page.locator("#gd-trilha .dom-slot").count() == 8, "Código abre a partida certa")
    days = page.evaluate("[...Array(8)].map((_, k) => JM.challenges.daily(new Date(2026, 0, 1 + k)).game)")
    check("gra" in days and len(set(days)) == 8, f"Entra no rodízio do desafio do dia {days}")
    page.goto(BASE); ready(page)
    # Sem categorias: o jogo está no carrossel da tela inicial, com o nome completo
    page.evaluate("location.hash = '#/categoria/estatistica'"); page.wait_for_timeout(250)
    check(page.evaluate("document.body.dataset.screen") == "home" and page.evaluate("location.hash") in ("#/", ""), "Rota antiga de categoria volta para a tela inicial")
    for _ in range(9):
        if page.text_content("#carrossel-titulo") == "Dominó dos gráficos": break
        page.click("#carrossel-proximo"); page.wait_for_timeout(120)
    check(page.text_content("#carrossel-titulo") == "Dominó dos gráficos" and page.get_attribute("#btn-jogar", "href") == "#/domino-dos-graficos", "Peça no carrossel da tela inicial")
    check(not errors, f"Sem erros no console {errors[:3]}")
    ctx.close()

    # ---------- Layout: nada sai da tela
    for w, h in [(320, 640), (390, 844), (768, 1024), (1366, 900)]:
        ctx, page, errors = new_page(b, w, h, w < 700)
        page.goto(BASE); ready(page)
        for route in ["#/domino-dos-graficos", "#/domino-dos-graficos/dados/dificil", "#/domino-dos-graficos/tabela/dificil", "#/domino-dos-graficos/uso/medio"]:
            page.evaluate(f"location.hash = '{route}'"); page.wait_for_timeout(300)
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            check(over <= 1, f"{w}px {route}: sem rolagem para o lado ({over})")
        page.evaluate("JM.dialogs.open('ajuda-gra')"); page.wait_for_timeout(200)
        box = page.evaluate("(() => { const r = document.querySelector('#ajuda-gra-exemplo').getBoundingClientRect(); return [r.left, r.right]; })()")
        check(box[0] >= -1 and box[1] <= w + 1, f"{w}px ajuda: exemplo cabe {box}")
        check(not errors, f"{w}px sem erros {errors[:2]}")
        ctx.close()
    b.close()
print("\nFALHAS:", fails or "nenhuma")
