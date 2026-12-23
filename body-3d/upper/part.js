// Верх тела: рука, лопатка, снаряды, стойка ног под упражнение.
(window.PARTS = window.PARTS || {}).upper = {
  title: 'Верх тела', first: 'lateral', limb: 'рукой', core: 'solid',
  outer: ['trapU', 'trapM', 'trapL', 'deltA', 'deltM', 'deltP', 'lat', 'pecC', 'pecS', 'core', 'neck', 'brad', 'flex', 'ext', 'pron', 'hand'],
  bias: { trapU: 16, trapM: 16, trapL: 16, deltA: 6, deltM: 6, deltP: 6, lat: 13, infra: 3, tmaj: 3, tmin: 3, pecC: 6, pecS: 6, rhom: 3, serr: 6, core: 1, neck: 2, triL: 1, bic: 1, brad: 2, ext: 1 },
  bones: { mid: 'Tc', fixed: ['T', 'Tk'], move: [null, 'C', 'S', 'H', 'U', 'R', 'W'] },
  knobs: { kE: 'локоть', kW: 'кисть' }, end: 5, arm: 190,
  free: { el: 60, pl: 15, rot: 0, elb: 15, pro: 80, wf: 0, wd: 0, sh: 0, ret: 0, lean: 0, kg: 8, load: 'auto', dt: [-.3, .95, 0], dir: [0, 1, 0], fol: false, at: 'hand' },
  rest: { el: 12, pl: 0, rot: 0, elb: 8, pro: 70, wf: 0, wd: 0, sh: 0, ret: 0, lean: 0 },
  sliders: [['el', 'Подъём руки', 5, 170, '°', 'вниз', 'над головой'], ['pl', 'Направление руки', -90, 120, '°', 'назад', 'к груди'], ['rot', 'Вращение плеча', -80, 90, '°', 'внутрь', 'наружу'], ['elb', 'Сгиб локтя', 0, 140, '°', 'прямой', 'согнут'], ['pro', 'Поворот ладони', 0, 160, '°', 'вверх', 'вниз'], ['wf', 'Сгиб кисти', -60, 70, '°', 'назад', 'к ладони'], ['sh', 'Высота лопаток', -1, 1, '%', 'опущены', 'подняты'], ['ret', 'Сведение лопаток', -1, 1, '%', 'разведены', 'сведены'], ['lean', 'Наклон корпуса', -90, 90, '°', 'на спине', 'в наклоне'], ['kg', 'Нагрузка', 0, 40, ' кг', 'пусто', '40 кг']],
  near: { sh: ['Плечо', 3, 'GH'], blade: ['Лопатка', 2, [-95, 1330, -60], 'back34'], chest: ['Грудь', 0, [-60, 1290, 110], 'front34'], el: ['Локоть', 3, 'EL'], fore: ['Предплечье', 4, [-235, 985, 30]], hand: ['Кисть', 6, 'GR'] },
  loads: { auto: 'Туда, куда двигаю рукой', own: 'Своё: по стрелке', down: 'Держу гантель', front: 'Блок спереди, тяну на себя', up: 'Верхний блок, тяну вниз', back: 'Блок сзади, толкаю вперёд', inn: 'Блок с другой стороны, тяну наружу', out: 'Блок со своей стороны, тяну внутрь' },
  help: 'Тащите красные точки: за локоть поворачивается вся рука, за кисть она сгибается и тянется вслед. Усилие приложено к той точке, за которую тащите, жёлтая точка его поворачивает. Программа сама посчитает, какие мышцы правой руки его создают.',
  make(A, kit) {
    const { rig, J, halves } = A, { T3, V, Y, cyl, steel, chrome, world, HP } = kit, { clamp, add, sub, mul, dot, cross, len, norm, qrot, qax, D, app } = Kin, TOP = HP[1];
    for (const h of halves) { // снаряды в руке, мм
      h.db = new T3.Group(); h.db.add(cyl(14, 150, chrome)); for (const s of [-1, 1]) { const a = cyl(50, 34, steel), b = cyl(40, 24, steel); a.position.y = s * 84; b.position.y = s * 112; h.db.add(a, b); } h.g.add(h.db);
      h.bar = new T3.Group(); const b1 = cyl(13, 1, chrome), pl = cyl(150, 26, steel), pl2 = cyl(120, 22, steel); h.bar.add(b1, pl, pl2); h.bar.userData = { b1, pl, pl2 }; h.g.add(h.bar); h.cab = cyl(4, 1, chrome); h.g.add(h.cab); h.db.name = 'db'; h.bar.name = 'bar'; h.cab.name = 'cab';
    }
    // где таз: стоя, в наклоне, сидя, лёжа, в упоре
    function root(kind, L, P) {
      const s = Math.sin(clamp(L, 0, 90) * D);
      if (kind == 'seat') return { lean: L, y: 520, z: 0 }; if (kind == 'bench') return { lean: L, y: 520, z: 40 };
      if (kind == 'plank') { const r = Kin.qrot(qax([1, 0, 0], L * D), sub(app(rig.solve(P)[6], J.GR), HP)); return { lean: L, y: (A.E && A.E.handles ? 120 : 30) - r[1], z: A.E && A.E.handles ? 420 - r[2] : 0 }; }
      if (kind == 'dip') { const r = Kin.qrot(qax([1, 0, 0], L * D), sub(app(rig.solve(P)[6], J.GR), HP)); return { lean: L, y: 1330 - r[1], z: -r[2] }; }
      return { lean: L, y: TOP - 4 - 50 * s, z: 46 - 250 * s };
    }
    const kindOf = L => L < -18 ? 'bench' : 'stand', kindEx = e => e.st || (e.lean < -18 ? 'bench' : 'stand');
    const EXTRA = { lean: 0, sh: 0, ret: 0, rot: 0 };
    // Хват: куда смотрит рукоять со стороны большого пальца (в мире). Поворот предплечья и запястье подбираются под неё, как у живого человека, держащего гриф.
    const HL = q => Math.min(1, Math.max(-1, q)), rAx = norm(sub(J.UH, J.RH));
    function grip(P, lean, ax, w0, hard, from) {
      const X4 = rig.solve(P)[4].q, t = qrot(Kin.qinv(X4), qrot(qax([1, 0, 0], -lean * D), norm(ax)));
      const cost = v => { const q = Kin.qm(qax(rAx, -v[0] * D), Kin.qm(qax(rig.WF, v[1] * D), qax(rig.WD, v[2] * D))); return 3 * Math.acos(HL(dot(qrot(q, J.GA), t))) ** 2 + (hard ? 4 : .16) * ((v[1] - w0) * D) ** 2 + .3 * (v[2] * D) ** 2 + .01 * ((v[0] - 80) * D) ** 2; };
      let b = null; for (const s of from ? [from] : [[10, w0, 0], [60, w0, 0], [110, w0, 0], [155, w0, 0]]) { let v = s.slice(), c = cost(v); for (let h = from ? 5 : 24; h > .1; h /= 2) for (let n = 0; n < 8; n++) { let ok = 0; for (const [i, lo, hi] of [[0, 0, 165], [1, -70, 75], [2, -30, 22]]) for (const d of [h, -h]) { const u = v.slice(); u[i] = clamp(u[i] + d, lo, hi); const q = cost(u); if (q < c - 1e-7) { v = u; c = q; ok = 1; } } if (!ok) break; } if (!b || c < b.c) b = { v, c }; }
      return b.v;
    }
    const KEYS = ['el', 'pl', 'rot', 'elb', 'pro', 'wf', 'wd', 'sh', 'ret'];
    const narrow = A.M.base ? A.M.base.GH[0] - J.GH[0] : 0; // хват уже на столько же, на сколько уже плечи
    function path(e) {
      const out = [], kind = kindEx(e); let g = null, tz = null;
      // упор лёжа: кисти и носки не двигаются, корпус прямой — отсюда наклон тела и место кистей
      const toe = (P, L) => { const q = qax([1, 0, 0], L * D), h = qrot(q, sub(app(rig.solve(P)[6], J.GR), HP)), t = qrot(q, sub([-95, 10, 120], HP)); return [120 + t[1] - h[1] - 46, t[2] - h[2]]; };
      const prone = P => { let a = 50, b = 95; for (let n = 0; n < 16; n++) { const m = (a + b) / 2; if (toe(P, m)[0] < 0) a = m; else b = m; } return (a + b) / 2; };
      for (let j = 0; j <= A.NS; j++) {
        const i = e.handles ? A.NS - j : j, p = i / A.NS, P = { ...EXTRA, wf: 0, wd: 0 }, q3 = v => kit.quad(v[0], v[1], v[2], p); for (const k of KEYS) P[k] = q3(e.k.map(q => q[k] || 0)); P.el = Math.max(4, P.el); P.elb = Math.max(-8, P.elb); let L = e.leans ? q3(e.leans) : e.lean || 0;
        const hold = () => { if (e.ax) { const a = Array.isArray(e.ax[0]) ? [0, 1, 2].map(c => q3(e.ax.map(v => v[c]))) : e.ax, w0 = q3(e.k.map(q => q.wf || 0)); g = grip(P, L, a, w0, e.hard, g); [P.pro, P.wf, P.wd] = g; } }; hold();
        // Кисти не скользят по грифу, брусьям и упорам: рука чуть меняет угол, пока рукоять не встанет на место. В упоре лёжа держится и место на полу.
        const res = Q => { const x = rig.app(rig.solve(Q)[6], J.GR)[0]; if (!e.handles) return [e.gx ? x + e.gx + narrow : 0]; const z = toe(Q, prone(Q))[1]; if (tz === null) tz = z; return [e.gx ? x + e.gx + narrow : 0, z - tz]; };
        if (e.gx || e.handles) for (let n = 0; n < 10; n++) {
          const r = res(P); if (Math.hypot(...r) < 1) break; const V3 = e.handles ? [['el', 1], ['pl', 1]] : [['el', 1], ['rot', .8], ['pl', .5]];
          const Jm = V3.map(([k, w]) => res({ ...P, [k]: P[k] + 1 }).map((v, c) => (v - r[c]) * w)), m = r.length, M2 = [0, 1].map(a => [0, 1].map(b => a < m && b < m ? Jm.reduce((q, v) => q + v[a] * v[b], 0) + (a == b ? .4 : 0) : a == b ? 1 : 0)), de = M2[0][0] * M2[1][1] - M2[0][1] * M2[1][0], r1 = r[1] || 0, y = [(M2[1][1] * r[0] - M2[0][1] * r1) / de, (M2[0][0] * r1 - M2[1][0] * r[0]) / de];
          V3.forEach(([k, w], a) => { P[k] -= clamp(w * (Jm[a][0] * y[0] + (Jm[a][1] || 0) * y[1]), -7, 7); }); P.el = Math.max(4, P.el); hold();
        }
        if (e.handles) { L = prone(P); hold(); }
        const st = { root: root(kind, L, P), P: [P, P], kind }; if (e.k2) st.P[1] = { ...EXTRA, wf: 0, wd: 0, ...e.k2 }; out[i] = st;
      }
      return out;
    }
    const clean = F => { const P = {}; for (const k of ['el', 'pl', 'rot', 'elb', 'pro', 'wf', 'wd', 'sh', 'ret', 'lean']) P[k] = F[k] || 0; return P; };
    const freeState = F => { const P = clean(F), kind = kindOf(F.lean); return { root: root(kind, F.lean, P), P: [P, P], kind }; };
    // ноги силуэта; считает решатель нижней части
    let legKey = '', legP = null;
    function legs(st, low) {
      const r = st.root, k = [st.kind, r.lean, r.y, r.z].map(v => v.toFixed ? v.toFixed(1) : v).join(); if (k == legKey) return legP; legKey = k; return legP = find(st, low, r); }
    function find(st, low, r) { const R = { lean: r.lean, y: r.y, z: r.z };
      if (st.kind == 'plank') { let a = -30, b = 40; const at = hf => Kin.app(low.rig.root(R), low.rig.app(low.rig.solve({ hf, ab: 3, hr: 0, kf: 2, df: 5, inv: 0, toe: 40 })[5], low.J.BA))[1]; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (at(m) < 45) b = m; else a = m; } return { hf: a, ab: 3, hr: 0, kf: 2, df: 5, inv: 0, toe: 40 }; }
      if (st.kind == 'dip') return { hf: 4 + r.lean * .5, ab: 1, hr: 0, kf: 78, df: -20, inv: 0, toe: 0 };
      const f = st.kind == 'seat' ? { x: 150, z: 395, toe: 10 } : st.kind == 'bench' ? { x: 230, z: r.z + 330 + 90 * Math.sin(-r.lean * D), toe: 18 } : { x: 105, z: 121, toe: 9 };
      return low.rig.ik(R, f, st.kind == 'stand' ? { hf: r.lean + 10, kf: 15 } : { hf: st.kind == 'seat' ? 85 : 20, kf: 80 });
    }
    const roll = kit.props.roll, un = (p, r) => qrot(qax([1, 0, 0], -r.lean * D), sub(p, [0, r.y, r.z])).map((v, i) => v + HP[i]);
    for (const h of halves) { h.grip = cyl(13, 116, chrome); h.grip.name = 'grip'; h.g.add(h.grip); }
    function tower(n, p, side) { // стойка блока: труба, основание, ролик
      const { tube, rollOf, axis } = kit, x = p[0] + side[0] * 90, z = p[2] + side[1] * 90, top = Math.max(1500, p[1] + 120); tube('tw' + n, [x, 0, z], [x, top, z], 32); tube('tb' + n, [x - 170, 16, z], [x + 170, 16, z], 18); tube('tc' + n, [x, 16, z - 170], [x, 16, z + 170], 18); tube('ta' + n, [x, p[1], z], p, 13); axis(rollOf('tp' + n, 36, 22, kit.chrome), p, side[0] ? [0, 0, 1] : [1, 0, 0]);
    }
    function gear(st, X, fx) {
      const free = S.mode == 'free', e = free ? { eq: S.F.kg ? S.F.load == 'down' ? 'db' : 'cable' : null } : A.E, gp = rig.app(X[6], J.GR), ga = qrot(X[6].q, J.GA), W = p => app(kit.rootX(st.root), p), ln = st.root.lean * D;
      const { padOf, tube, basis } = kit, legsOf = (y, z) => { tube('post', [0, y, z], [0, 12, z], 30); tube('foot1', [-200, 14, z - 150], [200, 14, z - 150], 14); tube('rail', [0, 14, z - 150], [0, 14, z + 40], 14); };
      const seat = (y, z, w, l) => { basis(padOf('seatU' + w, w, 80, l), [0, y, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]); legsOf(y - 44, z); };
      if (st.kind == 'bench') { // спинка лежит на лопатках и мышцах спины, а не внутри них
        const b = A.fit.pad('bench', padOf('benchU', 280, 80, 860), c => ({ o: c.W([0, 1240, -90]), n: c.dir([0, 0, 1]), u: c.dir([0, 1, 0]), hu: 430, hv: 140, segs: [0, 1, 2, 3], tilt: .12 }), { still: S.mode == 'ex' }), sit = A.fit.pad('seatU', padOf('seatU330', 330, 80, 300), c => ({ o: [0, c.st.root.y - 92, c.st.root.z + 40], n: [0, 1, 0], u: [0, 0, 1], hu: 150, hv: 165, segs: [0] }), { still: S.mode == 'ex' }); legsOf(sit.p[1] - 44, sit.p[2]); const q = sub(b.p, mul(b.n, b.t + 4)); tube('strut', add(q, mul(b.u, 190)), [0, 14, add(q, mul(b.u, 190))[2]], 24); tube('strut2', [0, 14, add(q, mul(b.u, 190))[2]], [0, 14, st.root.z - 110], 14);
      }
      if (st.kind == 'seat') seat(st.root.y - 110, st.root.z + 90, 400, 380); if (st.kind == 'seat' && (free || e.eq == 'barUp')) { kit.place(roll, [0, st.root.y + 98, st.root.z + 285]); for (const x of [-242, 242]) tube('arm' + x, [x, st.root.y + 98, st.root.z + 285], [x, st.root.y - 110, st.root.z + 285], 11); tube('axle', [-242, st.root.y - 158, st.root.z + 285], [242, st.root.y - 158, st.root.z + 285], 11); }
      const still = { still: true }, G = W(gp), side = m => [G[0] * m, G[1], G[2]];
      if (e.rest == 'arm') { // парта: подушка под плечами
        const a = W(rig.app(X[3], J.GH)), b = W(rig.app(X[3], J.EL)), u = norm([0, b[1] - a[1], b[2] - a[2]]), n = [0, u[2], -u[1]], q = A.fit.pad('scott', padOf('scott', 560, 60, 210), c => ({ o: [0, b[1] + u[1] * 34 - n[1] * 60, b[2] + u[2] * 34 - n[2] * 60], n, u, hu: 105, hv: 280, segs: [3], tilt: .15 }), still); const f = sub(q.p, mul(q.n, q.t)); tube('sc1', f, [0, 14, f[2] + 70], 26); tube('sc2', [-70, 14, f[2] + 70], [70, 14, f[2] + 70], 14); tube('sc3', [0, 14, f[2] + 70], [0, 14, st.root.z + 90], 14); }
      if (e.rest == 'fore') { // скамья под предплечьями, кисть свободна
        const a = W(rig.app(X[4], J.EL)), b = W(rig.app(X[5], J.WR)), d = norm([0, b[1] - a[1], b[2] - a[2]]), n = [0, d[2], -d[1]], o = add(a, mul(d, 118)), q = A.fit.pad('fore', padOf('foreP', 620, 60, 235), c => ({ o: [0, o[1] - n[1] * 60, o[2] - n[2] * 60], n, u: d, hu: 116, hv: 310, segs: [4, 5], tilt: .12 }), still); const f = sub(q.p, mul(q.n, q.t)); tube('fo1', f, [0, 14, f[2]], 26); tube('fo2', [-240, 14, f[2]], [240, 14, f[2]], 14); }
      if (st.kind == 'dip' && !free) for (const m of [1, -1]) { const g = side(m), x = g[0], n = m > 0 ? 'a' : 'b'; tube('dp' + n, [x, g[1], g[2] - 330], [x, g[1], g[2] + 330], 17); for (const z of [-300, 300]) tube('dq' + n + z, [x + Math.sign(x) * 60, 0, g[2] + z], [x, g[1], g[2] + z], 20); tube('dr' + n, [x + Math.sign(x) * 60, 16, g[2] - 420], [x + Math.sign(x) * 60, 16, g[2] + 420], 20); }
      if (e.handles && !free) for (const m of [1, -1]) { const g = side(m), n = m > 0 ? 'a' : 'b'; tube('hn' + n, [g[0], g[1], g[2] - 90], [g[0], g[1], g[2] + 90], 15); for (const z of [-80, 80]) { tube('hl' + n + z, [g[0], 8, g[2] + z], [g[0], g[1], g[2] + z], 9); tube('hf' + n + z, [g[0] - 55, 8, g[2] + z], [g[0] + 55, 8, g[2] + z], 8); } }
      const pul = !free && e.pulley; if (pul) { tower('a', pul, e.side || [0, 1]); if (pul[0] && !e.k2) tower('b', [-pul[0], pul[1], pul[2]], [-(e.side || [0, 1])[0], (e.side || [0, 1])[1]]); }
      for (const h of halves) {
        const off = !free && e.k2 && h != halves[0]; h.grip.visible = !off && !!pul && !e.rope; if (h.grip.visible) { h.grip.position.set(...gp); h.grip.quaternion.setFromUnitVectors(Y, V(ga)); }
        h.db.children.forEach((c, i) => c.visible = !(e.club && (i == 1 || i == 2))); h.db.visible = !off && e.eq == 'db'; h.bar.visible = e.eq == 'bar' || e.eq == 'barUp'; h.cab.visible = !off && (e.eq == 'cable' || e.eq == 'barUp');
        if (h.db.visible) { h.db.position.set(...gp); h.db.quaternion.setFromUnitVectors(Y, V(ga)); h.db.scale.setScalar(free ? .75 + S.F.kg / 60 : 1); }
        if (h.bar.visible) { const { b1, pl, pl2 } = h.bar.userData, up = e.eq == 'barUp', out = up ? -gp[0] + 110 : 620; h.bar.position.set(0, gp[1], gp[2]); h.bar.rotation.z = Math.PI / 2; b1.scale.y = out; b1.position.y = out / 2; pl.visible = pl2.visible = !up; pl.position.y = 560; pl2.position.y = 586; }
        if (h.cab.visible) { const to = e.eq == 'barUp' ? [0, 2350, gp[2]] : pul ? un(pul, st.root) : e.from ? add([0, 1300, 0], e.from) : add(fx.pt, mul(fx.dirT, -750)), fr = e.eq == 'barUp' ? [0, gp[1], gp[2]] : free ? add(fx.pt, mul(fx.dirT, fx.at == 'elbow' ? -45 : 0)) : gp, d = sub(to, fr), l = len(d); h.cab.position.set(...add(fr, mul(d, .5))); h.cab.scale.y = l; h.cab.quaternion.setFromUnitVectors(Y, V(norm(d))); }
      }
    }
    const WORLD = { down: [0, 1, 0], front: [0, 0, -1], up: [0, -1, 0], back: [0, 0, 1], inn: [-1, 0, 0], out: [1, 0, 0] };
    const arm = Drag.Arm(rig), pin = { hand: X => rig.app(X[6], J.GR), elbow: X => rig.app(X[3], J.EL) };
    return {
      path, freeState, gear, legs, endPt: X => rig.app(X[6], J.GR), pin, limbSeg: at => at == 'elbow' ? 3 : 6, held: k => k == 'kE' ? 'elbow' : 'hand', aim: st => [0, 1235 + (A.E && S.mode == 'ex' && A.E.up || 0) * .6, A.E && S.mode == 'ex' && A.E.fw || 20], dist: () => 21,
      camUp: (k, L, up) => L < -40 ? 32 : k.startsWith('back') && Math.abs(L) > 40 ? 38 : up,
      effort(F, X) { const at = F.at == 'elbow' && (F.load == 'own' ? F.src : F.load) == 'auto' ? 'elbow' : 'hand'; return { world: WORLD[F.load], at, pt: pin[at](X), mag: F.kg, sign: 1 }; }, // усилие приложено там, за что тянут
      solve: (F, fx, g) => rig.activations(clean(F), { f: mul(fx.dirT, -1), at: fx.at, g }, F.kg).a,
      pts: { kE: X => rig.app(X[3], J.EL), kW: X => rig.app(X[5], J.UH) },
      grab: (k, F) => arm.grab(k, F), pull: (g, F, ray, dt) => arm.pull(g, F, ray(false), dt),
      enter: () => 'auto'
    };
  }
};
