// Кинематика плечевого пояса и оценка усилий. Без зависимостей: работает и в браузере, и в Node.
// Система координат модели: мм, +Y вверх, +Z вперёд, правая рука со стороны −X.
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
const qfromto = (a, b) => { const c = cross(a, b), w = 1 + dot(a, b); if (w < 1e-6) return [0, 0, 1, 0]; const n = Math.hypot(c[0], c[1], c[2], w); return [c[0] / n, c[1] / n, c[2] / n, w / n]; };
// жёсткое преобразование {q,t}: x -> q·x + t
const about = (q, p, p2) => ({ q, t: sub(p2 || p, qrot(q, p)) });
const app = (X, v) => add(qrot(X.q, v), X.t);

// Поясница: шесть суставов от T12/L1 до L5/S1. trunkU — где точка корпуса между рёбрами (0) и тазом (1); граница рёбер и гребня таза снята с атласа по кругу, угол 0 спереди, 180 сзади.
const NSP = 6, RIBE = [[0, 1200], [15, 1178], [25, 1140], [35, 1105], [45, 1088], [60, 1076], [110, 1075], [128, 1088], [142, 1118], [158, 1140], [180, 1146]], CREST = [[0, 893], [20, 898], [38, 925], [55, 958], [75, 992], [95, 1004], [115, 996], [135, 980], [180, 955]];
const tab = (T, a) => { let i = 0; while (i < T.length - 2 && a > T[i + 1][0]) i++; return lerp(T[i][1], T[i + 1][1], clamp((a - T[i][0]) / (T[i + 1][0] - T[i][0]), 0, 1)); };
const trunkU = p => { if (p[1] > 1200) return 0; if (p[1] < 890) return 1; const a = Math.atan2(Math.abs(p[0]), p[2] - 35) / D, y0 = tab(RIBE, a), y1 = tab(CREST, a), u = clamp((y0 - p[1]) / (y0 - y1), 0, 1); return .4 * u + .6 * u * u * (3 - 2 * u); };

