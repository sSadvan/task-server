// Собирает body-m.js и body-f.js: неподвижное тело целиком (верх и низ вместе) из сеток ../../body-3d.
// Запуск: node bake.js (нужен Playwright). Невидимые снаружи треугольники выбрасываются, поэтому файл в несколько раз меньше исходных сеток.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '../../body-3d'), OUT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split(/[?#]/)[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });

async function bake(sex) { // выполняется в странице
  const app = window.__app, { Kin, THREE: T3 } = window, B = app.bodies[sex].parts, ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const MASS = sex == 'f' ? .22 : .42, qr = (q, v) => Kin.qrot(q, v), cross = Kin.cross;
  const POSE = { upper: { el: 27, pl: 8, rot: 0, elb: 14, pro: 62, wf: 0, wd: 0, sh: 0, ret: 0, lean: 0 }, lower: { hf: 2, ab: 7, hr: 8, kf: 3, df: 1, lean: 0, inv: 0 } };
  const pos = [], nor = [], mq = [], id = [], tn = [], tri = [], names = [], bias = [];
  const push = (p, n, q, i, t) => { pos.push(...p); nor.push(...n); mq.push(...q); id.push(i); tn.push(t); };
  const skip = { upper: [], lower: ['core', 'erec'] }, BONE = 0, CART = 1; names.push('bone', 'cart'); bias.push(0, 0);
  const XS = {};
  for (const part of ['upper', 'lower']) {
    const A = B[part], { rig, K, N, MU, U } = A, X = XS[part] = rig.solve(POSE[part]), tex = new Float32Array(K * N * 4), L = new Float64Array(N); rig.offsets(X, tex, L);
    const g = A.mg.attributes, P = g.position.array, NN = g.normal.array, mo = g.mo.array, w0 = g.w0.array, w1 = g.w1.array, ma = g.ma.array, mb = g.mb.array, m4 = g.mq.array, I = A.mg.index.array;
    const S6 = X.S, q0 = i => X[i] ? X[i].q : [0, 0, 0, 1], d0 = i => X[i] ? X[i].d : [0, 0, 0, 0], ident = { q: [0, 0, 0, 1], d: [0, 0, 0, 0] };
    const loin = u => { if (part == 'lower') return X[0]; if (!S6) return ident; const x = u * 6, k = Math.min(5, x | 0), f = x - k; return { q: S6[k].q.map((v, i) => v + (S6[k + 1].q[i] - v) * f), d: S6[k].d.map((v, i) => v + (S6[k + 1].d[i] - v) * f) }; };
    const has = i => MU[i].strands[1] ? 1 : 0, at = (j, k) => { const o = (j * K + k) * 4; return [tex[o], tex[o + 1], tex[o + 2], tex[o + 3]]; }, mix4 = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
    const base = id.length, gid = MU.map(m => { if (skip[part].includes(m.key)) return -1; names.push((part == 'lower' ? 'l.' : 'u.') + m.key); bias.push(A.cfg.bias[m.key] || 0); return names.length - 1; });
    for (let v = 0; v < P.length / 3; v++) {
      const gI = mb[v * 4 + 3], p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], t = ma[v * 4 + 2] / 255, s = loin(w0[v * 4 + 3] / 255), W = [w0[v * 4], w0[v * 4 + 1], w0[v * 4 + 2], w1[v * 4], w1[v * 4 + 1], w1[v * 4 + 2], w1[v * 4 + 3]].map(x => x / 255);
      let q = s.q.map(x => x * W[0]), e = s.d.map(x => x * W[0]); for (let b = 1; b < 7; b++) if (W[b]) { const a = q0(b), c = d0(b); for (let i = 0; i < 4; i++) { q[i] += W[b] * a[i]; e[i] += W[b] * c[i]; } }
      const n = 1 / Math.hypot(...q); q = q.map(x => x * n); e = e.map(x => x * n);
      let o = [0, 0, 0, 1]; if (has(gI)) { const x = t * (K - 1), k = Math.min(x | 0, K - 2), f = x - k, a = Math.round(mb[v * 4]), b = Math.round(mb[v * 4 + 1]); o = mix4(mix4(at(a, k), at(a, k + 1), f), mix4(at(b, k), at(b, k + 1), f), mb[v * 4 + 2] / 255); }
      const bulge = Math.min(.42, Math.max(-.22, 1 / Math.sqrt(Math.max(o[3], .4)) - 1)) * .8, gr = ma[v * 4] / 255 * 63.75 * MASS + ma[v * 4 + 1] / 255 * 63.75 * bulge * (1 + MASS);
      for (let i = 0; i < 3; i++) p[i] += mo[v * 3 + i] * gr;
      const r = qr(q, p), qv = q.slice(0, 3), ev = e.slice(0, 3), c = cross(qv, ev); for (let i = 0; i < 3; i++) r[i] += 2 * (q[3] * ev[i] - e[3] * qv[i] + c[i]) + o[i];
      push(r, qr(q, [NN[v * 3], NN[v * 3 + 1], NN[v * 3 + 2]]), [m4[v * 4], m4[v * 4 + 1], m4[v * 4 + 2], m4[v * 4 + 3]], gid[gI] < 0 ? 0 : gid[gI], ma[v * 4 + 3]);
    }
    for (let i = 0; i < I.length; i += 3) if (gid[mb[I[i] * 4 + 3]] >= 0) tri.push(base + I[i], base + I[i + 1], base + I[i + 2]);
    // кости: mid — на обе стороны сразу, остальные — правая половина
    const bone = (n, x, kind, mid) => { const G = A.bg(n), p = G.attributes.position.array, q = G.attributes.normal.array, ix = G.index.array, b = id.length; for (let v = 0; v < p.length / 3; v++) { let a = [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]], c = [q[v * 3], q[v * 3 + 1], q[v * 3 + 2]]; if (x) { a = Kin.app(x, a); c = qr(x.q, c); } push(a, c, [0, 0, 0, 1000], kind, 0); } for (let i = 0; i < ix.length; i += 3) { const T = [ix[i], ix[i + 1], ix[i + 2]].map(k => b + k); if (mid && T.every(k => pos[k * 3] > 4)) continue; tri.push(...T); } };
    bone(A.cfg.bones.mid, null, BONE, true); A.cfg.bones.fixed.forEach(n => bone(n, null, n.endsWith('k') ? CART : BONE)); A.cfg.bones.move.forEach((n, i) => n && X[i] && bone(n, X[i], BONE));
  }
  // стопы на пол
  let lo = 1e9; for (let i = 0; i < pos.length; i += 3) lo = Math.min(lo, pos[i + 1]);
  for (let i = 1; i < pos.length; i += 3) pos[i] -= lo;
  // видимость: номер треугольника цветом, много ракурсов
  const nt = tri.length / 3, vis = new Uint8Array(nt), fp = new Float32Array(nt * 9), fc = new Uint8Array(nt * 12), fb = new Float32Array(nt * 3);
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { const v = tri[t * 3 + k]; for (let a = 0; a < 3; a++) fp[t * 9 + k * 3 + a] = pos[v * 3 + a] / 100; const o = t * 12 + k * 4, c = t + 1; fc[o] = c & 255; fc[o + 1] = c >> 8 & 255; fc[o + 2] = c >> 16; fc[o + 3] = 255; fb[t * 3 + k] = bias[id[v]] / 100; }
  const G = new T3.BufferGeometry(); G.setAttribute('position', new T3.BufferAttribute(fp, 3)); G.setAttribute('c', new T3.BufferAttribute(fc, 4, true)); G.setAttribute('b', new T3.BufferAttribute(fb, 1));
  const mat = new T3.RawShaderMaterial({ glslVersion: T3.GLSL3, side: T3.DoubleSide, vertexShader: 'in vec3 position;in vec4 c;in float b;uniform mat4 modelViewMatrix,projectionMatrix;flat out vec4 v;void main(){v=c;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*vec4(m.xy,m.z+b,1.);}', fragmentShader: 'precision highp float;flat in vec4 v;out vec4 o;void main(){o=v;}' });
  const R = new T3.WebGLRenderer({ antialias: false }), Z = 2048, rt = new T3.WebGLRenderTarget(Z, Z, { minFilter: T3.NearestFilter, magFilter: T3.NearestFilter }), sc = new T3.Scene(), h1 = new T3.Mesh(G, mat), h2 = new T3.Mesh(G, mat); h2.scale.x = -1; h1.frustumCulled = h2.frustumCulled = false; sc.add(h1, h2);
  const buf = new Uint8Array(Z * Z * 4), cam = new T3.OrthographicCamera(-4.6, 4.6, 4.6, -4.6, .1, 60);
  for (const cy of [4.5, 13.5]) for (const el of [-35, -12, 8, 28, 55]) for (let az = 0; az < 360; az += 24) {
    const a = az * Math.PI / 180, e = el * Math.PI / 180; cam.position.set(Math.sin(a) * Math.cos(e) * 25, cy + Math.sin(e) * 25, Math.cos(a) * Math.cos(e) * 25); cam.lookAt(0, cy, 0); R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(sc, cam); R.readRenderTargetPixels(rt, 0, 0, Z, Z, buf);
    for (let i = 0; i < buf.length; i += 4) { const c = buf[i] + buf[i + 1] * 256 + buf[i + 2] * 65536; if (c) vis[c - 1] = 1; }
  }
  // запас: соседи видимых треугольников (по общим точкам, склеенным по месту)
  const key = new Map(), weld = new Int32Array(id.length); for (let v = 0; v < id.length; v++) { const k = Math.round(pos[v * 3] * 20) + '_' + Math.round(pos[v * 3 + 1] * 20) + '_' + Math.round(pos[v * 3 + 2] * 20) + '_' + id[v]; if (!key.has(k)) key.set(k, v); weld[v] = key.get(k); }
  const seen = vis.reduce((a, b) => a + b, 0); for (let r = 0; r < 1; r++) { const near = new Uint8Array(id.length); for (let t = 0; t < nt; t++) if (vis[t]) for (let k = 0; k < 3; k++) near[weld[tri[t * 3 + k]]] = 1; for (let t = 0; t < nt; t++) if (!vis[t]) for (let k = 0; k < 3; k++) if (near[weld[tri[t * 3 + k]]]) { vis[t] = 1; break; } }
  const map = new Int32Array(id.length).fill(-1), op = [], on = [], oq = [], oi = [], ot = [], ix = [];
  const order = [...Array(nt).keys()].filter(t => vis[t]);
  for (const t of order) for (let k = 0; k < 3; k++) { const v = tri[t * 3 + k]; if (map[v] < 0) { map[v] = oi.length; for (let a = 0; a < 3; a++) { op.push(Math.round(pos[v * 3 + a] * 16)); on.push(Math.round(Math.max(-1, Math.min(1, nor[v * 3 + a])) * 127)); } for (let a = 0; a < 4; a++) oq.push(mq[v * 4 + a]); oi.push(id[v]); ot.push(tn[v]); } ix.push(map[v]); }
  // голова: прозрачная кожа
  app.setBody; const SK = await app.bodies[sex].skin, hp = [], hn = [], ha = [], hi = [], hm = new Map(), sx = SK.g.index.array; const HEAD = 1440;
  for (let i = 0; i < sx.length; i += 3) { const T = [sx[i], sx[i + 1], sx[i + 2]]; if (!T.some(v => SK.y(v) > HEAD) || T.some(v => { const w = SK.w(v); return w[1] + w[2] > .02; })) continue; for (const v of T) { if (!hm.has(v)) { hm.set(v, ha.length); for (let a = 0; a < 3; a++) { hp.push(Math.round((SK.p[v * 3 + a] + SK.n[v * 3 + a] * SK.t(v) * MASS - (a == 1 ? lo : 0)) * 16)); hn.push(Math.round(SK.n[v * 3 + a] * 127)); } ha.push(Math.round(255 * ss(1462, 1530, SK.y(v)))); } hi.push(hm.get(v)); } }
  return { names, bias, op, on, oq, oi, ot, ix, hp, hn, ha, hi, stat: [nt, seen, order.length, oi.length, lo] };
}

