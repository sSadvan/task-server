// Перетаскивание руки и ноги: конечность ведёт себя как связанная цепь.
// Точка идёт за пальцем в пространстве (луч камеры пересекается со сферой досягаемости), а не по малым шагам на экране, поэтому нет положений, где движение застревает.
// Все расчёты в мм; луч { o, d, n: куда смотрит камера, u: верх } задан в системе корпуса (в стойке — в мире).
(function (root) {
'use strict';
const { qrot, qax, qm, qinv, add, sub, mul, dot, cross, len, norm, clamp, lerp, app, D } = root.Kin, XA = [1, 0, 0], ZA = [0, 0, 1], DOWN = [0, -1, 0];
const wrap = a => ((a + 180) % 360 + 360) % 360 - 180, dist = (a, b) => len(sub(a, b));
function fromTo(a, b) { const c = cross(a, b), w = 1 + dot(a, b); if (w < 1e-6) return qax(norm(cross(a, Math.abs(a[0]) < .9 ? XA : ZA)), Math.PI); const l = Math.hypot(c[0], c[1], c[2], w); return [c[0] / l, c[1] / l, c[2] / l, w / l]; }
const near = (ray, p) => add(ray.o, mul(ray.d, dot(sub(p, ray.o), ray.d)));
// Куда повернуть кость длины R с началом c, чтобы её конец оказался под пальцем. allow(d) возвращает ближайшее разрешённое суставом направление.
// Если туда не достать, важнее высота, чем сдвиг вбок: иначе у предела сустава движение замирает.
// При взгляде сбоку конечность держится своей плоскости (x0), а не уходит на камеру.
function steer(ray, c, R, cur, allow, g) {
  const x0 = g.x0; { const q = near(ray, c), h = dist(q, c); if (h > R) ray = { ...ray, o: add(ray.o, mul(sub(q, c), R * .999 / h - 1)) }; } // палец за пределами досягаемости: тянемся в его сторону
  const flat = .3 * ray.n[0] ** 4;
  const w = ray.u || [0, 1, 0], up0 = sub(w, mul(ray.n, dot(w, ray.n))), up = len(up0) > .3 ? norm(up0) : norm(cross(XA, ray.n)), rt = norm(cross(ray.n, up)), q = near(ray, c), hi = dot(sub(q, c), up) / R; if (g.y0 === undefined) g.y0 = hi; const fw = g.fwd * .022 * clamp(Math.abs(hi - g.y0) * 4, 0, 1); // чем дальше потянули, тем охотнее сустав сгибается вперёд
  const cost = d => { const a = allow(d), p = add(c, mul(a, R)), k = dot(sub(p, ray.o), ray.n) / dot(ray.d, ray.n), e = sub(p, add(ray.o, mul(ray.d, k))), v = dot(e, up), h = dot(e, rt), g = Math.acos(clamp(dot(a, cur), -1, 1)); return [v * v + h * h * .2 + R * R * .0016 * g * g - R * R * fw * a[2] + R * R * flat * (a[0] - x0) ** 2, a]; };
  const h = dist(q, c), seeds = [cur]; if (h >= R) seeds.push(norm(sub(q, c))); else { const s = Math.sqrt(R * R - h * h); seeds.push(norm(sub(add(q, mul(ray.d, s)), c)), norm(sub(add(q, mul(ray.d, -s)), c))); }
  { const y = clamp(dot(sub(q, c), up) / R, -.98, .98), w = Math.sqrt(1 - y * y); for (const k of [-1, 1]) seeds.push(norm(add(mul(up, y), mul(rt, k * w)))); }
  let best = null; const all = []; for (const s of seeds) { let d = s, b = cost(d); d = b[1]; for (let t = .3; t > .003; t *= .5) for (let n = 0; n < 7; n++) { const e1 = norm(cross(Math.abs(d[1]) < .9 ? [0, 1, 0] : XA, d)), e2 = cross(d, e1); let ok = false; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]) { const z = cost(norm(add(d, add(mul(e1, x * t), mul(e2, y * t))))); if (z[0] < b[0] - 1e-3) { b = z; d = z[1]; ok = true; break; } } if (!ok) break; } all.push(b); if (!best || b[0] < best[0]) best = b; }
  let r = best; for (const b of all) if (b[0] < best[0] + R * R * .08 && dot(b[1], best[1]) < .985 && g.fwd * (b[1][2] - r[1][2]) > .1) r = b; return r[1]; // вперёд и назад одинаково близко — держимся той стороны, с которой начали
}
// поворот за один кадр ограничен: у края досягаемости глубина меняется очень быстро
const part = (a, b, max) => { const g = Math.acos(clamp(dot(a, b), -1, 1)); return g <= max ? b : norm(add(mul(a, Math.sin(g - max)), mul(b, Math.sin(max)))); };
// точка в плоскости экрана на глубине захвата; если туда не дотянуться — ближайшая досягаемая под тем же пальцем
function onPlane(ray, p0, c, Rmin, Rmax) {
  let t = near(ray, p0); const k = dot(sub(p0, ray.o), ray.n) / (dot(ray.d, ray.n) || 1); if (k > 0) t = add(ray.o, mul(ray.d, k));
  let v = sub(t, c), l = len(v); if (l > Rmax) { const q = near(ray, c), h = dist(q, c); if (h >= Rmax) t = add(c, mul(norm(sub(q, c)), Rmax)); else { const s = Math.sqrt(Rmax * Rmax - h * h), a = add(q, mul(ray.d, -s)), b = add(q, mul(ray.d, s)); t = dist(a, t) < dist(b, t) ? a : b; } } else if (l < Rmin) t = add(c, mul(l > 1 ? norm(v) : DOWN, Rmin)); return t;
}
// угол сустава по расстоянию между концами цепи (расстояние убывает со сгибом)
const byReach = (f, d, lo, hi) => { if (f(lo) <= d) return lo; if (f(hi) >= d) return hi; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (f(m) > d) lo = m; else hi = m; } return (lo + hi) / 2; };

