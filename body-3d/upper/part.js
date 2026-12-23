// Верх тела: рука, лопатка, снаряды, стойка ног под упражнение.
(window.PARTS = window.PARTS || {}).upper = {
  title: 'Верх тела', first: 'lateral', limb: 'рукой', core: 'solid',
  outer: ['trapU', 'trapM', 'trapL', 'deltA', 'deltM', 'deltP', 'lat', 'pecC', 'pecS', 'core', 'neck'],
  bias: { trapU: 16, trapM: 16, trapL: 16, deltA: 6, deltM: 6, deltP: 6, lat: 13, infra: 3, tmaj: 3, tmin: 3, pecC: 6, pecS: 6, rhom: 3, serr: 6, core: 1, neck: 2, triL: 1, bic: 1 },
  bones: { mid: 'Tc', fixed: ['T', 'Tk'], move: [null, 'C', 'S', 'H', 'U', 'R'] },
  knobs: { kE: 'локоть', kW: 'кисть' }, end: 5, arm: 190,
  free: { el: 60, pl: 15, rot: 0, elb: 15, pro: 80, sh: 0, ret: 0, lean: 0, kg: 8, load: 'auto', dt: [-.3, .95, 0], dir: [0, 1, 0], fol: false, at: 'hand' },
  rest: { el: 12, pl: 0, rot: 0, elb: 8, pro: 60, sh: 0, ret: 0, lean: 0 },
  sliders: [['el', 'Подъём руки', 5, 170, '°', 'вниз', 'над головой'], ['pl', 'Направление руки', -90, 120, '°', 'назад', 'к груди'], ['rot', 'Вращение плеча', -80, 90, '°', 'внутрь', 'наружу'], ['elb', 'Сгиб локтя', 0, 140, '°', 'прямой', 'согнут'], ['pro', 'Поворот кисти', 0, 150, '°', 'вверх', 'вниз'], ['sh', 'Высота лопаток', -1, 1, '%', 'опущены', 'подняты'], ['ret', 'Сведение лопаток', -1, 1, '%', 'разведены', 'сведены'], ['lean', 'Наклон корпуса', -90, 90, '°', 'на спине', 'в наклоне'], ['kg', 'Нагрузка', 0, 40, ' кг', 'пусто', '40 кг']],
  near: { sh: ['Плечо', 3, 'GH'], blade: ['Лопатка', 2, [-95, 1330, -60], 'back34'], chest: ['Грудь', 0, [-60, 1290, 110], 'front34'], el: ['Локоть', 3, 'EL'], hand: ['Кисть', 5, 'GR'] },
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
      if (kind == 'plank') { const r = Kin.qrot(qax([1, 0, 0], L * D), sub(app(rig.solve(P)[5], J.GR), HP)); return { lean: L, y: 30 - r[1], z: 0 }; }
      return { lean: L, y: TOP - 4 - 50 * s, z: 46 - 250 * s };
    }
    const kindOf = L => L < -18 ? 'bench' : 'stand', kindEx = e => e.st || (e.lean < -18 ? 'bench' : 'stand');
    const EXTRA = { lean: 0, sh: 0, ret: 0, rot: 0 };
    function path(e) { const out = [], kind = kindEx(e); for (let i = 0; i <= A.NS; i++) { const p = i / A.NS, P = { ...EXTRA }; for (const k of ['el', 'pl', 'rot', 'elb', 'pro', 'sh', 'ret']) { const v = e.k.map(q => q[k] || 0); P[k] = kit.quad(v[0], v[1], v[2], p); } P.el = Math.max(4, P.el); P.elb = Math.max(0, P.elb); out.push({ root: root(kind, e.lean || 0, P), P: [P, null], kind }); out[i].P[1] = P; } return out; }
    const clean = F => { const P = {}; for (const k of ['el', 'pl', 'rot', 'elb', 'pro', 'sh', 'ret', 'lean']) P[k] = F[k]; return P; };
    const freeState = F => { const P = clean(F), kind = kindOf(F.lean); return { root: root(kind, F.lean, P), P: [P, P], kind }; };
    // ноги силуэта; считает решатель нижней части
    let legKey = '', legP = null;
    function legs(st, low) {
      const r = st.root, k = [st.kind, r.lean, r.y, r.z].map(v => v.toFixed ? v.toFixed(1) : v).join(); if (k == legKey) return legP; legKey = k; return legP = find(st, low, r); }
    function find(st, low, r) { const R = { lean: r.lean, y: r.y, z: r.z };
      if (st.kind == 'plank') { let a = -30, b = 40; const at = hf => Kin.app(low.rig.root(R), low.rig.app(low.rig.solve({ hf, ab: 3, hr: 0, kf: 2, df: 5, inv: 0, toe: 40 })[5], low.J.BA))[1]; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (at(m) < 38) b = m; else a = m; } return { hf: a, ab: 3, hr: 0, kf: 2, df: 5, inv: 0, toe: 40 }; }
      const f = st.kind == 'seat' ? { x: 150, z: 395, toe: 10 } : st.kind == 'bench' ? { x: 230, z: r.z + 330 + 90 * Math.sin(-r.lean * D), toe: 18 } : { x: 105, z: 121, toe: 9 };
      return low.rig.ik(R, f, st.kind == 'stand' ? { hf: r.lean + 10, kf: 15 } : { hf: st.kind == 'seat' ? 85 : 20, kf: 80 });
    }
    const roll = kit.props.roll;
    function gear(st, X, fx) {
      const free = S.mode == 'free', e = free ? { eq: S.F.kg ? S.F.load == 'down' ? 'db' : 'cable' : null } : A.E, gp = rig.app(X[5], J.GR), ga = qrot(X[5].q, J.GA), W = p => app(kit.rootX(st.root), p), ln = st.root.lean * D;
      const { padOf, tube, basis } = kit, legsOf = (y, z) => { tube('post', [0, y, z], [0, 12, z], 30); tube('foot1', [-200, 14, z - 150], [200, 14, z - 150], 14); tube('rail', [0, 14, z - 150], [0, 14, z + 40], 14); };
      const seat = (y, z, w, l) => { basis(padOf('seatU' + w, w, 80, l), [0, y, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]); legsOf(y - 44, z); };
      if (st.kind == 'bench') { // спинка лежит на лопатках и мышцах спины, а не внутри них
        const b = A.fit.pad('bench', padOf('benchU', 280, 80, 860), c => ({ o: c.W([0, 1240, -90]), n: c.dir([0, 0, 1]), u: c.dir([0, 1, 0]), hu: 430, hv: 140, segs: [0, 1, 2, 3], tilt: .12 }), { still: S.mode == 'ex' }), y = st.root.y - 132; seat(y, st.root.z + 40, 330, 300); const q = sub(b.p, mul(b.n, b.t + 4)); tube('strut', add(q, mul(b.u, 190)), [0, 14, add(q, mul(b.u, 190))[2]], 24); tube('strut2', [0, 14, add(q, mul(b.u, 190))[2]], [0, 14, st.root.z - 110], 14);
      }
      if (st.kind == 'seat') { seat(st.root.y - 110, st.root.z + 90, 400, 380); kit.place(roll, [0, st.root.y + 98, st.root.z + 285]); for (const x of [-242, 242]) tube('arm' + x, [x, st.root.y + 98, st.root.z + 285], [x, st.root.y - 110, st.root.z + 285], 11); tube('axle', [-242, st.root.y - 158, st.root.z + 285], [242, st.root.y - 158, st.root.z + 285], 11); }
      for (const h of halves) {
        h.db.visible = e.eq == 'db'; h.bar.visible = e.eq == 'bar' || e.eq == 'barUp'; h.cab.visible = e.eq == 'cable' || e.eq == 'barUp';
        if (h.db.visible) { h.db.position.set(...gp); h.db.quaternion.setFromUnitVectors(Y, V(ga)); h.db.scale.setScalar(free ? .75 + S.F.kg / 60 : 1); }
        if (h.bar.visible) { const { b1, pl, pl2 } = h.bar.userData, up = e.eq == 'barUp', out = up ? -gp[0] + 110 : 620; h.bar.position.set(0, gp[1], gp[2]); h.bar.rotation.z = Math.PI / 2; b1.scale.y = out; b1.position.y = out / 2; pl.visible = pl2.visible = !up; pl.position.y = 560; pl2.position.y = 586; }
        if (h.cab.visible) { const to = e.eq == 'barUp' ? [0, 2350, gp[2]] : e.from ? add([0, 1300, 0], e.from) : add(fx.pt, mul(fx.dirT, -750)), fr = e.eq == 'barUp' ? [0, gp[1], gp[2]] : free ? add(fx.pt, mul(fx.dirT, fx.at == 'elbow' ? -45 : 0)) : gp, d = sub(to, fr), l = len(d); h.cab.position.set(...add(fr, mul(d, .5))); h.cab.scale.y = l; h.cab.quaternion.setFromUnitVectors(Y, V(norm(d))); }
      }
    }
    const WORLD = { down: [0, 1, 0], front: [0, 0, -1], up: [0, -1, 0], back: [0, 0, 1], inn: [-1, 0, 0], out: [1, 0, 0] };
    const arm = Drag.Arm(rig), pin = { hand: X => rig.app(X[5], J.GR), elbow: X => rig.app(X[3], J.EL) };
    return {
      path, freeState, gear, legs, endPt: X => rig.app(X[5], J.GR), pin, limbSeg: at => at == 'elbow' ? 3 : 5, held: k => k == 'kE' ? 'elbow' : 'hand', aim: st => [0, 1235 + (A.E && S.mode == 'ex' && A.E.up || 0) * .6, 20], dist: () => 21,
      camUp: (k, L, up) => L < -40 ? 32 : k.startsWith('back') && Math.abs(L) > 40 ? 38 : up,
      effort(F, X) { const at = F.at == 'elbow' && (F.load == 'own' ? F.src : F.load) == 'auto' ? 'elbow' : 'hand'; return { world: WORLD[F.load], at, pt: pin[at](X), mag: F.kg, sign: 1 }; }, // усилие приложено там, за что тянут
      solve: (F, fx, g) => rig.activations(clean(F), { f: mul(fx.dirT, -1), at: fx.at, g }, F.kg).a,
      pts: { kE: X => rig.app(X[3], J.EL), kW: X => rig.app(X[5], J.UH) },
      grab: (k, F) => arm.grab(k, F), pull: (g, F, ray, dt) => arm.pull(g, F, ray(false), dt),
      enter: () => 'auto'
    };
  }
};
