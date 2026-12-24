// Кинематика ноги (таз, бедро, надколенник, голень, стопа, пальцы), обратная кинематика и оценка усилий. Без зависимостей: работает и в браузере, и в Node.
// Система координат модели: мм, +Y вверх, +Z вперёд, правая нога со стороны −X.
(function (root) {
'use strict';
const D = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const sst = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => mul(a, 1 / (len(a) || 1));
// кватернионы [x,y,z,w]
const qax = (ax, ang) => { const s = Math.sin(ang / 2), n = norm(ax); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(ang / 2)]; };
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qrot = (q, v) => { const u = [q[0], q[1], q[2]], t = mul(cross(u, v), 2); return add(add(v, mul(t, q[3])), cross(u, t)); };
const qinv = q => [-q[0], -q[1], -q[2], q[3]];
const qlog = q => { const s = q[3] < 0 ? -2 : 2; return [q[0] * s, q[1] * s, q[2] * s]; }; // малый поворот -> вектор
// жёсткое преобразование {q,t}: x -> q·x + t
const about = (q, p, p2) => ({ q, t: sub(p2 || p, qrot(q, p)) });
const app = (X, v) => add(qrot(X.q, v), X.t);

function Rig(M) {
  const J = M.joints, bw = M.bw || 1, HP = [0, J.HJ[1], J.HJ[2]], XA = [1, 0, 0], YA = [0, 1, 0], ZA = [0, 0, 1];
  const sgn = (ax, p, c, k, dir) => (qrot(qax(ax, .2), sub(p, c))[k] - (p[k] - c[k])) * dir > 0 ? 1 : -1;
  const FL = sgn(J.KA, J.AN, J.KN, 2, -1), DF = sgn(J.AA, J.MT, J.AN, 1, 1), TX = sgn(J.MA, add(J.MT, [0, 0, 30]), J.MT, 1, 1), IV = norm([0, .25, 1]);
  const comp = (a, b) => ({ q: qm(a.q, b.q), t: app(a, b.t) });

  // P: hf сгибание бедра, ab отведение, hr наружная ротация, kf сгибание колена, df тыльное сгибание стопы, inv супинация, toe разгибание пальцев (°)
  function solve(P) {
    const X = []; X[0] = { q: [0, 0, 0, 1], t: [0, 0, 0] };
    let qh = qm(qax(XA, -P.hf * D), qm(qax(ZA, -P.ab * D), qax(YA, -P.hr * D))); if (P.dw) qh = qm(P.dw, qh);
    X[1] = about(qh, J.HJ);
    const kf = P.kf, qk = qax(J.KA, FL * kf * D), kn = about(qk, J.KN);
    X[3] = comp(X[1], kn);
    // надколенник: связка постоянной длины держит его у бугристости большеберцовой кости
    const u = clamp(kf, 0, 149) / 10, i = Math.floor(u), g = lerp(M.lig[i], M.lig[i + 1], u - i), dir = qrot(qk, qrot(qax(J.KA, FL * g * D), sub(J.AP, J.TT)));
    X[2] = comp(X[1], about(qax(J.KA, FL * kf * .66 * D), J.AP, add(app(kn, J.TT), dir)));
    X[4] = comp(X[3], about(qm(qax(J.AA, DF * P.df * D), qax(IV, P.inv * D)), J.AN));
    X[5] = comp(X[4], about(qax(J.MA, TX * (P.toe || 0) * D), J.MT));
    const par = [0, 0, 1, 1, 3, 4];
    for (let i = 0; i < 6; i++) { let q = X[i].q; const p = X[par[i]].q; if (i && q[0] * p[0] + q[1] * p[1] + q[2] * p[2] + q[3] * p[3] < 0) q = q.map(v => -v); X[i].q = q; const t = X[i].t, d = qm([t[0], t[1], t[2], 0], q); X[i].d = d.map(v => v / 2); }
    return X;
  }
  // таз в мире: наклон lean вокруг оси тазобедренных суставов, центр в точке pel
  const root = R => ({ q: qax(XA, R.lean * D), t: sub([0, R.y, R.z], qrot(qax(XA, R.lean * D), HP)) });
  const unroot = (r, v) => qrot(qinv(r.q), sub(v, r.t));

  // Обратная кинематика: foot = {x от средней линии, y, z подушечки стопы, pitch подъём пятки, toe разворот носка}
  const KEYS = ['hf', 'ab', 'hr', 'kf', 'df', 'inv'];
  function ik(R, foot, guess) {
    const r = root(R), qy = qax(YA, -(foot.toe || 0) * D), qx = qax(XA, (foot.pitch || 0) * D), qa = foot.sled ? qm(qx, qy) : qm(qy, qx), ball = [-foot.x, J.BA[1] + (foot.y || 0), foot.z];
    const an = unroot(r, add(ball, qrot(qa, sub(J.AN, J.BA)))), qt = qm(qinv(r.q), qa);
    const P = { hf: 10, ab: 3, hr: 5, kf: 20, df: 5, inv: 0, ...guess };
    const res = () => { const X = solve(P), a = app(X[3], J.AN), e = qlog(qm(qinv(qt), X[4].q)); return [a[0] - an[0], a[1] - an[1], a[2] - an[2], e[0] * 120, e[1] * 120, e[2] * 120]; };
    let f = res(), c = f.reduce((s, v) => s + v * v, 0), l = 1e-2;
    for (let it = 0; it < 40 && c > .02; it++) {
      const Jt = KEYS.map(k => { P[k] += .2; const g = res(); P[k] -= .2; return g.map((v, i) => (v - f[i]) / .2); });
      const A = KEYS.map((_, i) => KEYS.map((_, j) => Jt[i].reduce((s, v, k) => s + v * Jt[j][k], 0) + (i == j ? l * 10 : 0))), b = KEYS.map((_, i) => -Jt[i].reduce((s, v, k) => s + v * f[k], 0));
      for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const m = A[j][i] / A[i][i]; for (let k = i; k < 6; k++) A[j][k] -= m * A[i][k]; b[j] -= m * b[i]; }
      const d = []; for (let i = 5; i >= 0; i--) { let s = b[i]; for (let k = i + 1; k < 6; k++) s -= A[i][k] * d[k]; d[i] = clamp(s / A[i][i], -15, 15); }
      const old = KEYS.map(k => P[k]); KEYS.forEach((k, i) => P[k] += d[i]); P.kf = clamp(P.kf, 0, 150);
      const g = res(), cg = g.reduce((s, v) => s + v * v, 0); if (cg < c) { f = g; c = cg; l = Math.max(1e-6, l * .3); } else { KEYS.forEach((k, i) => P[k] = old[i]); l *= 5; if (l > 1e6) break; }
    }
    P.err = Math.sqrt(c); P.toe = foot.toes !== undefined ? foot.toes : Math.max(0, foot.pitch || 0) * .95; return P;
  }

  // точка мягкой ткани: смешивание двойных кватернионов
  const skin = (X, p, w) => skinQ(X, p, w)[0];
  function skinQ(X, p, w) {
    let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0;
    for (let i = 0; i < 6; i++) { const k = w[i]; if (!k) continue; const q = X[i].q, u = X[i].d; a += k * q[0]; b += k * q[1]; c += k * q[2]; d += k * q[3]; e += k * u[0]; f += k * u[1]; g += k * u[2]; h += k * u[3]; }
    const n = 1 / Math.hypot(a, b, c, d); a *= n; b *= n; c *= n; d *= n; e *= n; f *= n; g *= n; h *= n;
    const r = qrot([a, b, c, d], p);
    return [[r[0] + 2 * (d * e - a * h + b * g - c * f), r[1] + 2 * (d * f - b * h + c * e - a * g), r[2] + 2 * (d * g - c * h + a * f - b * e)], [a, b, c, d]];
  }
  // Натянутые волокна: ломаная между точками крепления, огибающая головку бедра и мыщелки колена.
  const K = 12, strands = M.strands, S0 = new Float64Array(strands.length), HIP = new Set(['gmaxU', 'gmaxL', 'gmed', 'gmin', 'rotat', 'ilps', 'pect', 'recF', 'sart', 'tfl']), KNEE = new Set(['gasM', 'gasL', 'semt', 'semm', 'bicL', 'grac', 'sart']);
  const TAUT = new Set(['gmaxU', 'gmaxL', 'gmed', 'gmin', 'rotat', 'bicL', 'bicS', 'semt', 'semm', 'addM', 'addL', 'pect', 'grac', 'sart', 'ilps', 'recF', 'gasM', 'gasL', 'sol']);
  const VIA = new Set(['grac', 'sart', 'semt']), HEEL = add(J.HE, [0, 22, -10]); // место прикрепления ахиллова сухожилия
  const info = strands.map(s => {
    const key = M.muscles[s.m].key, clear = c => { let r = 999; for (let i = 1; i < K - 1; i++) r = Math.min(r, len(sub(s.p[i], c))); return r; };
    return { taut: TAUT.has(key), rh: HIP.has(key) ? clamp(clear(J.HJ), 18, 62) : 0, rk: KNEE.has(key) ? clamp(clear(J.KN), 15, 44) : 0,
      pin: s.p.map((p, i) => !i || i == K - 1 || key == 'recF' && p[1] < 700 || key == 'ilps' && s.w[i][0] > .95),
      via: s.p.map(p => VIA.has(key) && p[1] > 398 && p[1] < 500),
      ach: key == 'gasM' || key == 'gasL' ? sub(s.p[K - 1], HEEL) : null, a0: norm(sub(s.p[0], HEEL)) };
  });
  const Q = new Float64Array(K * 3);
  const push = (i, c, r) => { const x = Q[i] - c[0], y = Q[i + 1] - c[1], z = Q[i + 2] - c[2], d2 = x * x + y * y + z * z; if (d2 < r * r) { const f = r / Math.sqrt(d2 || 1); Q[i] = c[0] + x * f; Q[i + 1] = c[1] + y * f; Q[i + 2] = c[2] + z * f; } };
  function taut(j, X, kc) {
    const s = strands[j], o = info[j]; for (let k = 0; k < K; k++) { const p = skin(X, s.p[k], s.w[k]); Q[k * 3] = p[0]; Q[k * 3 + 1] = p[1]; Q[k * 3 + 2] = p[2]; }
    if (!o.taut) return;
    if (o.ach) { // икроножная заканчивается в ахилле: сухожилие не растягивается, поэтому на носках её край поднимается вместе с пяткой
      const h = app(X[4], HEEL), n = norm(sub([Q[0], Q[1], Q[2]], h)), c = cross(o.a0, n), w = 1 + dot(o.a0, n), m = Math.hypot(...c, w), e = add(h, qrot([c[0] / m, c[1] / m, c[2] / m, w / m], o.ach)), i = (K - 1) * 3; Q[i] = e[0]; Q[i + 1] = e[1]; Q[i + 2] = e[2];
    }
    const fz = qrot(X[1].q, ZA), V0 = o.via.map((v, k) => v && [Q[k * 3], Q[k * 3 + 1], Q[k * 3 + 2]]);
    for (let it = 0; it < 30; it++) for (let kk = 1; kk < K - 1; kk++) {
      const k = it & 1 ? K - 1 - kk : kk, i = k * 3, w = it < 23 ? 1.55 : 1; if (o.pin[k]) continue;
      for (let a = 0; a < 3; a++) Q[i + a] += w * ((Q[i + a - 3] + Q[i + a + 3]) / 2 - Q[i + a]);
      if (o.rh) push(i, J.HJ, o.rh); if (o.rk) push(i, kc, o.rk);
      if (V0[k]) { const d = (Q[i] - V0[k][0]) * fz[0] + (Q[i + 1] - V0[k][1]) * fz[1] + (Q[i + 2] - V0[k][2]) * fz[2]; if (d > 0) for (let a = 0; a < 3; a++) Q[i + a] -= d * fz[a]; } // сухожилия проходят позади мыщелка
    }
  }
  const qlen = () => { let l = 0; for (let i = 3; i < K * 3; i += 3) l += Math.hypot(Q[i] - Q[i - 3], Q[i + 1] - Q[i - 2], Q[i + 2] - Q[i - 1]); return l; };
  function lengths(X, out) { out = out || new Float64Array(strands.length); const kc = app(X[1], J.KN); for (let j = 0; j < strands.length; j++) { taut(j, X, kc); out[j] = qlen(); } return out; }
  const LAYER = { tibP: 0, popl: 0, rotat: 0, gmin: 0, ilps: 0, vasI: 0, addM: 1, bicS: 1, pect: 1, addL: 2, vasL: 1, vasM: 1, semm: 2, sol: 1, tibA: 1, exts: 1, per: 1, gmed: 1, bicL: 3, semt: 3, recF: 2, grac: 3, sart: 4, tfl: 3, gasM: 3, gasL: 3, gmaxL: 4, gmaxU: 4 };
  let shape = null; const offsets = (X, out, L) => shape(X, out, L, S0, qlen, app(X[1], J.KN));
  const byMuscle = (L, f) => M.muscles.map(m => { const [a, n] = m.strands; if (!n) return 0; let s = 0; for (let j = a; j < a + n; j++) s += f ? f(L[j], j) : L[j]; return s / n; });

  // --- оценка работы мышц в произвольной позе: плечо силы = −dL/dq, минимум Σa² ---
  // сила подобрана так, чтобы суставы при полном усилии давали столько же, сколько здоровые мужчины на динамометре: подошвенное сгибание ≈150 Н·м, колено ≈215/150, отведение бедра ≈170
  const PCSA = { gmaxU: 19, gmaxL: 25, gmed: 38, gmin: 11, tfl: 4, rotat: 12, bicL: 9, bicS: 4, semt: 4, semm: 14, recF: 14, vasL: 36, vasM: 22, vasI: 17, addM: 14, addL: 8, pect: 3, grac: 2.5, sart: 2, ilps: 22, gasM: 19, gasL: 9, sol: 22, tibA: 11, exts: 8, per: 15, tibP: 24, popl: 0 };
  const ARM = { recF: -.032, vasL: -.032, vasM: -.032, vasI: -.032, bicL: .024, bicS: .024, semt: .026, semm: .024, grac: .024, sart: .015, gasM: .014, gasL: .014, tfl: 0 }; // м, + сгибание
  const CALF = new Set(['sol', 'gasM', 'gasL', 'tibP', 'per']); // на верхней точке подъёма икры укорочены и слабее вдвое
  const sole = X => app(X[4], mul(add(J.HE, J.BA), .5));
  // F: {f сила (Н) в системе таза, at 'knee'|'shin'|'sole'|'ball' или t — точка опоры между пяткой (0) и носком (1), g тяжесть}
  function activations(P, F) {
    const base = lengths(solve(P)), X = solve(P), h = 1 * D, at = Y => add(F.at == 'knee' ? app(Y[1], lerp3(J.HJ, J.KN, .88)) : F.at == 'shin' ? app(Y[3], J.AN) : F.t !== undefined ? app(Y[4], lerp3(J.HE, J.BA, F.t)) : F.at == 'ball' ? app(Y[4], J.BA) : sole(Y), [0, 0, 0]);
    const thigh = Y => app(Y[1], lerp3(J.HJ, J.KN, .43)), shin = Y => app(Y[3], lerp3(J.KN, J.AN, .62)), c0 = [at(X), thigh(X), shin(X)], mm = M.muscles, n = mm.length, A = [], b = [];
    const ax = norm(sub(app(X[1], J.KN), app(X[1], J.HJ))), e1 = norm(cross(ax, Math.abs(ax[0]) < .9 ? XA : YA)), e2 = cross(ax, e1);
    const DOF = [{ ...P, dw: qax(e1, h) }, { ...P, dw: qax(e2, h) }, { ...P, dw: qax(ax, h) }, { ...P, kf: P.kf + 1 }, { ...P, df: P.df + 1 }, { ...P, inv: P.inv + 1 }], lock = F.t !== undefined ? .06 + .94 * sst(P.kf, 5, 25) : 1, hip = F.bench ? .02 : 1, SC = [hip, hip, .12 * hip, lock, 1, .25]; // выпрямленное колено в опоре держат связки; в тренажёре бедро держит сиденье
    DOF.forEach((d, k) => {
      const Y = solve(d), l = lengths(Y), dl = byMuscle(l, (v, j) => -(v - base[j]) / h / 1000), w = [at(Y), thigh(Y), shin(Y)].map((p, i) => mul(sub(p, c0[i]), 1 / h / 1000)), arm = F.arm && k < 2 ? dot(cross([e1, e2][k], F.arm), F.f) / 1000 : 0;
      // у колена плечо силы не меньше анатомического: надколенник и мыщелки работают как блок
      if (k == 3) mm.forEach((m, i) => { const r = ARM[m.key]; if (r === 0) dl[i] = 0; else if (r) dl[i] = r < 0 ? Math.min(dl[i], r) : Math.max(dl[i], r); });
      if (k < 3) { const e = [e1, e2, ax][k], q = Math.sin(clamp(P.hf, 0, 110) * D) * -e[1]; mm.forEach((m, i) => { const r = { gmaxL: .045, gmaxU: .035 }[m.key]; if (r) dl[i] += r * q; const o = { tfl: -.05, gmed: -.015, gmin: -.012 }[m.key]; if (o) dl[i] += o * e[0]; }); } // в согнутом бедре большая ягодичная ещё и разводит колени
      A.push(mm.map((m, i) => (PCSA[m.key] || 0) * 75 * (M.str || 1) * (CALF.has(m.key) ? 1 - .5 * sst(-P.df, 5, 42) : 1) * dl[i] * SC[k])); b.push(-(dot(F.f, w[0]) + arm + dot(F.g, w[1]) * 7.5 * bw * 9.81 + dot(F.g, w[2]) * 4.6 * bw * 9.81) * SC[k]);
     
    });
    const a = new Float64Array(n), W = .02, H = [], c = [];
    for (let i = 0; i < n; i++) { H[i] = []; let s = 0; for (let k = 0; k < 6; k++) s += A[k][i] * b[k]; c[i] = W * s; for (let j = 0; j < n; j++) { let v = i == j ? 1 : 0; for (let k = 0; k < 6; k++) v += W * A[k][i] * A[k][j]; H[i][j] = v; } }
    for (let it = 0; it < 260; it++) for (let i = 0; i < n; i++) { if (!PCSA[mm[i].key]) continue; let s = c[i]; for (let j = 0; j < n; j++) if (j != i) s -= H[i][j] * a[j]; a[i] = clamp(s / H[i][i], 0, 1); }
    return { a, X, A, b, err: A.map((r, k) => r.reduce((s, v, i) => s + v * a[i], 0) - b[k]) };
  }
  function lerp3(a, b, t) { return add(mul(a, 1 - t), mul(b, t)); }
  { const I = [0, 1, 2, 3, 4, 5].map(() => ({ q: [0, 0, 0, 1], t: [0, 0, 0], d: [0, 0, 0, 0] })), tmp = new Float32Array(strands.length * K * 4); lengths(I, S0); shape = globalThis.Kin.Shape(M, K, LAYER, skinQ, taut, Q, { iter: 5, even: [['gmaxU', 'gmaxL', 6]], dyn: [['gasM', 'semm'], ['gasM', 'semt'], ['gasL', 'bicL'], ['gasL', 'bicS'], ['gasM', 'grac']] }); offsets(I, tmp); shape.rest(tmp); }
  return { SGN: -FL, K, J, HP, solve, root, unroot, ik, skin, lengths, offsets, thick: (a, b) => shape.thick(a, b), under: () => shape.under(), byMuscle, S0, activations, sole, app, comp, M };
}
root.KIN = root.KIN || {}; root.KIN.lower = { Rig };
})(typeof window == 'undefined' ? globalThis : window);