// ---------- рука
function Arm(rig) {
  const J = rig.J, REST = norm(sub(J.EL, J.GH)), Q0 = fromTo(REST, DOWN), R = dist(J.EL, J.GH), pose = F => { const P = {}; for (const k of ['el', 'pl', 'rot', 'elb', 'pro', 'wf', 'wd', 'sh', 'ret', 'lean']) P[k] = F[k] || 0; return rig.solve(P); };
  // назад рука поднимается невысоко, а поперёк груди — не выше головы
  const top = pl => pl < -10 ? 170 + (pl + 10) * 1.35 : pl > 70 ? 170 - (pl - 70) * 1.4 : 170, back = el => -10 - (170 - el) / 1.35, over = el => 70 + (170 - el) / 1.4;
  // ориентация плечевой кости -> углы в пределах подвижности
  function angles(q) {
    const d = qrot(q, REST); let el = Math.acos(clamp(-d[1], -1, 1)) / D, pl = Math.atan2(d[2], -d[0]) / D;
    if (pl < -90 || pl > 120) { let best = -2; for (const p of [-90, 120]) { const h = -d[0] * Math.cos(p * D) + d[2] * Math.sin(p * D), e = clamp(Math.atan2(h, -d[1]) / D, 4, 170), g = dot(rig.dirOf(e, p), d); if (g > best) { best = g; el = e; pl = p; } } }
    el = clamp(el, 4, 170); if (el > top(pl)) { const m = top(pl), e0 = el, p0 = pl; let best = -2; for (let i = 0; i <= 8; i++) { const e = lerp(e0, m, i / 8), p = p0 < 0 ? Math.max(p0, back(e)) : Math.min(p0, over(e)), g = dot(rig.dirOf(e, p), d); if (g > best) { best = g; el = e; pl = p; } } }
    const n = rig.dirOf(el, pl), q2 = qm(fromTo(d, n), q), t = qm(q2, qinv(qm(fromTo(DOWN, n), Q0))), rot = wrap(2 * Math.atan2(dot(t, n), t[3]) / D); return { el, pl, rot: clamp(rot, -80, 90) };
  }
  const reach = (() => { const T = []; for (let e = 0; e <= 140; e += 2) { const X = pose({ el: 40, pl: 0, rot: 0, elb: e, pro: 0, sh: 0, ret: 0 }); T.push(dist(app(X[5], J.UH), app(X[3], J.GH))); } return e => { const i = Math.min(69, Math.floor(e / 2)); return lerp(T[i], T[i + 1], e / 2 - i); }; })();
  return {
    grab(k, F) { const X = pose(F); return { k, p0: app(X[5], J.UH), x0: X.dir[0], fwd: X.dir[2] < -.3 ? -1 : 1 }; },
    pull(g, F, ray, dt = 1) { // dt — кадры по 1/60 с
      let X = pose(F);
      if (g.k == 'kE') { // плечо поворачивается, предплечье с кистью едет вместе с ним как одно целое
        const q0 = X[3].q, d0 = norm(sub(app(X[3], J.EL), app(X[3], J.GH))), allow = d => { const a = angles(qm(fromTo(d0, d), q0)); return rig.dirOf(a.el, a.pl); }; let S = app(X[3], J.GH), d = d0;
        for (let i = 0; i < 2; i++) { d = steer(ray, S, R, d0, allow, g); S = app(pose({ ...F, ...angles(qm(fromTo(d0, d), q0)) })[3], J.GH); }
        return { ...F, ...angles(qm(fromTo(d0, part(d0, d, .1 * dt)), q0)) };
      }
      const W0 = app(X[5], J.UH), cap = 42 * dt;
      const go = (F, phi, n) => { let X = pose(F), T, q; for (let i = 0; i < n; i++) { const S = app(X[3], J.GH); T = onPlane(ray, g.p0, S, reach(140), reach(0)); const w = sub(T, W0), l = len(w); if (l > cap) T = add(W0, mul(w, cap / l)); F = { ...F, elb: byReach(reach, dist(T, S), 0, 140) }; X = pose(F); const W = app(X[5], J.UH), t = norm(sub(T, S)); q = qm(fromTo(norm(sub(W, app(X[3], J.GH))), t), X[3].q); if (!i && phi) q = qm(qax(t, phi * D), q); F = { ...F, ...angles(q) }; X = pose(F); } return { F, e: dist(app(X[5], J.UH), T) }; };
      let b = go(F, 0, 4); if (b.e > 5) { let c = b.e, step = 24; for (const phi of [12, -12, 28, -28, 48, -48, 75, -75]) { const t = go(F, phi, 3), v = t.e + Math.abs(phi) * .5; if (v < c - 2) { c = v; b = t; b.phi = phi; } } if (b.phi) for (step = 8; step > 1; step /= 2) for (const s of [-1, 1]) { const phi = b.phi + s * step, t = go(F, phi, 3), v = t.e + Math.abs(phi) * .5; if (v < c) { c = v; b = t; b.phi = phi; } } b = { F: go(b.F, 0, 2).F }; }
      return b.F;
    }
  };
}

