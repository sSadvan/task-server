// Низ тела: таз, ноги, снаряды, опора стоп; торс и руки — силуэт.
(window.PARTS = window.PARTS || {}).lower = {
  title: 'Низ тела', first: 'squat', limb: 'ногой', core: 'ghost',
  outer: ['gmaxU', 'gmaxL', 'tfl', 'sart', 'recF', 'gasM', 'gasL', 'semt', 'bicL', 'grac', 'gmed', 'vasL'],
  bias: { gmaxU: 26, gmaxL: 24, gmed: 4, tfl: 12, sart: 6, recF: 4, vasL: 3, vasM: 3, bicL: 4, semt: 4, grac: 4, gasM: 5, gasL: 5, sol: 2, addL: 2, erec: 4 },
  bones: { mid: 'Pc', fixed: [], move: ['P', 'F', 'K', 'T', 'A', 'D'] },
  knobs: { kE: 'колено', kW: 'голень' }, end: 3, arm: 260,
  free: { hf: 45, ab: 4, hr: 0, kf: 60, df: 5, lean: 0, kg: 20, load: 'two', dt: [0, 0, 1], dir: [0, 0, 1], fol: true },
  rest: { hf: 8, ab: 2, hr: 2, kf: 8, df: 4, lean: 0 },
  sliders: [['hf', 'Бедро вперёд', -20, 125, '°', 'назад', 'к животу'], ['ab', 'Бедро в сторону', -20, 45, '°', 'внутрь', 'наружу'], ['hr', 'Поворот бедра', -35, 45, '°', 'внутрь', 'наружу'], ['kf', 'Сгиб колена', 0, 140, '°', 'прямое', 'согнуто'], ['df', 'Стопа', -45, 30, '°', 'на носок', 'на себя'], ['lean', 'Наклон корпуса', -90, 90, '°', 'на спине', 'в наклоне'], ['kg', 'Нагрузка', 0, 100, ' кг', '0', '100 кг']],
  loads: { auto: 'Туда, куда двигаю ногой', own: 'Своё: по стрелке', two: 'Стою на двух ногах', one: 'Стою на одной ноге', toes: 'Стою на носках', plate: 'Жму платформу двумя ногами', legx: 'Сижу в тренажёре, разгибаю колено', legc: 'Сижу в тренажёре, сгибаю колено', down: 'Утяжелитель на голени', front: 'Блок спереди, тяну ногу назад', back: 'Блок сзади, тяну ногу вперёд', inn: 'Блок с другой стороны, отвожу ногу', out: 'Блок со своей стороны, привожу ногу' },
  help: 'Тащите красные точки, чтобы двигать ногой, а жёлтую, чтобы повернуть усилие. Программа сама посчитает, какие мышцы правой ноги его создают.',
  make(A, kit) {
    const { rig, J, halves } = A, { T3, V, Y, ONE, cyl, steel, chrome, world, HP, quad } = kit, { clamp, lerp, add, sub, mul, dot, cross, len, norm, qrot, qax, qinv, lerp3, D } = Kin, TOP = J.HJ[1], NS = A.NS;
    const bg = A.bg, gT = bg('Gp'), gA = bg('Ga'), gF = bg('Gf'); kit.ghost(bg('Gc'), A.body);
    for (const h of halves) {
      const g = h.g; kit.ghost(gT, g); h.arm = kit.ghost(gA, g); h.fore = kit.ghost(gF, g); h.arm.matrixAutoUpdate = h.fore.matrixAutoUpdate = false;
      h.db = new T3.Group(); h.db.add(cyl(14, 150, chrome)); for (const s of [-1, 1]) { const a = cyl(56, 36, steel), b = cyl(46, 26, steel); a.position.y = s * 86; b.position.y = s * 116; h.db.add(a, b); } g.add(h.db);
      h.cab = cyl(4, 1, chrome); h.cuff = cyl(47, 46, steel, 50); g.add(h.cab, h.cuff);
    }
    const { bar, disc } = kit, { seat, backR, step_, plate, roll, roll2, padL, padR } = kit.props, REST = { hf: 0, ab: 0, hr: 0, kf: 0, df: 0, inv: 0, toe: 0 };
    const mirror = p => [-p[0], p[1], p[2]], place3 = (o, p, rx = 0) => kit.place(o, p, rx, null);
  // руки силуэта: двухзвенная цепь плечо — локоть — кисть
  const la = len(sub(J.EL, J.GH)), lf = len(sub(J.GR, J.EL));
  function reach(h, target, pole) { // всё в системе таза, правая половина
    const s = J.GH; let d = sub(target, s), l = clamp(len(d), 80, (la + lf) * .995); d = norm(d); const a = (la * la - lf * lf + l * l) / (2 * l), b = Math.sqrt(Math.max(0, la * la - a * a)), n = norm(sub(pole, mul(d, dot(pole, d)))), e = add(s, add(mul(d, a), mul(n, b))), t = add(s, mul(d, l));
    const put = (m, p0, p1, q0, q1) => { const q = new T3.Quaternion().setFromUnitVectors(V(norm(sub(p1, p0))), V(norm(sub(q1, q0)))), o = V(p0).applyQuaternion(q); m.matrix.compose(V(q0).sub(o), q, ONE); m.matrixWorldNeedsUpdate = true; };
    put(h.arm, J.GH, J.EL, s, e); put(h.fore, J.EL, J.GR, e, t); return t;
  }
    function gear(st, X, fx) {
      const cur = st, free = S.mode == 'free', E = A.E, cam = kit.cam, ctl = kit.ctl, F = S.F, W = p => Kin.app(rig.root(cur.root), p), r = rig.root(cur.root), un = p => rig.unroot(r, p), ln = cur.root.lean * D, sh = W(J.GH), gx = J.GH[0];
      const eq = !free ? E.eq : F.load == 'legx' ? 'ext' : F.load == 'legc' ? 'curlS' : F.load == 'plate' ? 'press' : cur.lie ? 'mat' : null;
      const thin = eq == 'hip' || eq == 'hands' && Math.abs(cam.position.x - ctl.target.x) > .82 * cam.position.distanceTo(ctl.target); disc.opacity = thin ? .16 : 1; disc.depthWrite = !thin; halves.forEach(h => h.db.visible = h.cab.visible = h.cuff.visible = false);
    let hand = [gx - 60, 790, 60], pole = [-.3, 0, -1];
    if (eq == 'back') { const p = W([0, 1452, -72]); place3(bar, p); hand = un([gx - 190, p[1], p[2]]); pole = [-.2, -1, -.6]; }
    if (eq == 'hands') { const z = lerp(sh[2], 92, .8), y = sh[1] - Math.sqrt(Math.max(0, ((la + lf) * .985) ** 2 - (sh[2] - z) ** 2)); place3(bar, [0, y, z]); hand = un([gx - (E.id == 'sumo' ? -30 : 40), y, z]); }
    if (eq == 'hip') { const p = W([0, 905, 140]); place3(bar, p); hand = un([gx - 90, p[1] + 10, p[2]]); place3(seat, [0, 166, -500]); seat.scale.set(2.2, 4.15, .75); }
    if (eq == 'db') { const y = sh[1] - (la + lf) * .985; hand = un([gx - 45, y, sh[2]]); halves.forEach(h => { h.db.visible = true; h.db.position.set(...hand); h.db.quaternion.setFromUnitVectors(Y, V(rig.unroot({ q: r.q, t: [0, 0, 0] }, [0, 0, 1]))); }); }
    const sitOn = (dy = 100) => { place3(seat, [0, cur.root.y - dy, cur.root.z + 105]); seat.scale.set(1, 1, 1); const b = W([0, 1190, -140]); place3(backR, b, ln); };
    const front = add(rig.app(X[3], J.AN), qrot(X[3].q, [0, 45, 62])), rear = add(rig.app(X[3], J.AN), qrot(X[3].q, [0, 45, -88]));
    if (eq == 'ext') { sitOn(); place3(roll, [0, ...W(front).slice(1)]); hand = un([gx - 90, cur.root.y - 30, cur.root.z + 10]); }
    if (eq == 'curlS') { sitOn(); place3(roll, [0, ...W(rear).slice(1)]); place3(roll2, [0, ...W(add(rig.app(X[1], lerp3(J.HJ, J.KN, .84)), [0, 0, 118])).slice(1)]); hand = un([gx - 90, cur.root.y - 30, cur.root.z + 10]); }
    if (eq == 'curlP') { place3(seat, [0, cur.root.y - 172, cur.root.z + 200]); seat.scale.set(1, 1, 3.2); place3(roll, [0, ...W(rear).slice(1)]); hand = [gx - 40, 1650, 190]; pole = [-1, 0, .3]; }
    if (eq == 'press') { const c = W(rig.app(X[4], mul(add(J.HE, J.BA), .5))), n = qrot(rig.root(cur.root).q, qrot(X[4].q, [0, -1, 0])); place3(plate, [0, c[1] + n[1] * 17, c[2] + n[2] * 17], Math.atan2(-n[2], -n[1])); plate.scale.set(1, 1, 1); place3(seat, [0, cur.root.y - 128, cur.root.z + 25], -.25); seat.scale.set(1, 1, .8); place3(backR, W([0, 1190, -140]), ln); hand = un([gx - 90, cur.root.y - 60, cur.root.z + 60]); }
    if (eq == 'calf') { place3(step_, [0, 45, 165]); hand = [gx - 60, 1330, 330]; pole = [-.6, -1, 0]; const p = W([0, 1452, -72]); place3(bar, p); hand = un([gx - 190, p[1], p[2]]); pole = [-.2, -1, -.6]; }
    if (eq == 'calfS') { place3(step_, [0, 30, 165]); step_.scale.y = .66; place3(seat, [0, cur.root.y - 100, cur.root.z + 40]); seat.scale.set(1, 1, .8); const k = W(rig.app(X[1], add(J.KN, [0, 40, 95]))); place3(roll, [0, k[1] + 12, k[2]]); hand = un([gx + 40, k[1] + 60, k[2] - 40]); } else step_.scale.y = 1;
    if (eq == 'abd' || eq == 'add') { sitOn(); if (eq == 'abd') backR.visible = false; const s = eq == 'abd' ? -1 : 1, k = W(rig.app(X[1], add(J.KN, [s * 92, 50, 0]))); place3(padR, k); place3(padL, mirror(k)); hand = un([gx - 90, cur.root.y - 30, cur.root.z + 10]); }
    if (eq == 'cable') { const h = halves[0], a = rig.app(X[3], add(J.AN, [0, 40, 0])), to = un([-88, 130, 1050]), d = sub(to, a), l = len(d); h.cab.visible = h.cuff.visible = true; h.cab.position.set(...add(a, mul(d, .5))); h.cab.scale.y = l; h.cab.quaternion.setFromUnitVectors(Y, V(norm(d))); h.cuff.position.set(...a); h.cuff.quaternion.set(...X[3].q); hand = un([gx + 40, 1060, 560]); pole = [-.4, -1, 0]; }
    if (eq == 'hyper') { const t = W(rig.app(X[1], add(lerp3(J.HJ, J.KN, .32), [0, 0, 150]))); const a = Math.atan2(-qrot(rig.root(cur.root).q, qrot(X[1].q, [0, 0, 1]))[1], qrot(rig.root(cur.root).q, qrot(X[1].q, [0, 0, 1]))[2]); place3(seat, t, a); seat.scale.set(.9, 3, .22); place3(roll, [0, ...W(rear).slice(1)]); hand = [gx + 110, 1300, 200]; pole = [-1, -.4, 0]; }
    if (eq == 'hang') { hand = un([gx - 60, sh[1] + la + lf - 12, sh[2]]); pole = [-1, 0, .2]; place3(roll, [0, sh[1] + la + lf, sh[2]]); roll.scale.set(.3, 2, .3); } else roll.scale.set(1, 1, 1);
    if (!eq && E && !free && E.pose) { hand = [gx - 70, 930, 110]; pole = [-1, 0, -.4]; }
    halves.forEach(h => reach(h, hand, pole));
      if (eq == 'mat') { place3(seat, [0, cur.root.y - 150, cur.root.z + (ln > 0 ? 330 : -330)]); seat.scale.set(1, 1, 2.6); }
      if (free && fx && !fx.stance && F.load != 'plate' && F.load != 'legx' && F.load != 'legc' && F.kg) { const h = halves[0], a = fx.pt, d = mul(fx.dirT, -900); h.cuff.visible = fx.at != 'ball'; h.cuff.position.set(...a); h.cuff.quaternion.set(...X[3].q); if (F.load != 'down') { h.cab.visible = true; h.cab.position.set(...add(a, mul(d, .5))); h.cab.scale.y = 900; h.cab.quaternion.setFromUnitVectors(Y, V(norm(d))); } }
    }
    const mix = kit.mix;
  function path(e) { // стопы стоят на опоре: углы суставов ищет обратная кинематика
    const out = []; let g = e.g || {}, g2 = {};
    for (let i = 0; i <= NS; i++) {
      const p = i / NS, st = { P: [] };
      const foot = (F, r, gs) => { const f = { ...mix(F, p) }; if (e.slide) { const a = (-f.pitch - 90) * D, s = quad(...e.slide, p); f.y = r.y + s * Math.sin(a) + 120 * Math.cos(a); f.z = r.z + s * Math.cos(a) - 120 * Math.sin(a); } return rig.ik(r, f, gs); };
      if (e.ik) { const q = mix(e.ik, p); st.root = { lean: q.lean, y: TOP - q.d, z: q.z }; st.P[0] = g = foot(e.foot, st.root, g); }
      else { st.root = { lean: e.leans ? quad(...e.leans, p) : e.lean, y: e.y !== undefined ? e.y : TOP - e.d2, z: J.HJ[2] }; st.P[0] = { ...REST, ...mix(e.fk, p) }; }
      st.P[1] = e.foot2 ? (g2 = foot(e.foot2, st.root, g2)) : st.P[0]; out.push(st);
    }
    return out;
  }
    const STAND = new Set(['two', 'one', 'toes']), stance = F => STAND.has(F.load) || F.load == 'own' && STAND.has(F.src);
    const mode = F => F.load == 'own' ? F.src : F.load;
    // стопы на полу: таз поднимается и отходит назад вслед за ногами
    function plant(P, lean) { const X = rig.solve(P), q = qax([1, 0, 0], lean * D), w = p => qrot(q, sub(rig.app(X[4], p), HP)), h = w(J.HE), b = w(J.BA); return { lean, y: -Math.min(h[1] - 14, b[1] - 10), z: 110 - b[2] }; }
    function freeState(F) {
      const P = { ...REST, ...F, toe: F.toe || 0 }, m = mode(F);
      if (m == 'legx' || m == 'legc') return { root: { lean: F.lean, y: 560, z: J.HJ[2] }, P: [P, { ...REST, hf: 84 + F.lean * .5, kf: 82, ab: 4 }] };
      if (m == 'plate') return { root: { lean: F.lean, y: 420, z: 0 }, P: [P, P] };
      if (stance(F)) { if (m == 'toes') P.toe = clamp(F.lean - F.hf + F.kf - F.df, 0, 60); const o = m == 'one' ? { ...REST, hf: F.lean * .8 + 28, kf: 62, df: -8, ab: 2 } : P; return { root: plant(P, F.lean), P: [P, o] }; }
      if (Math.abs(F.lean) > 62) return { root: { lean: F.lean, y: 560, z: 0 }, P: [P, F.lean > 0 ? { ...REST, hf: 90 - F.lean < 20 ? 0 : 10, kf: 6, df: -20 } : { ...REST, hf: F.lean + 90, kf: 82 }], lie: true };
      const o = { ...REST, hf: F.lean + 6, kf: 10, ab: 2 }; o.df = F.lean - o.hf + o.kf; return { root: plant(o, F.lean), P: [P, o] };
    }
    const WORLD = { down: [0, 1, 0], front: [0, 0, -1], back: [0, 0, 1], inn: [-1, 0, 0], out: [1, 0, 0] };
    function effort(F, X, toT, world) { // куда давит нога; в опоре линия силы проходит через центр масс корпуса
      const k = mode(F), at = k == 'toes' ? 'ball' : k == 'auto' && F.at == 'ball' ? 'ball' : 'shin';
      if (STAND.has(k)) {
        const c = [k == 'one' ? -15 : J.HJ[0], J.HJ[1] + (250 * 62 + 470 * F.kg) / (62 + F.kg), J.HJ[2] + 10], h = rig.app(X[4], J.HE), b = rig.app(X[4], J.BA), fw = toT([0, 0, 1]), t = k == 'toes' ? 1 : clamp(dot(sub(c, h), fw) / (dot(sub(b, h), fw) || 1), .25, .9), pt = lerp3(h, b, t);
        return { dirT: norm(sub(pt, c)), pt, t, at: 'sole', mag: (k == 'one' ? 1 : .5) * (62 + F.kg), sign: -1, stance: true };
      }
      if (k == 'plate') { const pt = rig.sole(X); return { dirT: norm(sub(pt, lerp3(rig.app(X[3], J.KN), J.HJ, .4))), pt, at: 'sole', mag: Math.max(1, F.kg) / 2, sign: -1 }; }
      if (k == 'legx' || k == 'legc') return { dirT: qrot(X[3].q, [0, 0, k == 'legx' ? 1 : -1]), pt: rig.app(X[3], J.AN), at: 'shin', mag: F.kg / 2, bench: true, sign: 1 };
      return { world: WORLD[k], pt: at == 'ball' ? rig.app(X[4], J.BA) : rig.app(X[3], J.AN), at, mag: F.kg, sign: 1 };
    }
    const PRE = { legx: { hf: 84, kf: 55, ab: 4, hr: 0, df: 8, lean: -10 }, legc: { hf: 84, kf: 35, ab: 4, hr: 0, df: 8, lean: -10 }, plate: { hf: 115, kf: 100, ab: 6, hr: 4, df: 10, lean: -50 }, toes: { df: -25 } };
    return {
      path, freeState, gear, effort, endPt: X => rig.app(X[3], J.AN), endPt2: X => rig.app(X[4], J.BA),
      box: () => S.mode == 'ex' && A.E.box || [0, 1110, 330, 0], camUp: (k, L, up) => up,
      solve(F, fx, g) { const a = rig.activations({ ...REST, ...F }, { f: mul(fx.dirT, -fx.mag * 9.81), at: fx.at, t: fx.t, bench: fx.bench, g }).a; a[A.IX.erec] = Math.min(.8, Math.abs(Math.sin(F.lean * D)) * .6 + .05); return a; },
      pts: { kE: X => rig.app(X[1], J.KN), kW: X => rig.app(X[3], J.AN) },
      step: {
        kE: (F, a, b) => flat({ ...F, hf: clamp(F.hf + a, -20, 125), ab: clamp(F.ab + b, -20, 45) }),
        kW: (F, a, b) => flat({ ...F, kf: clamp(F.kf + a, 0, 140), hr: F.kf > 25 ? clamp(F.hr + b, -35, 45) : F.hr })
      },
      flat, preset: k => PRE[k], enter: e => ({ squat: 'two', rdl: 'two', thrust: 'two', lunge: 'two', sumo: 'two', press: 'plate', legext: 'legx', curls: 'legc', calf: 'toes', calfs: 'toes', 'p-quad': 'two', 'p-back': 'toes' })[e.id] || 'auto'
    };
    function flat(F) { if (stance(F)) F.df = clamp(F.lean - F.hf + F.kf - (mode(F) == 'toes' ? 34 : 0), -45, 30); return F; } // в опоре стопа сама остаётся ровной
  }
};
