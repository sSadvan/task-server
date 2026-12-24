// Упражнения на пресс: где таз, как гнётся поясница, куда идут руки и ноги. Мир в мм, пол на нуле, голова лежащего смотрит в −Z.
(function (root) {
'use strict';
const { add, sub, mul, dot, norm, clamp, lerp, qrot, qinv, qax, qm, app, D } = root.Kin;
const XA = [1, 0, 0], THIGH = 407, KNEE = 64, TILT = 4.4; // бедро, мм; высота сустава колена над полом в упоре на колени; наклон оси бедра в атласе, °
root.Moves = function (A, HP, TOP) {
  const { rig, J } = A, at = q => ({ q, t: sub(HP, qrot(q, HP)) }), S6 = s => (rig.solve({ el: 20, pl: 0, rot: 0, elb: 5, pro: 60, sh: 0, ret: 0, ...s }).S || [])[Kin.NSP] || { q: [0, 0, 0, 1], t: [0, 0, 0] };
  const ramp = (a, b) => p => lerp(a, b, p), three = (a, b, c) => p => { const m = 2 * b - (a + c) / 2; return lerp(lerp(a, m, p), lerp(m, c, p), p); };
  // бедро отклонено назад от вертикали на f градусов, голень лежит на полу
  const kneel = (f, lean, zk = 0) => ({ pel: { lean, y: KNEE + THIGH * Math.cos(f * D), z: zk - THIGH * Math.sin(f * D) }, leg: { hf: lean + f + TILT, ab: 4, hr: 0, kf: 90 + f + TILT, df: -38, inv: 0, toe: 0 } });
  const TEMPLE = { to: [-104, 1592, 34], k: { el: 98, pl: 22, rot: 78, elb: 136, pro: 60 } }, LYING = { to: [-104, 1592, 44], k: { el: 92, pl: 52, rot: 74, elb: 138, pro: 60 } }, SIDE = { k: { el: 14, pl: -4, rot: 0, elb: 6, pro: 150 } };
  const M = {
    crunch: p => ({ pel: { lean: -90, y: 148, z: 0 }, fl: ramp(3, 43)(p), foot: { x: 115, z: 440, y: 14, toe: 6 }, arm: LYING }),
    revcrunch: p => ({ top: { lean: -90, y: 148, z: 0 }, fl: ramp(0, 42)(p), leg: { hf: ramp(84, 106)(p), ab: 3, hr: 0, kf: ramp(92, 112)(p), df: -12, inv: 0, toe: 0 }, arm: SIDE }),
    hangknee: p => ({ hang: 2290, lean: three(-3, -7, -12)(p), fl: three(-4, 8, 38)(p), leg: { hf: three(2, 62, 108)(p), ab: 3, hr: 0, kf: three(12, 80, 108)(p), df: -14, inv: 0, toe: 0 }, arm: { k: { el: 164, pl: 28, rot: 10, elb: 8, pro: 120, sh: .3 } } }),
    bicycle: p => ({ pel: { lean: -90, y: 148, z: 0 }, fl: 30, tw: ramp(-30, 30)(p), leg: { hf: ramp(112, 24)(p), ab: 2, hr: 0, kf: ramp(108, 12)(p), df: -16, inv: 0, toe: 0 }, leg2: { hf: ramp(24, 112)(p), ab: 2, hr: 0, kf: ramp(12, 108)(p), df: -16, inv: 0, toe: 0 }, arm: LYING }),
    twist: p => ({ pel: { lean: -50, y: 142, z: 0 }, fl: 14, tw: ramp(-36, 36)(p), foot: { x: 95, z: 600, y: 14, toe: 6 }, arm: { to: [-118, 1175, 330], k: { el: 32, pl: 62, rot: -18, elb: 88, pro: 70 } } }),
    cable: p => { const k = kneel(ramp(12, 22)(p), ramp(12, 24)(p)); return { pel: k.pel, leg: k.leg, fl: ramp(2, 46)(p), arm: { to: [-62, 1575, 172], k: { el: 66, pl: 66, rot: 10, elb: 138, pro: 70 } } }; },
    situp: p => { const lean = three(-103, -84, -44)(p); return { pel: { lean, y: 690, z: 0 }, fl: three(4, 34, 24)(p), leg: { hf: lean + 105 + TILT, ab: 5, hr: 0, kf: 74, df: 4, inv: 0, toe: 0 }, arm: LYING }; },
    plank: p => ({ top: { lean: 79, y: 236, z: 0 }, toes: 1, fl: ramp(-3, 1)(p), arm: { el: [-172, 46, 0], to: [-120, 46, 300], world: 1, under: 1, k: { el: 82, pl: 82, rot: 82, elb: 92, pro: 60 } } }),
    wheel: p => { const f = three(-2, -26, -52)(p), k = kneel(f, three(58, 66, 74)(p)); return { pel: k.pel, leg: k.leg, fl: three(26, 12, 0)(p), arm: { roll: 95, k: { el: three(84, 118, 156)(p), pl: 80, rot: 0, elb: 4, pro: 100 } } }; },
    side: p => ({ pel: { lean: 0, y: TOP - 4, z: 46 }, sd: three(-18, -5, 9)(p), foot: { x: 105, z: 121, y: 0, toe: 9 }, arm: TEMPLE, arm2: { to: [-(p < .5 ? lerp(330, 306, p * 2) : lerp(306, 292, p * 2 - 1)), 0, 62], drop: 575, world: 1, k: { el: 14, pl: 4, rot: 0, elb: 4, pro: 70 } } }),
    pallof: p => ({ pel: { lean: 4, y: TOP - 14, z: 38 }, fl: 2, foot: { x: 150, z: 121, y: 0, toe: 10 }, arm: { to: [-30, 1300, ramp(215, 600)(p)], k: { el: lerp(38, 78, p), pl: 66, rot: -20, elb: lerp(118, 22, p), pro: 80 } } }),
    pose: p => ({ pel: { lean: ramp(0, -3)(p), y: TOP - 14, z: 40 }, fl: ramp(-2, 15)(p), foot: { x: 95, z: 40, y: 0, toe: 14 }, foot2: { x: 105, z: 330, y: 0, toe: 6 }, arm: TEMPLE })
  };
  // рука тянется к точке в системе корпуса: 4 угла, лишняя свобода держится около заданной позы
  const KS = ['el', 'pl', 'rot', 'elb'];
  function reach(P, to, elbow) {
    const g0 = KS.map(k => P[k]), res = Q => { const X = rig.solve(Q), a = sub(app(X[6], J.GR), to), r = [a[0] / 8, a[1] / 8, a[2] / 8]; if (elbow) { const b = sub(app(X[3], J.EL), elbow); r.push(b[0] / 10, b[1] / 6, b[2] / 10); } KS.forEach((k, i) => r.push((Q[k] - g0[i]) * (elbow ? .004 : .02))); return r; };
    let Q = { ...P }, f = res(Q), c = f.reduce((s, v) => s + v * v, 0), l = .01;
    for (let n = 0; n < 40 && l < 1e5; n++) {
      const Jt = KS.map(k => res({ ...Q, [k]: Q[k] + .5 }).map((v, i) => (v - f[i]) * 2)), M = KS.map((_, i) => KS.map((_, j) => Jt[i].reduce((s, v, k) => s + v * Jt[j][k], 0) + (i == j ? l : 0))), b = KS.map((_, i) => -Jt[i].reduce((s, v, k) => s + v * f[k], 0));
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const m = M[j][i] / M[i][i]; for (let k = i; k < 4; k++) M[j][k] -= m * M[i][k]; b[j] -= m * b[i]; }
      const d = []; for (let i = 3; i >= 0; i--) { let s = b[i]; for (let k = i + 1; k < 4; k++) s -= M[i][k] * d[k]; d[i] = clamp(s / M[i][i], -15, 15); }
      const T = { ...Q }; KS.forEach((k, i) => T[k] += d[i]); T.el = clamp(T.el, 4, 176); T.elb = clamp(T.elb, 0, 145); T.rot = clamp(T.rot, -80, 95); const g = res(T), e = g.reduce((s, v) => s + v * v, 0);
      if (e < c) { const stop = c - e < 1e-6; Q = T; f = g; c = e; l *= .3; if (stop) break; } else l *= 6;
    }
    return Q;
  }
  return function (e, NS) {
    const mv = M[e.mv], out = [], narrow = A.M.base ? A.M.base.GH[0] - J.GH[0] : 0;
    for (let i = 0; i <= NS; i++) {
      const m = mv(i / NS), sp = { fl: m.fl || 0, sd: m.sd || 0, tw: m.tw || 0 }, S = S6(sp), base = { sh: 0, ret: 0, wf: 0, wd: 0, ...sp }; let W, pel = m.pel;
      const place = (lean, y, z) => { const q = qax(XA, lean * D); return { q, t: sub([0, y, z], qrot(q, HP)) }; };
      if (pel) { const Q = place(pel.lean, pel.y, pel.z), q = qm(Q.q, qinv(S.q)); W = { q, t: sub(Q.t, qrot(q, S.t)) }; } // таз на месте, грудная клетка едет
      else if (m.hang) { const q = qax(XA, m.lean * D), g = qrot(q, app(rig.solve({ ...base, ...m.arm.k })[6], J.GR)); W = { q, t: [0, m.hang - g[1], -g[2]] }; }
      else W = place(m.top.lean, m.top.y, m.top.z);
      if (!pel) { const h = app(W, app(S, HP)), q = qm(W.q, S.q); pel = { lean: 2 * Math.atan2(q[0], q[3]) / D, y: h[1], z: h[2] }; }
      const un = (w, sx) => { const v = qrot(qinv(W.q), sub(w, W.t)); return [v[0] * sx, v[1], v[2]]; }, arm = (a, sx) => {
        const P = { ...base, ...a.k }; if (sx < 0) { P.sd = -P.sd; P.tw = -P.tw; } if (!a.to && !a.roll) return P; const gh = rig.app(rig.solve(P)[2], J.GH), G = add(qrot(W.q, [gh[0] * sx, gh[1], gh[2]]), W.t);
        if (a.roll) { let lo = 40, hi = 176; for (let n = 0; n < 24; n++) { const c = (lo + hi) / 2, g = app(W, app(rig.solve({ ...P, el: c })[6], J.GR)); if (g[1] < a.roll) lo = c; else hi = c; } P.el = lo; const g = app(rig.solve(P)[6], J.GR); return reach(P, [-92, g[1], g[2]]); }
        if (!a.world) return reach(P, [a.to[0] + (Math.abs(a.to[0]) > 100 ? narrow * .3 : 0), a.to[1], a.to[2]]);
        const w = p => [p[0] * sx, a.drop ? G[1] - a.drop : p[1], p[2] + (a.under ? G[2] : 0)]; return reach(P, un(w(a.to), sx), a.el && un(w(a.el), sx));
      };
      const asym = sp.sd || sp.tw || m.arm2, P0 = arm(m.arm, 1), P1 = asym ? arm(m.arm2 || m.arm, -1) : P0, h = app(W, HP), lean = pel.lean + sp.fl;
      if (e.ax && !e.free) for (const P of asym ? [P0, P1] : [P0]) Object.assign(P, A.gripFor(P, lean, e.ax));
      const st = { root: { q: W.q, lean, x: h[0], y: h[1], z: h[2] }, P: [P0, P1], kind: 'core', pel, lg: [m.foot || m.leg || {}, m.foot2 || m.leg2 || m.foot || m.leg || {}], two: !!(m.foot2 || m.leg2), how: m.foot ? 'ik' : m.toes ? 'toes' : 'fk' }; out[i] = st;
    }
    return out;
  };
};
})(window);
