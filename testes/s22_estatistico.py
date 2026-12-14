"""Quebra-cabeça estatístico: gerador (regras em 300+ sementes por nível), partidas completas por toque, arraste e teclado,
conjunto errado e troca, as 3 dicas, rascunho (foco), salvar e retomar, partida salva estragada, professor, BNCC,
layout sem rolagem (320 a 1280 px, deitado), alvos de 44 px, contraste claro e escuro e console sem erros."""
from playwright.sync_api import sync_playwright
from base import BASE, new_page, launch, ready
fails = []
def check(ok, msg):
    print(("OK   " if ok else "FALHA ") + msg, flush=True)
    if not ok: fails.append(msg)

I = "JM.catalog.byId('mmm').internals"
SLUG = "quebra-cabeca-estatistico"

def go(page, route):
    page.evaluate(f"location.hash = '#/{route}'"); page.wait_for_timeout(400)
    b = page.locator("#pergunta-botoes button", has_text="Começar nova")
    if b.count() and b.is_visible(): b.click(); page.wait_for_timeout(250)

def slot_sel(s, k): return f".mm-set[data-set='{s}'] .mm-hit--slot[data-kind='{k}']"
def piece_sel(p): return f"#mmm-bandeja [data-piece='{p}']"
def count(page): return page.evaluate(f"{I}.state.count")
def pid(page, k, s): return page.evaluate(f"{I}.pieceId({k}, {s})")

def drag(page, src, dst):
    a = page.locator(src).bounding_box(); z = page.locator(dst).bounding_box()
    x0, y0 = a['x'] + a['width'] / 2, a['y'] + a['height'] / 2
    x1, y1 = z['x'] + z['width'] / 2, z['y'] + z['height'] / 2
    page.mouse.move(x0, y0); page.mouse.down()
    for t in range(1, 11): page.mouse.move(x0 + (x1 - x0) * t / 10, y0 + (y1 - y0) * t / 10); page.wait_for_timeout(12)
    page.mouse.up(); page.wait_for_timeout(80)

# Contraste (WCAG) de textos e contornos do jogo, com as cores calculadas pelo navegador (inclusive color-mix)
CONTRAST = """() => {
  const parse = (c) => { if (c.startsWith('color(')) { const m = c.match(/[\\d.]+/g).map(Number); return m.slice(0, 3).map((v) => v * 255); }
    return c.match(/[\\d.]+/g).map(Number).slice(0, 3); };
  const lum = (rgb) => { const v = rgb.map((x) => x / 255).map((x) => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const ratio = (a, b) => { const x = lum(parse(a)), y = lum(parse(b)); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const bg = (el) => { while (el) { const c = getComputedStyle(el).backgroundColor; const m = c.match(/[\\d.]+/g).map(Number); if (m.length < 4 || m[3] >= .5) return c; el = el.parentElement; } return getComputedStyle(document.body).backgroundColor; };
  const out = [];
  const need = (what, v, min) => { if (v < min) out.push(`${what} ${v.toFixed(2)}<${min}`); };
  const fill = (el) => getComputedStyle(el).fill;
  // textos no SVG contra a forma de baixo
  document.querySelectorAll('#mmm-mesa .mm-set').forEach((set) => {
    set.querySelectorAll('.mm-slot').forEach((slot) => {
      const t = slot.nextElementSibling; need(`texto "${t.textContent}"`, ratio(fill(t), fill(slot)), 4.5);
      if (t.nextElementSibling?.classList.contains('mm-kind')) need('rótulo', ratio(fill(t.nextElementSibling), fill(slot)), 4.5);
      if (slot.classList.contains('is-empty')) need('contorno do espaço vazio', ratio(getComputedStyle(slot).stroke, fill(slot)), 3);
    });
    need('dados', ratio(fill(set.querySelector('.mm-data-text')), fill(set.querySelector('.mm-data'))), 4.5);
    const n = set.querySelector('.mm-bubble-n'); if (n) need('bolinha', ratio(fill(n), fill(set.querySelector('.mm-bubble'))), 4.5);
  });
  document.querySelectorAll('#mmm-bandeja .mm-piece:not(.is-used)').forEach((b) => {
    const shape = b.querySelector('.mm-piece-shape');
    need('número da peça', ratio(fill(b.querySelector('.mm-piece-num')), fill(shape)), 4.5);
    need('peça contra a bandeja', Math.max(ratio(fill(shape), bg(b)), ratio(getComputedStyle(shape).stroke, bg(b))), 3);
  });
  document.querySelectorAll('.screen:not([hidden]) .mm-tip, .screen:not([hidden]) .mm-tip b, .mm-row-name, .mm-tray .tray-title, .mm-left, .screen:not([hidden]) .game-tag:not([hidden])').forEach((el) => {
    need(`"${el.textContent.slice(0, 14)}"`, ratio(getComputedStyle(el).color, bg(el)), 4.5);
  });
  return out;
}"""

