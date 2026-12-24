// Общая для верха и низа часть: форма мышц по натянутым нитям и контакты между соседними мышцами.
// Соседи запоминаются в атласной позе; в движении нить, вошедшая в соседа, выталкивается наружу, а более глубокий слой остаётся на месте.
(function (root) {
'use strict';
const { qrot, sst } = root.Kin;
root.Kin.Shape = function (M, K, LAYER, skinQ, taut, Q, opt) {
  const S = M.strands, N = S.length, NN = N * K, MU = M.muscles, NM = MU.length, R0 = opt.reach || 42;
  const REST = new Float32Array(NN * 3), P0 = new Float32Array(NN * 3), Y0 = new Float32Array(NN * 3), Yp = new Float32Array(NN * 3), Qn = new Float32Array(NN * 4), B0 = new Float32Array(NN * 3), D = new Float32Array(NN * 3), T = new Float32Array(NN * 3);
  const lay = MU.map(m => LAYER[m.key] === undefined ? -1 : LAYER[m.key]), fade = Array.from({ length: K }, (_, k) => sst(k, -.2, 2) * sst(K - 1 - k, -.2, 2));
  let ready = false, C = null; const TH = new Float32Array(NN), BU = new Float32Array(NN); // толщина мышцы у узла и её прибавка от укорочения
  S.forEach((s, j) => s.p.forEach((p, k) => P0.set(p, (j * K + k) * 3)));
  function contacts() { // пары «узел нити — соседняя мышца»
    const ni = [], nb = [], u = [], d0 = [], w = [], near = [];
    for (let j = 0; j < N; j++) for (let k = 0; k < K; k++) {
      const i = j * K + k, a = S[j].m; if (lay[a] < 0 || !fade[k]) continue; const x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2];
      for (let b = 0; b < NM; b++) {
        if (b == a || lay[b] < 0 || lay[b] > lay[a] || !MU[b].strands[1]) continue; const [s0, n] = MU[b].strands; let best = R0 * R0, bi = -1;
        for (let e = s0 * K; e < (s0 + n) * K; e++) { const dx = x - P0[e * 3], dy = y - P0[e * 3 + 1], dz = z - P0[e * 3 + 2], q = dx * dx + dy * dy + dz * dz; if (q < best) { best = q; bi = e; } }
        if (bi < 0) continue; const d = Math.sqrt(best); if (d < 3) continue;
        ni.push(i); nb.push(b); near.push(bi); d0.push(d); u.push((x - P0[bi * 3]) / d, (y - P0[bi * 3 + 1]) / d, (z - P0[bi * 3 + 2]) / d); w.push(lay[b] < lay[a] ? 1 : .5);
      }
    }
    C = { n: ni.length, ni: Int32Array.from(ni), nb: Int32Array.from(nb), u: Float32Array.from(u), d0: Float32Array.from(d0), w: Float32Array.from(w), near: Int32Array.from(near) };
  }
  // пары, которые в покое не соприкасаются, но встречаются в движении; normal(p) задаёт «наружу», иначе — от центра к центру
  const IX = {}; MU.forEach((m, i) => IX[m.key] = i); const DYN = (opt.dyn || []).map(([a, b, n]) => [IX[a], IX[b], n]);
  function meet() {
    for (const [a, b, normal] of DYN) {
      const [sa, na] = MU[a].strands, [sb, nb] = MU[b].strands;
      for (let i = sa * K; i < (sa + na) * K; i++) {
        const k = i % K; if (!fade[k]) continue; const x = Yp[i * 3], y = Yp[i * 3 + 1], z = Yp[i * 3 + 2]; let best = 1e9, bi = -1;
        for (let e = sb * K; e < (sb + nb) * K; e++) { const dx = x - Yp[e * 3], dy = y - Yp[e * 3 + 1], dz = z - Yp[e * 3 + 2], q = dx * dx + dy * dy + dz * dz; if (q < best) { best = q; bi = e; } }
        const e = bi, dx = x - Yp[e * 3], dy = y - Yp[e * 3 + 1], dz = z - Yp[e * 3 + 2], need = TH[i] + TH[e] + 2; let r, s, w = .5;
        if (normal) { r = normal(Yp[e * 3], Yp[e * 3 + 1], Yp[e * 3 + 2]); s = dx * r[0] + dy * r[1] + dz * r[2]; w = 1; } else { s = Math.sqrt(best) || 1; r = [dx / s, dy / s, dz / s]; }
        const lat = Math.sqrt(Math.max(0, best - s * s)), g = (need - s) * (1 - sst(lat, 12, 38)) * fade[k]; if (g <= .3) continue; const f = Math.min(g, 30) * .7 * w;
        if (f > T[i * 3]) { T[i * 3] = f; D[i * 3] = r[0] * f; D[i * 3 + 1] = r[1] * f; D[i * 3 + 2] = r[2] * f; }
        if (w < 1 && fade[e % K] && f > T[e * 3]) { T[e * 3] = f; D[e * 3] = -r[0] * f; D[e * 3 + 1] = -r[1] * f; D[e * 3 + 2] = -r[2] * f; }
      }
    }
  }
  const v = [0, 0, 0], qq = [0, 0, 0, 1];
  function resolve() {
    const { n, ni, nb, u, d0, w, near } = C;
    for (let c = 0; c < n; c++) { // ближайший узел соседа: сначала ищем рядом с прежним, раз в кадр по всей мышце
      const i = ni[c] * 3, x = Yp[i], y = Yp[i + 1], z = Yp[i + 2], [s0, m] = MU[nb[c]].strands; let best = 1e9, bi = -1;
      for (let e = s0 * K, E = (s0 + m) * K; e < E; e++) { const dx = x - Yp[e * 3], dy = y - Yp[e * 3 + 1], q = dx * dx + dy * dy; if (q >= best) continue; const dz = z - Yp[e * 3 + 2], r = q + dz * dz; if (r < best) { best = r; bi = e; } }
      near[c] = bi;
    }
    const cap = opt.cap || 26; Y0.set(Yp);
    for (let it = 0; it < (opt.iter || 3); it++) {
      D.fill(0); T.fill(0);
      for (let c = 0; c < n; c++) {
        const i = ni[c], e = near[c], k = i % K; qq[0] = Qn[e * 4]; qq[1] = Qn[e * 4 + 1]; qq[2] = Qn[e * 4 + 2]; qq[3] = Qn[e * 4 + 3]; v[0] = u[c * 3]; v[1] = u[c * 3 + 1]; v[2] = u[c * 3 + 2];
        const r = qrot(qq, v), dx = Yp[i * 3] - Yp[e * 3], dy = Yp[i * 3 + 1] - Yp[e * 3 + 1], dz = Yp[i * 3 + 2] - Yp[e * 3 + 2], s = dx * r[0] + dy * r[1] + dz * r[2], lat = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - s * s));
        const g = (d0[c] + BU[i] + BU[e] - s) * (1 - sst(lat, 14, 40)) * fade[k]; if (g <= .3) continue; const f = Math.min(g, cap) * .7;
        const a = f * w[c]; if (a > T[i * 3]) { T[i * 3] = a; D[i * 3] = r[0] * a; D[i * 3 + 1] = r[1] * a; D[i * 3 + 2] = r[2] * a; }
        if (w[c] < 1) { const b = f * .5; if (b > T[e * 3]) { T[e * 3] = b; D[e * 3] = -r[0] * b; D[e * 3 + 1] = -r[1] * b; D[e * 3 + 2] = -r[2] * b; } }
      }
      meet();
      // сглаживание вдоль нити и между соседними нитями, чтобы не было бугров
      for (let m = 0; m < NM; m++) { const [s0, n] = MU[m].strands; for (let j = s0; j < s0 + n; j++) for (let k = 1; k < K - 1; k++) { const i = (j * K + k) * 3; for (let a = 0; a < 3; a++) T[i + a] = (D[i + a] * 2 + D[i + a - 3] + D[i + a + 3]) / 4; } 
        for (let j = s0; j < s0 + n; j++) for (let k = 1; k < K - 1; k++) { const i = (j * K + k) * 3, l = (Math.max(s0, j - 1) * K + k) * 3, r = (Math.min(s0 + n - 1, j + 1) * K + k) * 3; for (let a = 0; a < 3; a++) Yp[i + a] += Math.abs(D[i + a]) > Math.abs(T[i + a]) ? (D[i + a] + T[i + a]) / 2 : (T[i + a] * 2 + T[l + a] + T[r + a]) / 4; } }
    }
    // сдвиги соседних нитей одной мышцы выравниваются: иначе поверхность между ними рвётся
    for (let i = 0; i < NN * 3; i++) D[i] = Yp[i] - Y0[i];
    for (let it = 0; it < (opt.smooth === undefined ? 8 : opt.smooth); it++) {
      for (let m = 0; m < NM; m++) { const [s0, n] = MU[m].strands; for (let j = s0; j < s0 + n; j++) for (let k = 1; k < K - 1; k++) { const i = (j * K + k) * 3, l = (Math.max(s0, j - 1) * K + k) * 3, r = (Math.min(s0 + n - 1, j + 1) * K + k) * 3; for (let a = 0; a < 3; a++) T[i + a] = D[i + a] * .4 + (D[l + a] + D[r + a]) * .2 + (D[i + a - 3] + D[i + a + 3]) * .1; } }
      for (let i = 0; i < NN; i++) { const k = i % K; if (k && k < K - 1) for (let a = 0; a < 3; a++) D[i * 3 + a] = T[i * 3 + a]; }
    }
    for (let i = 0; i < NN * 3; i++) Yp[i] = Y0[i] + D[i];
  }
  function offsets(X, out, L, S0, qlen, c) {
    for (let j = 0; j < N; j++) {
      const s = S[j]; taut(j, X, c); const l = qlen(); if (L) L[j] = l;
      for (let k = 0; k < K; k++) { const i = j * K + k, b = skinQ(X, s.p[k], s.w[k]), q = b[1], r = ready ? qrot(q, [REST[i * 3], REST[i * 3 + 1], REST[i * 3 + 2]]) : [0, 0, 0]; for (let a = 0; a < 3; a++) { B0[i * 3 + a] = b[0][a]; Yp[i * 3 + a] = Q[k * 3 + a] - r[a]; } Qn.set(q, i * 4); out[i * 4 + 3] = l / S0[j]; BU[i] = TH[i] * Math.min(.42, Math.max(-.22, 1 / Math.sqrt(Math.max(l / S0[j], .4)) - 1)) * .8; }
    }
    if (ready && opt.contacts !== false) resolve();
    for (let i = 0; i < NN; i++) for (let a = 0; a < 3; a++) out[i * 4 + a] = Yp[i * 3 + a] - B0[i * 3 + a];
    // мышцы спины не заходят за позвоночник на другую сторону
    if (!X.S || !X.S.asym) for (const k of opt.mid || []) { const [s0, n] = MU[IX[k]].strands; for (let i = s0 * K; i < (s0 + n) * K; i++) { const lim = Math.max(P0[i * 3], -9), x = B0[i * 3] + out[i * 4]; if (x > lim) out[i * 4] -= x - lim; } }
    // широкие веерные мышцы (ягодичная): сдвиг меняется от нити к нити плавно, иначе веер рвётся у места прикрепления
    for (const [ka, kb, n] of opt.even || []) {
      const s0 = MU[IX[ka]].strands[0], s1 = MU[IX[kb]].strands[0] + MU[IX[kb]].strands[1] - 1;
      for (let it = 0; it < n; it++) {
        for (let j = s0; j <= s1; j++) for (let k = 1; k < K - 1; k++) { const i = j * K + k, l = Math.max(s0, j - 1) * K + k, r = Math.min(s1, j + 1) * K + k; for (let a = 0; a < 3; a++) T[i * 3 + a] = out[i * 4 + a] * .4 + (out[l * 4 + a] + out[r * 4 + a]) * .3; }
        for (let j = s0; j <= s1; j++) for (let k = 1; k < K - 1; k++) { const i = j * K + k; for (let a = 0; a < 3; a++) out[i * 4 + a] = T[i * 3 + a]; }
      }
    }
  }
  offsets.rest = out => { for (let i = 0; i < NN; i++) for (let a = 0; a < 3; a++) REST[i * 3 + a] = out[i * 4 + a]; contacts(); ready = true; };
  offsets.thick = (ma, mb) => { // ma: [масса, своя толщина, положение вдоль нити, сухожилие], mb: [нить a, нить b, доля b, мышца]
    const cnt = new Float32Array(NN); for (let v = 0; v < ma.length / 4; v++) { const k = Math.round(ma[v * 4 + 2] / 255 * (K - 1)), j = mb[v * 4 + 2] < 128 ? mb[v * 4] : mb[v * 4 + 1]; if (j < N) { const i = j * K + k; TH[i] += ma[v * 4 + 1] / 4; cnt[i]++; } }
    for (let i = 0; i < NN; i++) if (cnt[i]) TH[i] /= cnt[i];
  };
  // какие более глубокие мышцы лежат прямо под каждой: когда они набухают, верхняя приподнимается вместе с ними
  offsets.under = () => { const n = MU.map(() => new Map()); for (let c = 0; c < C.n; c++) { const a = S[(C.ni[c] / K) | 0].m, b = C.nb[c]; if (lay[b] < lay[a]) n[a].set(b, (n[a].get(b) || 0) + 1); } return n.map((m, a) => [...m].map(([b, k]) => [b, k / (MU[a].strands[1] * K)]).filter(([, f]) => f > .06)); };
  offsets.count = () => C.n;
  return offsets;
};
})(typeof window == 'undefined' ? globalThis : window);