(async () => {
  await new Promise(r => srv.listen(0, r)); const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const sex of ['m', 'f']) {
    const p = await b.newPage({ viewport: { width: 500, height: 400 } }); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() == 'error' && console.log('LOG', m.text()));
    await p.goto(url + (sex == 'f' ? '#w-upper-lateral' : '#upper-lateral')); await p.waitForFunction(() => window.__app, null, { timeout: 240000 });
    await p.evaluate(() => { S.play = false; }); await p.waitForFunction(s => { const x = __app.bodies[s].parts; return x.upper && x.lower; }, sex, { timeout: 20000 }).catch(() => p.evaluate(() => __app.setPart('lower')));
    await p.waitForFunction(s => { const x = __app.bodies[s].parts; return x.upper && x.lower; }, sex, { timeout: 240000 });
    const r = await p.evaluate(`(${bake})(${JSON.stringify(sex)})`); console.log(sex, 'треугольников, видимых, с запасом, вершин, пол:', r.stat);
    const dl = a => { let q = 0; return Int32Array.from(a, v => { const d = v - q; q = v; return d; }); }, dv = (a, n, T) => T.from(a, (v, i) => i < n ? v : v - a[i - n]); // разности сжимаются лучше
    const views = {}, parts = []; let off = 0; const put = (k, a) => { views[k] = [off, a.length, a.constructor.name]; const u = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - u.length % 4) % 4; parts.push(u, Buffer.alloc(pad)); off += u.length + pad; };
    put('ix', dl(r.ix)); put('p', dv(r.op, 3, Int16Array)); put('n', Int8Array.from(r.on)); put('q', dv(r.oq, 4, Int16Array)); put('id', Uint8Array.from(r.oi)); put('t', Uint8Array.from(r.ot)); put('hi', dl(r.hi)); put('hp', dv(r.hp, 3, Int16Array)); put('hn', Int8Array.from(r.hn)); put('ha', Uint8Array.from(r.ha));
    const head = Buffer.from(JSON.stringify({ lic: 'Z-Anatomy, CC BY-SA 4.0; BodyParts3D (c) DBCLS, CC BY 4.0; changed', names: r.names, bias: r.bias, views })), h2 = Buffer.concat([head, Buffer.alloc((4 - head.length % 4) % 4, 32)]), len = Buffer.alloc(4); len.writeUInt32LE(h2.length);
    const z = zlib.gzipSync(Buffer.concat([len, h2, ...parts]), { level: 9 }); const js = `// Тело для дневника: Z-Anatomy (CC BY-SA 4.0) на основе BodyParts3D © DBCLS (CC BY 4.0), изменено. gzip + base64, собрано tools/bake.js\n(window.BODY=window.BODY||{}).${sex}="${z.toString('base64')}";\n`; fs.writeFileSync(path.join(OUT, `body-${sex}.js`), js); console.log(`body-${sex}.js`, (js.length / 1e6).toFixed(2), 'МБ'); await p.close();
  }
  await b.close(); srv.close();
})();