// ---------- нога
function Leg(rig, HP) {
  const J = rig.J, pose = F => rig.solve({ hf: 0, ab: 0, hr: 0, kf: 0, df: 0, inv: 0, toe: 0, ...F }), LIM = { hf: [-20, 125], ab: [-20, 45], hr: [-35, 45], kf: [0, 140] }, lim = (k, v) => clamp(v, ...LIM[k]);
  const shin = (() => { const T = []; for (let k = 0; k <= 140; k += 2) T.push(sub(app(pose({ kf: k })[3], J.AN), J.HJ)); return k => { const i = Math.min(69, Math.floor(k / 2)), f = k / 2 - i; return add(mul(T[i], 1 - f), mul(T[i + 1], f)); }; })(), reach = k => len(shin(k)), Vk = sub(J.KN, J.HJ);
  // при заданном повороте бедра: углы, при которых вектор v (в системе бедра) смотрит вдоль d
  function aim(v0, d, hr) {
    const v = qrot(qax([0, 1, 0], -hr * D), v0), r = Math.hypot(v[0], v[1]) || 1, a = Math.atan2(v[1], v[0]), c = Math.acos(clamp(d[0] * len(v) / r, -1, 1)); let best = null;
    for (const s of [-1, 1]) { const ab = wrap((a + s * c) / D), y = -v[0] * Math.sin(ab * D) + v[1] * Math.cos(ab * D), hf = -wrap((Math.atan2(d[2], d[1]) - Math.atan2(v[2], y)) / D), h = lim('hf', hf), b = lim('ab', ab), q = qrot(qm(qax(XA, -h * D), qax(ZA, -b * D)), v), e = dist(norm(q), d); if (!best || e < best.e - 1e-6) best = { hf: h, ab: b, hr, e }; } return best;
  }
  return {
    reach,
    grab(k, F) { const X = pose(F), d = norm(sub(app(X[1], J.KN), J.HJ)); return { k, F0: { ...F }, p0: app(X[3], J.AN), x0: d[0], fwd: d[2] < -.3 ? -1 : 1 }; },
    pull(g, F, ray, dt = 1) {
      const X = pose(F);
      if (g.k == 'kE') { const R = len(Vk), dir = a => norm(qrot(qm(qax(XA, -a.hf * D), qm(qax(ZA, -a.ab * D), qax([0, 1, 0], -a.hr * D))), Vk)), d0 = norm(sub(app(X[1], J.KN), J.HJ)), a = aim(Vk, part(d0, steer(ray, J.HJ, R, d0, d => dir(aim(Vk, d, F.hr)), g), .1 * dt), F.hr); return { ...F, hf: a.hf, ab: a.ab }; }
      const W0 = app(X[3], J.AN), cap = 48 * dt; let P = onPlane(ray, g.p0, J.HJ, reach(140), reach(0)); { const w = sub(P, W0), l = len(w); if (l > cap) P = add(W0, mul(w, cap / l)); }
      const T = sub(P, J.HJ), l = len(T), kf = byReach(reach, l, 0, 140), v = shin(kf), d = norm(T), f0 = g.F0, cost = hr => { const a = aim(v, d, hr); return [(a.e * l) ** 2 * .12 + (hr - f0.hr) ** 2 * .5 + (a.ab - f0.ab) ** 2 * .6 + (a.hf - f0.hf) ** 2 * .05, a]; };
      let h = f0.hr, c = cost(h); for (let step = 16; step > .4; step /= 2) for (let n = 0; n < 6; n++) { let ok = false; for (const s of [-1, 1]) { const t = lim('hr', h + s * step), q = cost(t); if (q[0] < c[0] - 1e-6) { c = q; h = t; ok = true; break; } } if (!ok) break; }
      return { ...F, hf: c[1].hf, ab: c[1].ab, hr: h, kf };
    },
    // нога в тренажёре: бедро лежит на сиденье, двигается только голень
    hinge(F, ray, dt = 1) {
      const off = kf => { const p = app(pose({ ...F, kf })[3], J.AN), k = dot(sub(p, ray.o), ray.n) / dot(ray.d, ray.n); return dist(p, add(ray.o, mul(ray.d, k))) + Math.abs(kf - F.kf) * .4; };
      let b = F.kf, c = off(b); for (let k = 0; k <= 140; k += 7) { const v = off(k); if (v < c - 1) { c = v; b = k; } } for (let s = 4; s > .1; s /= 2) for (const k of [b - s, b + s]) { const q = clamp(k, 0, 140), v = off(q); if (v < c) { c = v; b = q; } }
      return { ...F, kf: F.kf + clamp(b - F.kf, -6 * dt, 6 * dt) };
    },
    // стойка: стопа стоит на полу, двигаются таз и колено. root — таз в мире, foot — стопа
    stand(F, root0, toes) { const X = pose({ ...F }), r = rig.root(root0), w = p => app(r, p), b = w(app(X[4], J.BA)), h = w(app(X[4], J.HE)), toe = Math.atan2(-(b[0] - h[0]), b[2] - h[2]) / D - Math.atan2(-(J.BA[0] - J.HE[0]), J.BA[2] - J.HE[2]) / D; return { F0: { ...F }, root: { ...root0 }, hip: w(J.HJ), knee: w(app(X[1], J.KN)), foot: { x: clamp(-b[0], 60, 360), z: b[2], toe: clamp(toe, -10, 50), pitch: toes ? 34 : 0 } }; },
    // d — на сколько сдвинут палец в мире; k — за что взяли
    squat(g, k, d, F) {
      const f = { ...g.foot }, bal = z => Math.asin(clamp((70 - z) / 454, -.2, .9)) / D, side = Math.abs(g.n ? g.n[2] : 0); let y = g.root.y, z = g.root.z;
      const curve = q => { const t = clamp((J.HJ[1] - q) / 395, 0, 1.15); return 46 - 230 * t; }; // как таз уходит назад по мере приседа
      if (k == 'kW') { y += d[1]; z += lerp(d[2], curve(y) - curve(g.root.y), clamp((side - .45) / .4, 0, 1)); }
      else { const dep = -d[1] * 2.2 + d[2] * 1.3, bent = clamp((J.HJ[1] - g.root.y + dep) / 260, 0, 1); y -= dep; z += curve(y) - curve(g.root.y); f.x = clamp(f.x - d[0] * (1 - bent * .8), 60, 360); f.toe = clamp(f.toe - d[0] * .22 * bent, -10, 50); }
      y = clamp(y, 330, J.HJ[1] + (f.pitch ? 90 : 0)); z = clamp(z, -330, 160); let last = null, lean = 0;
      for (let i = 0; i < 26; i++) { // колено не выпрямить дальше предела, стопа не отрывается: таз сам отходит назад или вниз
        lean = clamp(g.F0.lean + bal(z) - bal(g.root.z), -25, 75); const P = rig.ik({ lean, y, z }, f, { hf: F.hf, ab: F.ab, hr: F.hr, kf: Math.max(6, F.kf) }), X = pose(P), r = rig.root({ lean, y, z }), e = dist(app(r, app(X[4], J.BA)), [-f.x, J.BA[1], f.z]); last = P;
        if (e > 7) y -= Math.max(3, e * .5); else if (P.df > (f.pitch ? 8 : 31)) z -= 9; else if (P.kf < 1.5) y -= 3; else if (P.hf > 126 || P.kf > 142) { z += curve(y + 9) - curve(y); y += 9; } else return { ...F, lean, hf: P.hf, ab: P.ab, hr: P.hr, kf: P.kf, df: P.df, inv: P.inv };
      }
      return null;
    }
  };
}
root.Drag = { Arm, Leg };
})(typeof window == 'undefined' ? globalThis : window);
