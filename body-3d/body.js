// Женское тело: тот же атлас, перестроенный по средним женским пропорциям. Без зависимостей: работает и в браузере, и в Node.
// Кости, мышцы, нити, суставы и силуэты проходят через одно и то же преобразование, поэтому скелет, крепления и движение остаются согласованными.
// Ориентиры: ширина плеч −11 % и ширина таза почти как у мужчин в абсолютных числах (при равном росте таз шире), угол локтя +5°,
// мышцы верха тела −40 %, ног −33 % (Janssen и соавт., 2000). Рост и длина рук и ног оставлены мужскими, чтобы сравнивать упражнения на одних снарядах.
(function (root) {
'use strict';
const { D, add, sub, mul, dot, cross, norm, clamp, sst, qax, qrot, qfromto } = root.Kin;
// плавная кривая без выбросов по точкам [y, значение]
function curve(pts) {
  const n = pts.length, x = pts.map(p => p[0]), y = pts.map(p => p[1]), d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
  m[0] = m[n - 1] = 0; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return v => { if (v <= x[0]) return y[0]; if (v >= x[n - 1]) return y[n - 1]; let i = 0; while (v > x[i + 1]) i++; const h = x[i + 1] - x[i], t = (v - x[i]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * y[i] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * y[i + 1] + (b - a) * h * m[i + 1]; };
}
// корпус: ширина, глубина и её центр по высоте. На высоте тазобедренных суставов центр глубины не двигается — вокруг этой оси наклоняется всё тело
const SX = curve([[770, 1.2], [860, 1.13], [955, 1.13], [1005, 1.06], [1090, .84], [1170, .835], [1290, .865], [1400, .88], [1470, .84], [1530, .86], [1580, .93], [1710, .94]]);
const SZ = curve([[760, 1], [860, .97], [960, .97], [1090, .87], [1200, .86], [1300, .87], [1400, .88], [1470, .85], [1530, .88], [1580, .95], [1710, .95]]);
const ZC = curve([[800, 48.4], [900, 48.4], [1090, 40], [1272, 34], [1400, 22], [1500, 22], [1600, 50], [1710, 50]]);
const DY = curve([[860, 0], [960, -8], [1010, -11], [1100, -4], [1180, 0], [1540, 0], [1710, -8]]); // крылья таза ниже, поясница длиннее
const trunk = p => { const y = p[1], c = ZC(y); return [p[0] * SX(y), y + DY(y), c + (p[2] - c) * SZ(y)]; };
// мягкий контур груди на силуэте кожи, без подробностей: снизу круче, сверху полого
const BUST = 46, bust = p => { const x = (p[0] + 72) / 80, y = (p[1] - 1252) / (p[1] < 1252 ? 84 : 140), r = 1 - Math.hypot(x, y); if (r <= 0) return p; const k = sst(r, 0, .88) * sst(p[2], 30, 120); return [p[0] - 5 * k * sst(-p[0], 0, 40), p[1] - 9 * k, p[2] + BUST * k]; };
// ягодицы: выпуклость собрана в круглую форму; p — точка мужского атласа, o — уже перестроенная
const seat = (p, o) => { if (p[2] > 10 || p[1] < 740 || p[1] > 1010) return o; const x = (p[0] + 72) / 50, y = (p[1] - 880) / 56, k = Math.exp(-x * x - y * y) * (1 - sst(p[2], -40, 10)); return [o[0], o[1], o[2] - ROUND * k]; }, ROUND = 9;
// нижний наружный угол большой ягодичной приподнят и уходит вглубь бедра: видимый край идёт дугой, а не клином
const hem = p => { if (p[1] > 840 || p[0] > -50) return p; const u = sst(-p[0], 50, 104), s = 1 - .22 * u, t = u * sst(840 - p[1], 25, 115); return [p[0] + 10 * t, 840 - (840 - p[1]) * s, p[2] + 46 * t]; };
// сегмент: ось a–b переходит в a2–b2, толщина вокруг оси меняется от k0 до k1
function limb(a, b, a2, b2, k0, k1) {
  const u = norm(sub(b, a)), l = Math.hypot(...sub(b, a)), u2 = norm(sub(b2, a2)), s = Math.hypot(...sub(b2, a2)) / l, q = qfromto(u, u2);
  return p => { const d = sub(p, a), t = dot(d, u), k = k0 + (k1 - k0) * sst(t / l, 0, 1), r = mul(sub(d, mul(u, t)), k), e = t < 0 || t > l ? (t < 0 ? t * k0 : l * s + (t - l) * k1) : t * s; return add(a2, qrot(q, add(mul(u, e), r))); };
}
const CARRY = 5, ARM = .87, FORE = .86, HAND = .92, FOOT = .94;
function maps(J0) { // J0 — суставы обеих моделей вместе
  const GH = trunk(J0.GH), dG = sub(GH, J0.GH), EL = add(J0.EL, dG), zA = [0, 0, 1], qc = qax(zA, -CARRY * D), WR = J0.WR || [-263, 853, 71], turn = p => add(EL, qrot(qc, sub(p, J0.EL))), W2 = turn(WR);
  const hum = limb(J0.GH, J0.EL, GH, EL, ARM, ARM), fore = limb(J0.EL, WR, EL, W2, ARM, FORE), hand = p => add(W2, mul(qrot(qc, sub(p, WR)), HAND));
  const W0 = WR[1], o = { trunk, hum, fore, hand, qc, arm: p => { const t = sst(p[1], W0 - 14, W0 + 14), a = fore(p), b = hand(p); return add(mul(a, t), mul(b, 1 - t)); } };
  if (J0.HJ) {
    const HJ = trunk(J0.HJ), KN = [J0.KN[0] + 3.5, J0.KN[1], J0.KN[2]], AN = [J0.AN[0] + 6, J0.AN[1] * FOOT, J0.AN[2]];
    o.thigh = limb(J0.HJ, J0.KN, HJ, KN, 1.05, .91); o.shank = limb(J0.KN, J0.AN, KN, AN, .91, FOOT); o.foot = p => [AN[0] + (p[0] - J0.AN[0]) * FOOT, p[1] * FOOT, AN[2] + (p[2] - J0.AN[2]) * FOOT];
  }
  return o;
}
// части корпуса по порядку весов
const SEG = { upper: m => [m.trunk, m.trunk, m.trunk, m.hum, m.fore, m.fore, m.hand], lower: m => [m.trunk, m.thigh, m.thigh, m.shank, m.foot, m.foot], skin: (m, flat) => [flat ? m.trunk : p => bust(m.trunk(p)), m.hum, m.arm, m.thigh, m.shank, m.foot, m.foot] };
const AT = { // к чему прикреплена каждая точка каркаса
  upper: { SC: 0, AC: 0, IA: 0, TS: 0, SA: 0, S0: 0, S1: 0, S2: 0, S3: 0, S4: 0, S5: 0, GH: 3, EL: 3, RH: 4, UH: 5, WR: 5, GR: 6 }, lower: { HJ: 1, KN: 1, AP: 1, PC: 1, TT: 3, AN: 3, MT: 4, HE: 4, BA: 4 }, skin: {}
};
const BONE = { upper: { T: 0, Tc: 0, Tk: 0, C: 1, S: 2, H: 3, U: 4, R: 5, W: 6 }, lower: { P: 0, Pc: 0, F: 1, K: 2, T: 3, A: 4, D: 5, Gp: 0, Gc: 0, Ga: 'hum', Gf: 'arm' } };

// пределы длины мышц женского тела, мм; порядок как в модели; считаются по сетке поз
const ROM = {"lower":[[145,228.6],[112.1,209.5],[90.2,155.1],[57.4,95.6],[560.4,650.1],[80.8,100],[331.7,514.6],[142.9,203.2],[337.7,564.2],[347.9,522.8],[457.3,577.9],[366.7,401.6],[305.7,351.2],[308.1,364.6],[179.5,302],[83.7,150.8],[71.8,138.5],[327.9,519.9],[336.7,597.5],[180.8,249],[192.6,298.9],[183.2,269],[307.3,348.5],[328.2,361.8],[339.3,379.8],[287.3,291.5],[286.1,288.5],[104.4,135.8],null,null,null],"upper":[[87.9,151.5],[84.3,181.7],[105.9,166.4],[91.3,146],[68.7,118.3],[100,152.7],[53,89],[78,121.2],[62.1,110.3],[82.2,193],[74.9,114],[22.8,123.6],[64.1,154.8],[56.2,157.3],[275.7,517.9],[86.7,157.8],[154.6,259.3],[106,201.5],[307.2,364.5],[115.9,129.1],[91.9,142.3],[258.6,313.3],[118.5,146.8],[93.3,139.1],[113.3,124.4],[134.3,148.8],[277.7,306.2],[348.2,387.4],[325.8,353.1],null,null,[63.9,109.4],null,null,[195.7,263.6],[129.4,192.4],[96.5,155.5]]};
root.Kin.Female = function (name, M, flat) { // flat — силуэт без груди, чтобы знать её толщину
  const J0 = { ...M.joints }, m = maps(J0), seg = SEG[name](m, flat), at = AT[name], J = { ...M.joints };
  for (const k in at) J[k] = seg[at[k]](J0[k]); if (name == 'lower') { J.GH = m.hum(J0.GH); J.EL = m.hum(J0.EL); J.GR = m.hand(J0.GR); }
  const half = qax([0, 0, 1], -CARRY / 2 * D); if (J.EA) J.EA = qrot(half, J0.EA); if (J.GA) J.GA = qrot(m.qc, J0.GA);
  const point = (p, w) => { let s = 0; for (let i = 0; i < seg.length; i++) s += w[i] || 0; let x = 0, y = 0, z = 0; for (let i = 0; i < seg.length; i++) if (w[i]) { const q = seg[i](p), k = w[i] / s; x += q[0] * k; y += q[1] * k; z += q[2] * k; } return [x, y, z]; };
  // точки и нормали поверхности; веса — либо сегмент целиком, либо таблица w по n на точку
  function warp(P, N, w, n, pre) { // pre(i) — своя правка точек отдельных мышц до перестройки
    const f = typeof w == 'number' ? seg[w] : typeof w == 'string' ? m[w] : null, W = f ? null : new Array(n), F = f || (name == 'lower' ? p => seat(p, point(p, W)) : p => point(p, W)), E = 2, p = [0, 0, 0];
    const O = new Float32Array(P.length), Q = new Float32Array(N.length);
    for (let i = 0; i < P.length; i += 3) {
      if (!f) for (let k = 0; k < n; k++) W[k] = w[i / 3 * n + k];
      p[0] = P[i]; p[1] = P[i + 1]; p[2] = P[i + 2]; const h = pre && pre(i / 3); if (h) { const q = h(p); p[0] = q[0]; p[1] = q[1]; p[2] = q[2]; } const o = F(p), a = F([p[0] + E, p[1], p[2]]), b = F([p[0], p[1] + E, p[2]]), c = F([p[0], p[1], p[2] + E]);
      O[i] = o[0]; O[i + 1] = o[1]; O[i + 2] = o[2];
      const ax = a[0] - o[0], ay = a[1] - o[1], az = a[2] - o[2], bx = b[0] - o[0], by = b[1] - o[1], bz = b[2] - o[2], cx = c[0] - o[0], cy = c[1] - o[1], cz = c[2] - o[2], nx = N[i], ny = N[i + 1], nz = N[i + 2];
      const x = nx * (by * cz - bz * cy) + ny * (cy * az - cz * ay) + nz * (ay * bz - az * by), y = nx * (bz * cx - bx * cz) + ny * (cz * ax - cx * az) + nz * (az * bx - ax * bz), z = nx * (bx * cy - by * cx) + ny * (cx * ay - cy * ax) + nz * (ax * by - ay * bx), l = Math.hypot(x, y, z) || 1;
      Q[i] = x / l; Q[i + 1] = y / l; Q[i + 2] = z / l;
    }
    return [O, Q];
  }
  const o = { ...M, base: J0, joints: J, strands: (M.strands || []).map(s => ({ ...s, u: name == 'upper' ? s.p.map(root.Kin.trunkU) : null, p: s.p.map((p, i) => point(p, s.w[i])) })) };
  if (M.ell) { const [y, z, a, b, c, t] = M.ell; o.ell = [y + DY(y), ZC(y) + (z - ZC(y)) * SZ(y), a * SX(y), b, c * SZ(y), t]; }
  o.rom = ROM[name]; o.str = name == 'upper' ? .62 : .7; o.bw = .78; // сила и вес тела относительно мужских
  return { M: o, put: (i, p) => seg[i](p), bone: (n, P, N) => warp(P, N, BONE[name][n], 0), flesh: (P, N, w, n, mb) => { const g = mb && M.muscles.map(m => /^gmax/.test(m.key)); return warp(P, N, w, n, g && (v => g[mb[v * 4 + 3]] && hem)); },
    // кожа: у женщины своя форма (D — сдвиг точек в четвертях мм), нормали считаются заново по граням
    skin(P, N, w, D, I) {
      const S = P.map((v, i) => v + D[i] / 4), [O] = warp(S, N, w, 7), Q = new Float32Array(O.length), a = [0, 0, 0], b = [0, 0, 0];
      for (let t = 0; t < I.length; t += 3) { const i = I[t] * 3, j = I[t + 1] * 3, k = I[t + 2] * 3; for (let c = 0; c < 3; c++) { a[c] = O[j + c] - O[i + c]; b[c] = O[k + c] - O[i + c]; } const n = cross(a, b); for (const v of [i, j, k]) for (let c = 0; c < 3; c++) Q[v + c] += n[c]; }
      for (let i = 0; i < Q.length; i += 3) { if (P[i] > -1e-6) Q[i] = 0; const l = Math.hypot(Q[i], Q[i + 1], Q[i + 2]) || 1; for (let c = 0; c < 3; c++) Q[i + c] /= l; }
      return [O, Q];
    } };
};
})(typeof window == 'undefined' ? globalThis : window);
