/* =====================================================================
   js/core/icons.js — cores e desenhos dos nove jogos
   ---------------------------------------------------------------------
   Cada desenho é um pedaço do próprio tabuleiro do jogo: peças brancas,
   contorno preto grosso e números pretos em negrito sobre a cor do jogo.
   JM.icons.art(def, pequeno): SVG 150 x 150 (pequeno = sem números e com
   traço mais grosso, para 40 a 90 px). O do Quebra-cabeça triangular usa
   var(--g) no buraco da moldura: o elemento que contém o desenho define
   --g com a cor do jogo (JM.icons.style(def) devolve esse style).
   Cor (--g) e texto por cima dela (--on) passam de 4,5:1.
   JM.icons.shapes guarda o desenho das peças do Quebra-cabeça
   estatístico (peça de dados e encaixes), usado também pelo jogo.
   ===================================================================== */
(function (JM) {
  'use strict';

  /** id do jogo → chave do desenho, cor e texto por cima da cor */
  const GAMES = {
    ms: { key: 'magic', color: '#ff3a3a', on: '#000' },
    tri: { key: 'tri', color: '#2f6fe4', on: '#fff' },
    pyr: { key: 'pyr', color: '#f2b807', on: '#000' },
    dom: { key: 'dom', color: '#0f9f8f', on: '#000' },
    tab: { key: 'tab', color: '#e0457b', on: '#000' },
    sud: { key: 'sud', color: '#6f4bd8', on: '#fff' },
    kak: { key: 'kak', color: '#f2782a', on: '#000' },
    gra: { key: 'gra', color: '#2f9e44', on: '#000' },
    mmm: { key: 'mmm', color: '#12a4c6', on: '#000' },
  };
  const INK = '#000';
  let clipCount = 0;

  /* ---------- Peças do Quebra-cabeça estatístico ----------
     piecePath: encaixe (ou peça solta) com furo em cima, onde entra o pino da
     peça de dados. Moda: pino para a direita. Média: furos dos dois lados.
     Mediana: pino para a esquerda. rh = raio do furo de cima, rk = raio do
     pino lateral, yk = altura do pino, c = raios dos cantos [↖, ↗, ↘, ↙].
     dataPath: peça de dados com três pinos semicirculares embaixo. */
  function piecePath(kind, x, y, w, h, rh, rk, yk, c) {
    const cx = x + w / 2;
    let d = `M${x + c[0]},${y} H${cx - rh} A${rh},${rh} 0 0 0 ${cx + rh},${y} H${x + w - c[1]}`;
    if (c[1]) d += ` A${c[1]},${c[1]} 0 0 1 ${x + w},${y + c[1]}`;
    if (kind === 'moda') d += ` V${y + yk - rk} A${rk},${rk} 0 0 1 ${x + w},${y + yk + rk}`;
    else if (kind === 'media') d += ` V${y + yk - rk} A${rk},${rk} 0 0 0 ${x + w},${y + yk + rk}`;
    d += ` V${y + h - c[2]}`;
    if (c[2]) d += ` A${c[2]},${c[2]} 0 0 1 ${x + w - c[2]},${y + h}`;
    d += ` H${x + c[3]}`;
    if (c[3]) d += ` A${c[3]},${c[3]} 0 0 1 ${x},${y + h - c[3]}`;
    if (kind === 'media') d += ` V${y + yk + rk} A${rk},${rk} 0 0 0 ${x},${y + yk - rk}`;
    else if (kind === 'mediana') d += ` V${y + yk + rk} A${rk},${rk} 0 0 1 ${x},${y + yk - rk}`;
    d += ` V${y + c[0]}`;
    if (c[0]) d += ` A${c[0]},${c[0]} 0 0 1 ${x + c[0]},${y}`;
    return `${d} Z`;
  }

  function dataPath(x, y, w, h, r, cr) {
    const cs = [0, 1, 2].map((i) => x + w / 6 + (i * w) / 3);
    let d = `M${x + cr},${y} H${x + w - cr} A${cr},${cr} 0 0 1 ${x + w},${y + cr} V${y + h}`;
    for (let i = 2; i >= 0; i--) d += ` H${cs[i] + r} A${r},${r} 0 0 1 ${cs[i] - r},${y + h}`;
    d += ` H${x + cr} A${cr},${cr} 0 0 1 ${x},${y + h - cr} V${y + cr} A${cr},${cr} 0 0 1 ${x + cr},${y} Z`;
    return d;
  }

  function ART(k, small = false) {
    if (k === "tri") k = "tri5"; // escolhido: peça pairando sobre a casa vazia
    const uid = `ic-clip-${++clipCount}`;
    const sw = small ? 6 : 2.5, sw2 = small ? 4 : 1.8, n = !small;
    const tx = (x, y, t, fs = 22, fill = INK) => (n ? `<text x="${x}" y="${y + fs * 0.36}" text-anchor="middle" font-family="Inter" font-weight="900" font-size="${fs}" fill="${fill}">${t}</text>` : "");
    const rect = (x, y, w, h, rx = 12, fill = "#fff") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${INK}" stroke-width="${sw}"/>`;
    let body = "";
    if (k === "magic") {
      const v = "816357492";
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) body += rect(2 + c * 52, 2 + r * 52, 44, 44) + tx(24 + c * 52, 24 + r * 52, v[r * 3 + c], 24);
    } else if (k === "pyr") {
      const row = (y, vals) => vals.map((t, i) => { const x = 75 - (vals.length * 44 + (vals.length - 1) * 3) / 2 + i * 47; return rect(x, y, 44, 38, 11) + tx(x + 22, y + 19, t, 21); }).join("");
      body = row(15, ["12"]) + row(57, ["5", "7"]) + row(99, ["2", "3", "4"]);
    } else if (k === "dom") {
      const half = (cx, cy, a, b) => (n ? `<g font-family="Inter" font-weight="900" font-size="22" text-anchor="middle"><text x="${cx}" y="${cy - 5}">${a}</text><rect x="${cx - 12}" y="${cy - 1.5}" width="24" height="3.4" rx="1.5" fill="${INK}"/><text x="${cx}" y="${cy + 24}">${b}</text></g>` : `<rect x="${cx - 13}" y="${cy - 3}" width="26" height="7" rx="3.5" fill="${INK}"/><circle cx="${cx}" cy="${cy - 15}" r="6.5" fill="${INK}"/><circle cx="${cx}" cy="${cy + 17}" r="6.5" fill="${INK}"/>`);
      const dm = (x, y, f1, f2) => `<rect x="${x}" y="${y}" width="118" height="64" rx="14" fill="#fff" stroke="${INK}" stroke-width="${sw}"/><path d="M${x + 59} ${y + 6} V${y + 58}" stroke="${INK}" stroke-width="${sw}"/>${half(x + 30, y + 31, f1[0], f1[1])}${half(x + 88, y + 31, f2[0], f2[1])}`;
      body = dm(3, 8, [3, 4], [1, 2]) + dm(29, 78, [2, 4], [1, 3]);
    } else if (k === "tab") {
      const P = small ? [[30, 48], [75, 48], [120, 48], [120, 105], [75, 105], [30, 105]] : [[28, 30], [75, 30], [122, 30], [122, 75], [75, 75], [28, 75], [28, 120], [75, 120], [122, 120]];
      const LAST = P.length - 1, CUR = small ? 2 : 3, R = small ? 21 : 20;
      body = `<path d="${P.map((p, i) => (i ? "L" : "M") + p.join(" ")).join(" ")}" fill="none" stroke="${INK}" stroke-width="${small ? 9 : 7}" stroke-linejoin="round"/>`;
      P.forEach(([x, y], i) => {
        const last = i === LAST, cur = i === CUR;
        body += `<circle cx="${x}" cy="${y}" r="${R}" fill="${cur ? INK : "#fff"}" stroke="${INK}" stroke-width="${sw}"/>`;
        if (last) body += `<path d="M${x - 6} ${y + 10} V${y - 10} H${x + 9} L${x + 4} ${y - 4} L${x + 9} ${y + 2} H${x - 6}" fill="${INK}" stroke="${INK}" stroke-width="${small ? 4 : 2.5}" stroke-linejoin="round"/>`;
        else body += tx(x, y, i + 1, 22, cur ? "#fff" : INK);
      });
    } else if (k === "sud") {
      const v = ["1", "", "", "4", "", "3", "2", "", "", "2", "3", "", "4", "", "", "1"];
      body = `<rect x="3" y="3" width="144" height="144" rx="14" fill="#fff"/>`;
      for (let i = 1; i < 4; i++) body += `<path d="M${3 + i * 36} 3 V147 M3 ${3 + i * 36} H147" stroke="${INK}" stroke-width="${i === 2 ? sw : sw2}"/>`;
      body += `<rect x="3" y="3" width="144" height="144" rx="14" fill="none" stroke="${INK}" stroke-width="${sw + (small ? 1 : .5)}"/>`;
      v.forEach((t, i) => { if (t) body += tx(21 + (i % 4) * 36, 21 + Math.floor(i / 4) * 36, t, 22); });
    } else if (k === "kak" && small) {
      body = `<defs><clipPath id="${uid}"><rect x="4" y="4" width="142" height="142" rx="16"/></clipPath></defs><g clip-path="url(#${uid})"><rect x="4" y="4" width="142" height="142" fill="#fff"/><rect x="4" y="4" width="142" height="48" fill="${INK}"/><rect x="4" y="4" width="48" height="142" fill="${INK}"/><path d="M4 4 L52 52" stroke="#fff" stroke-width="6"/><path d="M52 52 H146 M52 100 H146 M52 4 V146 M100 4 V146" stroke="${INK}" stroke-width="5"/></g><rect x="4" y="4" width="142" height="142" rx="16" fill="none" stroke="${INK}" stroke-width="6"/>`;
    } else if (k === "kak") {
      const kind = ["bl", "d7", "d9", "bl", "r8", "w", "w", "w", "r6", "w", "w", "w", "bl", "w", "w", "bl"];
      const vals = { 5: "3", 6: "5", 7: "1", 9: "2", 10: "1", 11: "3", 13: "4", 14: "2" };
      body = `<defs><clipPath id="${uid}"><rect x="3" y="3" width="144" height="144" rx="14"/></clipPath></defs><g clip-path="url(#${uid})"><rect x="3" y="3" width="144" height="144" fill="#fff"/>`;
      kind.forEach((t, i) => {
        const x = 3 + (i % 4) * 36, y = 3 + Math.floor(i / 4) * 36;
        if (t === "bl") body += `<rect x="${x}" y="${y}" width="36" height="36" fill="${INK}"/>`;
        else if (t !== "w") { body += `<rect x="${x}" y="${y}" width="36" height="36" fill="${INK}"/><path d="M${x} ${y} L${x + 36} ${y + 36}" stroke="#fff" stroke-width="${small ? 4 : 2}"/>`; if (n) body += `<text x="${t[0] === "d" ? x + 9 : x + 27}" y="${t[0] === "d" ? y + 31 : y + 14}" text-anchor="middle" font-family="Inter" font-weight="800" font-size="13" fill="#fff">${t.slice(1)}</text>`; }
        else if (vals[i]) body += tx(x + 18, y + 18, vals[i], 22);
      });
      for (let i = 1; i < 4; i++) body += `<path d="M${3 + i * 36} 3 V147 M3 ${3 + i * 36} H147" stroke="${INK}" stroke-width="${sw2}"/>`;
      body += `</g><rect x="3" y="3" width="144" height="144" rx="14" fill="none" stroke="${INK}" stroke-width="${sw + .5}"/>`;
    } else if (k === "gra") {
      body = rect(3, 3, 144, 144, 16);
      const bars = [[16, 42], [48, 26], [80, 86], [112, 60]];
      bars.forEach(([x, h]) => { body += `<rect x="${x}" y="${128 - h}" width="22" height="${h}" rx="5" fill="var(--g)" stroke="${INK}" stroke-width="${sw}"/>`; });
      body += `<path d="M10 128 H140" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round"/>` + tx(91, 128 - 86 - 12, "12", 18);
    } else if (k === "mmm") {
      // peça de dados (2 · 6 · 2 · 7 · 3) com os três encaixes embaixo; a Média, no meio, na cor do jogo
      const x0 = 12, W = 126, y0 = 14, DH = 46, SH = 56, col = W / 3, sw3 = small ? 6 : 3;
      ["moda", "media", "mediana"].forEach((kind, i) => {
        const d = piecePath(kind, x0 + i * col, y0 + DH, col, SH, 11, 9.5, 32, [0, 0, i === 2 ? 14 : 0, i === 0 ? 14 : 0]);
        body += `<path d="${d}" fill="${i === 1 ? "var(--g)" : "#fff"}" stroke="${INK}" stroke-width="${sw3}" stroke-linejoin="round"/>`;
        // moda 2, média 4 e mediana 3 (as contas de 2 · 6 · 2 · 7 · 3: todas inteiras e diferentes)
        if (n) body += `<text x="${x0 + i * col + col / 2}" y="${y0 + DH + 43}" text-anchor="middle" font-family="Inter" font-weight="900" font-size="25" fill="${INK}">${["2", "4", "3"][i]}</text>`;
      });
      body += `<path d="${dataPath(x0, y0, W, DH, 11, 14)}" fill="#fff" stroke="${INK}" stroke-width="${sw3}" stroke-linejoin="round"/>`;
      if (n) body += `<text x="${x0 + W / 2}" y="${y0 + 31}" text-anchor="middle" font-family="Inter" font-weight="900" font-size="16.5" fill="${INK}">2 · 6 · 2 · 7 · 3</text>`;
      else body += [30, 63, 96].map((x) => `<circle cx="${x0 + x}" cy="${y0 + 22}" r="5" fill="${INK}"/>`).join("");
    } else if (k === "tri1" || k === "tri2") {
      // tabuleiro de moldura dourada (como o do jogo original) com 9 peças brancas e os números na moldura
      const big = k === "tri2";
      const W = big ? 142 : 100, t = big ? 16 : 12, cx = big ? 75 : 54, y0 = big ? 6 : 12;
      const H = W * 0.866, A = [cx, y0], B = [cx - W / 2, y0 + H], C = [cx + W / 2, y0 + H];
      const I = [cx, y0 + H * 2 / 3], f = 1 - t / (H / 3);
      const ins = (q) => [I[0] + (q[0] - I[0]) * f, I[1] + (q[1] - I[1]) * f];
      const A2 = ins(A), B2 = ins(B), C2 = ins(C);
      const pts = (a) => a.map((q) => q.map((v) => v.toFixed(1)).join(",")).join(" ");
      body = `<polygon points="${pts([A, B, C])}" fill="#f2b807" stroke="${INK}" stroke-width="${sw + 1}" stroke-linejoin="round"/>`;
      const Q = (r, c) => [A2[0] - r * (C2[0] - B2[0]) / 6 + c * (C2[0] - B2[0]) / 3, A2[1] + r * (B2[1] - A2[1]) / 3];
      for (let r = 0; r < 3; r++) for (let c = 0; c <= r; c++) {
        body += `<polygon points="${pts([Q(r, c), Q(r + 1, c), Q(r + 1, c + 1)])}" fill="#fff" stroke="${INK}" stroke-width="${sw2}" stroke-linejoin="round"/>`;
        if (c < r) body += `<polygon points="${pts([Q(r, c), Q(r, c + 1), Q(r + 1, c + 1)])}" fill="#fff" stroke="${INK}" stroke-width="${sw2}" stroke-linejoin="round"/>`;
      }
      body += `<polygon points="${pts([A2, B2, C2])}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      if (n) {
        const fs = big ? 12 : 9.5;
        const put = (p0, p1, frac, ang, v) => { const m = [p0[0] + (p1[0] - p0[0]) * frac, p0[1] + (p1[1] - p0[1]) * frac]; const d = [I[0] - m[0], I[1] - m[1]], L = Math.hypot(d[0], d[1]); const x = m[0] + d[0] / L * t * .5, y = m[1] + d[1] / L * t * .5; body += `<text transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang})" y="${fs * .36}" text-anchor="middle" font-family="Inter" font-weight="900" font-size="${fs}" fill="${INK}">${v}</text>`; };
        (big ? [[1 / 6, 22], [3 / 6, 38], [5 / 6, 25]] : [[3 / 6, 38], [5 / 6, 25]]).forEach(([fr, v]) => put(A, B, fr, -60, v));
        (big ? [[1 / 6, 40], [3 / 6, 13], [5 / 6, 35]] : [[3 / 6, 13], [5 / 6, 35]]).forEach(([fr, v]) => put(A, C, fr, 60, v));
        [[1 / 6, 25], [3 / 6, 12], [5 / 6, 14]].forEach(([fr, v]) => put(B, C, fr, 0, v));
      }
      if (!big) {
        // peça solta, levantada, com sombra dura
        const g = [124, 114], R = 26, rot = -14 * Math.PI / 180;
        const tp = [[0, -R], [R * .866, R / 2], [-R * .866, R / 2]].map(([x, y]) => [g[0] + x * Math.cos(rot) - y * Math.sin(rot), g[1] + x * Math.sin(rot) + y * Math.cos(rot)]);
        body += `<polygon points="${pts(tp.map((q) => [q[0] + 3, q[1] + 4]))}" fill="${INK}"/><polygon points="${pts(tp)}" fill="#fff" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>` + tx(g[0] - 2, g[1] + 6, "12", 12);
      }
    } else if (k === "tri3") {
      // uma peça levantada sobre a moldura dourada, com números nas bordas
      const Rr = 62, cxm = 72, cym = 80;
      const tri = (dx, dy, rotDeg) => { const rot = rotDeg * Math.PI / 180; return [[0, -Rr], [Rr * .866, Rr / 2], [-Rr * .866, Rr / 2]].map(([x, y]) => [cxm + dx + x * Math.cos(rot) - y * Math.sin(rot), cym + dy + x * Math.sin(rot) + y * Math.cos(rot)]); };
      const pts = (a) => a.map((q) => q.map((v) => v.toFixed(1)).join(",")).join(" ");
      body = `<polygon points="${pts(tri(9, 9, 0))}" fill="#f2b807" stroke="${INK}" stroke-width="${sw + 1}" stroke-linejoin="round"/>`;
      const T = tri(0, 0, -14);
      body += `<polygon points="${pts(T)}" fill="#fff" stroke="${INK}" stroke-width="${sw + 1}" stroke-linejoin="round"/>`;
      if (n) {
        const c = [(T[0][0] + T[1][0] + T[2][0]) / 3, (T[0][1] + T[1][1] + T[2][1]) / 3];
        const lab = (p0, p1, v) => { const m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2]; const d = [c[0] - m[0], c[1] - m[1]], L = Math.hypot(d[0], d[1]); let a = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) * 180 / Math.PI; if (a > 90) a -= 180; if (a < -90) a += 180; const x = m[0] + d[0] / L * 15, y = m[1] + d[1] / L * 15; body += `<text transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)})" y="5" text-anchor="middle" font-family="Inter" font-weight="900" font-size="15" fill="${INK}">${v}</text>`; };
        lab(T[0], T[2], "14"); lab(T[0], T[1], "30"); lab(T[1], T[2], "12");
      }
    } else if (k === "tri4" || k === "tri5" || k === "tri6") {
      const pts = (a) => a.map((q) => q.map((v) => v.toFixed(1)).join(",")).join(" ");
      // triângulo: centro, raio, rotação em graus (0 = ponta para cima)
      const T3 = (cx, cy, R, deg) => [0, 1, 2].map((i) => { const a = (deg + i * 120) * Math.PI / 180; return [cx + R * Math.sin(a), cy - R * Math.cos(a)]; });
      const cen = (T) => [(T[0][0] + T[1][0] + T[2][0]) / 3, (T[0][1] + T[1][1] + T[2][1]) / 3];
      const poly = (T, fill, w = sw + 1) => `<polygon points="${pts(T)}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
      const edgeLabel = (T, i, j, v, off, fs) => {
        if (!n) return "";
        const c = cen(T), p0 = T[i], p1 = T[j], m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
        const d = [c[0] - m[0], c[1] - m[1]], L = Math.hypot(d[0], d[1]);
        let a = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) * 180 / Math.PI; if (a > 90) a -= 180; if (a < -90) a += 180;
        return `<text transform="translate(${(m[0] + d[0] / L * off).toFixed(1)} ${(m[1] + d[1] / L * off).toFixed(1)}) rotate(${a.toFixed(1)})" y="${fs * .34}" text-anchor="middle" font-family="Inter" font-weight="900" font-size="${fs}" fill="${INK}">${v}</text>`;
      };
      const shift = (T, dx, dy) => T.map((q) => [q[0] + dx, q[1] + dy]);
      // moldura dourada: anel com buraco azul (a "casa" do tabuleiro)
      const frame = (cx, cy, R, hole) => {
        const F = T3(cx, cy, R, 0), H = T3(cx, cy + R * .06, R * hole, 0);
        return poly(F, "#f2b807") + `<polygon points="${pts(H)}" fill="var(--g)" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      };
      if (k === "tri4") {
        // peça levantada com sombra dura, sobre a moldura dourada
        body = frame(70, 98, 70, .58);
        const P = T3(94, 56, 46, -16);
        body += poly(shift(P, 5, 6), INK, sw) + poly(P, "#fff");
        body += edgeLabel(P, 0, 2, "14", 12, 13) + edgeLabel(P, 0, 1, "30", 12, 13) + edgeLabel(P, 1, 2, "12", 12, 13);
      } else if (k === "tri5") {
        // peça pairando acima da casa vazia, pronta para encaixar
        body = frame(62, 102, 64, .52);
        const P = T3(108, 50, 40, 20);
        body += poly(shift(P, 4, 5), INK, sw) + poly(P, "#fff");
        body += edgeLabel(P, 0, 2, "9", 11, 13) + edgeLabel(P, 0, 1, "21", 11, 13) + edgeLabel(P, 1, 2, "15", 11, 13);
      } else {
        // duas peças que se encaixam (losango), a aresta comum tem o mesmo número
        body = poly(T3(76, 100, 66, 0), "#f2b807");
        const up = T3(74, 54, 41, -12), a = up[1], b = up[2];
        const dn = [up[1], up[2], [up[1][0] + up[2][0] - up[0][0], up[1][1] + up[2][1] - up[0][1]]];
        body += poly(shift(up, 4, 5).concat([]), INK, sw).replace(/stroke-width="[^"]*"/, `stroke-width="${sw}"`);
        body += poly(dn, "#fff") + poly(up, "#fff");
        body += edgeLabel(up, 0, 2, "14", 11, 12) + edgeLabel(up, 0, 1, "30", 11, 12) + edgeLabel(dn, 1, 2, "9", 11, 12) + edgeLabel(dn, 0, 2, "6", 11, 12);
        if (n) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; body += `<circle cx="${m[0].toFixed(1)}" cy="${m[1].toFixed(1)}" r="8.5" fill="${INK}"/><text x="${m[0].toFixed(1)}" y="${(m[1] + 3.8).toFixed(1)}" text-anchor="middle" font-family="Inter" font-weight="900" font-size="11" fill="#fff">8</text>`; }
      }
    } else if (k === "tri") {
      const X0 = 75, Y0 = 12, W = 138, H = 120, rows = 3, S = W / rows, h = H / rows;
      const P = (r, c) => [X0 - r * S / 2 + c * S, Y0 + r * h];
      const pts = (a) => a.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ");
      for (let r = 0; r < rows; r++) for (let c = 0; c <= r; c++) {
        body += `<polygon points="${pts([P(r, c), P(r + 1, c), P(r + 1, c + 1)])}" fill="#fff" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
        if (c < r) body += `<polygon points="${pts([P(r, c), P(r, c + 1), P(r + 1, c + 1)])}" fill="#fff" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      }
      body += `<polygon points="${pts([P(0, 0), P(3, 0), P(3, 3)])}" fill="none" stroke="${INK}" stroke-width="${sw + 1}" stroke-linejoin="round"/>`;
      const chip = (x, y, t) => `<rect x="${x - (n ? 18 : 16)}" y="${y - (n ? 13 : 12)}" width="${n ? 36 : 32}" height="${n ? 26 : 24}" rx="8" fill="#fff" stroke="${INK}" stroke-width="${sw}"/>` + tx(x, y, t, 19);
      const mid = (r, c, d) => { const a = P(r, c), b = P(r + 1, c + d); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
      const L = [mid(1, 0, 0)], R = [mid(1, 1, 1)];
      const Bm = [[(P(3, 1)[0] + P(3, 2)[0]) / 2, P(3, 0)[1]]];
      const T = ["16", "40", "23"];
      [...L, ...R, ...Bm].forEach(([x, y], i) => { body += chip(x, y, T[i]); });
    }
    return `<svg viewBox="0 0 150 150" class="game-art" aria-hidden="true" focusable="false">${body}</svg>`;
  }

  const info = (def) => GAMES[def.id] || GAMES.ms;
  /** SVG do jogo (pequeno = sem números, traço grosso). */
  const art = (def, small = false) => ART(info(def).key, small);
  /** style com a cor do jogo (--g) e a cor do texto por cima dela (--on). */
  const style = (def) => `--g: ${info(def).color}; --on: ${info(def).on};`;
  const color = (def) => info(def).color;

  JM.icons = { art, style, color, GAMES, shapes: { piecePath, dataPath } };
})(window.JM);