function Rig(M) {
  const J = M.joints, REST = norm(sub(J.EL, J.GH));
  const E = M.ell, ca = Math.cos(E[5]), sa = Math.sin(E[5]);
  const height = p => { const y = p[1] - E[0], z = p[2] - E[1], Y = ca * y + sa * z, Z = -sa * y + ca * z; const k = Math.hypot(p[0] / E[2], Y / E[3], Z / E[4]); return (k - 1) * Math.hypot(p[0], Y, Z); };
  const hTS = height(J.TS), hIA = height(J.IA);
  let nS = norm(cross(sub(J.IA, J.TS), sub(J.AC, J.TS))); if (nS[2] > 0) nS = mul(nS, -1); // наружу, от рёбер
  const spine = norm(sub(J.AC, J.TS));
  // знак: при ротации вверх нижний угол уходит наружу (−X)
  const upSign = qrot(qax(nS, .1), sub(J.IA, J.AC))[0] < sub(J.IA, J.AC)[0] ? 1 : -1;

  function dirOf(el, pl) { const e = el * D, p = pl * D; return [-Math.sin(e) * Math.cos(p), -Math.cos(e), Math.sin(e) * Math.sin(p)]; }

  // Лопаточно-плечевой ритм: ≈1° лопатки на 2° плечевой кости после первых ~20°
  function rhythm(P) {
    const el = P.el, front = Math.sin(clamp(P.pl, -90, 120) * D), side = Math.cos(clamp(P.pl, -90, 120) * D);
    const back = P.pl < -20 ? sst(-P.pl, 20, 70) : 0, lift = sst(el, 0, 40);
    return {
      ur: Math.max(0, el - 18) * .37 * (1 - .8 * back) + 7 * P.sh * (P.sh > 0 ? 1 : .6) - 5 * Math.max(0, P.ret) * (1 - sst(el, 60, 130)) + (P.dUR || 0),
      ce: el * .075 * (1 - back) + (P.sh > 0 ? 24 : 9) * P.sh,
      cr: el * .13 * (1 - back) - 15 * front * lift * sst(140 - el, 0, 50) + 7 * back * lift + 5 * side * lift + (P.ret > 0 ? 15 : 17) * P.ret,
      ax: Math.max(0, el - 30) * .24
    };
  }

  function solve(P, warm) {
    const r = rhythm(P), X = [];
    X[0] = { q: [0, 0, 0, 1], t: [0, 0, 0] };
    const cAxis = norm(sub(J.AC, J.SC));
    let qc = qm(qax([0, 1, 0], -r.cr * D), qm(qax([0, 0, 1], -r.ce * D), qax(cAxis, r.ax * D)));
    X[1] = about(qc, J.SC);
    const ac = app(X[1], J.AC), qu = qax(nS, upSign * r.ur * D);
    // внутренняя ротация и наклон лопатки подбираются так, чтобы медиальный край скользил по рёбрам
    let ir = warm ? warm[0] : -r.cr * .8, ti = warm ? warm[1] : -r.ur * .3;
    const mk = (a, b) => about(qm(qax([0, 1, 0], a * D), qm(qax(spine, b * D), qu)), J.AC, ac);
    const res = (a, b) => { const S = mk(a, b); return [height(app(S, J.TS)) - hTS, height(app(S, J.IA)) - hIA]; };
    for (let i = 0; i < 7; i++) {
      const f = res(ir, ti), h = .5, f1 = res(ir + h, ti), f2 = res(ir, ti + h);
      const a = (f1[0] - f[0]) / h, b = (f2[0] - f[0]) / h, c = (f1[1] - f[1]) / h, d = (f2[1] - f[1]) / h;
      // демпфированный шаг с мягким притяжением к нулю — без скачков
      const l = .02, A = a * a + c * c + l, B = a * b + c * d, C = b * b + d * d + l, g1 = -(a * f[0] + c * f[1]) - l * .3 * ir, g2 = -(b * f[0] + d * f[1]) - l * .3 * ti, det = A * C - B * B;
      ir = clamp(ir + clamp((C * g1 - B * g2) / det, -12, 12), -45, 45); ti = clamp(ti + clamp((A * g2 - B * g1) / det, -12, 12), -40, 40);
    }
    X[2] = mk(ir, ti);
    const dir = P.dir || dirOf(P.el, P.pl), down = [0, -1, 0];
    let qh = P.qh || qm(qax(dir, P.rot * D), qm(qfromto(down, dir), qfromto(REST, down)));
    if (P.dw) qh = qm(P.dw, qh);
    X[3] = about(qh, J.GH, app(X[2], J.GH));
    const uLoc = about(qax(J.EA, (P.elb + (P.dEl || 0)) * FLEX * D), J.EL);
    X[4] = { q: qm(X[3].q, uLoc.q), t: app(X[3], uLoc.t) };
    const rAx = norm(sub(J.UH, J.RH)), rLoc = about(qax(rAx, P.pro * PRO * D), J.RH);
    X[5] = { q: qm(X[4].q, rLoc.q), t: app(X[4], rLoc.t) };
    // кисть в запястье: сначала отведение (к большому пальцу +), потом сгибание (к ладони +)
    const hLoc = about(qm(qax(WF, (P.wf || 0) * D), qax(WD, (P.wd || 0) * D)), J.WR);
    X[6] = { q: qm(X[5].q, hLoc.q), t: app(X[5], hLoc.t) };
    X.scap = { ur: r.ur, ir, ti }; X.dir = dir; X.S = loins(P);
    // двойные кватернионы с непрерывным знаком вдоль цепи Т→К→Л→П→Л→Л→К
    const par = [0, 0, 1, 2, 3, 4, 5];
    for (let i = 0; i < 7; i++) {
      let q = X[i].q; const p = X[par[i]].q;
      if (i && q[0] * p[0] + q[1] * p[1] + q[2] * p[2] + q[3] * p[3] < 0) q = q.map(v => -v);
      X[i].q = q; const t = X[i].t, d = qm([t[0], t[1], t[2], 0], q); X[i].d = [d[0] / 2, d[1] / 2, d[2] / 2, d[3] / 2];
    }
    return X;
  }
  const FLEX = qrot(qax(J.EA, .3), sub(J.UH, J.EL))[2] > sub(J.UH, J.EL)[2] ? 1 : -1, PRO = -1; // пронация: ладонь опущенной руки поворачивается спереди к бедру и назад
  const FA = norm(sub(J.WR, mul(add(J.RH, J.EL), .5))), WF = (() => { const a = norm(sub(J.GA, mul(FA, dot(J.GA, FA)))); return qrot(qax(a, .1), sub(J.GR, J.WR))[2] > J.GR[2] - J.WR[2] ? a : mul(a, -1); })();
  const WD = (() => { const a = norm(cross(FA, WF)); return qrot(qax(a, .1), FA)[0] < FA[0] ? a : mul(a, -1); })();

  // Поясница относительно рёбер: S[0] — грудная клетка, S[1..5] — поясничные позвонки, S[6] — таз. fl — скручивание вперёд, sd — наклон в сторону этой руки, tw — поворот груди от этой руки, °
  const I0 = { q: [0, 0, 0, 1], t: [0, 0, 0], d: [0, 0, 0, 0] };
  function loins(P) {
    const f = P.fl || 0, s = P.sd || 0, w = P.tw || 0; if (!f && !s && !w || !J.S0) return null; const S = [I0], q = qm(qax([1, 0, 0], -f / NSP * D), qm(qax([0, 0, 1], -s / NSP * D), qax([0, 1, 0], -w / NSP * D)));
    for (let k = 1; k <= NSP; k++) { const a = S[k - 1], b = about(q, J['S' + (k - 1)]); S[k] = dual({ q: qm(a.q, b.q), t: app(a, b.t) }); } S.asym = !!(s || w); S.k = sst(Math.abs(f) + Math.abs(s) + Math.abs(w), 0, 14); return S;
  }
  function dual(x) { const t = x.t, d = qm([t[0], t[1], t[2], 0], x.q); x.d = [d[0] / 2, d[1] / 2, d[2] / 2, d[3] / 2]; return x; }
  const joinP = (S, x) => S ? dual({ q: qm(S[NSP].q, x.q), t: app(S[NSP], x.t) }) : x; // то, что держится за таз
  // точка мягкой ткани: смешивание двойных кватернионов; w[7] — место на пояснице
  const skin = (X, p, w) => skinQ(X, p, w)[0];
  function skinQ(X, p, w) {
    let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0;
    const S = X.S, ad = (k, x) => { const q = x.q, u = x.d; a += k * q[0]; b += k * q[1]; c += k * q[2]; d += k * q[3]; e += k * u[0]; f += k * u[1]; g += k * u[2]; h += k * u[3]; };
    for (let i = 0; i < 7; i++) { const k = w[i]; if (!k) continue; if (!i && S && w[7]) { const x = w[7] * NSP, j = Math.min(NSP - 1, x | 0); ad(k * (1 + j - x), S[j]); ad(k * (x - j), S[j + 1]); continue; } const q = X[i].q, u = X[i].d; a += k * q[0]; b += k * q[1]; c += k * q[2]; d += k * q[3]; e += k * u[0]; f += k * u[1]; g += k * u[2]; h += k * u[3]; }
    const n = 1 / Math.hypot(a, b, c, d); a *= n; b *= n; c *= n; d *= n; e *= n; f *= n; g *= n; h *= n;
    const r = qrot([a, b, c, d], p);
    return [[r[0] + 2 * (d * e - a * h + b * g - c * f), r[1] + 2 * (d * f - b * h + c * e - a * g), r[2] + 2 * (d * g - c * h + a * f - b * e)], [a, b, c, d]];
  }
  const strands = M.strands; strands.forEach(s => s.p.forEach((p, i) => { s.w[i][7] = s.u ? s.u[i] : trunkU(p); }));
  const S0 = new Float64Array(strands.length);
  // Натянутые волокна: ломаная между точками крепления, огибающая головку плеча и рёбра.
  const K = 12, WRAP = new Set(['trapU', 'trapM', 'trapL', 'deltA', 'deltM', 'deltP', 'supra', 'infra', 'tmin', 'tmaj', 'subsc', 'rhom', 'lev', 'serr', 'lat', 'pecC', 'pecS', 'pmin', 'corb']);
  const RIBS = new Set(['trapM', 'trapL', 'rhom', 'serr', 'lat', 'pecS', 'pecC', 'pmin']), HEAD = new Set(['deltA', 'deltM', 'deltP', 'supra', 'infra', 'tmin', 'tmaj', 'subsc', 'lat', 'pecC', 'pecS', 'corb']);
  const info = strands.map(s => {
    const key = M.muscles[s.m].key, o = { wrap: WRAP.has(key) }; let r = 99, h = 99;
    s.p.forEach((p, i) => { if (i && i < K - 1) { r = Math.min(r, len(sub(p, J.GH))); h = Math.min(h, height(p)); } });
    o.r = HEAD.has(key) ? clamp(r, 18, 34) : 0; o.h = RIBS.has(key) ? clamp(h, -6, 14) : null; return o;
  });
  const Q = new Float64Array(K * 3);
  function taut(j, X, gh) { // результат в Q
    const s = strands[j], o = info[j];
    for (let k = 0; k < K; k++) { const p = skin(X, s.p[k], s.w[k]); Q[k * 3] = p[0]; Q[k * 3 + 1] = p[1]; Q[k * 3 + 2] = p[2]; }
    if (!o.wrap) return;
    const R2 = o.r * o.r;
    for (let it = 0; it < 26; it++) for (let kk = 1; kk < K - 1; kk++) {
      const k = it & 1 ? K - 1 - kk : kk, i = k * 3, w = it < 20 ? 1.5 : 1;
      for (let a = 0; a < 3; a++) Q[i + a] += w * ((Q[i + a - 3] + Q[i + a + 3]) / 2 - Q[i + a]);
      if (R2) { const x = Q[i] - gh[0], y = Q[i + 1] - gh[1], z = Q[i + 2] - gh[2], d2 = x * x + y * y + z * z; if (d2 < R2) { const f = o.r / Math.sqrt(d2 || 1); Q[i] = gh[0] + x * f; Q[i + 1] = gh[1] + y * f; Q[i + 2] = gh[2] + z * f; } }
      if (o.h !== null) {
        const y = Q[i + 1] - E[0], z = Q[i + 2] - E[1], x = Q[i], Y = ca * y + sa * z, Z = -sa * y + ca * z, k2 = Math.hypot(x / E[2], Y / E[3], Z / E[4]), hh = (k2 - 1) * Math.hypot(x, Y, Z);
        if (hh < o.h) { let nx = x / E[2] / E[2], nY = Y / E[3] / E[3], nZ = Z / E[4] / E[4]; const n = (o.h - hh) / Math.hypot(nx, nY, nZ); nx *= n; nY *= n; nZ *= n; Q[i] += nx; Q[i + 1] += ca * nY - sa * nZ; Q[i + 2] += sa * nY + ca * nZ; }
      }
    }
    if (X.S) hug(j, X);
  }
  // у согнутой поясницы нить не режет угол по прямой, а лежит на спине вместе с корпусом
  function hug(j, X) { const s = strands[j]; for (let k = 1; k < K - 1; k++) { const w = s.w[k], m = X.S.k * w[0] * Math.min(1, w[7] * 2.6); if (!m) continue; const p = skin(X, s.p[k], w), i = k * 3; for (let a = 0; a < 3; a++) Q[i + a] += (p[a] - Q[i + a]) * m; } }
  const qlen = () => { let l = 0; for (let i = 3; i < K * 3; i += 3) l += Math.hypot(Q[i] - Q[i - 3], Q[i + 1] - Q[i - 2], Q[i + 2] - Q[i - 1]); return l; };
  function lengths(X, out) { out = out || new Float64Array(strands.length); const gh = app(X[2], J.GH); for (let j = 0; j < strands.length; j++) { taut(j, X, gh); out[j] = qlen(); } return out; }
  const LAYER = { subsc: 0, supra: 0, serr: 0, pmin: 1, corb: 1, infra: 1, tmin: 1, tmaj: 1, lev: 1, rhom: 2, brach: 1, triS: 1, triL: 2, bic: 2, lat: 3, pecC: 3, pecS: 3, deltA: 4, deltM: 4, deltP: 4, trapU: 5, trapM: 5, trapL: 5 };
  // широчайшая и трапеция лежат поверх лопаточных мышц, куда бы ни уехала лопатка; «наружу» — нормаль к рёбрам
  const ribN = (x, py, pz) => { const y = py - E[0], z = pz - E[1], Yy = (ca * y + sa * z) / E[3] / E[3], Z = (-sa * y + ca * z) / E[4] / E[4], X0 = x / E[2] / E[2], n = Math.hypot(X0, Yy, Z) || 1; return [X0 / n, (ca * Yy - sa * Z) / n, (sa * Yy + ca * Z) / n]; };
  const DYN = [['lat', 'infra', ribN], ['lat', 'serr', ribN], ['lat', 'rhom', ribN], ['trapL', 'lat', ribN], ['trapL', 'infra', ribN], ['trapM', 'infra', ribN], ['trapL', 'rhom', ribN], ['trapM', 'rhom', ribN], ['lat', 'triL'], ['pecS', 'bic'], ['deltA', 'bic'], ['deltP', 'triL']];
  let shape = null; const offsets = (X, out, L) => shape(X, out, L, S0, qlen, app(X[2], J.GH));
  const byMuscle = (L, f) => M.muscles.map((m, i) => { const [a, n] = m.strands; if (!n) return 0; let s = 0; for (let j = a; j < a + n; j++) s += f ? f(L[j], j) : L[j]; return s / n; });

  // --- оценка работы мышц в произвольной позе --------------------------------------------------
  // Обобщённые координаты: 3 поворота плечевой кости, подъём/сведение/ротация лопатки, локоть.
  // Плечо силы каждой мышцы = −dL/dq (принцип виртуальных перемещений), затем минимум Σa².
  const PCSA = { trapU: 5, trapM: 7, trapL: 5, deltA: 9, deltM: 15, deltP: 9, supra: 6, infra: 11, tmin: 4, tmaj: 7, subsc: 14, rhom: 7, lev: 3, serr: 13, lat: 10, pecC: 6, pecS: 11, pmin: 4, bic: 7, brach: 7, corb: 2.5, triL: 7, triS: 14, brad: 3, flex: 14, ext: 9, pron: 3.5, supi: 3 };
  // плечи силы предплечья, м: сгиб локтя (+), пронация (+), сгиб кисти к ладони (+)
  const FORE = { brad: [.05, 0, 0], flex: [.006, .002, .015], ext: [.008, 0, -.013], pron: [.01, .009, 0], supi: [0, -.008, 0], bic: [0, -.009, 0] };
  function activations(P, F, kg) {
    const X = solve(P), base = lengths(X), warm = [X.scap.ir, X.scap.ti], h = 1 * D, tip = Y => F.at == 'elbow' ? app(Y[3], J.EL) : app(Y[6], J.GR), hand0 = tip(X), cg0 = armCG(X), fix = { ...P, qh: X[3].q, dir: X.dir };
    const u = X.dir, e1 = norm(cross(Math.abs(u[1]) < .9 ? [0, 1, 0] : [0, 0, 1], u)), e2 = cross(u, e1); // две оси подъёма и ось вращения плеча
    const DOF = [e1, e2, u].map(a => ({ ...fix, dw: qax(a, h) })).concat([{ ...fix, sh: P.sh + .06, _h: .06 }, { ...fix, ret: P.ret + .06, _h: .06 }, { ...fix, dUR: 1.5, _h: 1.5 * D }, { ...fix, dEl: 1, _h: h }, { ...fix, pro: P.pro + 1, _h: h }, { ...fix, wf: (P.wf || 0) + 1, _h: h }]), nd = DOF.length;
    const mm = M.muscles, n = mm.length, A = [], b = [], ft = F.f.map(v => v * kg * 9.81), g = F.g.map(v => v * 9.81 * 3.6 * (M.bw || 1));
    DOF.forEach((d, k) => {
      const Y = solve(d, warm), hh = d._h || h, l = lengths(Y), dl = byMuscle(l, (v, j) => -(v - base[j]) / hh / 1000), dh = mul(sub(tip(Y), hand0), 1 / hh / 1000), dc = mul(sub(armCG(Y), cg0), 1 / hh / 1000);
      const sc = k == 2 ? .6 : k > 2 && k < 5 ? .35 : k == 5 ? .5 : k == 7 ? .8 : 1;
      // у локтя сухожилия огибают блок: плечо силы не меньше анатомического
      if (k == 6) mm.forEach((m, i) => { const r = { bic: .028, brach: .02, triL: -.021, triS: -.021 }[m.key]; if (r) dl[i] = r > 0 ? Math.max(dl[i], r) : Math.min(dl[i], r); });
      if (k >= 6) mm.forEach((m, i) => { const r = FORE[m.key], s = Math.sin(clamp(P.elb, 0, 130) * D); if (r && (k > 6 || m.key != 'bic')) dl[i] = k == 6 ? r[0] * (.35 + .65 * s) : k == 7 ? (m.key == 'bic' ? r[1] * (.3 + .7 * s) : r[1]) : r[2]; else if (k > 6) dl[i] = 0; });
      // лопаточные степени свободы частично держат связки и опора на рёбра
      A.push(mm.map((m, i) => (PCSA[m.key] || 0) * 95 * (M.str || 1) * dl[i] * sc)); b.push(-(dot(ft, dh) + dot(g, dc)) * sc * (k == 7 ? .3 : 1)); // снаряд лежит в ладони посередине и почти не скручивает предплечье
    });
    // проекция градиента: min Σa² + W·|Aa−b|², 0≤a≤1
    // ладонью вниз лучевая кость уводит сухожилие бицепса, и мозг меньше его включает (ЭМГ трёх хватов): его работа «дороже», долю берут плечелучевая и плечевая
    const pd = sst(clamp(P.pro, 0, 160), 0, 150), cost = mm.map(m => m.key == 'bic' ? 1 + .9 * pd : m.key == 'brad' ? 1 - .25 * pd : 1);
    const a = new Float64Array(n), W = .06, H = [], c = [];
    for (let i = 0; i < n; i++) { H[i] = []; let s = 0; for (let k = 0; k < nd; k++) s += A[k][i] * b[k]; c[i] = W * s; for (let j = 0; j < n; j++) { let v = i == j ? cost[i] : 0; for (let k = 0; k < nd; k++) v += W * A[k][i] * A[k][j]; H[i][j] = v; } }
    for (let it = 0; it < 220; it++) for (let i = 0; i < n; i++) { if (!PCSA[mm[i].key]) continue; let s = c[i]; for (let j = 0; j < n; j++) if (j != i) s -= H[i][j] * a[j]; a[i] = clamp(s / H[i][i], 0, 1); }
    // вращательная манжета центрирует головку при любой работе дельты
    const ix = k => mm.findIndex(m => m.key == k), dl = Math.max(a[ix('deltA')], a[ix('deltM')], a[ix('deltP')]);
    for (const [k, v] of [['supra', .5], ['infra', .35], ['tmin', .3], ['subsc', .3]]) a[ix(k)] = Math.max(a[ix(k)], v * dl);
    const err = A.map((r, k) => r.reduce((s, v, i) => s + v * a[i], 0) - b[k]);
    return { a, X, A, b, err };
  }
  const armCG = X => add(mul(app(X[3], lerp3(J.GH, J.EL, .5)), .55), mul(app(X[5], lerp3(J.RH, J.WR, .8)), .45));
  function lerp3(a, b, t) { return add(mul(a, 1 - t), mul(b, t)); }
  { // поза покоя (как в атласе): опорные длины и формы
    const I = [0, 1, 2, 3, 4, 5, 6].map(() => ({ q: [0, 0, 0, 1], t: [0, 0, 0], d: [0, 0, 0, 0] })), tmp = new Float32Array(strands.length * K * 4);
    lengths(I, S0); shape = globalThis.Kin.Shape(M, K, LAYER, skinQ, taut, Q, { iter: 5, dyn: DYN, mid: ['rhom', 'trapM', 'trapL', 'lat'] }); offsets(I, tmp); shape.rest(tmp);
  }
  return { K, offsets, thick: (a, b) => shape.thick(a, b), under: () => shape.under(), J, solve, skin, lengths, byMuscle, S0, activations, height, dirOf, app, M, FA, WF, WD, about, dual, joinP };
}
root.Kin = root.Kin || {}; root.KIN = root.KIN || {}; root.KIN.upper = { Rig }; Object.assign(root.Kin, { qrot, qax, qm, qinv, qfromto, add, sub, mul, dot, cross, len, norm, clamp, lerp, sst, D, trunkU, NSP, lerp3: (a, b, t) => add(mul(a, 1 - t), mul(b, t)), app });
})(typeof window == 'undefined' ? globalThis : window);
