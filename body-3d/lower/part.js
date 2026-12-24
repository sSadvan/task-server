// Низ тела: таз, ноги, снаряды, опора стоп; торс и руки — силуэт.
(window.PARTS = window.PARTS || {}).lower = {
  title: 'Низ тела', first: 'squat', limb: 'ногой', core: 'ghost',
  outer: ['gmaxU', 'gmaxL', 'tfl', 'sart', 'recF', 'gasM', 'gasL', 'semt', 'bicL', 'grac', 'gmed', 'vasL'],
  bias: { gmaxU: 26, gmaxL: 24, gmed: 4, tfl: 12, sart: 6, recF: 4, vasL: 3, vasM: 3, bicL: 4, semt: 4, grac: 4, gasM: 5, gasL: 5, sol: 2, addL: 2, erec: 4 },
  bones: { mid: 'Pc', fixed: [], move: ['P', 'F', 'K', 'T', 'A', 'D'] },
  knobs: { kE: 'колено', kW: 'голень' }, end: 3, arm: 260,
  free: { hf: 45, ab: 4, hr: 0, kf: 60, df: 5, lean: 0, kg: 20, load: 'two', dt: [0, 0, 1], dir: [0, 0, 1], fol: false, at: 'shin', inv: 0 },
  rest: { hf: 8, ab: 2, hr: 2, kf: 8, df: 4, lean: 0, inv: 0 },
  sliders: [['hf', 'Бедро вперёд', -20, 125, '°', 'назад', 'к животу'], ['ab', 'Бедро в сторону', -20, 45, '°', 'внутрь', 'наружу'], ['hr', 'Поворот бедра', -35, 45, '°', 'внутрь', 'наружу'], ['kf', 'Сгиб колена', 0, 140, '°', 'прямое', 'согнуто'], ['df', 'Стопа', -45, 30, '°', 'на носок', 'на себя'], ['lean', 'Наклон корпуса', -90, 90, '°', 'на спине', 'в наклоне'], ['kg', 'Нагрузка', 0, 100, ' кг', '0', '100 кг']],
  near: { hip: ['Таз', 0, 'HJ'], thigh: ['Бедро', 1, [-100, 660, 40]], knee: ['Колено', 1, 'KN'], shin: ['Голень', 3, [-100, 290, 10]], foot: ['Стопа', 4, 'AN'] },
  quick: { two: 'Стою, приседаю', auto: 'Свободная нога' },
  loads: { auto: 'Туда, куда двигаю ногой', own: 'Своё: по стрелке', two: 'Стою на двух ногах', one: 'Стою на одной ноге', toes: 'Стою на носках', plate: 'Жму платформу двумя ногами', legx: 'Сижу в тренажёре, разгибаю колено', legc: 'Сижу в тренажёре, сгибаю колено', down: 'Утяжелитель на голени', front: 'Блок спереди, тяну ногу назад', back: 'Блок сзади, тяну ногу вперёд', inn: 'Блок с другой стороны, отвожу ногу', out: 'Блок со своей стороны, привожу ногу' },
  help: 'Тащите красные точки: в стойке за таз и колено вы приседаете, стопы стоят на полу. В остальных режимах за колено двигается вся нога, а голень сгибает её и тянет вслед. Чтобы свободно водить ногой, нажмите «Свободная нога». Жёлтая точка поворачивает усилие. Программа сама посчитает, какие мышцы правой ноги его создают.',
  make(A, kit) {
    const { rig, J, halves } = A, { T3, V, Y, ONE, cyl, steel, chrome, world, HP, quad } = kit, { clamp, lerp, add, sub, mul, dot, cross, len, norm, qrot, qax, qinv, lerp3, D } = Kin, TOP = J.HJ[1], NS = A.NS, BW = 62 * (A.M.bw || 1);
    const bg = A.bg, gT = bg('Gp'), gA = bg('Ga'), gF = bg('Gf'); kit.ghost(bg('Gc'), A.body);
    for (const h of halves) {
      const g = h.g; kit.ghost(gT, g); h.arm = kit.ghost(gA, g); h.fore = kit.ghost(gF, g); h.arm.matrixAutoUpdate = h.fore.matrixAutoUpdate = false;
      h.db = new T3.Group(); h.db.add(cyl(14, 150, chrome)); for (const s of [-1, 1]) { const a = cyl(56, 36, steel), b = cyl(46, 26, steel); a.position.y = s * 86; b.position.y = s * 116; h.db.add(a, b); } g.add(h.db);
      h.cab = cyl(4, 1, chrome); h.cuff = cyl(1, 46, steel, 1.05); h.db.name = 'db'; h.cab.name = 'cab'; h.cuff.name = 'cuff'; h.arm.name = h.fore.name = 'рука'; g.add(h.cab, h.cuff);
    }
    const { bar, disc } = kit, { roll } = kit.props, REST = { hf: 0, ab: 0, hr: 0, kf: 0, df: 0, inv: 0, toe: 0 };
    const mirror = p => [-p[0], p[1], p[2]], place3 = (o, p, rx = 0) => kit.place(o, p, rx, null), XA = [1, 0, 0]; A.skinSeg = h => { const x = A.XX[h] || A.XX[0], g = halves[h]; return [x[0], g.arm.X, g.fore.X, x[1], x[3], x[4], x[5]]; }; // кости, за которыми идёт кожа
  // руки силуэта: двухзвенная цепь плечо — локоть — кисть
  const la = len(sub(J.EL, J.GH)), lf = len(sub(J.GR, J.EL));
  function reach(h, target, pole) { // всё в системе таза, правая половина
    const s = J.GH; let d = sub(target, s), l = clamp(len(d), 80, (la + lf) * .995); d = norm(d); const a = (la * la - lf * lf + l * l) / (2 * l), b = Math.sqrt(Math.max(0, la * la - a * a)), n = norm(sub(pole, mul(d, dot(pole, d)))), e = add(s, add(mul(d, a), mul(n, b))), t = add(s, mul(d, l));
    const put = (m, p0, p1, q0, q1) => { const q = new T3.Quaternion().setFromUnitVectors(V(norm(sub(p1, p0))), V(norm(sub(q1, q0)))), o = V(p0).applyQuaternion(q); m.matrix.compose(V(q0).sub(o), q, ONE); m.X = { q: q.toArray(), t: V(q0).sub(o).toArray() }; m.matrixWorldNeedsUpdate = true; };
    put(h.arm, J.GH, J.EL, s, e); put(h.fore, J.EL, J.GR, e, t); return t;
  }
    // ---------- снаряды: всё, что касается тела, ложится на поверхность мышц (fit.js)
    const SEAT = (z0, z1, hv = 220) => c => ({ o: [0, c.st.root.y - 60, c.st.root.z + (z0 + z1) / 2], n: [0, 1, 0], u: [0, 0, 1], hu: (z1 - z0) / 2, hv, segs: [0, 1], tilt: .12 });
    const BACK = (y0, y1, hv = 150) => c => ({ o: c.W([0, (y0 + y1) / 2, -60]), n: c.dir([0, 0, 1]), u: c.dir([0, 1, 0]), hu: (y1 - y0) / 2, hv, segs: [0, 7], tilt: .14 });
    // точка и направление в системе кости правой ноги
    const on = (c, i, p) => c.W(rig.app(c.X[0][i], p)), to = (c, i, v) => c.dir(qrot(c.X[0][i].q, v)), thigh = k => lerp3(J.HJ, J.KN, k), shin = up => add(J.AN, [0, up, 0]);
    const flatX = p => [0, p[1], p[2]], plan = v => norm([0, v[1], v[2]]);
    const SHIN = (up, side, r, solo) => c => ({ o: solo ? on(c, 3, shin(up)) : flatX(on(c, 3, shin(up))), n: plan(to(c, 3, [0, 0, side])), ax: XA, r, hl: solo ? 80 : 230, segs: [3, 4, 5], halves: solo ? [0] : [0, 1] });
    const THIGH = (k, r, solo) => c => ({ o: solo ? on(c, 1, thigh(k)) : flatX(on(c, 1, thigh(k))), n: plan(to(c, 1, [0, 0, -1])), ax: XA, r, hl: solo ? 80 : 230, segs: [1, 2, 3], halves: solo ? [0] : [0, 1] });
    const TRAP = c => ({ o: c.W([0, 1440, -60]), n: c.dir([0, 0, 1]), ax: XA, r: 16, hl: 190, segs: [0, 7] });
    function gear(st, X, fx) {
      const { padOf, rollOf, tube } = kit, fit = A.fit, cur = st, free = S.mode == 'free', E = A.E, cam = kit.cam, ctl = kit.ctl, F = S.F, W = p => Kin.app(rig.root(cur.root), p), r = rig.root(cur.root), un = p => rig.unroot(r, p), ln = cur.root.lean * D, sh = W(J.GH), gx = J.GH[0], ry = cur.root.y, rz = cur.root.z, now = { st, X: A.XX, W, dir: v => qrot(r.q, v) };
      const eq = !free ? E.eq : F.load == 'legx' ? 'ext' : F.load == 'legc' ? 'curlS' : F.load == 'plate' ? 'press' : cur.lie ? 'mat' : null, solo = free, still = { still: true };
      const thin = eq == 'hip' || eq == 'hands' && Math.abs(cam.position.x - ctl.target.x) > .82 * cam.position.distanceTo(ctl.target); disc.opacity = thin ? .16 : 1; disc.depthWrite = !thin; halves.forEach(h => h.db.visible = h.cab.visible = h.cuff.visible = false);
      let hand = [gx - 60, 790, 60], pole = [-.3, 0, -1], hand2, pole2; const grips = () => { hand = un([gx - 100, ry - 20, rz + 20]); };
      const post = (p, z = p.p[2]) => { const y = p.p[1] - p.t - 4; tube('post', [0, y, z], [0, 12, z], 34); tube('foot1', [-210, 14, z - 170], [210, 14, z - 170], 14); tube('foot2', [-210, 14, z + 170], [210, 14, z + 170], 14); tube('rail', [0, 14, z - 170], [0, 14, z + 170], 14); };
      const sit = (z0, z1, back = true) => { const p = fit.pad('seat', padOf('seat' + (z1 - z0), 440, 80, z1 - z0), SEAT(z0, z1), still); post(p); if (back) { const b = fit.pad('back', padOf('back', 320, 70, 460), BACK(1070, 1530), still), a = sub(b.p, mul(b.n, b.t)); tube('strut', add(a, mul(b.u, 120)), [0, p.p[1] - 20, p.p[2] - (z1 - z0) / 2 - 60], 20); tube('strut2', [0, p.p[1] - 20, p.p[2] - (z1 - z0) / 2 - 62], [0, p.p[1] - 20, p.p[2] - 60], 20); } return p; };
      const arms = p => { const k = W(rig.app(X[1], J.KN)); for (const s of [-1, 1]) if (!solo || s < 0) tube('arm' + s, [s * 246, k[1], k[2]], [s * 246, p[1], p[2]], 11); if (solo) tube('axle', [-246, p[1], p[2]], [p[0] + 60, p[1], p[2]], 9); };
      const roller = (k, spec, q = 42, o) => fit.roll(k, rollOf(k + (solo ? 'S' : ''), q, solo ? 150 : 484), spec, o);
      if (eq == 'back' || eq == 'calf') { const p = fit.roll('bar', null, TRAP); place3(bar, p); hand = un([gx - 190, p[1], p[2]]); pole = [-.2, -1, -.6]; }
      if (eq == 'calf' || eq == 'donkey' || eq == 'calfD') fit.pad('step', padOf('step', 620, 80, 240, kit.frame), c => ({ o: [0, 80, 196], n: [0, 1, 0], u: [0, 0, 1], hu: 120, hv: 310, segs: [4, 5] }), still);
      if (eq == 'hands') { // гриф скользит вдоль ног, не заходя в них
        const L = (la + lf) * .985, f = fit.hang('grip', L, 20, 470, [0, 1, 2, 3, 4]), y = sh[1] - L * Math.cos(f), z = sh[2] + L * Math.sin(f); place3(bar, [0, y, z]); hand = un([gx - (E.id == 'sumo' ? -30 : 40), y, z]);
      }
      if (eq == 'front') { const p = fit.roll('bar', null, c => ({ o: c.W([0, 1392, 190]), n: c.dir([0, 0, -1]), ax: XA, r: 16, hl: 190, segs: [0, 7] })); place3(bar, p); hand = un([gx - 40, p[1], p[2]]); pole = [-.15, 0, 1]; }
      const bell = (p, up) => { const h = halves[0]; h.db.visible = true; h.db.position.set(...un(p)); h.db.quaternion.setFromUnitVectors(Y, V(rig.unroot({ q: r.q, t: [0, 0, 0] }, up))); }; // одна гантель, взятая двумя руками
      if (eq == 'goblet') { const p = fit.roll('bell', null, c => ({ o: c.W([0, 1290, 230]), n: c.dir([0, 0, -1]), ax: XA, r: 62, hl: 62, segs: [0, 7] }), { gap: 9 }), u = now.dir([0, 1, 0]); bell(p, u); hand = un(add(add(p, mul(u, 34)), [-52, 0, 0])); pole = [-.45, -1, .1]; }
      if (eq == 'plie') { const L = (la + lf) * .985, p = fit.roll('bell', null, c => { const g = c.W(J.GH); return { o: [0, g[1] - L - 60, g[2] + 30], n: [0, 0, -1], ax: [0, 1, 0], r: 62, hl: 140, segs: [0, 1] }; }, { gap: 6 }), z = Math.max(sh[2] + 30, p[2]), y = sh[1] - Math.sqrt(Math.max(9e4, L * L - (gx + 40) ** 2 - (z - sh[2]) ** 2)); bell([0, y - 74, z], [0, 1, 0]); hand = un([-40, y, z]); pole = [-.6, 0, -1]; }
      const legs4 = (k, p, w, d) => { for (const x of [-w, w]) { tube(k + 'p' + x, [x, p[1] - 20, p[2]], [x, 12, p[2]], 20); tube(k + 'f' + x, [x, 14, p[2] - d], [x, 14, p[2] + d], 14); } };
      if (eq == 'bench') { const b = fit.pad('bench', padOf('bench', 900, 90, 290), c => ({ o: [0, 340, -555], n: [0, 1, 0], u: [0, 0, 1], hu: 145, hv: 450, segs: [0, 7] }), still); legs4('b', b.p, 360, 135); hand = un([gx - 200, 372, -520]); pole = [-.6, -1, 0]; }
      if (!free && E.bench2) { const b = fit.pad('benchB', padOf('benchB', 620, 70, 250), c => ({ o: [0, 400, -505], n: [0, 1, 0], u: [0, 0, 1], hu: 125, hv: 310, segs: [3, 4, 5], halves: [1] }), still); legs4('bb', b.p, 230, 120); }
      if (!free && E.step1) fit.pad('box', padOf('box', 560, E.step1, 330, kit.frame), c => ({ o: [0, E.step1, 285], n: [0, 1, 0], u: [0, 0, 1], hu: 165, hv: 280, segs: [4, 5], halves: [0] }), still);
      if (eq == 'hack') { // каретка едет по наклонным рельсам, стопы на неподвижной платформе
        const b = fit.pad('back', padOf('backH', 330, 70, 640), BACK(900, 1540), still), q = sub(b.p, mul(b.n, b.t + 16)), u = now.dir([0, 1, 0]), at = y => add(q, mul(u, (y - q[1]) / u[1]));
        for (const x of [-150, 150]) { tube('hr' + x, add([x, 0, 0], at(14)), add([x, 0, 0], at(1560)), 17); const k = fit.roll('sh' + x, rollOf('sh' + x, 34, 150), c => ({ o: c.W([x * .82, 1440, 20]), n: c.dir([0, -1, 0]), ax: c.dir([0, 0, 1]), r: 34, hl: 75, far: 45, segs: [0, 7] }), still); tube('hk' + x, k, add(q, add(mul(u, 300), [x, 0, 0])), 11); }
        const t = at(1500); tube('hc', add(t, [-150, 0, 0]), add(t, [150, 0, 0]), 17); tube('hs', t, [0, 14, t[2] - 40], 22);
        const p = fit.pad('feet', padOf('feetH', 520, 30, 360, kit.frame), c => ({ o: flatX(on(c, 4, mul(add(J.HE, J.BA), .5))), n: plan(to(c, 4, [0, 1, 0])), u: plan(to(c, 4, [0, 0, 1])), hu: 180, hv: 260, segs: [4, 5] }), still); for (const x of [-200, 200]) { const a = add(sub(p.p, mul(p.n, 26)), mul(p.u, 90)), g = add([x, 0, 0], a); tube('hp' + x, g, [x, 14, a[2] + 40], 18); tube('hb' + x, [x, 14, a[2] + 40], [x * .75, 14, at(14)[2]], 15); }
        hand = [gx + 26, 1478, 118]; pole = [-.6, -1, .1];
      }
      if (eq == 'sissy') { const p = [-400, 960, 60]; tube('post', [p[0], 14, p[2]], [p[0], 1150, p[2]], 17); tube('foot1', [p[0], 14, p[2] - 200], [p[0], 14, p[2] + 200], 15); tube('foot2', [p[0] - 160, 14, p[2]], [p[0] + 100, 14, p[2]], 15); hand = un(p); pole = [-.4, -1, -.3]; hand2 = [gx - 70, 930, 110]; pole2 = [-1, 0, -.4]; }
      if (eq == 'nordic') { const a = fit.pad('kneeP', padOf('kneeP', 460, 60, 330), c => ({ o: [0, 60, -170], n: [0, 1, 0], u: [0, 0, 1], hu: 165, hv: 230, segs: [1, 2, 3] }), still), k = roller('rollB', SHIN(75, 1, 42), 42, still), y = a.p[1] - 40; for (const x of [-246, 246]) { tube('np' + x, [x, k[1], k[2]], [x, 14, k[2]], 13); tube('nr' + x, [x, 14, k[2] - 60], [x, 14, 0], 14); } tube('nc', [-246, 14, k[2]], [246, 14, k[2]], 14); tube('nd', [-246, 14, -60], [246, 14, -60], 14); hand = [gx - 10, 1190, 270]; pole = [-.5, -1, -.1]; }
      if (eq == 'donkey') { tube('dg', [-330, 640, 690], [330, 640, 690], 18); for (const x of [-330, 330]) { tube('dp' + x, [x, 14, 690], [x, 640, 690], 18); tube('df' + x, [x, 14, 520], [x, 14, 860], 15); } hand = un([gx - 20, 652, 690]); pole = [-1, 0, 0];
        const k = fit.roll('rollH', rollOf('rollH', 48, 360), c => ({ o: c.W([0, 925, -150]), n: c.dir([0, 0, 1]), ax: XA, r: 48, hl: 180, segs: [0, 1] })), z = -760; for (const x of [-190, 190]) { tube('dl' + x, [x, k[1], k[2]], [x, 900, z], 13); tube('ds' + x, [x, 900, z], [x, 14, z], 18); tube('dt' + x, [x, 14, z - 160], [x, 14, z + 200], 15); } tube('dx', [-190, 900, z], [190, 900, z], 15); }
      if (eq == 'calfD') { const L = (la + lf) * .985, p = fit.roll('db0', null, c => { const g = c.W(J.GH); return { o: [-215, g[1] - L, g[2]], n: [1, 0, 0], ax: [0, 0, 1], r: 60, hl: 135, segs: [0, 1], halves: [0] }; }, { gap: 6 }), x = -Math.max(213, Math.abs(p[0])), h = halves[0]; hand = un([x, sh[1] - Math.sqrt(L * L - (x - gx) ** 2), sh[2]]); h.db.visible = true; h.db.position.set(...hand); h.db.quaternion.setFromUnitVectors(Y, V(rig.unroot({ q: r.q, t: [0, 0, 0] }, [0, 0, 1])));
        tube('post', [450, 14, 200], [450, 1350, 200], 17); tube('foot1', [450, 14, 20], [450, 14, 380], 15); tube('foot2', [350, 14, 200], [610, 14, 200], 15); hand2 = un([-450, 1130, 200]); pole2 = [-.5, -1, -.2]; }
      if (eq == 'hip') { const p = fit.roll('sleeve', rollOf('sleeve', 40, 380), c => ({ o: c.W([0, 905, 140]), n: c.dir([0, 0, -1]), ax: XA, r: 40, hl: 190, segs: [0, 1] })); place3(bar, p); hand = un([gx - 90, p[1] + 10, p[2]]); const b = fit.pad('bench', padOf('bench', 900, 90, 290), c => ({ o: [0, 340, -555], n: [0, 1, 0], u: [0, 0, 1], hu: 145, hv: 450, segs: [0, 7] }), still); for (const x of [-360, 360]) { tube('b' + x, [x, b.p[1] - 46, -555], [x, 12, -555], 20); tube('c' + x, [x, 14, -690], [x, 14, -420], 14); } }
      if (eq == 'db') { const L = (la + lf) * .985; const hx = [0, 1].map(k => { const s = k ? 1 : -1, p = fit.roll('db' + k, null, c => { const g = c.W(J.GH); return { o: [s * 215, g[1] - L, g[2]], n: [-s, 0, 0], ax: [0, 0, 1], r: 60, hl: 135, segs: [0, 1], halves: [k] }; }, { gap: 6 }); return -Math.max(213, Math.abs(p[0])); });
        const y = x => sh[1] - Math.sqrt(L * L - (x - gx) ** 2); hand = un([hx[0], y(hx[0]), sh[2]]); hand2 = un([hx[1], y(hx[1]), sh[2]]); halves.forEach((h, i) => { h.db.visible = true; h.db.position.set(...(i ? hand2 : hand)); h.db.quaternion.setFromUnitVectors(Y, V(rig.unroot({ q: r.q, t: [0, 0, 0] }, [0, 0, 1]))); }); }
      if (eq == 'ext') { sit(-170, 230); arms(roller('rollF', SHIN(75, -1, 42, solo))); grips(); }
      if (eq == 'curlS') { sit(-170, 190); arms(roller('rollB', SHIN(80, 1, 42, solo))); roller('rollT', THIGH(.8, 42, solo)); grips(); }
      if (eq == 'curlP') { const a = fit.pad('hips', padOf('hips', 440, 80, 460), c => ({ o: [0, c.st.root.y - 90, c.st.root.z - 120], n: [0, 1, 0], u: [0, 0, 1], hu: 230, hv: 220, segs: [0, 1], tilt: .2 }), still), b = fit.pad('chest', padOf('chest', 300, 80, 470), c => ({ o: [0, c.st.root.y - 120, c.st.root.z + 390], n: [0, 1, 0], u: [0, 0, 1], hu: 235, hv: 150, segs: [0, 7], tilt: .2 }), still); post(a); tube('strut', [0, b.p[1] - 46, b.p[2] + 60], [0, 14, b.p[2] + 60], 24); tube('strut2', [0, 14, b.p[2] + 60], [0, 14, a.p[2]], 14); arms(roller('rollB', SHIN(75, 1, 42))); hand = [-262, 1430, 330]; pole = [-1, 0, 0]; }
      if (eq == 'press' || eq == 'pressC') {
        const T = 20 * D, u = [0, -Math.sin(T), Math.cos(T)], n = [0, Math.cos(T), Math.sin(T)];
        const a = fit.pad('under', padOf('under', 400, 70, 230), c => ({ o: c.W([0, 790, -20]), n: c.dir(n), u: c.dir(u), hu: 115, hv: 200, segs: [0, 1], tilt: .12 }), still), b = fit.pad('back', padOf('backL', 320, 70, 540), BACK(1040, 1580), still);
        const f = eq == 'pressC' ? fit.pad('sled', padOf('sledC', 560, 24, 300, kit.glass), c => { const u = plan(to(c, 3, [0, 0, 1])); return { o: add(flatX(on(c, 4, J.BA)), mul(u, 118)), n: plan(to(c, 3, [0, 1, 0])), u, hu: 150, hv: 280, segs: [4, 5] }; }) : fit.pad('sled', padOf('sled', 560, 24, 380, kit.glass), c => ({ o: solo ? on(c, 4, mul(add(J.HE, J.BA), .5)) : flatX(on(c, 4, mul(add(J.HE, J.BA), .5))), n: plan(to(c, 4, [0, 1, 0])), u: plan(to(c, 4, [0, 0, 1])), hu: 190, hv: 280, segs: [4, 5], halves: solo ? [0] : [0, 1] }));
        const q = sub(b.p, mul(b.n, b.t)); tube('strut', add(q, mul(b.u, 150)), [0, 14, q[2] - 130], 22); tube('post', sub(a.p, mul(a.n, a.t)), [0, 14, a.p[2] + 60], 26); tube('rail', [0, 14, q[2] - 130], [0, 14, a.p[2] + 260], 16); for (const x of [-272, 272]) { const k = sub(f.p, mul(f.n, f.t + 14)); tube('g' + x, add([x, k[1], k[2]], mul(f.u, 200)), add([x, k[1], k[2]], mul(f.u, -200)), 14); }
        hand = un([gx - 105, ry - 10, rz + 40]);
      }
      if (eq == 'calfS') { fit.pad('step', padOf('step', 620, 80, 240, kit.frame), c => ({ o: [0, 60, 196], n: [0, 1, 0], u: [0, 0, 1], hu: 120, hv: 310, segs: [4, 5] }), still); sit(-160, 170, false); const k = fit.roll('rollK', rollOf('rollK', 46, 484), c => ({ o: flatX(on(c, 1, thigh(.86))), n: [0, -1, 0], ax: XA, r: 46, hl: 240, segs: [1, 2, 3] })); hand = un([gx + 30, k[1] + 62, k[2] - 95]); }
      if (eq == 'abd' || eq == 'add') { // подушки на бёдрах у колен: снаружи — разведение, изнутри — сведение
        const s = sit(-170, 210), m = eq == 'abd' ? 1 : -1, p = fit.pad('knee', padOf('padR', 120, 36, 180), c => ({ o: on(c, 1, thigh(.84)), n: to(c, 1, [m, 0, 0]), u: to(c, 1, [0, -1, 0]), hu: 90, hv: 60, segs: [1, 2, 3], halves: [0], tilt: .4 })); const q = padOf('padL', 120, 36, 180), f = v => [-v[0], v[1], v[2]]; kit.basis(q, f(p.p), mul(f(p.v), -1), f(p.n), f(p.u));
        const back = sub(p.p, mul(p.n, p.t)); for (const k of [-1, 1]) { const b = k < 0 ? back : f(back), z = m > 0 ? [k * 262, s.p[1] - 20, rz - 40] : [k * 24, s.p[1] - 30, rz + 214]; tube('lev' + k, z, b, 13); if (m > 0) tube('cross', [-262, s.p[1] - 58, rz - 40], [262, s.p[1] - 58, rz - 40], 15); } grips();
      }
      const strap = up => { const h = halves[0], c = A.fit.sleeve('cuff', 3, shin(up), 23), a = add(rig.app(X[3], shin(up)), qrot(X[3].q, [c[0], 0, c[1]])); h.cuff.visible = true; h.cuff.position.set(...a); h.cuff.quaternion.set(...X[3].q); h.cuff.scale.set(c[2] + 2, 1, c[2] + 2); return [a, c[2] + 2]; };
      const cuffK = () => { const h = halves[0], q = lerp3(J.HJ, J.KN, .88), c = A.fit.sleeve('cuffK', 1, q, 23, [1, 2]); h.cuff.visible = true; h.cuff.position.set(...add(rig.app(X[1], q), qrot(X[1].q, [c[0], 0, c[1]]))); h.cuff.quaternion.set(...X[1].q); h.cuff.scale.set(c[2] + 2, 1, c[2] + 2); };
      const wire = (w, up = 52) => { const h = halves[0], [a, q] = strap(up), e = un(w), d0 = norm(sub(e, a)), b = add(a, mul(d0, q)), d = sub(e, b), l = len(d); h.cab.visible = true; h.cab.position.set(...add(b, mul(d, .5))); h.cab.scale.y = l; h.cab.quaternion.setFromUnitVectors(Y, V(norm(d))); };
      const column = (x, z, dx, dz) => { fitBox('column', 110, 1750, 110, [x, 889, z]); fitBox('base', 420, 28, 420, [x, 14, z]); const k = kit.rollOf('pulley', 34, 22, kit.chrome); kit.axis(k, [x - dx, 130, z - dz], dx ? [0, 0, 1] : [1, 0, 0]); };
      const fitBox = (k, a, b, c, p) => { const m = padOf(k, a, b, c, kit.frame); kit.basis(m, p, [1, 0, 0], [0, 1, 0], [0, 0, 1]); };
      if (eq == 'cable') { column(-60, 1180, 0, 80); wire([-60, 130, 1100]); tube('grip', [-240, 1060, 560], [120, 1060, 560], 13); tube('grip2', [-60, 1060, 560], [-60, 1060, 1130], 13); hand = un([gx + 10, 1060, 560]); pole = [-.4, -1, 0]; }
      if (eq == 'cableX') { column(780, 270, 80, 0); wire([700, 130, 270]); tube('grip', [430, 1080, 270], [730, 1080, 270], 13); hand = un([-196, 965, 40]); pole = [-1, -.1, -.5]; hand2 = un([-440, 1080, 270]); pole2 = [-.5, -1, -.4]; }
      if (eq == 'cableY') { column(-780, 270, -80, 0); wire([-700, 130, 270]); tube('grip', [-430, 1080, 270], [-730, 1080, 270], 13); hand = un([-440, 1080, 270]); pole = [-.5, -1, -.4]; hand2 = un([-196, 965, 40]); pole2 = [-1, -.1, -.5]; }
      if (eq == 'cableB') { column(-60, -1100, 0, -80); wire([-60, 130, -1020]); hand = [gx - 70, 930, 110]; pole = [-1, 0, -.4]; }
      if (eq == 'cableR') { // канат между ног, блок сзади
        column(0, -1100, 0, -80); const a = [0, 760, 124], h = halves[0], e = un([0, 130, -1020]), d = sub(e, a); hand = [-30, 766, 124]; pole = [-1, 0, 0]; h.cab.visible = true; h.cab.position.set(...add(a, mul(d, .5))); h.cab.scale.y = len(d); h.cab.quaternion.setFromUnitVectors(Y, V(norm(d))); const w = W(a); tube('rope', add(w, [-26, 0, 0]), add(w, [26, 0, 0]), 11); }
      if (eq == 'hyper') { const p = fit.pad('front', padOf('front', 400, 90, 200), c => ({ o: flatX(on(c, 1, thigh(.5))), n: plan(to(c, 1, [0, 0, -1])), u: plan(to(c, 1, [0, 1, 0])), hu: 100, hv: 200, segs: [0, 1], tilt: .2 }), still), k = roller('rollB', SHIN(75, 1, 42), 42, still), f = fit.pad('feet', padOf('feet', 420, 26, 300, kit.frame), c => ({ o: flatX(on(c, 4, mul(add(J.HE, J.BA), .5))), n: plan(to(c, 4, [0, 1, 0])), u: plan(to(c, 4, [0, 0, 1])), hu: 150, hv: 210, segs: [4, 5] }), still); const a = sub(p.p, mul(p.n, p.t)); tube('strut', a, [0, 14, a[2] + 60], 24); tube('rail', [0, 14, a[2] + 160], [0, 14, f.p[2] - 60], 16); for (const x of [-246, 246]) tube('arm' + x, [x, k[1], k[2]], [x, f.p[1], f.p[2]], 11); hand = [gx + 110, 1300, 200]; pole = [-1, -.4, 0]; }
      if (eq == 'hang') { hand = un([gx - 60, sh[1] + la + lf - 12, sh[2]]); pole = [-1, 0, .2]; place3(roll, [0, sh[1] + la + lf, sh[2]]); roll.scale.set(.3, 2, .3); } else roll.scale.set(1, 1, 1);
      if (!eq && E && !free && E.pose) { hand = [gx - 70, 930, 110]; pole = [-1, 0, -.4]; }
      halves.forEach((h, i) => reach(h, i && hand2 || hand, i && pole2 || pole));
      if (eq == 'mat') { const z = ln > 0 ? 330 : -330; post(fit.pad('mat', padOf('mat', 440, 80, 1100), c => ({ o: [0, c.st.root.y - 100, c.st.root.z + z], n: [0, 1, 0], u: [0, 0, 1], hu: 550, hv: 220, segs: [0, 1, 7] }))); }
      if (free && fx && !fx.stance && F.load != 'plate' && F.load != 'legx' && F.load != 'legc' && F.kg) { const h = halves[0]; if (fx.at == 'knee') cuffK(); else if (fx.at != 'ball') strap(52); if (F.load != 'down') { const a = fx.pt, d = mul(fx.dirT, -900), s = fx.at == 'ball' ? 0 : fx.at == 'knee' ? 80 / 900 : 50 / 900; h.cab.visible = true; h.cab.position.set(...add(a, mul(d, .5 + s / 2))); h.cab.scale.y = 900 * (1 - s); h.cab.quaternion.setFromUnitVectors(Y, V(norm(d))); } }
    }
    const mix = kit.mix;
  // у короткой женской стопы подъём на носок ниже: таз опускается на ту же разницу, иначе колено не достаёт
  function heel(a) { const B = rig.M.base; if (!B || !a) return 0; const h = j => (j.AN[1] - j.BA[1]) * (Math.cos(a * D) - 1) - (j.AN[2] - j.BA[2]) * Math.sin(a * D); return h(J) - h(B); }
  function path(e) { // стопы стоят на опоре: углы суставов ищет обратная кинематика
    const out = []; let g = e.guess || {}, g2 = e.guess2 || {};
    for (let i = 0; i <= NS; i++) {
      const p = i / NS, st = { P: [] };
      // slide: стопа на каретке, slideA — наклон платформы, up — насколько высоко на ней стоят стопы
      const foot = (F, r, gs) => { const f = { ...mix(F, p) }; if (e.slide) { const a = (-(e.slideA || f.pitch) - 90) * D, s = quad(...e.slide, p), u = e.up || 120; f.y = r.y + s * Math.sin(a) + u * Math.cos(a); f.z = r.z + s * Math.cos(a) - u * Math.sin(a); } return rig.ik(r, f, gs); };
      if (e.ik) { const q = mix(e.ik, p); st.root = { lean: q.lean, y: TOP - q.d + (e.slide ? 0 : heel(mix(e.foot, p).pitch || 0)), z: q.z }; if (e.pivot) { const [b, y, z] = e.pivot, o = qrot(qax([1, 0, 0], q.lean * D), sub(b, HP)); st.root.y = y - o[1]; st.root.z = z - o[2]; } st.P[0] = g = foot(e.foot, st.root, g); }
      else {
        st.root = { lean: e.leans ? quad(...e.leans, p) : e.lean, y: e.y !== undefined ? e.y : TOP - e.d2, z: e.z || J.HJ[2] }; st.P[0] = { ...REST, ...mix(e.fk, p) };
        if (e.fix) { const [k, j, y, z] = e.fix, o = qrot(qax([1, 0, 0], st.root.lean * D), sub(rig.app(rig.solve(st.P[0])[k], J[j]), HP)); st.root.y = y - o[1]; st.root.z = z - o[2]; } // неподвижная точка: колено на подушке или носок на полу
      }
      const rest2 = f => { const P = { ...REST, hr: f.hr, df: f.df, hf: 0, ab: 0, kf: 110, ...g2 }, t = [-f.x, f.y, f.z], res = Q => sub(Kin.app(rig.root(st.root), rig.app(rig.solve(Q)[3], J.AN)), t); // вторая стопа лежит подъёмом на скамье: известно место голеностопа, углы таза и колена под него
        for (let n = 0; n < 25; n++) { const r = res(P); if (len(r) < .3) break; const C = ['hf', 'ab', 'kf'].map(k => mul(sub(res({ ...P, [k]: P[k] + .5 }), r), 2)), d = dot(C[0], cross(C[1], C[2])), q = [dot(r, cross(C[1], C[2])), dot(C[0], cross(r, C[2])), dot(C[0], cross(C[1], r))]; ['hf', 'ab', 'kf'].forEach((k, i) => P[k] -= clamp(q[i] / d, -12, 12)); P.kf = clamp(P.kf, 2, 145); } return P; };
      st.P[1] = e.rest2 ? (g2 = rest2(e.rest2)) : e.foot2 ? (g2 = foot(e.foot2, st.root, g2)) : e.fk2 ? { ...REST, ...mix(e.fk2, p) } : st.P[0]; out.push(st);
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
      if (stance(F)) { if (m == 'toes') P.toe = clamp(F.lean - F.hf + F.kf - F.df, 0, 60); const g = plant(P, F.lean); let o = P; if (m == 'one') for (let i = 0; i <= 12; i++) { o = { ...REST, hf: lerp(F.lean * .8 + 28, F.lean + 92, i / 12), kf: lerp(62, 12, i / 12), df: -8, ab: 2 }; const x = rig.solve(o), w = p => Kin.app(rig.root(g), rig.app(x[4], p))[1]; if (Math.min(w(J.HE), w(J.BA)) > 60) break; } return { root: g, P: [P, o] }; // свободная нога поднимается, чтобы не уйти под пол
      }
      if (Math.abs(F.lean) > 62) { const X = rig.solve(P), q = qax([1, 0, 0], F.lean * D), low = Math.min(...[[4, 'HE'], [4, 'BA'], [1, 'KN']].map(([k, j]) => qrot(q, sub(rig.app(X[k], J[j]), HP))[1])); // лёжа: подушка поднимается, если ноге не хватает места до пола
        return { root: { lean: F.lean, y: Math.max(560, 70 - low), z: 0 }, P: [P, F.lean > 0 ? { ...REST, hf: 90 - F.lean < 20 ? 0 : 10, kf: 6, df: -20 } : { ...REST, hf: F.lean + 90, kf: 82 }], lie: true }; }
      const o = { ...REST, hf: F.lean + 6, kf: 10, ab: 2 }; o.df = F.lean - o.hf + o.kf; return { root: plant(o, F.lean), P: [P, o] };
    }
    const pin = { knee: X => rig.app(X[1], lerp3(J.HJ, J.KN, .88)), shin: X => rig.app(X[3], J.AN), ball: X => rig.app(X[4], J.BA) }, leg = Drag.Leg(rig);
    const WORLD = { down: [0, 1, 0], front: [0, 0, -1], back: [0, 0, 1], inn: [-1, 0, 0], out: [1, 0, 0] };
    function effort(F, X, toT, world) { // куда давит нога; в опоре линия силы проходит через центр масс корпуса
      const k = mode(F), at = k == 'toes' ? 'ball' : k == 'auto' && pin[F.at] ? F.at : 'shin';
      if (STAND.has(k)) {
        const c = [k == 'one' ? -15 : J.HJ[0], J.HJ[1] + (250 * BW + 470 * F.kg) / (BW + F.kg), J.HJ[2] + 10], h = rig.app(X[4], J.HE), b = rig.app(X[4], J.BA), fw = toT([0, 0, 1]), t = k == 'toes' ? 1 : clamp(dot(sub(c, h), fw) / (dot(sub(b, h), fw) || 1), .25, .9), pt = lerp3(h, b, t);
        return { dirT: norm(sub(pt, c)), pt, t, at: 'sole', mag: (k == 'one' ? 1 : .5) * (BW + F.kg), sign: -1, stance: true };
      }
      if (k == 'plate') { const pt = rig.sole(X); return { dirT: norm(sub(pt, lerp3(rig.app(X[3], J.KN), J.HJ, .4))), pt, at: 'sole', mag: Math.max(1, F.kg) / 2, sign: -1 }; }
      if (k == 'legx' || k == 'legc') return { dirT: qrot(X[3].q, [0, 0, k == 'legx' ? 1 : -1]), pt: rig.app(X[3], J.AN), at: 'shin', mag: F.kg / 2, bench: true, sign: 1 };
      return { world: WORLD[k], pt: pin[at](X), at, mag: F.kg, sign: 1 };
    }
    const PRE = { legx: { hf: 84, kf: 55, ab: 4, hr: 0, df: 8, lean: -10 }, legc: { hf: 84, kf: 35, ab: 4, hr: 0, df: 8, lean: -10 }, plate: { hf: 115, kf: 100, ab: 6, hr: 4, df: 10, lean: -50 }, toes: { df: -25 } };
    return {
      path, freeState, gear, effort, endPt: X => rig.app(X[3], J.AN), pin, limbSeg: at => at == 'knee' ? 1 : 3, held: k => k == 'df' ? 'ball' : k == 'kE' ? 'knee' : 'shin',
      box: () => S.mode == 'ex' && A.E.box || [0, 1110, 330, 0], camUp: (k, L, up) => up,
      solve(F, fx, g) { const a = rig.activations({ ...REST, ...F }, { f: mul(fx.dirT, -fx.mag * 9.81), at: fx.at, t: fx.t, bench: fx.bench, g }).a; a[A.IX.erec] = Math.min(.8, Math.abs(Math.sin(F.lean * D)) * .6 + .05); return a; },
      pts: { kE: X => rig.app(X[1], J.KN), kW: X => stance(S.F) ? J.HJ : rig.app(X[3], J.AN) }, kName: () => stance(S.F) ? 'таз' : 'голень',
      grab(k, F, st, ray) { // в стойке двигаются таз и колено, стопы остаются на полу
        const m = mode(F); if (stance(F)) { const g = leg.stand(F, st.root, m == 'toes'); return Object.assign(g, { k, n: ray(true).n, p0: k == 'kW' ? g.hip : g.knee, d: [0, 0, 0] }); }
        if (k == 'kW' && (m == 'legx' || m == 'legc')) return { k, hinge: true }; return leg.grab(k, F);
      },
      pull(g, F, ray, dt) {
        if (g.d) { const r = ray(true), to = sub(add(r.o, mul(r.d, dot(sub(g.p0, r.o), r.n) / dot(r.d, r.n))), g.p0), e = sub(to, g.d), l = len(e); g.d = l > 26 * dt ? add(g.d, mul(e, 26 * dt / l)) : to; return leg.squat(g, g.k, g.d, F) || F; }
        if (g.hinge) return leg.hinge(F, ray(false), dt);
        const G = leg.pull(g, F, ray(false), dt); if (mode(F) == 'plate') G.df = clamp(g.F0.df + G.kf - g.F0.kf - G.hf + g.F0.hf, -45, 30); return G; // платформа не поворачивается, стопа стоит на ней ровно
      },
      flat, preset: k => PRE[k], kg0: k => ({ inn: 8, out: 8, front: 8, back: 8, down: 8, auto: 8, plate: 100 })[k] || 20, enter: e => ({ squat: 'two', rdl: 'two', thrust: 'two', lunge: 'two', sumo: 'two', press: 'plate', legext: 'legx', curls: 'legc', abdc: 'inn', kick: 'front', calf: 'toes', calfs: 'toes', 'p-quad': 'two', 'p-back': 'toes', frontsq: 'two', goblet: 'two', bulgar: 'two', pullthru: 'two', dead: 'two', goodm: 'two', plie: 'two', bridge1: 'two', stepup: 'one', slrdl: 'one', sissy: 'toes', donkey: 'toes', calf1: 'toes', hack: 'plate', pressH: 'plate', calfp: 'plate', curl1: 'front', addc: 'out', kneeup: 'back' })[e.id] || 'auto'
    };
    function flat(F) { if (!stance(F)) F.inv = 0; else F.df = clamp(F.lean - F.hf + F.kf - (mode(F) == 'toes' ? 34 : 0), -45, 30); return F; } // в опоре стопа сама остаётся ровной
  }
};
