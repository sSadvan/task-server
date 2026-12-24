// Прилегание снарядов к телу: подушки, валики и грифы ставятся вплотную к поверхности мышц и костей, а не «на глаз».
// Поверхность берётся с той же деформацией, что и на экране; находки кэшируются по ходу упражнения и по массе мышц.
(function (root) {
'use strict';
const { add, sub, mul, dot, cross, norm, clamp, lerp } = root.Kin;
const STEP = 4, VOX = 15, GH = 7; // каждый STEP-й кадр пути; одна точка на куб VOX мм; 6 — кисть, GH — силуэт корпуса
root.Fit = function (A, S, kit, keyShape) {
  const mg = A.mg.attributes, P = mg.position.array, mo = mg.mo.array, w0 = mg.w0.array, w1 = mg.w1.array, ma = mg.ma.array, mb = mg.mb.array, K = A.K, NS = A.NS, by = [[], [], [], [], [], [], [], []];
  { const seen = new Set(); for (let v = 0; v < P.length / 3; v++) { const k = Math.floor(P[v * 3] / VOX) + ',' + Math.floor(P[v * 3 + 1] / VOX) + ',' + Math.floor(P[v * 3 + 2] / VOX) + ',' + mb[v * 4 + 3]; if (seen.has(k)) continue; seen.add(k); let s = 0, m = -1; for (let i = 0; i < 7; i++) { const w = i < 3 ? w0[v * 4 + i] : w1[v * 4 + i - 3]; if (w > m) { m = w; s = i; } } by[s].push(v); } }
  const rigid = [[], [], [], [], [], [], [], []], thin = (g, n = VOX) => { const p = g.attributes.position.array, seen = new Set(), o = []; for (let i = 0; i < p.length; i += 3) { const k = Math.floor(p[i] / n) + ',' + Math.floor(p[i + 1] / n) + ',' + Math.floor(p[i + 2] / n); if (!seen.has(k)) { seen.add(k); o.push(p[i], p[i + 1], p[i + 2]); } } return o; };
  A.cfg.bones.move.forEach((n, i) => { if (n) rigid[i].push(...thin(A.bg(n))); }); rigid[0].push(...thin(A.bg(A.cfg.bones.mid))); A.cfg.bones.fixed.forEach(n => rigid[0].push(...thin(A.bg(n)))); const SK = A.skinPts || { p: [], n: [], t: [], w: [], b: [] }; // кожа второй половины тела
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const loin = (S, u, w, q, e) => { const y = u * 6, k = Math.min(5, y | 0), f = y - k; for (let a = 0; a < 4; a++) { q[a] += w * (S[k].q[a] * (1 - f) + S[k + 1].q[a] * f); e[a] += w * (S[k].d[a] * (1 - f) + S[k + 1].d[a] * f); } };
  // то же заполнение провала сбоку в сгибе таза, что в шейдере app.js (flesh)
  const crease = A.name == 'lower' ? (x, r) => { const h = Math.abs(x[1].q[0]), k = ss(.55, .75, h), a = (r[1] - 925 - 33 * k) / 34, b = (r[2] - 108 + 24 * k) / 34; return [r[0] - 17 * ss(.3, .6, h) * Math.exp(-a * a - b * b) * ss(85, 130, -r[0]), r[1], r[2]]; } : (x, r) => r;
  // поза, в которой можно спрашивать точки поверхности в мире, мм
  function pose(st, X, tex) {
    const R = kit.rootX(st.root), m = level(), pu = [0, 1].map(h => A.MU.map((_, i) => swell(i, h))), c = { st, X, R, W: p => add(root.Kin.qrot(R.q, p), R.t), dir: v => root.Kin.qrot(R.q, v) }, got = {};
    const pts = (h, s) => { const key = h * 10 + s; if (got[key]) return got[key]; const out = [], x = X[h] || X[0], sx = h ? -1 : 1, t = tex && (tex[h] || tex[0]), put = p => { const w = c.W([p[0] * sx, p[1], p[2]]); out.push(w[0], w[1], w[2]); };
      if (s < GH) { const X6 = x[s], r = rigid[s]; if (!s && x.S) for (let i = 0; i < r.length; i += 3) { const p = [r[i], r[i + 1], r[i + 2]], y = root.Kin.trunkU(p); put(A.rig.skin(x, p, [1, 0, 0, 0, 0, 0, 0, y])); } else for (let i = 0; i < r.length; i += 3) put(add(root.Kin.qrot(X6.q, [r[i], r[i + 1], r[i + 2]]), X6.t)); } else { // кожа: корпус неподвижен, ноги силуэта сгибаются вместе с позой
        const Y = A.skinFit && A.skinFit(st, h, x.S), mm = Math.max(0, m), bk = 1 - A.bust(st); for (let i = 0; i < SK.t.length; i++) { const w = SK.w[i], k = SK.t[i] * mm; let p = [0, 1, 2].map(a => SK.p[i * 3 + a] + SK.n[i * 3 + a] * k - SK.b[i * 3 + a] * bk); if (w[0] < .98 || x.S) { if (!Y) continue; const q = [0, 0, 0, 0], e = [0, 0, 0, 0]; if (x.S && w[0]) loin(x.S, w[7], w[0], q, e); for (let s = x.S ? 1 : 0; s < 7; s++) if (w[s]) for (let a = 0; a < 4; a++) { q[a] += w[s] * Y[s].q[a]; e[a] += w[s] * Y[s].d[a]; } const n = 1 / Math.hypot(...q); for (let a = 0; a < 4; a++) { q[a] *= n; e[a] *= n; } p = add(root.Kin.qrot(q, p), [2 * (q[3] * e[0] - e[3] * q[0] + q[1] * e[2] - q[2] * e[1]), 2 * (q[3] * e[1] - e[3] * q[1] + q[2] * e[0] - q[0] * e[2]), 2 * (q[3] * e[2] - e[3] * q[2] + q[0] * e[1] - q[1] * e[0])]); } put(p); }
      }
      if (s < GH) for (const v of by[s]) {
        const q = [0, 0, 0, 0], e = [0, 0, 0, 0]; for (let k = 0; k < 7; k++) { const w = k < 3 ? w0[v * 4 + k] : w1[v * 4 + k - 3]; if (w && !k && x.S) loin(x.S, w0[v * 4 + 3] / 255, w, q, e); else if (w) for (let a = 0; a < 4; a++) { q[a] += w * x[k].q[a]; e[a] += w * x[k].d[a]; } } const n = 1 / Math.hypot(...q); for (let a = 0; a < 4; a++) { q[a] *= n; e[a] *= n; }
        const u = ma[v * 4 + 2] / 255, o = [0, 0, 0, 1]; if (t && A.MU[mb[v * 4 + 3]].strands[1]) { const y = u * (K - 1), k = Math.min(y | 0, K - 2), f = y - k, a = mb[v * 4], b = mb[v * 4 + 1], g = mb[v * 4 + 2] / 255; for (let i = 0; i < 4; i++) o[i] = (t[(a * K + k) * 4 + i] * (1 - f) + t[(a * K + k + 1) * 4 + i] * f) * (1 - g) + (t[(b * K + k) * 4 + i] * (1 - f) + t[(b * K + k + 1) * 4 + i] * f) * g; }
        const bul = clamp(1 / Math.sqrt(Math.max(o[3], .4)) - 1, -.22, .42) * .8 + .09 * ss(0, .32, u) * (1 - ss(.62, 1, u)), g = m + pu[h][mb[v * 4 + 3]], d = (ma[v * 4] * g + ma[v * 4 + 1] * bul * (1 + g)) / 4, p = [P[v * 3] + mo[v * 3] * d, P[v * 3 + 1] + mo[v * 3 + 1] * d, P[v * 3 + 2] + mo[v * 3 + 2] * d], r = root.Kin.qrot(q, p);
        put(crease(x, [r[0] + 2 * (q[3] * e[0] - e[3] * q[0] + q[1] * e[2] - q[2] * e[1]) + o[0], r[1] + 2 * (q[3] * e[1] - e[3] * q[1] + q[2] * e[0] - q[0] * e[2]) + o[1], r[2] + 2 * (q[3] * e[2] - e[3] * q[2] + q[0] * e[1] - q[1] * e[0]) + o[2]]));
      }
      return got[key] = out; };
    c.each = (segs, halves, f) => { for (const h of halves) for (const s of segs) { const p = pts(h, s); for (let i = 0; i < p.length; i += 3) f(p[i], p[i + 1], p[i + 2]); } }; return c;
  }
  const level = () => Math.ceil((A.U.uMass.value + .02) / .62 * 5 - .01) / 5 * .62 - .02;
  const swell = (i, h) => Math.ceil(A.grow[h][i] / .06 - .15) * .06; // пампинг: снаряд отступает от набухшей мышцы ступенями
  const key = i => { const s = A.path[i], X = [A.rig.solve(s.P[0])]; X[1] = s.P[1] === s.P[0] ? X[0] : A.rig.solve(s.P[1]); return pose(s, X, [keyShape(A, i, 0).t, s.P[1] === s.P[0] ? null : keyShape(A, i, 1).t]); };
  let memo = {}, memoFor = '', poses = {}, now = null, at = 0, ex = false;
  // spec(c) -> { o: точка, n: куда лежит тело, u: вдоль подушки, hu, hv: полуразмеры, segs, halves, far: дальше этого точки не касаются, tilt: предел наклона }
  const flat = (sp, cs) => { const v = norm(cross(sp.n, sp.u)), all = [], lim = sp.far || 400, c0 = sp.o; for (const c of cs) c.each(sp.segs, sp.halves || [0, 1], (x, y, z) => { const d = [x - c0[0], y - c0[1], z - c0[2]], a = dot(d, sp.u); if (Math.abs(a) > sp.hu || Math.abs(dot(d, v)) > sp.hv) return; const b = dot(d, sp.n); if (b > -lim) all.push(a, b); });
    if (!all.length) return [0, 0]; let s = 0; if (sp.tilt) { let l = 1e9, r = 1e9, la = 0, ra = 0; for (let i = 0; i < all.length; i += 2) { if (all[i] < -sp.hu * .3 && all[i + 1] < l) { l = all[i + 1]; la = all[i]; } if (all[i] > sp.hu * .3 && all[i + 1] < r) { r = all[i + 1]; ra = all[i]; } } if (l < 1e8 && r < 1e8) s = clamp((r - l) / (ra - la), -sp.tilt, sp.tilt); }
    let d = 1e9; for (let i = 0; i < all.length; i += 2) d = Math.min(d, all[i + 1] - s * all[i]); return [d, s]; };
  // валик радиуса r с осью ax: на сколько отодвинуть от точки o против n
  const round = (sp, cs) => { const v = norm(cross(sp.ax, sp.n)); let t = -1e9; for (const c of cs) c.each(sp.segs, sp.halves || [0, 1], (x, y, z) => { const d = [x - sp.o[0], y - sp.o[1], z - sp.o[2]]; if (Math.abs(dot(d, sp.ax)) > sp.hl) return; const a = dot(d, v); if (Math.abs(a) >= sp.r) return; const b = dot(d, sp.n); if (b < -(sp.far || 400)) return; t = Math.max(t, Math.sqrt(sp.r * sp.r - a * a) - b); }); return [t < -1e8 ? 0 : t]; };
  function solve(name, spec, how, still) {
    if (!ex) return how(spec(now), [now]);
    if (still) return memo[name] || (memo[name] = (() => { const cs = []; for (let i = 0; i <= NS; i += STEP) cs.push(poses[i] || (poses[i] = key(i))); return how(spec(cs[0]), cs); })());
    const g = at / STEP, i = Math.min(NS / STEP - 1, Math.floor(g)), f = g - i, val = j => { const k = name + j; if (!memo[k]) { const c = poses[j * STEP] || (poses[j * STEP] = key(j * STEP)); memo[k] = how(spec(c), [c]); } return memo[k]; }, a = val(i), b = f > .001 ? val(i + 1) : a; return a.map((q, j) => lerp(q, b[j], f));
  }
  return {
    GH,
    begin(st, X, tex, u) { ex = u !== undefined; at = (u || 0) * NS; if (ex) { const k = (A.E && A.E.id) + '|' + level().toFixed(3) + A.grow.map(g => g.reduce((s, _, i, G) => s + Math.round(swell(i, G === A.grow[1] ? 1 : 0) / .06), '|')).join(''); if (k != memoFor) { memo = {}; poses = {}; memoFor = k; } } now = pose(st, X, tex); return now; },
    reset() { memoFor = ''; },
    free() { poses = {}; },
    // подушка w×t×l: лежит лицом к телу; возвращает центр
    pad(name, mesh, spec, o = {}) { const sp = spec(now), [d, s] = solve(name, spec, flat, o.still), g = o.gap === undefined ? 1 : o.gap, u = norm(add(sp.u, mul(sp.n, s))), v = norm(cross(sp.n, sp.u)), n = norm(cross(u, v)), face = add(sp.o, mul(sp.n, d - g)), t = mesh.userData.box[1] * 50, p = sub(face, mul(n, t)); kit.basis(mesh, p, v, n, u); return { p, n, u, v, t }; },
    // манжета вокруг кости i на высоте точки q: центр в системе кости и радиус, при котором нога целиком внутри
    sleeve(name, i, q, hh, segs = [3, 4]) { return solve(name, c => c, (c0, cs) => { const c = cs[0], X3 = c.X[0][i], inv = root.Kin.qinv(root.Kin.qm(c.R.q, X3.q)), o = c.W(add(root.Kin.qrot(X3.q, q), X3.t)), L = []; c.each(segs, [0], (x, y, z) => { const d = root.Kin.qrot(inv, [x - o[0], y - o[1], z - o[2]]); if (Math.abs(d[1]) < hh + 4) L.push(d[0], d[2]); }); let a = 0, b = 0; const n = L.length / 2 || 1; for (let k = 0; k < L.length; k += 2) { a += L[k] / n; b += L[k + 1] / n; } for (let k = 0; k < 60; k++) { let m = 0, u = 0; for (let e = 0; e < L.length; e += 2) { const g = Math.hypot(L[e] - a, L[e + 1] - b); if (g > m) { m = g; u = e; } } a += (L[u] - a) * .08 / (1 + k * .2); b += (L[u + 1] - b) * .08 / (1 + k * .2); } let r = 20; for (let e = 0; e < L.length; e += 2) r = Math.max(r, Math.hypot(L[e] - a, L[e + 1] - b)); return [a, b, r]; }); },
    // гриф в опущенных руках длины L: угол, на который руки отведены вперёд, чтобы гриф скользил по ногам, а не сквозь них
    hang(name, L, q, hl, segs) { return solve(name, c => c, (c0, cs) => { const s = cs[0].W(A.J.GH); let f = -1; cs[0].each(segs, [0, 1], (x, y, z) => { if (Math.abs(x) > hl) return; const a = z - s[2], b = s[1] - y, p = Math.hypot(a, b); if (Math.abs(p - L) >= q) return; const k = Math.acos(clamp((L * L + p * p - q * q) / (2 * L * p), -1, 1)); f = Math.max(f, Math.atan2(a, b) + k); }); return [f > -1 ? f : 0]; })[0]; },
    roll(name, mesh, spec, o = {}) { const sp = spec(now), [t] = solve(name, spec, round, o.still), p = sub(sp.o, mul(sp.n, t + (o.gap === undefined ? 2 : o.gap))); if (mesh) kit.axis(mesh, p, sp.ax); return p; }
  };
};
})(window);