with sync_playwright() as p:
    b = launch(p)
    ctx, page, errors = new_page(b, 360, 780, True); page.set_default_timeout(5000)
    page.goto(BASE); ready(page)

    # ---------- (a) Gerador: 320 sementes por nível, as 6 regras
    res = page.evaluate(f"""(() => {{
      const g = {I}; const out = {{ bad: [], total: 0, halfMean: 0, halfMed: 0, unsorted: 0, sizes: {{}} }};
      for (const lv of ['facil', 'medio', 'dificil']) for (let k = 0; k < 320; k++) {{
        const L = g.LEVELS[lv]; const sets = g.makeSets(lv, JM.rng.fromSeed(`s22-${{lv}}-${{k}}`)); out.total++;
        const tag = `${{lv}}/${{k}}`;
        if (sets.length !== L.count) out.bad.push(`${{tag}}: ${{sets.length}} conjuntos`);
        const st = sets.map((d) => g.stats(d));
        sets.forEach((d, i) => {{
          const s = st[i]; out.sizes[d.length] = 1;
          if (d.length < L.n[0] || d.length > L.n[1] || d.some((v) => !Number.isInteger(v) || v < 1 || v > L.max)) out.bad.push(`${{tag}}: dados fora da faixa`);
          const cnt = {{}}; d.forEach((v) => {{ cnt[v] = (cnt[v] || 0) + 1; }});
          const top = Math.max(...Object.values(cnt));
          if (top < 2 || Object.values(cnt).filter((c) => c === top).length !== 1 || cnt[s.mode] !== top) out.bad.push(`${{tag}}: moda`);
          const mean = d.reduce((a, b) => a + b, 0) / d.length;
          const sorted = [...d].sort((a, b) => a - b); const n = d.length;
          const med = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
          if (Math.abs(mean - s.mean) > 1e-9 || med !== s.median) out.bad.push(`${{tag}}: contas`);
          const unit = L.half ? 2 : 1;
          if (Math.abs(mean * unit - Math.round(mean * unit)) > 1e-9 || (med * unit) % 1) out.bad.push(`${{tag}}: média/mediana ${{mean}} ${{med}}`);
          if (new Set([s.mode, s.mean, s.median]).size !== 3) out.bad.push(`${{tag}}: medidas iguais no conjunto`);
          if (d.some((v, j) => j && v < d[j - 1])) out.unsorted++;
        }});
        for (const key of ['mode', 'mean', 'median']) if (new Set(st.map((s) => s[key])).size !== st.length) out.bad.push(`${{tag}}: ${{key}} repetida entre conjuntos`);
        if (L.half) {{
          if (!st.some((s) => s.mean % 1)) out.bad.push(`${{tag}}: nenhuma média com ,5`); else out.halfMean++;
          if (!st.some((s) => s.median % 1)) out.bad.push(`${{tag}}: nenhuma mediana com ,5`); else out.halfMed++;
        }}
      }}
      out.same = JSON.stringify(g.makeSets('medio', JM.rng.fromSeed('igual'))) === JSON.stringify(g.makeSets('medio', JM.rng.fromSeed('igual')));
      out.fmt = [g.fmt(14.5), g.fmt(7)];
      return out;
    }})()""")
    check(not res['bad'] and res['total'] == 960, f"{res['total']} partidas sorteadas cumprem as regras 1 a 5 {res['bad'][:5]}")
    check(res['halfMean'] == 640 and res['halfMed'] == 640, "Médio e Difícil: sempre uma média e uma mediana com ,5")
    check(res['same'], "Mesma semente, mesma partida")
    check(res['fmt'] == ['14,5', '7'] and res['unsorted'] > 2000, f"Vírgula decimal e dados desordenados ({res['unsorted']} conjuntos fora de ordem)")

    # ---------- Carta, subtítulo e tela inicial
    go(page, SLUG)
    got = page.evaluate("[...document.querySelectorAll('#carta-opcoes fieldset')].map((f) => [f.querySelector('legend').textContent, [...f.querySelectorAll('.chip-label')].map((l) => l.textContent)])")
    check(got == [['Dificuldade', ['Fácil', 'Médio', 'Difícil']]], f"Carta só com Dificuldade {got}")
    check(page.is_visible('#carta-nota') and 'Fácil: 3 conjuntos' in page.text_content('#carta-nota'), "Carta com a frase dos níveis")
    codes = page.locator("#menu-bncc .bncc-code").all_text_contents()
    check(codes == ['EF07MA35', 'EF08MA25'], f"BNCC do jogo {codes}")
    check('tendência central' in page.text_content('#menu-bncc-nota'), "BNCC: nota do jogo")

    # ---------- (b) Partida completa por toque (Fácil, celular)
    go(page, f"{SLUG}/facil")
    tags = page.evaluate("[...document.querySelectorAll('.screen:not([hidden]) .game-tag:not([hidden])')].map((e) => e.textContent).join(' · ')")
    check(tags == 'Fácil · 3 conjuntos', f"Subtítulo '{tags}'")
    check(page.text_content('#mmm-status') == 'Toque numa peça e depois no espaço certo.', "Linha de instrução inicial")
    check(page.locator('.mm-set').count() == 3 and page.locator('#mmm-bandeja .mm-piece').count() == 9 and page.text_content('#mmm-restantes') == '9 de 9', "Fácil: 3 conjuntos e 9 peças")
    n = count(page)
    first = pid(page, 2, 0)
    page.locator(piece_sel(first)).tap(); page.wait_for_timeout(80)
    check('Peça de mediana' in page.text_content('#mmm-status') and page.get_attribute(piece_sel(first), 'aria-pressed') == 'true', "Escolher peça: linha muda e peça marcada")
    targets = page.evaluate("[...document.querySelectorAll('#mmm-mesa .mm-slot.is-target')].length")
    check(targets == n, f"Só os espaços de mediana viram alvo ({targets})")
    page.locator(slot_sel(1, 0)).tap(); page.wait_for_timeout(80)
    check(page.evaluate(f"{I}.state.slots[1][0]") is None and 'mediana' in page.text_content('#mmm-status'), "Espaço de outro tipo não aceita a peça")
    for s in range(n):
        for k in range(3):
            page.locator(piece_sel(pid(page, k, s))).tap(); page.wait_for_timeout(40)
            page.locator(slot_sel(s, k)).tap(); page.wait_for_timeout(60)
        if s == 0:
            check(page.evaluate(f"{I}.setState(0)") == 'ok' and page.locator(slot_sel(0, 0)).is_disabled(), "Conjunto certo fica verde e trava")
    page.wait_for_timeout(1000)
    check(page.is_visible('#vitoria') and page.text_content('#vitoria-texto') == 'Você completou o Quebra-cabeça estatístico.', "Vitória por toque (Fácil)")
    check(page.text_content('#vitoria [data-action="novo-modo"]') == 'Trocar dificuldade' and page.locator('#vitoria-arte svg text').count() > 0, "Vitória: Trocar dificuldade e peça com números")
    check(page.evaluate("JM.records.get('mmm:facil')") is not None, "Recorde guardado")
    page.evaluate("JM.dialogs.closeAll()")
    ctx.close()

    # ---------- (b) por arraste (Médio, mouse) e (c) peça errada
    ctx, page, errors = new_page(b, 1280, 800); page.set_default_timeout(5000)
    page.goto(BASE); ready(page)
    go(page, f"{SLUG}/medio")
    n = count(page)
    check(n == 4 and page.text_content('#mmm-restantes') == '12 de 12', "Médio: 4 conjuntos e 12 peças")
    # conjunto 2 (índice 1) com a mediana do conjunto 3: fica vermelho
    drag(page, piece_sel(pid(page, 0, 1)), slot_sel(1, 0))
    drag(page, piece_sel(pid(page, 1, 1)), slot_sel(1, 1))
    check(page.evaluate(f"{I}.state.slots[1][0]") == pid(page, 0, 1), "Arrastar a peça até o espaço encaixa")
    drag(page, piece_sel(pid(page, 2, 2)), slot_sel(1, 2))
    st = page.evaluate(f"{I}.setState(1)")
    msg = page.text_content('#mmm-status')
    check(st == 'bad' and msg == 'Conjunto 2: tem peça errada. Troque e confira.' and page.get_attribute('#mmm-status', 'data-tone') == 'bad', f"Conjunto errado fica vermelho e avisa ({msg})")
    check(page.evaluate(f"{I}.state.slots[1]") == [pid(page, 0, 1), pid(page, 1, 1), pid(page, 2, 2)], "Peças continuam no lugar (o jogo não diz qual está errada)")
    # trocar: a peça certa por cima da errada (a errada volta para a mão)
    drag(page, piece_sel(pid(page, 2, 1)), slot_sel(1, 2))
    check(page.evaluate(f"{I}.setState(1)") == 'ok' and page.locator(slot_sel(1, 2)).is_disabled(), "Trocar a peça: verde e trava")
    check(page.locator(piece_sel(pid(page, 2, 2))).is_enabled(), "Peça errada voltou para a mão")
    # tocar numa peça encaixada (conjunto não conferido) devolve
    drag(page, piece_sel(pid(page, 0, 0)), slot_sel(0, 0))
    page.click(slot_sel(0, 0)); page.wait_for_timeout(80)
    check(page.evaluate(f"{I}.state.slots[0][0]") is None, "Tocar na peça encaixada devolve à mão")
    # arrastar de um espaço de volta para a bandeja
    drag(page, piece_sel(pid(page, 0, 0)), slot_sel(0, 0))
    drag(page, slot_sel(0, 0), '#mmm-bandeja-area .mm-tray-head')
    check(page.evaluate(f"{I}.state.slots[0][0]") is None, "Arrastar do espaço para a bandeja devolve")
    for s in range(n):
        for k in range(3):
            if page.evaluate(f"{I}.state.slots[{s}][{k}]") is None:
                drag(page, piece_sel(pid(page, k, s)), slot_sel(s, k))
    page.wait_for_timeout(1000)
    check(page.is_visible('#vitoria'), "Vitória por arraste (Médio)")
    check(not errors, f"Computador sem erros {errors[:2]}")
    ctx.close()

    # ---------- (b) por teclado (Difícil) e setas
    ctx, page, errors = new_page(b, 1280, 800); page.set_default_timeout(5000)
    page.goto(BASE); ready(page)
    go(page, f"{SLUG}/dificil")
    n = count(page)
    page.focus(slot_sel(0, 0)); page.keyboard.press('ArrowDown')
    check(page.evaluate("document.activeElement.matches('.mm-set[data-set=\"1\"] .mm-hit--data')"), "Seta para baixo: do espaço para a peça de dados de baixo")
    page.keyboard.press('ArrowDown'); page.keyboard.press('ArrowRight')
    check(page.evaluate("document.activeElement.matches('.mm-set[data-set=\"1\"] .mm-hit--slot[data-kind=\"2\"]')"), "Setas andam entre os espaços (para baixo cai no do meio; para a direita, Mediana)")
    label = page.get_attribute(slot_sel(1, 2), 'aria-label')
    check(label == 'Espaço de mediana do conjunto 2, vazio', f"Nome do espaço: {label}")
    plabel = page.get_attribute(piece_sel(pid(page, 0, 0)), 'aria-label')
    check(plabel.startswith('Peça de moda, valor ') and plabel.endswith(', não usada'), f"Nome da peça: {plabel}")
    page.focus(piece_sel(pid(page, 1, 0))); page.keyboard.press('Enter'); page.wait_for_timeout(50)
    page.keyboard.press('Escape'); page.wait_for_timeout(50)
    check(page.evaluate(f"{I}.state.selected") is None, "Esc cancela a escolha")
    for s in range(n):
        for k in range(3):
            page.focus(piece_sel(pid(page, k, s))); page.keyboard.press('Enter'); page.wait_for_timeout(30)
            page.focus(slot_sel(s, k)); page.keyboard.press(' ' if k == 1 else 'Enter'); page.wait_for_timeout(40)
    page.wait_for_timeout(1000)
    check(page.is_visible('#vitoria'), "Vitória por teclado (Difícil)")
    check(not errors, f"Teclado sem erros {errors[:2]}")
    ctx.close()

    # ---------- (d) dicas, (e) rascunho, (f) salvar e retomar
    ctx, page, errors = new_page(b, 360, 780, True); page.set_default_timeout(5000)
    page.goto(BASE); ready(page)
    go(page, f"{SLUG}/medio")
    page.locator('.mm-set[data-set="2"] .mm-hit--data').tap(); page.wait_for_timeout(300)
    d = page.evaluate("""(() => { const d = document.getElementById('mmm-rascunho'); return { open: d.open, title: d.querySelector('#mmm-rascunho-conjunto').textContent,
      chips: [...d.querySelectorAll('#mmm-rascunho-dados li')].map((l) => Number(l.textContent)), focus: d.contains(document.activeElement),
      order: d.querySelector('#mmm-rascunho-ordem').hidden, defs: d.querySelectorAll('.mm-def dt').length }; })()""")
    data2 = page.evaluate(f"{I}.state.sets[2]")
    check(d['open'] and d['title'] == 'Conjunto 3' and d['chips'] == data2 and d['focus'] and d['order'] and d['defs'] == 3, f"Rascunho abre com os dados em fichas e o foco dentro {d}")
    check(page.evaluate("JM.session.current.running"), "O cronômetro continua com o rascunho aberto")
    for _ in range(6): page.keyboard.press('Tab')
    check(page.evaluate("document.getElementById('mmm-rascunho').contains(document.activeElement)"), "Foco preso no rascunho")
    page.keyboard.press('Escape'); page.wait_for_timeout(150)
    check(not page.evaluate("document.getElementById('mmm-rascunho').open") and page.evaluate("document.activeElement.matches('.mm-set[data-set=\"2\"] .mm-hit--data')"), "Esc fecha e devolve o foco à peça de dados")
    # Dica 1: ordena (no primeiro conjunto incompleto)
    page.click('.screen:not([hidden]) .game-dock [data-hint]'); page.wait_for_timeout(300)
    st0 = page.evaluate(f"{I}.state.info[0]")
    h = page.evaluate("""(() => { const d = document.getElementById('mmm-rascunho'); return { open: d.open, set: d.querySelector('#mmm-rascunho-conjunto').textContent,
      sorted: [...d.querySelectorAll('#mmm-rascunho-ordenados li')].map((l) => Number(l.textContent)), mids: [...d.querySelectorAll('#mmm-rascunho-ordenados li.is-mid')].length,
      mean: d.querySelector('#mmm-rascunho-media').hidden }; })()""")
    check(h['open'] and h['set'] == 'Conjunto 1' and h['sorted'] == st0['sorted'] and h['mids'] == (1 if st0['n'] % 2 else 2) and h['mean'], f"Dica 1: dados em ordem crescente e o meio marcado {h}")
    check(page.text_content('.screen:not([hidden]) .dock-badge') == '1', "Dica 1 conta 1")
    page.click('#mmm-rascunho [data-close]'); page.wait_for_timeout(150)
    check(page.evaluate("document.activeElement.matches('[data-hint]')"), "Voltar ao jogo devolve o foco ao botão Dica")
    page.click('.screen:not([hidden]) .game-dock [data-hint]'); page.wait_for_timeout(300)
    mean = page.text_content('#mmm-rascunho-media')
    check(f"soma = {st0['sum']} · {st0['n']} dados · {st0['sum']} ÷ {st0['n']}" in mean and page.is_visible('#mmm-rascunho-media'), f"Dica 2: conta da média sem o resultado ({mean})")
    page.click('#mmm-rascunho [data-close]'); page.wait_for_timeout(150)
    page.click('.screen:not([hidden]) .game-dock [data-hint]'); page.wait_for_timeout(300)
    blink = page.evaluate(f"{I}.state.blink")
    right = pid(page, 0, 0)
    check(blink == {'piece': right, 'set': 0, 'kind': 0} and page.locator(f"{piece_sel(right)}.is-hint").count() == 1 and page.locator('#mmm-mesa .mm-slot.is-hint').count() == 1,
          f"Dica 3: a peça certa e o espaço piscam {blink}")
    page.locator(slot_sel(0, 0)).tap(); page.wait_for_timeout(100)
    check(page.evaluate(f"{I}.state.slots[0][0]") == right and page.evaluate(f"{I}.state.blink") is None, "Tocar no espaço que pisca encaixa a peça da dica")
    page.click('.screen:not([hidden]) .game-dock [data-hint]'); page.wait_for_timeout(300)
    check(page.evaluate(f"{I}.state.blink") == {'piece': pid(page, 1, 0), 'set': 0, 'kind': 1} and page.text_content('.screen:not([hidden]) .dock-badge') == '4', "Depois da 3ª, a dica pisca o próximo espaço vazio")
    # salvar, sair e retomar
    page.locator(piece_sel(pid(page, 2, 3))).tap(); page.locator(slot_sel(3, 2)).tap(); page.wait_for_timeout(100)
    before = page.evaluate("JSON.stringify(JM.session.current.def.getState())")
    page.wait_for_timeout(400)
    go(page, '')
    go(page, SLUG)
    check(page.text_content('#carta-jogar').strip() == 'Continuar partida', "Carta mostra Continuar partida")
    page.reload(); ready(page)
    page.evaluate(f"location.hash = '#/{SLUG}/medio'"); page.wait_for_timeout(400)
    page.locator("#pergunta-botoes button", has_text="Continuar").click(); page.wait_for_timeout(300)
    after = page.evaluate("JSON.stringify(JM.session.current.def.getState())")
    check(before == after and page.text_content('.screen:not([hidden]) .dock-badge') == '4', "Partida retomada igual (peças, dicas e escolha)")
    check(page.evaluate(f"{I}.state.slots[3][2]") == pid(page, 2, 3) and page.locator(piece_sel(pid(page, 2, 3))).is_disabled(), "Peça encaixada continua no lugar")
    # recomeçar: mesma partida, tudo na mão
    sets = page.evaluate(f"JSON.stringify({I}.state.sets)")
    page.click('.screen:not([hidden]) .game-dock [data-restart]'); page.wait_for_timeout(150)
    page.locator("#pergunta-botoes button", has_text="Recomeçar").click(); page.wait_for_timeout(200)
    check(page.evaluate(f"JSON.stringify({I}.state.sets)") == sets and page.text_content('#mmm-restantes') == '12 de 12', "Recomeçar: mesma partida, peças na mão")
    # partida salva estragada
    for bad in ['{}', 'null', '"lixo"', '{"puzzle": {"level": "medio", "sets": [[1,1,1]]}}']:
        page.evaluate(f"""JM.saves.set('mmm:medio', {{ v: 4, game: 'mmm', config: {{ mode: null, difficulty: 'medio', seed: 'X1', challengeType: 'livre', challengeKey: null }}, ms: 3000, hints: 0, state: JSON.parse('{bad}'), savedAt: Date.now() }})""")
        go(page, '')
        page.evaluate(f"location.hash = '#/{SLUG}/medio'"); page.wait_for_timeout(400)
        btn = page.locator("#pergunta-botoes button", has_text="Continuar")
        if btn.count() and btn.is_visible(): btn.click(); page.wait_for_timeout(300)
        ok = page.evaluate(f"document.body.dataset.screen === 'jogo-mmm' && {I}.state.sets.length === 4 && document.querySelectorAll('#mmm-bandeja .mm-piece:not(:disabled)').length === 12")
        check(ok, f"Partida salva estragada ({bad}) cai numa partida nova")
    check(not errors, f"Celular sem erros {errors[:2]}")
    ctx.close()

    # ---------- (g) Professor e desafio do dia
    ctx, page, errors = new_page(b); page.set_default_timeout(5000)
    page.goto(BASE + "#/professor"); ready(page); page.wait_for_timeout(300)
    page.select_option("#prof-jogo", "mmm"); page.wait_for_timeout(100)
    check(page.is_hidden("#prof-modo-campo") and page.is_visible("#prof-nivel-campo"), "Professor: só dificuldade")
    page.select_option("#prof-nivel", "facil")
    check(page.locator("#prof-bncc-lista .bncc-code").all_inner_texts() == ['EF07MA35', 'EF08MA25'], "Professor: BNCC do jogo")
    page.click("#prof-form button[type=submit]"); page.wait_for_timeout(250)
    code = page.text_content("#prof-codigo"); link = page.input_value("#prof-link")
    import re
    check(re.fullmatch(r"QE-FAC-\d{4}", code) is not None and link.endswith(f"?game=estatistico&diff=facil&seed=PROF{code[-4:]}"), f"Código {code} e link {link}")
    page.goto(BASE + f"#/desafio/{code}"); page.wait_for_timeout(500)
    a = page.evaluate(f"JSON.stringify({I}.state.sets)")
    check(page.evaluate("JM.session.current.config.difficulty") == 'facil' and page.locator('.mm-set').count() == 3, "Código abre a partida certa")
    ctx2, page2, errors2 = new_page(b, 390, 844, True)
    page2.goto(link); ready(page2); page2.wait_for_timeout(600)
    check(page2.evaluate(f"JSON.stringify({I}.state.sets)") == a, "Link do professor abre a mesma partida em outro aparelho")
    ctx2.close()
    page.goto(BASE); ready(page)
    t = page.evaluate("JM.challenges.parseCode(%r)" % code.lower().replace('-', ' '))
    check(t and t['game'] == 'mmm', "Código digitado em minúsculas e com espaços")
    days = page.evaluate("[...Array(9)].map((_, k) => JM.challenges.daily(new Date(2026, 0, 1 + k)).game)")
    check('mmm' in days and len(set(days)) == 9, f"Entra no rodízio do desafio do dia {days}")
    check(page.evaluate("JM.catalog.list().length") == 9 and page.evaluate("JM.catalog.list()[8].id") == 'mmm', "Nono jogo do carrossel")
    check(not errors, f"Professor sem erros {errors[:2]}")
    ctx.close()

    # ---------- (h) Layout, alvos e contraste
    SIZES = [(320, 640), (360, 700), (360, 780), (412, 915), (844, 390), (1280, 800)]
    for w, h in SIZES:
        for scheme in (('light', 'dark') if (w, h) in ((360, 780), (1280, 800)) else ('light',)):
            mobile = w < 1000
            ctx, page, errors = new_page(b, w, h, mobile, scheme=scheme); page.set_default_timeout(5000)
            page.goto(BASE); ready(page)
            for lv in ('facil', 'medio', 'dificil'):
                go(page, f"{SLUG}/{lv}")
                # uma peça encaixada, um conjunto errado e uma peça escolhida: estados que mais ocupam espaço
                page.evaluate(f"(() => {{ const g = {I}; g.place(g.pieceId(0, 1), 1, 0); g.place(g.pieceId(1, 1), 1, 1); g.place(g.pieceId(2, 0), 1, 2); }})()")
                page.locator(piece_sel(pid(page, 0, 0))).click(); page.wait_for_timeout(120)
                m = page.evaluate("""(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); const scr = document.querySelector('.screen:not([hidden])');
                  const vis = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
                  const small = [...scr.querySelectorAll('button:not(.mm-hit), a[href]')].filter(vis).filter((el) => { const b = el.getBoundingClientRect(); return b.width < 43.5 || b.height < 43.5; })
                    .map((el) => (el.className || el.tagName) + ' ' + Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height));
                  const tip = document.querySelector('#mmm-status');
                  const dock = scr.querySelector('.game-dock .dock-main').getBoundingClientRect();
                  return { vscroll: document.documentElement.scrollHeight - innerHeight, hscroll: document.documentElement.scrollWidth - innerWidth,
                    board: r('#mmm-mesa').bottom, tray: [r('#mmm-bandeja-area').top, r('#mmm-bandeja-area').bottom, r('#mmm-bandeja-area').left], dock: [dock.top, dock.left],
                    boardRight: r('#mmm-mesa').right, tipFits: tip.scrollWidth <= tip.clientWidth + 1, small,
                    setW: Math.round(r('.mm-set').width), slotW: Math.round(r('.mm-hit--slot').width) }; })()""")
                tag = f"{w}x{h} {scheme} {lv}"
                land = w > h and mobile
                inside = m['board'] <= h and m['tray'][1] <= h
                if land: inside = inside and m['tray'][2] >= m['boardRight'] - 1
                elif w < 1000: inside = inside and m['board'] <= m['tray'][0] and m['tray'][1] <= m['dock'][0]
                check(m['vscroll'] <= 1 and m['hscroll'] <= 1 and inside, f"{tag}: mesa, bandeja e rodapé sem rolar {m['vscroll']},{m['hscroll']} {m['board']:.0f}/{m['tray']} dock {m['dock']}")
                check(not m['small'], f"{tag}: alvos de 44 px {m['small'][:3]}")
                check(m['tipFits'], f"{tag}: instrução numa linha só")
                check(m['slotW'] >= 44, f"{tag}: espaços com pelo menos 44 px de largura ({m['slotW']})")
                if w >= 1000: check(m['setW'] <= 440 and m['tray'][2] >= m['boardRight'], f"{tag}: mesa e bandeja lado a lado, sem esticar ({m['setW']} px)")
                c = page.evaluate(CONTRAST)
                check(not c, f"{tag}: contraste {c[:4]}")
                page.evaluate("JM.session.leave(); JM.saves.remove('mmm:" + lv + "')")
            if (w, h) == (360, 780):
                go(page, f"{SLUG}/medio")
                page.locator('.mm-set[data-set="0"] .mm-hit--data').click(); page.wait_for_timeout(300)
                box = page.locator('#mmm-rascunho').bounding_box()
                check(abs(box['y'] + box['height'] - h) <= 1 and box['width'] >= w - 1, f"{scheme}: rascunho sobe da base {box}")
                page.keyboard.press('Escape'); page.wait_for_timeout(100)
                page.evaluate("JM.dialogs.open('ajuda-mmm')"); page.wait_for_timeout(250)
                steps = page.locator('#ajuda-mmm .help-steps li').count()
                check(steps == 3 and page.text_content('#ajuda-mmm-titulo').startswith('Como jogar'), "Como jogar: 3 passos")
                page.evaluate("JM.dialogs.closeAll()")
            check(not errors, f"{w}x{h} {scheme}: sem erros no console {errors[:2]}")
            ctx.close()

    # arrastar com o dedo (toque de verdade) no celular
    ctx, page, errors = new_page(b, 360, 780, True); page.set_default_timeout(5000)
    page.goto(BASE); ready(page); go(page, f"{SLUG}/medio")
    cdp = ctx.new_cdp_session(page)
    a = page.locator(piece_sel(pid(page, 1, 2))).bounding_box(); z = page.locator(slot_sel(2, 1)).bounding_box()
    x0, y0, x1, y1 = a['x'] + a['width'] / 2, a['y'] + a['height'] / 2, z['x'] + z['width'] / 2, z['y'] + z['height'] / 2
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0}]})
    for k in range(1, 13):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * k / 12, 'y': y0 + (y1 - y0) * k / 12}]}); page.wait_for_timeout(16)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); page.wait_for_timeout(200)
    check(page.evaluate(f"{I}.state.slots[2][1]") == pid(page, 1, 2) and page.evaluate("scrollY") == 0, "Arrastar com o dedo encaixa, sem rolar a página")
    check(not errors, f"Toque sem erros {errors[:2]}")
    ctx.close()
    b.close()
print("\nFALHAS:", fails or "nenhuma")
