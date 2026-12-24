{
// Общее ядро страницы: сцена, материалы, проигрывание, панель. Верх и низ тела описаны в upper/part.js и lower/part.js.
const $ = id => document.getElementById(id), { clamp, lerp, sst, qrot, qinv, qax, app, add, sub, mul, dot, len, norm } = Kin, T3 = THREE;
const small = matchMedia('(max-width:820px),(max-height:500px) and (pointer:coarse)'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, CFG = window.PARTS, NAMES = ['upper', 'lower'], NS = 24;
const S = window.S = { body: 'm', part: 'upper', mode: 'ex', ex: { upper: 'lateral', lower: 'squat' }, play: !calm, spd: 1, p: 0, color: 'work', layer: 'all', mass: 45, full: false, sel: null, hide: [], free: { upper: { ...CFG.upper.free }, lower: { ...CFG.lower.free } }, get F() { return this.free[this.part]; } };
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.append(s); });

async function boot(saved) {
  if (small.matches) S.full = true; // на телефоне сначала видно всё тело
  if (saved && saved.free && saved.free.upper) for (const k of ['body', 'part', 'mode', 'ex', 'play', 'spd', 'p', 'color', 'layer', 'mass', 'full', 'free']) if (k in saved) S[k] = saved[k];
  const hash = location.hash.slice(1).split('-'); if (hash[0] == 'w') { S.body = 'f'; hash.shift(); } else if (NAMES.includes(hash[0])) S.body = 'm'; const hid = hash.slice(1).join('-'); if (NAMES.includes(hash[0])) { S.part = hash[0]; if (DATA[S.part].EX.some(e => e.id == hid)) { S.ex[S.part] = hid; S.mode = 'ex'; } }

  // ---------- сцена (1 единица = 10 см, пол на нуле)
  const el = $('stage'), R = new T3.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.outputEncoding = T3.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFSoftShadowMap; R.setClearColor(0, 0); el.prepend(R.domElement);
  const scene = new T3.Scene(), cam = new T3.PerspectiveCamera(30, 1, .5, 120), ctl = new T3.OrbitControls(cam, R.domElement);
  ctl.enableDamping = !calm; ctl.dampingFactor = .09; ctl.minDistance = 2.2; ctl.maxDistance = small.matches ? 76 : 58; ctl.screenSpacePanning = true;
  scene.add(new T3.HemisphereLight(0xd8ecea, 0x142c2c, .34), cam);
  const light = (c, i, x, y, z) => { const l = new T3.DirectionalLight(c, i); l.position.set(x, y, z); cam.add(l, l.target); l.target.position.set(0, 0, -20); return l; };
  const keyL = light(0xfff1e0, .98, -9, 13, 1); light(0xa9d8e8, .2, 14, 0, -6); const rim = light(0xd8fff6, .5, 6, 10, -44); rim.target.position.set(0, 0, -18);
  keyL.castShadow = true; keyL.shadow.mapSize.set(2048, 2048); Object.assign(keyL.shadow.camera, { left: -11, right: 11, top: 12, bottom: -11, near: 1, far: 70 }); keyL.shadow.bias = -.0006; keyL.shadow.normalBias = .05; keyL.shadow.radius = 5;

  const HP = [0, 860.78, 48.42], V = a => new T3.Vector3(a[0], a[1], a[2]), Y = new T3.Vector3(0, 1, 0), ONE = new T3.Vector3(1, 1, 1), Qt = q => new T3.Quaternion(...q);
  const idBone = new T3.MeshBasicMaterial({ color: 0 }), boneMat = new T3.MeshStandardMaterial({ color: 0xd9c9aa, roughness: .62 }), cartMat = new T3.MeshStandardMaterial({ color: 0x9fb3ab, roughness: .5 }), steel = new T3.MeshStandardMaterial({ color: 0x20292b, roughness: .35, metalness: .6 }), chrome = new T3.MeshStandardMaterial({ color: 0xc9d2d2, roughness: .25, metalness: .7 });
  const pad = new T3.MeshStandardMaterial({ color: 0x0f3033, roughness: .85 }), disc = steel.clone(), frame_ = new T3.MeshStandardMaterial({ color: 0x1b2527, roughness: .82, metalness: .15 }), glass = new T3.MeshStandardMaterial({ color: 0x8fb5b2, roughness: .6, transparent: true, opacity: .3, depthWrite: false }); disc.transparent = true;
  // вторая половина тела — полупрозрачный скелет
  const veil = new T3.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .8 }); veil.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vec3(.60,.76,.74);').replace('#include <output_fragment>', 'float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),1.8);diffuseColor.a=.05+fr*.38;\n#include <output_fragment>'); };
  const mesh = (g, m, p, id) => { const x = new T3.Mesh(g, m); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; x.userData.id = id || idBone; p.add(x); return x; };
  const ghost = (g, p) => { const x = new T3.Mesh(g, veil); x.frustumCulled = false; x.renderOrder = 6; x.userData.skip = true; p.add(x); return x; };
  const shade = new T3.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // только тень
  const prop = (g, m) => { const x = new T3.Mesh(g, m); x.castShadow = x.receiveShadow = true; x.userData.id = idBone; return x; };
  const cyl = (r, h, m, r2) => prop(new T3.CylinderGeometry(r2 || r, r, h, 32), m), box = (a, b, c, m) => prop(new T3.BoxGeometry(a / 100, b / 100, c / 100), m);
  // рисунок мышечных пучков: объёмная ячеистая текстура, одна на всё; мелкие уровни сглаживает сама видеокарта
  let fibT = null; const fibTex = () => { if (fibT) return fibT; const n = 64, C = 14, d = new Uint8Array(n * n * n * 2); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, J = Float32Array.from({ length: C * C * C * 3 }, rnd), V = Float32Array.from({ length: 512 }, rnd), sm = x => x * x * (3 - 2 * x);
    for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 2) { const X = x * C / n, Y = y * C / n, Z = z * C / n, a = X | 0, b = Y | 0, c = Z | 0; let p = 9, q = 9;
      for (let k = c - 1; k < c + 2; k++) for (let j = b - 1; j < b + 2; j++) for (let i = a - 1; i < a + 2; i++) { const w = (((k + C) % C * C + (j + C) % C) * C + (i + C) % C) * 3, u = i + J[w] - X, v = j + J[w + 1] - Y, t = k + J[w + 2] - Z, r = u * u + v * v + t * t; if (r < p) { q = p; p = r; } else if (r < q) q = r; }
      d[o] = 255 * Math.min(1, Math.pow(Math.min(1, (Math.sqrt(q) - Math.sqrt(p)) * 1.7), .55));
      const U = x / 8, G = y / 8, H = z / 8, i = U | 0, j = G | 0, k = H | 0, f = sm(U - i), g = sm(G - j), h = sm(H - k), e = (i, j, k) => V[(k % 8 * 8 + j % 8) * 8 + i % 8], l = (a, b, t) => a + (b - a) * t; d[o + 1] = 255 * l(l(l(e(i, j, k), e(i + 1, j, k), f), l(e(i, j + 1, k), e(i + 1, j + 1, k), f), g), l(l(e(i, j, k + 1), e(i + 1, j, k + 1), f), l(e(i, j + 1, k + 1), e(i + 1, j + 1, k + 1), f), g), h); }
    fibT = new T3.Data3DTexture(d, n, n, n); Object.assign(fibT, { format: T3.RGFormat, wrapS: T3.RepeatWrapping, wrapT: T3.RepeatWrapping, wrapR: T3.RepeatWrapping, minFilter: T3.LinearMipmapLinearFilter, magFilter: T3.LinearFilter, generateMipmaps: true, unpackAlignment: 1, needsUpdate: true }); return fibT; };
  const world = new T3.Group(); scene.add(world);
  const bar = new T3.Group(); { bar.add(cyl(.14, 21, chrome)); for (const s of [-1, 1]) for (const [r, w, x] of [[2.25, .42, 6.9], [2.25, .42, 7.4], [1.6, .3, 7.8]]) { const p = cyl(r, w, disc); p.position.y = s * x; bar.add(p); } bar.rotation.z = Math.PI / 2; world.add(bar); }
  const props = {  roll: cyl(.42, 4.6, pad) }; props.roll.rotation.z = Math.PI / 2; Object.entries(props).forEach(([k, p]) => { p.name = k; world.add(p); }); bar.name = 'bar';
  // мягкие подушки со скруглёнными краями и трубы рам; размеры в мм, создаются по мере надобности
  const rbox = (w, h, d, q) => { const g = new T3.BoxGeometry(w, h, d, 8, 6, 8), p = g.attributes.position, n = g.attributes.normal, c = [w / 2 - q, h / 2 - q, d / 2 - q]; for (let i = 0; i < p.count; i++) { const a = [p.getX(i), p.getY(i), p.getZ(i)], k = a.map((v, j) => clamp(v, -c[j], c[j])), e = sub(a, k), l = len(e); if (l > 1e-6) { const m = mul(e, 1 / l), z = add(k, mul(m, q)); p.setXYZ(i, ...z); n.setXYZ(i, ...m); } } return g; };
  const reg = (k, x) => { x.name = k; props[k] = x; world.add(x); return x; };
  const padOf = (k, w, t, l, m = pad) => { if (props[k]) { props[k].visible = true; return props[k]; } const x = prop(rbox(w / 100, t / 100, l / 100, Math.min(t / 2.2, 26) / 100), m); x.userData.box = [w / 100, t / 100, l / 100]; return reg(k, x); };
  const rollOf = (k, q, l, m = pad) => { if (props[k]) { props[k].visible = true; return props[k]; } return reg(k, cyl(q / 100, l / 100, m)); };
  const basis = (x, p, a, b, c) => { x.visible = true; x.position.set(p[0] / 100, p[1] / 100, p[2] / 100); x.quaternion.setFromRotationMatrix(new T3.Matrix4().makeBasis(V(a), V(b), V(c))); };
  const axis = (x, p, a) => { x.visible = true; x.position.set(p[0] / 100, p[1] / 100, p[2] / 100); x.quaternion.setFromUnitVectors(Y, V(norm(a))); };
  const tube = (k, a, b, q = 15) => { let x = props[k]; if (!x) x = reg(k, cyl(1, 1, frame_)); const d = sub(b, a), l = len(d); x.scale.set(q / 100, l / 100, q / 100); axis(x, mul(add(a, b), .5), d); };
  const floor = new T3.Mesh(new T3.CircleGeometry(14, 64), new T3.ShadowMaterial({ opacity: .34 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.userData.skip = true; scene.add(floor);
  const ring = new T3.Mesh(new T3.RingGeometry(9.9, 10, 96), new T3.MeshBasicMaterial({ color: 0x8fc4bf, transparent: true, opacity: .28, side: T3.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .01; ring.userData.skip = true; scene.add(ring);
  // стрелка усилия всегда поверх модели
  const arrow = new T3.Group(), am = new T3.MeshBasicMaterial({ color: 0xffc83d, depthTest: false, transparent: true, opacity: .95 }), shaft = new T3.Mesh(new T3.CylinderGeometry(.075, .075, 1, 14), am), head = new T3.Mesh(new T3.ConeGeometry(.24, .6, 22), am); arrow.add(shaft, head); [shaft, head].forEach(x => { x.renderOrder = 20; x.userData.skip = true; }); scene.add(arrow);

  const rootX = r => { const q = r.q || qax([1, 0, 0], r.lean * Kin.D); return { q, t: sub([r.x || 0, r.y, r.z], qrot(q, HP)) }; };
  const quad = (a, b, c, p) => { const m = 2 * b - (a + c) / 2; return lerp(lerp(a, m, p), lerp(m, c, p), p); };
  const mix = (k, p) => { if (!Array.isArray(k)) return k; const o = {}; for (const n of new Set(k.flatMap(Object.keys))) { const v = k.map(q => q[n] || 0); o[n] = quad(v[0], v[1], v[2], p); } return o; };
  const place = (o, p, rx = 0, sc) => { o.visible = true; o.position.set(p[0] / 100, p[1] / 100, p[2] / 100); o.rotation.x = rx; if (sc) o.scale.set(...sc); };
  const kit = { T3, V, Y, ONE, HP, cyl, box, steel, frame: frame_, glass, chrome, world, bar, disc, props, ghost, place, quad, mix, rootX, cam, ctl, padOf, rollOf, basis, axis, tube };

  // ---------- одна половина тела: сетки, материалы, решатель
  // У каждого тела свои сетки, каркас и решатель; женское перестраивается из тех же данных (body.js), второй раз ничего не скачивается
  const bodies = { m: { parts: {}, loading: {} }, f: { parts: {}, loading: {} } }, RAW = {}; let { parts, loading } = bodies[S.body];
  const mount = (name, sex = S.body) => { const L = bodies[sex].loading; return L[name] || (L[name] = build(name, sex).catch(e => { delete L[name]; throw e; })); };
  const unpack = name => RAW[name] || (RAW[name] = (async () => {
    if (!(window.MODELS || {})[name]) await script(name + '/model.js');
    const M = MODELS[name], bytes = Uint8Array.from(atob(M.b64), c => c.charCodeAt(0)); M.b64 = null;
    const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const TY = { i2: Int16Array, i1: Int8Array, u1: Uint8Array, u2: Uint16Array, u4: Uint32Array }, view = n => { const [o, c, t] = M.views[n]; return new TY[t](buf, o, c); };
    const pos = n => { const a = view(n), f = new Float32Array(a.length); for (let i = 0; i < a.length; i++) f[i] = a[i] / M.q + M.pos0[i % 3]; return f; };
    const unit = n => { const a = view(n), f = new Float32Array(a.length); for (let i = 0; i < a.length; i++) f[i] = a[i] / 127; return f; };
    const attr = (a, c, nz) => new T3.BufferAttribute(a, c, nz), index = {};
    if (!M.views.mw) return { M, view, pos, unit, idx: n => index[n] || (index[n] = attr(view(n), 1)) };
    const w = view('mw'), SG = M.seg || 6, nv = w.length / SG, w0 = new Uint8Array(nv * 4), w1 = new Uint8Array(nv * 4); for (let i = 0; i < nv; i++) for (let a = 0; a < SG; a++) (a < 3 ? w0 : w1)[i * 4 + (a < 3 ? a : a - 3)] = w[i * SG + a];
    if (name == 'upper') { const p = view('mp'); for (let i = 0; i < nv; i++) if (w0[i * 4]) w0[i * 4 + 3] = 255 * Kin.trunkU([0, 1, 2].map(a => p[i * 3 + a] / M.q + M.pos0[a])); }
    const keep = { mo: attr(unit('mo'), 3), w0: attr(w0, 4, true), w1: attr(w1, 4, true), ma: attr(view('ma'), 4, true), mb: attr(view('mb'), 4), mq: attr(view('mq'), 4) }; // общее для обоих тел
    return { M, view, pos, unit, w, SG, keep, idx: n => index[n] || (index[n] = attr(view(n), 1)) };
  })().catch(e => { delete RAW[name]; throw e; }));
  // Кожа — прозрачный манекен на той половине тела, которая не работает, и на голове. Порядок костей: корпус, плечо, предплечье с кистью, бедро, голень, стопа, пальцы.
  const skinOf = sex => bodies[sex].skin || (bodies[sex].skin = (async () => {
    if (!(window.MODELS || {}).skin) await script('skin/model.js'); const R = await unpack('skin'), P = R.pos('p'), N = R.unit('n'), W = R.view('w'), T = R.view('t'), n = T.length, g = new T3.BufferGeometry(), [p, q] = sex == 'f' ? Kin.Female('skin', R.M).skin(P, N, W, R.view('f'), R.view('i')) : [P, N], bu = new Float32Array(n * 3);
    if (sex == 'f') { const [f] = Kin.Female('skin', R.M, true).skin(P, N, W, R.view('f'), R.view('i')); for (let i = 0; i < n * 3; i++) bu[i] = p[i] - f[i]; }
    const a0 = new Uint8Array(n * 4), a1 = new Uint8Array(n * 4), y0 = new Float32Array(n * 2); for (let i = 0; i < n; i++) { for (let k = 0; k < 7; k++) (k < 3 ? a0 : a1)[i * 4 + (k < 3 ? k : k - 3)] = W[i * 7 + k]; a0[i * 4 + 3] = 255 * Kin.trunkU([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]); y0[i * 2] = P[i * 3 + 1]; y0[i * 2 + 1] = T[i] / 4 * (sex == 'f' ? .6 : 1); }
    for (const [k, a, c, z] of [['position', p, 3], ['normal', q, 3], ['w0', a0, 4, true], ['w1', a1, 4, true], ['yt', y0, 2], ['bu', bu, 3]]) g.setAttribute(k, new T3.BufferAttribute(a, c, z)); g.setIndex(R.idx('i'));
    return { g, p, bu, n: q, y: i => P[i * 3 + 1], t: i => y0[i * 2 + 1], w: i => [...Array.from(W.subarray(i * 7, i * 7 + 7), v => v / 255), a0[i * 4 + 3] / 255], len: n };
  })().catch(e => { bodies[sex].skin = null; throw e; }));
  // корпус гнётся в пояснице: между рёбрами и тазом точка смешивает два соседних позвонка
  const LOIN = 'vec4 sQ,sD;void loin(float u){float x=u*6.;int k=int(min(x,5.));float f=x-float(k);sQ=mix(uSQ[k],uSQ[k+1],f);sD=mix(uSD[k],uSD[k+1],f);}\n', spineU = () => ({ uSQ: { value: Array.from({ length: 7 }, () => new T3.Vector4(0, 0, 0, 1)) }, uSD: { value: Array.from({ length: 7 }, () => new T3.Vector4()) } });
  const skinMat = (u, pre) => { const m = new T3.MeshStandardMaterial({ transparent: true, depthWrite: !!pre, colorWrite: !pre, roughness: .62 }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uPre: { value: pre ? 1 : 0 } });
    s.vertexShader = `attribute vec4 w0,w1;attribute vec2 yt;attribute vec3 bu;uniform vec4 uR[7],uD[7],uSQ[7],uSD[7];uniform float uMass,uUp,uLegs,uBust;varying float vF,vH,vB;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}vec4 gQ,gE;
${LOIN}void prep(){loin(w0.w);gQ=w0.x*sQ+w0.y*uR[1]+w0.z*uR[2]+w1.x*uR[3]+w1.y*uR[4]+w1.z*uR[5]+w1.w*uR[6];gE=w0.x*sD+w0.y*uD[1]+w0.z*uD[2]+w1.x*uD[3]+w1.y*uD[4]+w1.z*uD[5]+w1.w*uD[6];float n=1./length(gQ);gQ*=n;gE*=n;}
` + s.vertexShader.replace('#include <beginnormal_vertex>', 'prep();vec3 objectNormal=qr(gQ,normal);').replace('#include <begin_vertex>', `vec3 sp=position+normal*yt.y*max(uMass,0.)-bu*(1.-uBust);vec3 transformed=qr(gQ,sp)+2.*(gQ.w*gE.xyz-gE.w*gQ.xyz+cross(gQ.xyz,gE.xyz));float arm=smoothstep(.15,.6,w0.y+w0.z);float bk=smoothstep(6.,36.,length(bu));vH=uUp*step(1400.,yt.x);vB=uUp*bk*(1.-vH);
 vF=uUp>.5?max((1.-smoothstep(900.,1010.,yt.x))*(1.-step(.01,w0.y+w0.z))*uLegs,max(bk,smoothstep(1462.,1530.,yt.x))):max(smoothstep(985.,1090.,yt.x),arm);`).replace('#include <project_vertex>', '#include <project_vertex>\nif(vB>0.){vec4 q=projectionMatrix*vec4(mvPosition.xy,mvPosition.z+.22*vB,1.);gl_Position.z=q.z/q.w*gl_Position.w;}');
    s.fragmentShader = 'varying float vF,vH,vB;uniform float uPre;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', 'if(uPre>.5&&vB>.001)discard;if(vF<(uPre>.5?.08+.84*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))):.01))discard;').replace('#include <color_fragment>', 'diffuseColor.rgb=vec3(.93,.60,.46);').replace('#include <output_fragment>', 'float nv=clamp(1.-abs(dot(normalize(vViewPosition),normal)),0.,1.),fr=pow(nv,2.2),ed=pow(nv,5.)*smoothstep(.45,1.,max(vF,vB));diffuseColor.a=min(1.,(mix(.20,.27,vH)-vB*.05+fr*mix(.52,.42,vB)+ed*mix(.25,.1,vB)))*vF;outgoingLight=mix(max(outgoingLight,vec3(.15,.17,.155)),vec3(1.,.90,.80),(fr*.30+ed*.35)*smoothstep(.2,.9,vF));\n#include <output_fragment>');
  }; m.customProgramCacheKey = () => 'skin' + (pre ? 1 : 0); return m; };
  const dualQ = (X, un) => { let p0 = null; X.forEach((x, i) => { let q = x.q; const p = i == 2 || i > 3 ? p0 : X[0].q; if (p && q[0] * p[0] + q[1] * p[1] + q[2] * p[2] + q[3] * p[3] < 0) q = q.map(v => -v); p0 = q; const d = Kin.qm([...x.t, 0], q); un.uR.value[i].fromArray(q); un.uD.value[i].set(d[0] / 2, d[1] / 2, d[2] / 2, d[3] / 2); }); };
  async function build(name, sex) {
    const { M: M0, view, pos, unit, w, SG, keep, idx } = await unpack(name), SK = await skinOf(sex), fem = sex == 'f' ? Kin.Female(name, M0) : null, M = fem ? fem.M : M0, cfg = CFG[name], { INFO, GROUPS, EX } = DATA[name];
    const MU = M.muscles, NM = MU.length, IX = Object.fromEntries(MU.map((m, i) => [m.key, i])), rig = KIN[name].Rig(M), J = M.joints, N = M.strands.length, K = rig.K; rig.thick(view('ma'), view('mb'));
    const group = new T3.Group(), body = new T3.Group(); body.scale.setScalar(.01); body.position.set(0, -HP[1] / 100, -HP[2] / 100); group.add(body); group.visible = false; scene.add(group);
    const arr = v => new Float32Array(NM).fill(v), col = new Float32Array(NM * 3); MU.forEach((m, i) => new T3.Color(INFO[m.key] ? INFO[m.key].c : '#b9a99c').convertSRGBToLinear().toArray(col, i * 3));
    const mkTex = () => { const t = new T3.DataTexture(new Float32Array(K * N * 4), K, N, T3.RGBAFormat, T3.FloatType); t.magFilter = t.minFilter = T3.NearestFilter; return t; };
    const own = () => ({ uT: { value: mkTex() }, uR: { value: [0, 1, 2, 3, 4, 5, 6].map(() => new T3.Vector4(0, 0, 0, 1)) }, uD: { value: [0, 1, 2, 3, 4, 5, 6].map(() => new T3.Vector4()) }, uAct: { value: arr(0) }, uLen: { value: arr(.5) }, uAP: { value: new Float32Array(NM * 3) }, ...spineU() }), UH = [own(), own()];
    const U = { uMass: { value: .3 }, uVis: { value: arr(1) }, uSel: { value: arr(0) }, uCol: { value: col }, uMode: { value: 0 }, uAO: { value: 1 }, uFib: { value: fibTex() }, uBias: { value: Float32Array.from(MU, m => (cfg.bias[m.key] || 0) / 100) }, uHas: { value: Float32Array.from(MU, m => m.strands[1] ? 1 : 0) }, uMu: { value: new Float32Array(NM * 3) } };
  const VS = `attribute vec3 mo;attribute vec4 w0,w1,ma,mb,mq;
uniform sampler2D uT;uniform vec4 uR[7],uD[7]${name == 'upper' ? ',uSQ[7],uSD[7]' : ''};uniform float uMass,uPass;uniform vec3 uMu[${NM}],uAP[${NM}];
varying vec3 vQ;varying float vA,vTn,vO,vM,vP;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec4 gQ,gE;int gI;
${name == 'upper' ? LOIN : 'vec4 sQ,sD;void loin(float u){sQ=uR[0];sD=uD[0];}'}
void prep(){gI=int(mb.w+.5);loin(w0.w);gQ=w0.x*sQ+w0.y*uR[1]+w0.z*uR[2]+w1.x*uR[3]+w1.y*uR[4]+w1.z*uR[5]+w1.w*uR[6];gE=w0.x*sD+w0.y*uD[1]+w0.z*uD[2]+w1.x*uD[3]+w1.y*uD[4]+w1.z*uD[5]+w1.w*uD[6];float n=1./length(gQ);gQ*=n;gE*=n;}
vec3 flesh(vec3 p){vec4 o=vec4(0.,0.,0.,1.);float t=ma.z;
 if(uMu[gI].y>.5){float x=t*${(K - 1).toFixed(1)};int k=min(int(x),${K - 2});float f=x-float(k);int a=int(mb.x+.5),b=int(mb.y+.5);
  o=mix(mix(texelFetch(uT,ivec2(k,a),0),texelFetch(uT,ivec2(k+1,a),0),f),mix(texelFetch(uT,ivec2(k,b),0),texelFetch(uT,ivec2(k+1,b),0),f),mb.z/255.);}
 float act=uAP[gI].x,belly=smoothstep(0.,.32,t)*smoothstep(1.,.62,t);
 float bulge=clamp(1./sqrt(max(o.a,.4))-1.,-.22,.42)*.8+act*.13*belly;
 float gm=uMass+uAP[gI].z;p+=mo*(ma.x*63.75*gm+ma.y*63.75*bulge*(1.+gm));vP=uAP[gI].y; // uAP: усилие, наполнение (цвет), прибавка объёма
 vQ=mq.xyz*.0625;vO=mq.w*.001;vA=act;vTn=ma.w;vM=float(gI);
 vec3 r=qr(gQ,p)+2.*(gQ.w*gE.xyz-gE.w*gQ.xyz+cross(gQ.xyz,gE.xyz))+o.xyz;${name == 'lower' ? '\n {float h=abs(uR[1].x);vec2 d=(r.yz-mix(vec2(925.,108.),vec2(958.,84.),smoothstep(.55,.75,h)))/34.;r.x-=17.*smoothstep(.3,.6,h)*exp(-dot(d,d))*smoothstep(-85.,-130.,r.x);} // провал сбоку в сгибе таза' : ''}
 return r;}
`;
  const KILL = `{vec4 q=projectionMatrix*vec4(mvPosition.xy,mvPosition.z+uMu[gI].z,1.);gl_Position.z=q.z/q.w*gl_Position.w;}if(abs(uMu[gI].x-(uPass>.5?.5:1.))>.1)gl_Position=vec4(2.,2.,2.,1.);`;
    const patch = (m, pass, frag, h) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, U, UH[h], { uPass: { value: pass } }); s.vertexShader = VS + s.vertexShader.replace('#include <beginnormal_vertex>', 'prep();vec3 objectNormal=qr(gQ,normal);').replace('#include <begin_vertex>', (m.isMeshDepthMaterial || m.isMeshBasicMaterial ? 'prep();' : '') + 'vec3 transformed=flesh(position);').replace('#include <project_vertex>', '#include <project_vertex>\n' + (m.isMeshDepthMaterial ? KILL.replace('uMu[gI].z', cfg.core == 'solid' ? `(gI==${IX.core}||gI==${IX.erec}||gI==${IX.oblI}?-.3:gI==${IX.oblE}?-.18:0.)` : '0.') : KILL)); if (frag) s.fragmentShader = frag(s.fragmentShader); }; m.customProgramCacheKey = () => name + m.type + pass; return m; };
  // vQ — место волокна в поперечном сечении мышцы: оно одно на всю длину волокна, поэтому рисунок идёт вдоль мышцы. uFib: r — пучки с тёмными бороздами, g — мягкий шум
  const FIB = `varying vec3 vQ;varying float vA,vTn,vO,vM,vP;uniform highp sampler3D uFib;uniform float uMode,uAO,uLen[${NM}],uSel[${NM}],uMass;uniform vec3 uCol[${NM}];
vec2 fib(){float a=texture(uFib,vQ*.0135).r,b=texture(uFib,vQ*.047+.37).r;return vec2(a*.62+b*.38,a);}
`;
  const muscleMat = h => patch(new T3.MeshStandardMaterial({ roughness: .5, side: T3.DoubleSide }), 0, f => FIB + f.replace('#include <color_fragment>', `
 int id=int(vM+.5);${IX.lat === undefined ? '' : `if(id==${IX.lat}&&!gl_FrontFacing)discard;`}vec2 f2=fib();float fb=f2.x,big=texture(uFib,vQ*.006+.11).g;vec3 rest=vec3(.40,.222,.178),c;float glow=0.;
 if(uMode<.5){float a=smoothstep(.04,1.,vA);c=mix(mix(rest,vec3(.47,.075,.062),vP),vec3(.70,.20,.135),smoothstep(0.,.36,a));c=mix(c,vec3(.74,.035,.018),smoothstep(.28,.82,a));glow=a*a*.09+vP*.028;}
 else if(uMode<1.5){float l=uLen[id];if(l<0.)c=rest*.8;else c=l<.5?mix(vec3(.80,.05,.025),rest,smoothstep(.04,.5,l)):mix(rest,vec3(.03,.22,.80),smoothstep(.5,.96,l));}
 else c=uCol[id];
 float tn=smoothstep(.35,.85,vTn),ao=mix(1.,vO,uAO);c=mix(c,mix(vec3(.80,.72,.60),c,.16),tn*.9);
 c*=mix(mix(.66-.14*vP,1.14+.05*vP,fb),mix(.9,1.05,fb),tn)*mix(.9,1.1,big);c*=mix(vec3(.24,.14,.14),vec3(1.),smoothstep(.05,.95,ao));c=mix(c,c*.32,step(.5,-uSel[id]));glow*=step(-.5,uSel[id])*(.35+.65*ao);
 diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(.60,.44,fb)+.1*tn-.09*vP*(1.-tn);').replace('#include <normal_fragment_maps>', `
 {vec3 sp=-vViewPosition,dx=dFdx(sp),dy=dFdy(sp);float h=mix(f2.y,fb,.25)*(1.-tn*.75)*(.008+.010*uMass+.005*vP);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 g=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2)*smoothstep(.04,.45,abs(dot(normalize(vViewPosition),normal)));normal=normalize(abs(dt)*normal-g);vec3 vd=normalize(vViewPosition);float fc=dot(normal,vd);if(fc<.25){vec3 gn=normalize(cross(dx,dy));gn*=sign(dot(gn,vd));normal=normalize(mix(normal,gn,smoothstep(.25,-.05,fc))+vd*.1);}}`)
    .replace('#include <emissivemap_fragment>', 'float rm=pow(clamp(1.-abs(dot(normalize(vViewPosition),normal)),0.,1.),3.);totalEmissiveRadiance+=vec3(1.,.13,.04)*glow+(c*.55+vec3(.03,.05,.05))*rm*ao+vec3(.10,.09,.07)*max(uSel[id],0.);').replace('#include <aomap_fragment>', 'reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(min(.16,dot(reflectedLight.directDiffuse,vec3(.5)))))*ao;reflectedLight.indirectDiffuse*=ao;'), h);
  const ghostMat = h => patch(new T3.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .8 }), 1, f => FIB + f.replace('#include <color_fragment>', 'diffuseColor.rgb=vec3(.55,.72,.70);').replace('#include <output_fragment>', 'float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.2);diffuseColor.a=.05+fr*.42;\n#include <output_fragment>'), h);
  const depthMat = h => patch(new T3.MeshDepthMaterial({ depthPacking: T3.RGBADepthPacking, side: T3.DoubleSide }), 0, null, h);
  const idMat = h => patch(new T3.MeshBasicMaterial({ side: T3.DoubleSide }), 0, f => 'varying float vM;\n' + f.replace('#include <output_fragment>', 'gl_FragColor=vec4((vM+1.)/255.,0.,0.,1.);'), h);

    const mg = new T3.BufferGeometry(), skin = (g, [p, n]) => { g.setAttribute('position', new T3.BufferAttribute(p, 3)); g.setAttribute('normal', new T3.BufferAttribute(n, 3)); return g; };
    skin(mg, fem ? fem.flesh(pos('mp'), unit('mn'), w, SG, name == 'lower' && view('mb')) : [pos('mp'), unit('mn')]); const mpos = mg.attributes.position.array; for (const k in keep) mg.setAttribute(k, keep[k]); mg.setIndex(idx('mi'));
    const bgs = {}, bg = n => { if (bgs[n]) return bgs[n]; const P = pos('b' + n + 'p'), Q = unit('b' + n + 'n'), g = skin(new T3.BufferGeometry(), fem ? fem.bone(n, P, Q) : [P, Q]); g.setIndex(idx('b' + n + 'i')); return bgs[n] = g; };
    // голова в режиме «Верх» — полупрозрачный череп под кожей; в слое «Скелет» он снова обычный
    const skull = [], loins = [], bone = (n, m, p, hi = 0) => { // hi — чья поясница двигает кость: 0 правая половина, 1 левая
      if (name != 'upper' || n[0] != 'T' || n.endsWith('k')) return mesh(bg(n), m, p);
      const P = pos('b' + n + 'p'), I = view('b' + n + 'i'), nv = P.length / 3, q = Int32Array.from({ length: nv }, (_, i) => i), f = i => { while (q[i] != i) i = q[i] = q[q[i]]; return i; }, same = new Map(), top = new Float32Array(nv).fill(-1e9), front = top.slice(), sum = new Float32Array(nv), cnt = new Float32Array(nv);
      for (let i = 0; i < nv; i++) { const k = P[i * 3] + ',' + P[i * 3 + 1] + ',' + P[i * 3 + 2]; if (same.has(k)) q[f(i)] = f(same.get(k)); else same.set(k, i); }
      for (let t = 0; t < I.length; t += 3) { q[f(I[t])] = f(I[t + 1]); q[f(I[t + 1])] = f(I[t + 2]); }
      for (let i = 0; i < nv; i++) { const c = f(i); top[c] = Math.max(top[c], P[i * 3 + 1]); front[c] = Math.max(front[c], P[i * 3 + 2]); sum[c] += P[i * 3 + 1]; cnt[c]++; }
      const segOf = c => { const y = sum[c] / cnt[c]; if (top[c] > 1556 || top[c] > 1500 && front[c] > 90) return 7; if (n == 'T') return y < 1020 ? 6 : 0; return y > 1120 ? 0 : y > 1088 ? 1 : y > 1056 ? 2 : y > 1024 ? 3 : y > 992.5 ? 4 : y > 950 ? 5 : 6; };
      const L = Array.from({ length: 8 }, () => []); for (let t = 0; t < I.length; t += 3) L[segOf(f(I[t]))].push(I[t], I[t + 1], I[t + 2]);
      const G = L.map(l => { const g = new T3.BufferGeometry(), o = bg(n); g.setAttribute('position', o.attributes.position); g.setAttribute('normal', o.attributes.normal); g.setIndex(l); return g; });
      G.slice(0, 7).forEach((a, k) => { if (!L[k].length) return; const x = mesh(a, m, p); if (k) { x.matrixAutoUpdate = false; loins.push({ x, k, hi }); } }); const b = G[7], full = mesh(b, m, p), v = ghost(b, p), sh = new T3.Mesh(b, shade); sh.castShadow = true; sh.frustumCulled = false; sh.userData.skip = true; p.add(sh); skull.push({ full, v, sh });
    };
    bone(cfg.bones.mid, boneMat, body); const ghosts = [];
    const halves = [1, -1].map((sx, hi) => {
      const g = new T3.Group(); g.scale.x = sx; body.add(g); const h = { g, b: [] }; cfg.bones.fixed.forEach(n => bone(n, n.endsWith('k') ? cartMat : boneMat, g, hi));
      cfg.bones.move.forEach((n, i) => { if (n) { h.b[i] = mesh(bg(n), boneMat, g); h.b[i].matrixAutoUpdate = false; } });
      const m = mesh(mg, muscleMat(hi), g, idMat(hi)); m.customDepthMaterial = depthMat(hi); const gh = mesh(mg, ghostMat(hi), g); gh.castShadow = false; gh.renderOrder = 5; gh.visible = false; gh.userData.skip = true; ghosts.push(gh); return h;
    });
    // точки подписей на поверхности мышц
    if (IX.absU !== undefined) { const o = keep.mo.array; for (const k of ['absU', 'absL']) { const m = MU[IX[k]]; for (let v = m.v0; v < m.v0 + m.n; v++) if (mpos[v * 3] > -2.5) o[v * 3] = 0; } } // половины белой линии не расходятся от роста массы
    const anchors = {}; { const mb = view('mb'), ma = view('ma'), mo = view('mo'); MU.forEach((m, i) => { if (!INFO[m.key]) return; const c = []; for (let v = m.v0; v < m.v0 + m.n; v++) c.push([ma[v * 4 + 1] * (1 - Math.abs(ma[v * 4 + 2] / 255 - .45)) * (ma[v * 4 + 3] < 90 ? 1 : .1), v]); c.sort((a, b) => b[0] - a[0]); anchors[m.key] = []; for (const [, v] of c.slice(0, Math.max(60, m.n >> 1))) { const p = [mpos[v * 3], mpos[v * 3 + 1], mpos[v * 3 + 2]]; if (anchors[m.key].every(q => len(sub(q.p, p)) > 26)) anchors[m.key].push({ i, p, o: [mo[v * 3] / 127, mo[v * 3 + 1] / 127, mo[v * 3 + 2] / 127], w: [...w.slice(v * SG, v * SG + SG), ...(SG == 7 ? [keep.w0.array[v * 4 + 3]] : [])].map(x => x / 255), T: ma[v * 4] / 4, j: mb[v * 4], k: Math.round(ma[v * 4 + 2] / 255 * (K - 1)) }); if (anchors[m.key].length > 9) break; } }); }
    const z = () => new Float64Array(NM), A = { name, sex, cfg, M, put: fem ? fem.put : (i, p) => p, INFO, GROUPS, EX, MU, NM, IX, N, K, NS, rig, J, U, UH, group, body, halves, ghosts, skull, loins, anchors, bg, act: z(), act2: z(), grow: [z(), z()], want: z(), want2: z(), lenPct: z().fill(-1), XX: [], lab: {}, past: [], E: null };
    A.mg = mg; Object.assign(A, cfg.make(A, kit));
    A.skins = halves.map(h => { const u = { uR: { value: Array.from({ length: 7 }, () => new T3.Vector4(0, 0, 0, 1)) }, uD: { value: Array.from({ length: 7 }, () => new T3.Vector4()) }, ...spineU(), uMass: U.uMass, uUp: { value: name == 'upper' ? 1 : 0 }, uLegs: { value: name == 'upper' ? 0 : 1 }, uBust: { value: 1 } }, m = [1, 0].map(pre => { const x = new T3.Mesh(SK.g, skinMat(u, pre)); x.frustumCulled = false; x.renderOrder = pre ? 7 : 8; x.userData.skip = true; x.name = 'кожа'; h.g.add(x); return x; }); return { u, m }; });
    { const s = A.skinPts = { p: [], n: [], t: [], w: [], b: [] }, seen = new Set(); for (let i = 0; i < SK.len; i++) { const y = SK.y(i), w = SK.w(i); if (name == 'lower' ? y < 1040 || w[0] < .6 : y > 960 || w[1] + w[2] > 0 || w[4] + w[5] + w[6] > .1) continue; const k = [0, 1, 2].map(a => Math.floor(SK.p[i * 3 + a] / 15)).join(); if (seen.has(k)) continue; seen.add(k); for (let a = 0; a < 3; a++) { s.p.push(SK.p[i * 3 + a]); s.b.push(SK.bu[i * 3 + a]); s.n.push(SK.n[i * 3 + a]); } s.t.push(SK.t(i)); s.w.push(name == 'lower' ? [1] : w); } }
    if (name == 'upper') A.skinFit = (st, h, S) => { const low = bodies[sex].parts.lower; if (!low) return null; const P = A.legs(st, low), x = low.rig.solve(h && P.two || P).map(v => rig.joinP(S, v)), I = x[0]; return [I, I, I, x[1], x[3], x[4], x[5]]; };
    A.bust = st => A.E && A.E.eq == 'curlP' && S.mode == 'ex' ? .4 : 1 - .45 * Kin.sst(-st.root.lean, 15, 80); // лёжа грудь уплощается
    A.fit = Fit(A, S, kit, keyShape); A.mk = A.path; A.path = null; return bodies[sex].parts[name] = A;
  }
  let A = await mount(S.part), X, cur;

  // ---------- поза -> сцена
  const L0 = {}; // запас массивов длин
  function shapeOf(A, x, tex) { const L = L0[A.name] || (L0[A.name] = new Float64Array(A.N)); A.rig.offsets(x, tex, L); const m = A.rig.byMuscle(L); return A.MU.map((_, i) => A.M.rom[i] ? clamp((m[i] - A.M.rom[i][0]) / (A.M.rom[i][1] - A.M.rom[i][0]), 0, 1) : -1); }
  function keyShape(A, i, h) { const s = A.path[i]; s.tx = s.tx || []; if (!s.tx[h]) { const t = new Float32Array(A.K * A.N * 4); s.tx[h] = { t, l: shapeOf(A, A.rig.solve(s.P[h]), t) }; } return s.tx[h]; }
  const REST = Array.from({ length: 7 }, () => ({ q: [0, 0, 0, 1], t: [0, 0, 0], d: [0, 0, 0, 0] }));
  function applyPose(st, u) { // u — место на пути упражнения: форма мышц там посчитана заранее
    cur = st; const rq = rootX(st.root).q;
    for (let h = 0; h < 2; h++) {
      const same = h && st.P[1] === st.P[0], un = A.UH[h], tex = un.uT.value.image.data;
      if (same) { A.XX[1] = A.XX[0]; tex.set(A.UH[0].uT.value.image.data); un.uLen.value.set(A.UH[0].uLen.value); }
      else {
        A.XX[h] = A.rig.solve(st.P[h]); let l;
        if (u === undefined) l = shapeOf(A, A.XX[h], tex); else { const i = Math.min(NS - 1, Math.floor(u * NS)), f = u * NS - i, a = keyShape(A, i, h), b = f > .001 ? keyShape(A, i + 1, h) : a; for (let k = 0; k < tex.length; k++) tex[k] = a.t[k] + (b.t[k] - a.t[k]) * f; l = a.l.map((v, k) => lerp(v, b.l[k], f)); }
        un.uLen.value.set(l); if (!h) A.lenPct.set(l);
      }
      un.uT.value.needsUpdate = true; const x = A.XX[h];
      for (let i = 0; i < x.length; i++) { un.uR.value[i].fromArray(x[i].q); un.uD.value[i].fromArray(x[i].d); const m = A.halves[h].b[i]; if (m) { m.matrix.compose(V(x[i].t), Qt(x[i].q), ONE); m.matrixWorldNeedsUpdate = true; } }
      if (A.loins.length) { const S6 = x.S || REST; for (const u of [un, A.skins[h].u]) for (let k = 0; k < 7; k++) { u.uSQ.value[k].fromArray(S6[k].q); u.uSD.value[k].fromArray(S6[k].d); } for (const l of A.loins) if (l.hi == h) { l.x.matrix.compose(V(S6[l.k].t), Qt(S6[l.k].q), ONE); l.x.matrixWorldNeedsUpdate = true; } }
    }
    X = A.XX[0]; A.group.quaternion.set(...rq); A.group.position.set((st.root.x || 0) / 100, st.root.y / 100, st.root.z / 100);
    const fx = S.mode == 'free' ? effort(st) : null; bar.visible = false; for (const k in props) { props[k].visible = false; }
    // рука вверху: лопатка разворачивается, и подостная с круглыми выходят из-под широчайшей — слои широчайшей и трапеции поднимаются
    if (A.name == 'upper') { const up = Math.max(...st.P.map(p => p.el || 0)), k = clamp((up - 85) / 55, 0, 1), b = A.cfg.bias; for (const m of ['lat', 'trapU', 'trapM', 'trapL']) A.U.uBias.value[A.IX[m]] = (b[m] + 11 * k * k * (3 - 2 * k)) / 100; }
    A.fit.begin(st, A.XX, [0, 1].map(h => A.UH[h].uT.value.image.data), u); A.gear(st, X, fx); legs(st); A.skins.forEach(s => s.u.uBust.value = A.bust(st)); if (A.skinSeg) A.skins.forEach((s, h) => dualQ(A.skinSeg(h), s.u));
    arrow.visible = !!fx && S.F.kg + (fx.stance ? 1 : 0) > 0;
    if (arrow.visible) { const L = A.cfg.arm / 100, d = qrot(rq, fx.dirT), p = app(rootX(st.root), fx.pt).map(v => v / 100), a = fx.sign > 0 ? add(p, mul(d, .55)) : add(p, mul(d, -L - .05)); arrow.position.set(...a); arrow.quaternion.setFromUnitVectors(Y, V(d)); shaft.scale.y = L - .5; shaft.position.y = (L - .5) / 2; head.position.y = L - .25; A.tip = (fx.sign > 0 ? add(p, mul(d, .95 + L)) : add(p, mul(d, -L - .75))).map(v => v * 100); A.fx = fx; }
  }
  // полупрозрачные ноги в режиме «Верх тела»
  function legs(st) {
    if (!A.legs || !parts.lower) return; const low = parts.lower, ghostLegs = A.ghostLegs || (A.ghostLegs = []);
    if (!ghostLegs.length) A.halves.forEach(h => ghostLegs.push([1, 2, 3, 4, 5].map(i => { const g = ghost(low.bg(low.cfg.bones.move[i]), h.g); g.matrixAutoUpdate = false; return g; })));
    const P = A.legs(st, low); if (P === ghostLegs.P && !A.XX[0].S && !ghostLegs.S) return; ghostLegs.P = P; ghostLegs.S = A.XX[0].S; ghostLegs.forEach((b, h) => { const x = low.rig.solve(h && P.two || P).map(v => A.rig.joinP(A.XX[h].S, v)); b.forEach((m, i) => { m.matrix.compose(V(x[i + 1].t), Qt(x[i + 1].q), ONE); m.matrixWorldNeedsUpdate = true; }); const s = A.skins[h]; s.u.uLegs.value = 1; dualQ([x[0], x[0], x[0], x[1], x[3], x[4], x[5]], s.u); });
  }

  // ---------- направление усилия
  const toT = (v, lean) => qrot(qax([1, 0, 0], -lean * Kin.D), v), limbQ = (st, x) => Kin.qm(rootX(st.root).q, x[A.limbSeg(S.F.at)].q);
  function effort(st) { // dirT — куда давит рука или нога, в системе корпуса
    const F = S.F, x = X, ln = st.root.lean, fx = A.effort(F, x, v => toT(v, ln)); let w = fx.world;
    if (F.load == 'auto') fx.dirT = norm(F.dt); else if (F.load == 'own') { if (F.fol && F.dl) F.dir = norm(qrot(limbQ(st, x), F.dl)); w = F.dir; }
    if (w) fx.dirT = toT(norm(w), ln); else if (!fx.dirT) fx.dirT = [0, 1, 0]; return fx;
  }
  function setOwn(dir) { const F = S.F, k = F.load; if (k != 'own') { F.src = k; if (k != 'auto') F.at = A.held('kW'); } F.load = 'own'; F.dir = norm(dir); F.dl = qrot(qinv(limbQ(cur, X)), F.dir); }
  // «Туда, куда двигаю»: за точкой, которую тащат, тянется невидимая верёвка, усилие смотрит вдоль неё. Локоть и кисть поэтому не путаются.
  let tail = null; const ROPE = 28;
  function hook(k) { const F = S.F; if (F.load != 'auto') return; const at = A.held(k); if (tail && F.at == at) return; F.at = at; tail = sub(A.pin[at](A.rig.solve(A.freeState(F).P[0])), mul(norm(F.dt), ROPE)); calc = dirty = true; }
  function follow() {
    const F = S.F; if (F.load != 'auto') return; const p = A.pin[F.at](A.rig.solve(A.freeState(F).P[0])); if (!tail) tail = sub(p, mul(norm(F.dt), ROPE));
    const d = sub(p, tail), l = len(d); if (l > ROPE * .4) F.dt = mul(d, 1 / l); if (l > ROPE) tail = sub(p, mul(F.dt, ROPE));
  }

  // ---------- упражнения
  let prof;
  const poseAt = p => { const u = clamp(p, 0, 1) * NS, i = Math.min(NS - 1, Math.floor(u)), f = u - i, a = A.path[i], b = A.path[i + 1], mixQ = (x, y) => { const s = x[0] * y[0] + x[1] * y[1] + x[2] * y[2] + x[3] * y[3] < 0 ? -1 : 1, q = x.map((v, i) => lerp(v, y[i] * s, f)), n = Math.hypot(...q); return q.map(v => v / n); }, L = (x, y) => { const o = {}; for (const k in x) o[k] = k == 'q' ? mixQ(x[k], y[k]) : lerp(x[k], y[k], f); return o; }, P0 = L(a.P[0], b.P[0]); return { root: L(a.root, b.root), kind: a.kind, ...(a.pel ? { pel: L(a.pel, b.pel), lg: a.lg.map((q, i) => L(q, b.lg[i])), two: a.two, how: a.how } : null), P: [P0, a.P[1] === a.P[0] ? P0 : L(a.P[1], b.P[1])] }; };
  const lv = (a, p) => p < .5 ? lerp(a[0], a[1], p * 2) : lerp(a[1], a[2], p * 2 - 1);
  const actAt = (e, i, p) => { const k = A.MU[i].key, a = A.INFO[k] && e.a[k]; return a ? lv(a, p) : A.INFO[k] ? .03 : 0; };
  const actAt2 = (e, i, p) => { const o2 = e.o2 && e.o2[A.MU[i].key]; if (o2) return lv(o2, p); if (e.k2) return A.INFO[A.MU[i].key] ? .03 : 0; if (!e.foot2 && !e.fk2 && !e.rest2) return actAt(e, i, p); if (typeof e.o == 'number') return actAt(e, i, p) * e.o; const k = A.MU[i].key, a = e.o && e.o[k]; return k == 'erec' ? actAt(e, i, p) : a ? lv(a, p) : A.INFO[k] ? .05 : 0; };
  const mark = () => { try { history.replaceState(null, '', '#' + (S.body == 'f' ? 'w-' : '') + S.part + (S.mode == 'ex' ? '-' + S.ex[S.part] : '')); } catch { } };
  function setEx(id) {
    const E = A.E = A.EX.find(e => e.id == id) || A.EX[0]; S.ex[S.part] = E.id; if (A.pathOf != E.id) { A.path = A.mk(E); A.pathOf = E.id; }
    profile(); mark(); S.hide = E.hide || []; paint(); setView(E.view); if (near) look(near); buildList(); drawEx(); dirty = true;
  }
  const profile = () => { prof = []; for (let i = 0; i <= 12; i++) prof.push(A.rig.byMuscle(A.rig.lengths(A.rig.solve(A.path[i * 2].P[0])))); };
  const slope = (i, p) => { const k = clamp(Math.floor(p * 12), 0, 11); return prof[0][i] ? (prof[k + 1][i] - prof[k][i]) * 12 / prof[0][i] : 0; };

  // ---------- камера
  const VW = { front: ['Спереди', 0, 4], front34: ['¾ спереди', -40, 8], side: ['Сбоку', -90, 4], back34: ['¾ сзади', -140, 10], back: ['Сзади', 180, 6], top: ['', -24, 44] };
  let fly = null, vw, fd = 24; const HI = Math.tan(15 * Kin.D) * 2;
  const stNow = () => S.mode == 'ex' && A.path ? poseAt(S.p) : A.freeState(S.F);
  function aim(az = 0) { // вписывает нужную часть тела между верхом сцены и нижней панелью
    const H = R.domElement.clientHeight || 700, top = small.matches ? 14 : S.full ? 112 : 14, use = Math.max(.4, (H - $('dock').offsetHeight - (small.matches ? 52 : 22) - top) / H), sh = d => ((1 - use) / 2 - top / H) * HI * d;
    if (!S.full && A.aim) { const c = app(rootX(stNow().root), A.aim(stNow())).map(v => v / 100); fd = clamp(A.dist() / Math.min(1, cam.aspect * 1.02), 15, small.matches ? 43 : 36) * (S.mode == 'ex' && A.E.z || 1); return new T3.Vector3(0, c[1] - (small.matches ? sh(fd) : .3), c[2]); }
    let b; if (S.full) { const pts = [], add1 = st => { const r = rootX(st.root), low = parts.lower; for (const p of [[0, 1730, 50], [-170, 1390, 27], [170, 1390, 27], [-140, 900, 0], [140, 900, 0]]) pts.push(app(r, p)); if (A.name == 'upper') for (const m of [1, -1]) { const p = A.rig.app(A.rig.solve(st.P[0])[6], A.J.GR); pts.push(app(r, [p[0] * m, p[1], p[2]])); if (A.name == 'upper' && low) { const x = low.rig.solve(A.legs(st, low)); for (const [k, j] of [[4, 'BA'], [4, 'HE'], [1, 'KN']]) { const p = low.rig.app(x[k], low.J[j]); pts.push(app(r, p), app(r, [-p[0], p[1], p[2]])); } } } else st.P.forEach((P, i) => { const x = A.rig.solve(P); for (const [k, j] of [[4, 'BA'], [4, 'HE'], [1, 'KN']]) { const p = A.rig.app(x[k], A.J[j]); pts.push(app(r, [i ? -p[0] : p[0], p[1], p[2]])); } }); };
      if (S.mode == 'ex') [0, .5, 1].forEach(p => add1(poseAt(p))); else add1(stNow()); const g = (i, f) => Math.min(...pts.map(p => p[i] * f)) * f, z0 = g(2, 1), z1 = g(2, -1); const eq = S.mode == 'ex' && A.E.eq || '', wide = /^(bar|back|front|hands|hip)$/.test(eq) ? small.matches ? 380 : 800 : 0; if (wide) for (const s of [-1, 1]) pts.push([s * wide, pts.at(-1)[1], pts.at(-1)[2]]);
      const zc = (z0 + z1) / 2, hw = Math.max(...pts.map(p => Math.abs(p[0] * Math.cos(az) - (p[2] - zc) * Math.sin(az)))); b = [Math.min(0, g(1, 1)), g(1, -1) + 60, hw + 150, zc]; } else b = A.box();
    fd = clamp(Math.max((b[1] - b[0]) / 100 / HI / use, b[2] / 50 / HI / cam.aspect) + (b[2] > 400 ? 2 : 1), 12, small.matches ? 72 : 58); return new T3.Vector3(0, (b[0] + b[1]) / 200 - sh(fd), b[3] / 100);
  }
  function setView(k, now) {
    vw = k; mine = false; spot = null; const [, az, up] = VW[k], a = az * Kin.D, ln = stNow().root.lean, e = A.camUp(k, ln, up) * Kin.D, t = aim(a);
    const p = new T3.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(fd).add(t);
    if (now || calm) { fly = null; cam.position.copy(p); ctl.target.copy(t); ctl.update(); } else fly = { p, t, s: performance.now(), p0: cam.position.clone(), t0: ctl.target.clone() };
    press('views', k); dirty = true;
  }
  const eyeC = new T3.PerspectiveCamera();
  let cover = 0; // сколько пикселей сцены снизу закрывает выдвинутый лист (телефон)
  function keepIn() { // после движения отодвигает камеру, чтобы рука или нога со стрелкой не ушли за край сцены; ракурс не меняется
    if (S.mode != 'free' || !X || fly || mine || held) return; const W = el.clientWidth, H = el.clientHeight, rx = rootX(cur.root), pts = [app(rx, A.pts.kE(X)), app(rx, A.pts.kW(X))]; if (arrow.visible) pts.push(A.tip);
    const L = 34, Rr = W - (small.matches ? 34 : 88), Tp = small.matches ? 34 : 132, B = H - Math.max(cover, $('dock').offsetHeight + (small.matches ? 48 : 0)) - 44, body = ctl.target.clone(), dir = cam.position.clone().sub(ctl.target), rt = V([1, 0, 0]).applyQuaternion(cam.quaternion), up = V([0, 1, 0]).applyQuaternion(cam.quaternion), q = new T3.Vector3();
    eyeC.copy(cam); let t = body.clone();
    for (let i = 0; i < 24; i++) {
      const k = 1 + i * .05, D = dir.length() * k, u = D * HI / H; t.copy(body);
      for (let j = 0; j < 3; j++) {
        eyeC.position.copy(t).addScaledVector(dir, k); eyeC.updateMatrixWorld(); const S2 = pts.map(p => { q.set(p[0] / 100, p[1] / 100, p[2] / 100).project(eyeC); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H]; }), x = S2.map(p => p[0]), y = S2.map(p => p[1]);
        const ox = Math.max(0, Math.max(...x) - Rr) - Math.max(0, L - Math.min(...x)), oy = Math.max(0, Math.max(...y) - B) - Math.max(0, Tp - Math.min(...y));
        if (Math.abs(ox) + Math.abs(oy) < 1) { if (i || j) fly = { p: eyeC.position.clone(), t: t.clone(), s: performance.now(), p0: cam.position.clone(), t0: ctl.target.clone() }; dirty = true; return; }
        t.addScaledVector(rt, ox * u).addScaledVector(up, -oy * u); if (t.distanceTo(body) > D * HI * .22) break;
      }
    }
  }
  // Свободная камера: правая кнопка или два пальца двигают, колесо приближает к курсору, двойное касание — к точке на теле.
  // mine — человек сам выбрал место: камера больше не подстраивается; spot — за какой точкой тела она едет в упражнении.
  let mine = false, spot = null, near = null; const lo = new T3.Vector3(-9, -.3, -13), hi = new T3.Vector3(9, 23, 13), tv = new T3.Vector3(), was = { d: 0, t: new T3.Vector3() };
  const shift = v => { cam.position.add(v); ctl.target.add(v); dirty = true; };
  const own = () => { mine = true; fly = null; press('views', ''); };
  const spotAt = () => { const x = A.XX[spot.h] || X, p = app(x[spot.i], spot.p); return V(app(rootX(cur.root), [spot.h ? -p[0] : p[0], p[1], p[2]])).multiplyScalar(.01); };
  function track() { // точка тела уехала — камера едет за ней
    if (!spot) return; const p = spotAt(), d = tv.copy(p).sub(spot.w); spot.w = p; if (S.mode != 'ex' || d.lengthSq() < 1e-8) return;
    if (fly) { for (const k of ['p', 't']) fly[k].add(d); } else shift(d);
  }
  function focus(sp, dist, view) { // подлетает к точке тела; ракурс прежний, если не задан другой
    spot = sp; spot.w = spotAt(); mine = true; const dir = cam.position.clone().sub(ctl.target).normalize(); if (fly) dir.copy(fly.p).sub(fly.t).normalize();
    if (view) { const [, az, up] = VW[view], a = az * Kin.D, e = A.camUp(view, stNow().root.lean, up) * Kin.D; dir.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); press('views', view); }
    const t = spot.w.clone(), p = t.clone().addScaledVector(dir, dist); if (calm) { fly = null; cam.position.copy(p); ctl.target.copy(t); } else fly = { p, t, s: performance.now(), p0: cam.position.clone(), t0: ctl.target.clone() }; dirty = true;
  }
  function look(k) { const [, i, p, view] = A.cfg.near[k]; near = k; press('near', k); focus({ h: 0, i, p: typeof p == 'string' ? A.J[p] : A.put(i, p) }, 8.5 / Math.min(1, cam.aspect), view); }
  function nudge(k, q) { // q — доля шага
    own(); if (k == 'in' || k == 'out') { const v = cam.position.clone().sub(ctl.target), l = v.length(), n = clamp(l * Math.exp((k == 'in' ? -.35 : .35) * q), ctl.minDistance, ctl.maxDistance); cam.position.copy(ctl.target).addScaledVector(v, n / l); dirty = true; return; }
    const m = cam.matrixWorld.elements, x = k == 'left' ? -1 : k == 'right' ? 1 : 0, y = k == 'up' ? 1 : k == 'down' ? -1 : 0, l = cam.position.distanceTo(ctl.target) * HI * .16 * q; shift(new T3.Vector3(m[0] * x + m[4] * y, m[1] * x + m[5] * y, m[2] * x + m[6] * y).multiplyScalar(l));
  }
  const fence = () => { tv.copy(ctl.target).clamp(lo, hi).sub(ctl.target); if (tv.lengthSq() > 1e-10) shift(tv); }; // тело не теряется за краем
  let press1 = null; $('pad').onpointerdown = e => { const b = e.target.closest('button'); if (!b) return; b.setPointerCapture(e.pointerId); nudge(b.dataset.m, .35); press1 = b.dataset.m; };
  $('pad').onpointerup = $('pad').onpointercancel = $('pad').onlostpointercapture = () => press1 = null; $('pad').onclick = e => { const b = e.target.closest('button'); if (b && !e.detail) nudge(b.dataset.m, 1); }; $('pad').oncontextmenu = e => e.preventDefault();
  ctl.addEventListener('start', () => { fly = null; press('views', ''); was.d = cam.position.distanceTo(ctl.target); was.t.copy(ctl.target); });
  ctl.addEventListener('end', () => { if (Math.abs(cam.position.distanceTo(ctl.target) - was.d) > .02 || was.t.distanceTo(ctl.target) > .02 && !spot) mine = true; });
  R.domElement.addEventListener('wheel', e => { // приближение идёт к точке под курсором
    const d = cam.position.distanceTo(ctl.target), k = 1 - d / (was.d || d); if (Math.abs(k) < 1e-6) return; const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 2 - 1, y = 1 - (e.clientY - b.top) / b.height * 2, m = cam.matrixWorld.elements, h = was.d * HI / 2 * k; mine = true;
    shift(new T3.Vector3(m[0], m[1], m[2]).multiplyScalar(x * h * cam.aspect).addScaledVector(tv.set(m[4], m[5], m[6]), y * h));
  }, { passive: true });
  ctl.addEventListener('change', () => dirty = true);

  // ---------- панель
  const press = (id, v) => { for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.m == v); };
  const seg = (id, o, f) => { $(id).innerHTML = Object.entries(o).map(([k, v]) => `<button data-m="${k}">${v}</button>`).join(''); $(id).onclick = e => { const b = e.target.closest('button'); if (b) f(b.dataset.m); }; };
  seg('part', { upper: CFG.upper.title, lower: CFG.lower.title }, k => setPart(k));
  seg('body', { m: 'Мужское тело', f: 'Женское тело' }, k => setBody(k));
  seg('views', Object.fromEntries(Object.entries(VW).filter(([, v]) => v[0]).map(([k, v]) => [k, v[0]])), k => { near = null; press('near', ''); setView(k); });
  const fullB = () => { $('full').setAttribute('aria-pressed', S.full); $('full').textContent = S.full ? 'Крупнее' : 'Всё тело'; }; $('full').onclick = () => { S.full = !S.full; near = null; press('near', ''); fullB(); setView(vw || 'back34'); }; fullB();
  const buildNear = () => { near = null; seg('near', Object.fromEntries(Object.entries(A.cfg.near).map(([k, v]) => [k, v[0]])), k => { if (near == k) { near = null; press('near', ''); setView(vw || 'back34'); } else look(k); }); };
  seg('color', { work: 'Работа', length: 'Длина', anat: 'Анатомия' }, k => { S.color = k; paint(); });
  seg('layer', { all: 'Все слои', deep: 'Глубокие', bone: 'Скелет' }, k => { S.layer = k; S.hide = []; S.sel = null; card(); paint(); });
  const KEY = { work: ['отдыхает', 'работает', 'linear-gradient(90deg,#b18d7e,#d9695a,#ec2a1c)'], length: ['укорочена', 'растянута', 'linear-gradient(90deg,#ec2a1c,#b18d7e,#3b78e8)'], anat: ['', '', 'none'] };
  function paint() {
    const U = A.U, OUT = A.cfg.outer; press('color', S.color); press('layer', S.sel ? '' : S.layer); U.uMode.value = { work: 0, length: 1, anat: 2 }[S.color]; U.uAO.value = S.layer == 'deep' || S.sel || S.hide.length ? .4 : 1;
    $('k0').textContent = KEY[S.color][0]; $('k1').textContent = KEY[S.color][1]; $('key').querySelector('b').style.background = KEY[S.color][2]; $('key').hidden = S.color == 'anat';
    A.MU.forEach((m, i) => {
      let v = 1; if (S.layer == 'deep' && OUT.includes(m.key)) v = 0; if (S.layer == 'bone') v = 0; if (S.hide.includes(m.key)) v = 0;
      if (S.sel) { const s = m.key == S.sel; if (s) v = 1; else if (v) v = OUT.includes(m.key) && !OUT.includes(S.sel) ? .5 : v; }
      if (m.key == 'core' && A.cfg.core == 'ghost') v = v && !S.sel && S.layer != 'bone' ? .5 : 0; U.uVis.value[i] = v; U.uSel.value[i] = !S.sel ? 0 : m.key == S.sel ? 1 : -1;
    });
    A.skins.forEach(s => s.m.forEach(m => m.visible = S.layer != 'bone')); A.skull.forEach(k => { k.full.visible = S.layer == 'bone'; k.v.visible = k.sh.visible = S.layer != 'bone'; }); A.ghosts.forEach(g => g.visible = [...U.uVis.value].some(v => v == .5)); U.uMass.value = A.sex == 'f' ? S.mass / 100 * .46 - .08 : S.mass / 100 * .62 - .02; dirty = true; idAt = 0;
  }
  function card() {
    const c = $('card'), k = S.sel; c.hidden = !k; if (!k) return; const m = A.INFO[k];
    c.innerHTML = `<h2>${m.n}</h2><p>${m.f}</p><dl><dt>Начало</dt><dd>${m.o}</dd><dt>Крепится к</dt><dd>${m.i}</dd><dt>Длина</dt><dd>${m.s}</dd><dt>Чем качать</dt><dd>${m.b}</dd></dl><div class="act"><button data-a="x">Закрыть</button><button data-a="h">Скрыть эту мышцу</button></div>`;
  }
  $('card').onclick = e => { const a = e.target.dataset.a; if (!a) return; if (a == 'h') S.hide = [...S.hide, S.sel]; S.sel = null; card(); paint(); buildList(); };
  function pick(k) { S.sel = S.sel == k ? null : k; S.hide = S.hide.filter(x => x != k); card(); paint(); buildList(); }
  const rewind = () => { S.p = A.E.low ? 1 : 0; clock = A.E.low ? .5 : 0; $('scrub').value = S.p * 1000; };
  const go = id => { setEx(id); rewind(); if (!calm) S.play = true; icon(); };
  const opt = e => `<option value="${e.id}">${e.n}</option>`;
  function fillEx() { $('exS').innerHTML = `${[...new Set(A.EX.filter(e => !e.pose).map(e => e.g || 'Упражнения'))].map(g => `<optgroup label="${g}">${A.EX.filter(e => !e.pose && (e.g || 'Упражнения') == g).map(opt).join('')}</optgroup>`).join('')}<optgroup label="Позы на сцене">${A.EX.filter(e => e.pose).map(opt).join('')}</optgroup>`; }
  $('exS').onchange = e => go(e.target.value);
  const hop = d => go(A.EX[(A.EX.indexOf(A.E) + d + A.EX.length) % A.EX.length].id); $('prev').onclick = () => hop(-1); $('next').onclick = () => hop(1);
  function drawEx() { $('exS').value = A.E.id; $('tip').textContent = A.E.t; $('tech').hidden = !A.E.tech; $('tech').innerHTML = A.E.tech ? '<h3>Техника</h3><ol>' + A.E.tech.map(t => `<li>${t}</li>`).join('') + '</ol>' : ''; }
  let rows = [], rowAt = 0;
  function buildList() {
    const { MU, INFO, GROUPS, E } = A; let a = MU.map((m, i) => i).filter(i => INFO[MU[i].key]);
    if (S.mode == 'ex') { const pk = i => Math.max(0, ...(E.a[MU[i].key] || [0])); a = a.filter(i => pk(i) >= .2 || MU[i].key == S.sel).sort((x, y) => pk(y) - pk(x)); }
    else a = a.filter(i => A.name != 'upper' || INFO[MU[i].key].g != 'Пресс и корпус').sort((x, y) => GROUPS.indexOf(INFO[MU[x].key].g) - GROUPS.indexOf(INFO[MU[y].key].g));
    $('lt').textContent = S.mode == 'ex' ? (E.pose ? 'Что напряжено' : 'Кто работает') : 'Кто создаёт это усилие';
    $('list').innerHTML = a.map(i => `<li><button data-i="${i}" aria-pressed="${MU[i].key == S.sel}"><strong>${INFO[MU[i].key].n}</strong><em></em><span><b></b></span><small></small></button></li>`).join('');
    rows = [...$('list').querySelectorAll('button')].map(b => ({ i: +b.dataset.i, em: b.querySelector('em'), bar: b.querySelector('b'), sm: b.querySelector('small') })); rowAt = 0;
  }
  $('list').onclick = e => { const b = e.target.closest('button'); if (b) pick(A.MU[+b.dataset.i].key); };
  function state(i) {
    const l = A.lenPct[i], a = A.act[i], ln = l < 0 ? '' : ' · длина ' + Math.round(l * 100) + '%';
    if (S.mode == 'free' || A.E.pose) return (a < .1 ? 'почти не занята' : 'держит') + ln;
    if (a < .12) return 'почти не занята' + ln; if (l < 0) return 'держит'; const s = slope(i, S.p) * way;
    return (hold || !S.play && (S.p < .015 || S.p > .985) || Math.abs(s) < .035 ? 'держит' : s < 0 ? 'сокращается' : 'растягивается под нагрузкой') + ln;
  }
  function drawRows(t) { if (t - rowAt < 120) return; rowAt = t; for (const r of rows) { const v = Math.round(A.act[r.i] * 100); r.em.textContent = v + '%'; r.bar.style.width = v + '%'; r.sm.textContent = state(r.i); } }

  // ---------- свободный режим
  let calc = true, SL;
  const save = () => { A.past.push(JSON.stringify(S.F)); if (A.past.length > 40) A.past.shift(); };
  const sld = ([k, n, a, b, u, l, r]) => `<label for="f_${k}">${n}<output id="o_${k}"></output><input type="range" id="f_${k}" min="${a}" max="${b}" step="${u == '%' ? .02 : 1}"><small><span>${l}</span><span>${r}</span></small></label>`;
  function buildFree() {
    SL = A.cfg.sliders;
    $('free').innerHTML = `<p style="margin:16px 0 0;font-size:15px">${A.cfg.help}</p>${A.cfg.quick ? `<div id="quick" class="seg" role="group" aria-label="Как двигать">${Object.entries(A.cfg.quick).map(([k, v]) => `<button data-m="${k}">${v}</button>`).join('')}</div>` : ''}<label for="f_load">Куда направлено усилие<select id="f_load">${Object.entries(A.cfg.loads).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label><div class="two">` + sld(['fe', 'Усилие по высоте', -90, 90, '°', 'вниз', 'вверх']) + sld(['fa', 'Усилие по кругу', -180, 180, '°', '', '']) + sld(SL.at(-1)) + `</div><label class="chk"><input type="checkbox" id="fol"> Стрелка поворачивается вместе с ${A.cfg.limb}</label><h3>Поза</h3><div class="two">` + SL.slice(0, -1).map(sld).join('') + `</div><div class="act"><button id="reset">Сбросить позу</button><button id="undo">Отменить</button></div>`;
    for (const [k] of SL) { const i = $('f_' + k); i.onpointerdown = save; i.onchange = () => setTimeout(keepIn, 60); i.oninput = () => { hook(k); S.F[k] = +i.value; if (k == 'ab' || k == 'hr') S.F.inv = 0; if (A.flat && ['hf', 'kf', 'lean'].includes(k)) A.flat(S.F); syncFree(k != 'kg'); }; }
    for (const k of ['fe', 'fa']) { const i = $('f_' + k); i.onpointerdown = save; i.onchange = () => setTimeout(keepIn, 60); i.oninput = () => { const e = +$('f_fe').value * Kin.D, a = +$('f_fa').value * Kin.D; setOwn([-Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)]); syncFree(); i.focus(); }; }
    $('f_load').onchange = e => { save(); const F = S.F, k = e.target.value; if (k == 'own') setOwn(qrot(rootX(cur.root).q, A.fx ? A.fx.dirT : [0, 1, 0])); else { toLoad(F, k); if (k == 'auto') F.at = A.held('kW'); const p = A.preset && A.preset(k); if (p) Object.assign(F, p); if (A.flat && !p) A.flat(F); } tail = null; syncFree(); if (A.preset) setView(vw || 'side'); };
    if (A.cfg.quick) $('quick').onclick = e => { const b = e.target.closest('button'); if (b) { $('f_load').value = b.dataset.m; $('f_load').onchange({ target: $('f_load') }); } };
    $('fol').onchange = e => { save(); S.F.fol = e.target.checked; if (S.F.load == 'own') setOwn(S.F.dir); syncFree(); };
    $('reset').onclick = () => { save(); Object.assign(S.F, A.cfg.rest, A.preset && A.preset(S.F.load), { dt: A.cfg.free.dt.slice(), at: A.cfg.free.at }); if (A.flat) A.flat(S.F); tail = null; syncFree(); };
    $('undo').onclick = () => { if (A.past.length) { S.free[S.part] = JSON.parse(A.past.pop()); tail = null; syncFree(); } };
  }
  const AZ = a => { const n = ['вперёд', 'наружу', 'назад', 'внутрь']; return n[((Math.round(a / 90) % 4) + 4) % 4]; };
  function syncFree(moved) {
    if (S.mode == 'free') { if (moved) follow(); else tail = null; }
    for (const k of ['kE', 'kW']) { const n = k == 'kW' && A.kName ? A.kName() : A.cfg.knobs[k], b = $(k).firstChild; if (b.dataset.n != n) { b.dataset.n = n; b.setAttribute('aria-label', 'Тащите: ' + n); } }
    for (const [k, , , , u] of SL) { $('f_' + k).value = S.F[k]; $('o_' + k).textContent = u == '%' ? Math.round(S.F[k] * 100) + '%' : Math.round(S.F[k]) + u; } $('f_load').value = S.F.load; if (A.cfg.quick) press('quick', S.F.load); $('fol').checked = S.F.fol; calc = dirty = true;
  }
  function syncDir() { const d = qrot(rootX(cur.root).q, A.fx.dirT), e = Math.asin(clamp(d[1], -1, 1)) / Kin.D, flatD = Math.hypot(d[0], d[2]), a = flatD < .05 ? +$('f_fa').value : Math.atan2(-d[0], d[2]) / Kin.D; if (document.activeElement != $('f_fe')) $('f_fe').value = e; if (document.activeElement != $('f_fa')) $('f_fa').value = a; $('o_fe').textContent = Math.round(e) + '°'; $('o_fa').textContent = flatD < .05 ? '—' : AZ(a); }
  // вес по умолчанию зависит от снаряда; если его уже меняли руками, он не трогается
  const toLoad = (F, k) => { if (A.kg0 && F.kg == A.kg0(F.load)) F.kg = A.kg0(k); F.load = k; };
  function setMode(m) {
    if (m == 'free' && S.mode == 'ex' && A.E) { const F = S.F, st = poseAt(S.p), q = { ...st.P[0], lean: st.root.lean }; for (const [k, , a, b, u] of SL) if (k in q && k != 'kg') F[k] = +clamp(q[k], a, b).toFixed(u == '%' ? 2 : 1); const a = A.rig.solve(A.path[Math.min(NS - 3, Math.round(S.p * NS))].P[0]), b = A.rig.solve(A.path[Math.min(NS, Math.round(S.p * NS) + 3)].P[0]), d = sub(A.endPt(b), A.endPt(a)); if (len(d) > 4) F.dt = norm(d); F.at = A.held('kW'); F.inv = 0; toLoad(F, A.enter(A.E)); if (A.flat) A.flat(F); }
    const was = S.mode; S.mode = m; press('mode', m); $('ex').hidden = m != 'ex'; $('free').hidden = m == 'ex'; $('play').hidden = $('pump').hidden = m != 'ex'; $('toEx').hidden = m == 'ex'; $('mvT').hidden = $('s0').hidden = m != 'ex'; $('kE').hidden = $('kW').hidden = $('kF').hidden = m == 'ex'; mark();
    tail = null; syncFree(); buildList(); if (was != m && vw && !near) setView(vw); dirty = true; if (m == 'free') setTimeout(keepIn, 900);
  }
  $('mode').onclick = e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.m); };
  let busy = false;
  async function setPart(name) {
    if (busy || name == S.part && A.name == name && A.group.visible) return; busy = true; press('part', name); if (!parts[name]) { $('wait').hidden = false; await new Promise(r => setTimeout(r, 30)); }
    try { const B = await mount(name); for (const k in A.lab) if (A.lab[k].el) A.lab[k].el.remove(); A.lab = {}; A.group.visible = false; A = B; S.part = name; S.sel = null; S.layer = 'all'; enter(); } finally { busy = false; $('wait').hidden = true; press('part', S.part); }
  }
  async function setBody(b) { // то же упражнение, та же фаза и тот же ракурс, меняется только тело
    if (busy || b == S.body) return; busy = true; press('body', b); if (!bodies[b].parts[S.part]) { $('wait').hidden = false; await new Promise(r => setTimeout(r, 30)); }
    try {
      const B = await mount(S.part, b); for (const k in A.lab) if (A.lab[k].el) A.lab[k].el.remove(); A.lab = {}; A.group.visible = false; ({ parts, loading } = bodies[b]); S.body = b; B.past = A.past; A = B; A.group.visible = true; X = null; prof = null;
      A.E = A.EX.find(e => e.id == S.ex[S.part]); if (A.pathOf != A.E.id) { A.path = A.mk(A.E); A.pathOf = A.E.id; } profile(); A.fit.reset(); mark(); who(); tail = null; syncFree(); paint(); buildList(); other();
    } finally { busy = false; $('wait').hidden = true; press('body', S.body); dirty = true; }
  }
  const other = () => setTimeout(() => mount(NAMES.find(n => n != S.part)).then(() => { A.fit.reset(); dirty = true; }).catch(e => console.error(e)), 900); // вторая половина строится в фоне
  const who = () => { press('body', S.body); $('stage').setAttribute('aria-label', S.body == 'f' ? '3D-модель женского тела' : '3D-модель мужского тела'); };
  function enter(first) {
    A.group.visible = true; X = null; press('part', S.part); fillEx(); buildFree(); buildNear(); if (S.mode == 'free') A.E = null; card();
    const m = S.mode; S.mode = 'ex'; const id = S.ex[S.part]; setEx(id); if (!first || !S.play) rewind(); setMode(m); setView(S.mode == 'ex' ? A.E.view : 'back34', true); paint(); icon();
  }

  // ---------- перетаскивание точек: позу подбираем так, чтобы точка шла за пальцем
  const ray = new T3.Raycaster(), pv = new T3.Vector3(), W2 = () => [el.clientWidth, el.clientHeight];
  const scrW = p => { const [w, h] = W2(); pv.set(p[0] / 100, p[1] / 100, p[2] / 100).project(cam); return [(pv.x + 1) / 2 * w, (1 - pv.y) / 2 * h]; };
  const evXY = ev => { const b = el.getBoundingClientRect(); return [ev.clientX - b.left, ev.clientY - b.top]; };
  // Луч от камеры через палец, мм. В мире — для стойки, в системе корпуса — для руки и свободной ноги.
  let held = null;
  function rayOf(xy) {
    const [w, h] = W2(); ray.setFromCamera({ x: xy[0] / w * 2 - 1, y: 1 - xy[1] / h * 2 }, cam); const m = cam.matrixWorld.elements, o = ray.ray.origin.toArray().map(v => v * 100), d = ray.ray.direction.toArray(), n = [-m[8], -m[9], -m[10]], u = [0, 1, 0];
    return world => { if (world) return { o, d, n, u }; const r = rootX(cur.root), q = qinv(r.q); return { o: qrot(q, sub(o, r.t)), d: qrot(q, d), n: qrot(q, n), u: qrot(q, u) }; };
  }
  function pull(dt) { // каждый кадр поза делает шаг к пальцу, поэтому рывков нет, а палец может стоять
    const F = S.F, r = rayOf(held.xy); if (!held.g) held.g = A.grab(held.k, F, cur, r); const G = A.pull(held.g, F, r, dt * 60); let m = 0; for (const [k] of SL) m = Math.max(m, Math.abs(G[k] - F[k])); if (!(m > .01)) return; S.free[S.part] = G; syncFree(true);
  }
  function dragDir(ev) { // стрелка: направление от точки приложения к пальцу
    const b = el.getBoundingClientRect(); ray.setFromCamera({ x: (ev.clientX - b.left) / b.width * 2 - 1, y: 1 - (ev.clientY - b.top) / b.height * 2 }, cam);
    const O = ray.ray.origin.toArray(), Dv = ray.ray.direction.toArray(), sg = A.fx.sign, c = app(rootX(cur.root), A.fx.pt).map(v => v / 100), now = A.tip.map(v => v / 100), r = len(sub(now, c)), m = dot(sub(c, O), Dv), q = add(O, mul(Dv, m)), h = len(sub(q, c)); let d;
    if (h >= r) d = sub(q, c); else { const s = Math.sqrt(r * r - h * h), a = add(q, mul(Dv, -s)), z = add(q, mul(Dv, s)); d = sub(len(sub(a, now)) < len(sub(z, now)) * 1.15 ? a : z, c); }
    setOwn(mul(norm(d), sg)); syncFree();
  }
  const drag = (id, f) => { const k = $(id).firstChild; k.onpointerdown = e => { if (held) return; fly = null; save(); k.setPointerCapture(e.pointerId); const [x, y] = evXY(e), m = scrW(id == 'kF' ? A.tip : app(rootX(cur.root), A.pts[id](X))), ox = x - m[0], oy = y - m[1]; if (id != 'kF') hook(id); held = { k: id, xy: m }; k.onpointermove = v => { const t = { clientX: v.clientX - ox, clientY: v.clientY - oy }; if (f) f(t); else held.xy = evXY(t); }; }; k.onpointerup = k.onpointercancel = () => { if (!k.onpointermove) return; k.onpointermove = null; held = null; setTimeout(keepIn, 60); }; };
  drag('kE'); drag('kW'); drag('kF', dragDir);

  // ---------- подписи на модели
  const idRT = new T3.WebGLRenderTarget(4, 4), px = { w: 0, h: 0, d: null }; let idAt = 0;
  function idPass() {
    const s = R.getSize(new T3.Vector2()), W = Math.max(2, s.x >> 1), H = Math.max(2, s.y >> 1); if (px.w != W || px.h != H) { idRT.setSize(W, H); px.w = W; px.h = H; px.d = new Uint8Array(W * H * 4); }
    const swap = []; scene.traverse(o => { if (o.isMesh) { swap.push([o, o.material, o.visible]); if (o.userData.skip) o.visible = false; else o.material = o.userData.id; } });
    const sh = R.shadowMap.enabled; R.shadowMap.autoUpdate = false; R.setRenderTarget(idRT); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(idRT, 0, 0, W, H, px.d); R.setRenderTarget(null); R.shadowMap.autoUpdate = true; swap.forEach(([o, m, v]) => { o.material = m; o.visible = v; });
  }
  const idOf = (x, y) => { const a = Math.round(x / 2), b = px.h - 1 - Math.round(y / 2); return a < 0 || b < 0 || a >= px.w || b >= px.h ? 0 : px.d[(b * px.w + a) * 4]; };
  const scr = p => scrW(app(rootX(cur.root), p));
  const surf = a => { const p = add(a.p, mul(a.o, a.T * (A.U.uMass.value + A.grow[0][a.i || 0]))), r = A.rig.skin(X, p, a.w), t = A.UH[0].uT.value.image.data, i = (a.j * A.K + a.k) * 4; return a.j < A.N && t[i + 3] ? [r[0] + t[i], r[1] + t[i + 1], r[2] + t[i + 2]] : r; };
  function labels(t, dt) {
    const { MU, INFO, act, lenPct, U, anchors, lab } = A;
    const W = el.clientWidth, H = el.clientHeight; if (t - idAt > 140) { idAt = t; idPass();
      const score = i => S.color == 'work' ? act[i] : S.color == 'length' ? Math.abs(lenPct[i] - .5) * 1.6 : .5;
      const list = MU.map((m, i) => i).filter(i => INFO[MU[i].key] && U.uVis.value[i] == 1 && (S.sel ? MU[i].key == S.sel : score(i) > .28));
      for (const k in lab) { lab[k].was = lab[k].on; lab[k].on = false; }
      for (const i of list) { const k = MU[i].key; let best = null; const an = anchors[k], old = lab[k] && lab[k].a; const vis = a => { const [x, y] = scr(surf(a)); return idOf(x, y) == i + 1 && idOf(x + 4, y) == i + 1 && idOf(x, y + 4) == i + 1; }; if (old && vis(old)) best = old; else best = an.find(vis); if (best) { lab[k] = lab[k] || {}; lab[k].a = best; if (!lab[k].was) lab[k].y = undefined; lab[k].on = true; lab[k].s = score(i); lab[k].i = i; } } }
    const max = small.matches ? 4 : 7, on = Object.entries(lab).filter(([, l]) => l.on).sort((a, b) => b[1].s - a[1].s).slice(0, max); let svg = '';
    const host = $('labels'); for (const b of host.children) b.dataset.k && !on.some(([k]) => k == b.dataset.k) && (b.hidden = true);
    const sides = [[], []]; const cx = W / 2; for (const [k, l] of on) { l.p = scr(surf(l.a)); if (l.side === undefined || Math.abs(l.p[0] - cx) > 40) l.side = l.p[0] < cx ? 0 : 1; sides[l.side].push([k, l]); }
    const top = small.matches ? 14 : 116, bot = H - (small.matches ? Math.max(cover + 34, $('dock').offsetHeight + 90) : 150), gap = small.matches ? 28 : 34;
    sides.forEach((s, sd) => {
      s.sort((a, b) => a[1].p[1] - b[1].p[1]); let y = top; const ys = s.map(([, l]) => y = Math.max(y + 0, Math.min(l.p[1] - 14, bot)) + gap).map(v => v - gap); for (let j = ys.length - 1, lim = bot; j >= 0; j--) { ys[j] = Math.min(ys[j], lim); lim = ys[j] - gap; }
      s.forEach(([k, l], j) => {
        let b = l.el; if (!b) { b = l.el = document.createElement('button'); b.dataset.k = k; b.innerHTML = (INFO[k].l || INFO[k].n) + '<i></i>'; b.onclick = () => pick(k); host.append(b); } b.hidden = false; b.lastChild.textContent = S.color == 'work' ? Math.round(act[l.i] * 100) + '%' : '';
        const bw = b.offsetWidth, reach = small.matches ? 8 : Math.max(14, Math.min(W * .5 - 330, 90)), tx = sd ? W - bw - reach - (small.matches ? 0 : 58) : reach; l.y = l.y === undefined || calm ? ys[j] : lerp(l.y, ys[j], Math.min(1, dt * 14)); if (Math.abs(l.y - ys[j]) > .5) dirty = true;
        b.style.transform = `translate(${tx}px,${l.y}px)`; const x0 = sd ? tx : tx + bw; svg += `<path d="M${x0} ${l.y + 14}L${l.p[0]} ${l.p[1]}" stroke="#fff" stroke-opacity=".6" fill="none"/><circle cx="${l.p[0]}" cy="${l.p[1]}" r="3.5" fill="#fff"/>`;
      });
    });
    $('lines').innerHTML = svg;
    if (S.mode == 'free') {
      const pb = $('pad'), pl = pb.offsetLeft - 26, pt = pb.offsetTop - pb.offsetHeight * .62 - 24, pe = pt + pb.offsetHeight + 48, put = (k, e) => { const y = clamp(e[1], 24, H - 24 - (small.matches ? Math.max(cover, 100) : 0)), p = [clamp(e[0], 24, !small.matches && y > pt && y < pe ? pl : W - 24), y]; $(k).style.transform = `translate(${p[0]}px,${p[1]}px)`; $(k).style.visibility = k != 'kF' && !held && (e[0] < -40 || e[0] > W + 40 || e[1] < -40 || e[1] > H + 40) ? 'hidden' : ''; return p; }, q = ['kE', 'kW'].map(k => put(k, scr(A.pts[k](X)))); $('kF').hidden = !arrow.visible;
      if (arrow.visible) { // жёлтая точка не прячется под красными
        let e = scrW(A.tip); const c = scrW(app(rootX(cur.root), A.fx.pt)), far = p => q.every(o => Math.hypot(p[0] - o[0], p[1] - o[1]) > 47), l = Math.hypot(e[0] - c[0], e[1] - c[1]) || 1, a = l > 8 ? [(e[0] - c[0]) / l, (e[1] - c[1]) / l] : [.7, -.7];
        const at = (n, b) => { const o = b / 180 * Math.PI, x = a[0] * Math.cos(o) - a[1] * Math.sin(o), y = a[0] * Math.sin(o) + a[1] * Math.cos(o); return [clamp(e[0] + x * n, 24, W - 24), clamp(e[1] + y * n, 24, H - 24)]; };
        if (!far(at(0, 0))) search: for (let n = 6; n <= 96; n += 6) for (const b of [0, 40, -40, 90, -90, 180]) if (far(at(n, b))) { e = at(n, b); break search; }
        put('kF', e); syncDir();
      }
    }
  }
  function bodyAt(x, y) { // точка тела под пальцем: ближайшая к лучу из точек мышц и суставов, из близких — та, что впереди
    const m = cam.matrixWorld.elements, eye = cam.position.toArray(), r = rootX(cur.root); let best = null, bs = 46; const s0 = x => { const b = x.w.indexOf(Math.max(...x.w)); return b; };
    const tryP = (h, i, p, X6) => { const w = app(r, [h ? -p[0] : p[0], p[1], p[2]]), q = scrW(w), px = Math.hypot(q[0] - x, q[1] - y); if (px > 46) return; const z = -((w[0] / 100 - eye[0]) * m[8] + (w[1] / 100 - eye[1]) * m[9] + (w[2] / 100 - eye[2]) * m[10]), v = px + z * 9 - ctl.target.distanceTo(cam.position) * 9; if (!best || v < bs) { bs = v; best = { h, i, p: qrot(qinv(X6[i].q), sub(p, X6[i].t)) }; } };
    for (let h = 0; h < 2; h++) { const X6 = A.XX[h] || X; for (const k in A.anchors) for (const a of A.anchors[k]) tryP(h, s0(a), A.rig.skin(X6, a.p, a.w), X6); for (const k in A.cfg.near) { const [, i, p] = A.cfg.near[k]; tryP(h, i, app(X6[i], typeof p == 'string' ? A.J[p] : p), X6); } } return best;
  }
  let down, tap = null, fingers = 0; R.domElement.addEventListener('pointerdown', e => { fingers = e.isPrimary ? 1 : fingers + 1; down = fingers > 1 || e.button ? null : [e.clientX, e.clientY, e.timeStamp]; });
  R.domElement.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const t0 = down[2]; down = null; const b = el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, now = e.timeStamp;
    if (tap && t0 - tap.t < 350 && Math.hypot(x - tap.x, y - tap.y) < 28) { // второе касание подряд — приблизить это место; выбор мышцы от первого касания отменяется
      const sp = bodyAt(x, y), d = cam.position.distanceTo(ctl.target); if (S.sel != tap.sel) { S.sel = tap.sel; S.hide = tap.hide; card(); paint(); buildList(); } tap = null; near = null; press('near', ''); if (sp) focus(sp, clamp(d * .55, 5, 9)); return;
    }
    tap = { t: now, x, y, sel: S.sel, hide: S.hide }; idPass(); const i = idOf(x, y) - 1; if (i >= 0 && A.INFO[A.MU[i].key]) pick(A.MU[i].key); else if (S.sel) pick(S.sel);
  });

  // ---------- проигрывание
  let frames = 0, fresh = false, clock = 0, way = 1, hold = false, dirty = true, last = 0;
  const icon = () => { $('go').querySelector('path').setAttribute('d', S.play ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M5 2l13 8-13 8z'); $('go').setAttribute('aria-label', S.play ? 'Пауза' : 'Играть'); };
  $('go').onclick = () => { S.play = !S.play; if (S.play) { const u = Math.acos(1 - 2 * S.p) / Math.PI; clock = way > 0 ? u * .42 : .5 + (1 - u) * .42; } icon(); };
  $('scrub').oninput = e => { const v = e.target.value / 1000; way = v >= S.p ? 1 : -1; S.p = v; S.play = false; hold = false; icon(); dirty = true; };
  // ---------- пампинг: подход из восьми повторов, рабочие мышцы наливаются цветом и объёмом
  const REPS = 8, SWELL = .5, PUFF = { gmaxU: .65, gmaxL: .65 }, PU = { on: false, sets: 0, n: 0, done: 0, msg: '', before: false, show: 1, p: {}, cap: null, key: '' };
  const pumpOf = A => PU.p[A.name] || (PU.p[A.name] = [new Float32Array(A.NM), new Float32Array(A.NM)]);
  const pumped = () => Object.values(PU.p).some(q => q.some(a => a.some(v => v > .03)));
  function pumpUI() {
    const any = pumped(), on = PU.on, t = $('pumpT'); $('pump').textContent = on ? 'Закончить' : any ? 'Ещё подход' : 'Пампинг'; $('pump').setAttribute('aria-pressed', on); $('pump').hidden = S.mode != 'ex'; $('pumpR').hidden = !on && !any; $('pumpB').hidden = $('pumpX').hidden = on; $('pumpB').setAttribute('aria-pressed', PU.before);
    const s = on ? (A.E.still ? 'Держим: ' + Math.floor(PU.n * PU.sec) + ' из ' + Math.round(REPS * PU.sec) + ' с' : 'Повтор ' + Math.min(REPS, Math.floor(PU.n) + 1) + ' из ' + REPS) : PU.msg; if (t.textContent != s) t.textContent = s;
  }
  function pumpStart() {
    const E = A.E, top = [0, 1].map(() => new Float64Array(A.NM)); for (let k = 0; k <= 12; k++) for (let i = 0; i < A.NM; i++) { top[0][i] = Math.max(top[0][i], actAt(E, i, k / 12)); top[1][i] = Math.max(top[1][i], actAt2(E, i, k / 12)); }
    const mx = Math.max(.5, ...top[0], ...top[1]), full = Math.min(1, .8 + .1 * PU.sets); PU.top = top; PU.cap = top.map(a => Float32Array.from(a, v => full * sst(v / mx, .3, .92)));
    PU.key = A.name + E.id; PU.sec = E.d * 2.2; PU.n = 0; PU.on = true; PU.before = false; PU.msg = ''; if (S.color != 'work' || S.layer == 'bone') { S.color = 'work'; if (S.layer == 'bone') S.layer = 'all'; paint(); }
    rewind(); S.play = true; icon(); pumpUI();
  }
  function pumpEnd(full) { PU.on = false; if (full || PU.n > 2) PU.sets++; PU.done = performance.now(); PU.msg = pumped() ? 'Мышцы налились' : ''; pumpUI(); }
  $('pump').onclick = () => PU.on ? pumpEnd(false) : pumpStart();
  $('pumpB').onclick = () => { PU.before = !PU.before; pumpUI(); dirty = true; };
  $('pumpX').onclick = () => { PU.p = {}; PU.sets = 0; PU.before = false; PU.msg = ''; pumpUI(); dirty = true; };
  let coolAt = 0;
  function pump(t, dt, adv) { // adv — какая часть повтора прошла за кадр
    if (PU.on && (S.mode != 'ex' || PU.key != A.name + A.E.id)) pumpEnd(false);
    if (PU.on && adv) {
      const q = pumpOf(A); PU.n += adv; for (let h = 0; h < 2; h++) for (let i = 0; i < A.NM; i++) { const c = PU.cap[h][i], a = (h ? A.act2 : A.act)[i]; if (c > q[h][i]) q[h][i] += (c - q[h][i]) * (1 - Math.exp(-adv * .34 * (.4 + 1.1 * a / (PU.top[h][i] || 1)))); }
      if (PU.n >= REPS) { S.play = false; rewind(); icon(); pumpEnd(true); } else pumpUI(); dirty = true;
    }
    const w = PU.before ? 0 : 1; if (PU.show != w) { PU.show = calm ? w : PU.show + clamp(w - PU.show, -dt * 2.2, dt * 2.2); dirty = true; }
    if (!PU.on && !calm && t - PU.done < 9000 && PU.done && pumped()) dirty = true; // пульс ещё виден
    if (t - coolAt > 400) { const d = Math.min(2, (t - coolAt) / 1000), k = Math.pow(.5, d / 100); coolAt = t; if (!pumped()) { if (PU.msg || !$('pumpR').hidden && !PU.on) { PU.p = {}; PU.sets = 0; PU.msg = ''; pumpUI(); dirty = true; } return; } // после подхода кровь постепенно уходит
      for (const n in PU.p) PU.p[n].forEach((a, h) => { for (let i = 0; i < a.length; i++) if (a[i] && !(PU.on && n == A.name && PU.cap[h][i] > .05)) a[i] = a[i] < .02 ? 0 : a[i] * k; }); dirty = true; }
  }
  $('spd').onclick = () => { S.spd = { 1: .5, .5: .25, .25: 1 }[S.spd]; $('spd').textContent = { 1: '1×', .5: '½×', .25: '¼×' }[S.spd]; };
  $('massR').value = S.mass; $('massR').oninput = e => { S.mass = +e.target.value; paint(); };
  addEventListener('keydown', e => { if (e.target.matches('input,select') || e.ctrlKey || e.metaKey || e.altKey) return; const c = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', '+': 'in', '=': 'in', '-': 'out' }[e.key]; if (c) { e.preventDefault(); return nudge(c, .5); } if (e.target.matches('button')) return; if (e.key == ' ') { e.preventDefault(); $('go').click(); } });
  function swell(t) { // наполнение мышц -> цвет и объём; верхние мышцы приподнимаются над набухшими глубокими
    const q = PU.p[A.name], live = PU.on ? 1 : PU.done ? clamp(1 - (t - PU.done - 5000) / 4000, 0, 1) : 0, b = (t / 1000 * 1.15) % 1, beat = calm || !live ? 0 : live * (Math.exp(-Math.pow((b - .12) / .07, 2)) + .55 * Math.exp(-Math.pow((b - .34) / .09, 2)));
    const MU = A.MU; A.over = A.over || A.rig.under(); A.raise = A.raise || new Float32Array(A.NM); for (let h = 0; h < 2; h++) { const a = q && q[h], G = A.grow[h], u = A.UH[h].uAP.value; for (let i = 0; i < A.NM; i++) { let g = a ? a[i] : 0, lift = 0; if (a) for (const [j, f] of A.over[i]) { g = Math.max(g, a[j] * (MU[i].key == 'tfl' ? .95 : .4) * sst(f, .12, .5)); lift = Math.max(lift, a[j]); } G[i] = g * SWELL * (PUFF[MU[i].key] || 1) * ease(PU.show); lift *= (MU[i].key == 'tfl' ? .2 : .12) * PU.show; A.raise[i] = h ? Math.max(A.raise[i], lift) : lift; u[i * 3 + 1] = a ? a[i] * ease(PU.show) * (1 + .12 * beat) : 0; u[i * 3 + 2] = G[i] * (1 + .09 * beat); } }
  }
  const pack = () => { const u = A.U, m = u.uMu.value; for (let i = 0; i < A.NM; i++) { m[i * 3] = u.uVis.value[i]; m[i * 3 + 1] = u.uHas.value[i]; m[i * 3 + 2] = u.uBias.value[i] + (A.raise ? A.raise[i] : 0); for (const h of A.UH) h.uAP.value[i * 3] = h.uAct.value[i]; } }; // меньше векторов в вершинном шейдере: у телефонов их бывает всего 256
  const ease = u => (1 - Math.cos(Math.PI * clamp(u, 0, 1))) / 2;
  function step(t) {
    requestAnimationFrame(step); const dt = Math.min(.05, (t - last) / 1000); last = t; if (document.hidden || busy) return; const { NM, act, act2, want, want2, E } = A; let adv = 0;
    if (S.mode == 'ex') {
      if (S.play) { adv = dt * S.spd / (E.d * 2.2); clock = (clock + adv) % 1; const c = clock; if (c < .42) { S.p = ease(c / .42); way = 1; hold = false; } else if (c < .5) { S.p = 1; hold = true; } else if (c < .92) { S.p = 1 - ease((c - .5) / .42); way = -1; hold = false; } else { S.p = 0; hold = true; } $('scrub').value = S.p * 1000; dirty = true; }
      const ec = S.play && way < 0 && !hold && !E.pose && !E.both && !E.still ? .72 : 1; for (let i = 0; i < NM; i++) { want[i] = actAt(E, i, S.p) * ec; want2[i] = actAt2(E, i, S.p) * ec; }
      $('phase').textContent = E.still ? 'Держим' : E.both ? (S.p > .97 ? 'Вправо' : S.p < .03 ? 'Влево' : way > 0 ? 'Поворот вправо' : 'Поворот влево') : E.pose ? (S.p > .97 ? 'Пик напряжения' : way > 0 ? 'Напрягаем' : 'Отпускаем') : S.p > .985 ? (E.low ? 'Вверху' : 'Конечная точка') : S.p < .015 ? (E.low ? 'Внизу' : 'Старт') : way > 0 ? 'Усилие' : 'Возврат';
      if (dirty) { applyPose(poseAt(S.p), S.p); } else { for (let h = 0; h < 2; h++) if (!h || A.path[0].P[1] !== A.path[0].P[0]) { const i = A.path.findIndex(s => !s.tx || !s.tx[h]); if (i >= 0) { keyShape(A, i, h); break; } } }
    } else if (held && held.k != 'kF' && pull(dt), dirty) {
      const st = A.freeState(S.F); applyPose(st); if (calc) { calc = false; const fx = A.fx || effort(st), two = st.P[1] === st.P[0], a = arrow.visible ? A.solve(S.F, fx, toT([0, -1, 0], st.root.lean)) : A.solve({ ...S.F, kg: 0 }, { ...effort(st), mag: 0 }, toT([0, -1, 0], st.root.lean)); for (let i = 0; i < NM; i++) { want[i] = a[i]; want2[i] = two ? a[i] : 0; } }
    }
    let mv = 0; const k = calm ? 1 : Math.min(1, dt * 11); for (let i = 0; i < NM; i++) { const d = want[i] - act[i], d2 = want2[i] - act2[i]; act[i] += d * k; act2[i] += d2 * k; mv = Math.max(mv, Math.abs(d), Math.abs(d2)); A.UH[0].uAct.value[i] = act[i]; A.UH[1].uAct.value[i] = act2[i]; } if (mv > .004) dirty = true; pump(t, dt, adv); swell(t);
    if (fly) { const u = ease((t - fly.s) / 700); const a = fly.p0.clone().sub(fly.t0), b = fly.p.clone().sub(fly.t), sa = new T3.Spherical().setFromVector3(a), sb = new T3.Spherical().setFromVector3(b); let dth = sb.theta - sa.theta; if (dth > Math.PI) dth -= 2 * Math.PI; if (dth < -Math.PI) dth += 2 * Math.PI; ctl.target.lerpVectors(fly.t0, fly.t, u); cam.position.setFromSpherical(new T3.Spherical(lerp(sa.radius, sb.radius, u), lerp(sa.phi, sb.phi, u), sa.theta + dth * u)).add(ctl.target); if (u >= 1) fly = null; dirty = true; }
    track(); if (press1) nudge(press1, dt * 4); fence(); ctl.update(); drawRows(t); if (!dirty && (fresh || t - idAt < 150)) return; dirty = false; if (mv > .004 || fly) queueMicrotask(() => dirty = true);
    const was = idAt; if (small.matches && scrollY > el.clientHeight - 60) { idAt = t; return; } pack(); scene.updateMatrixWorld(); R.render(scene, cam); labels(t, dt); fresh = idAt != was; frames++; // в простое кадры не рисуются
  }
  // телефон: на сцене остаются ползунок движения, «играть» и выбор упражнения, остальное переезжает в лист под сценой
  function dock() {
    const s = small.matches; if (s) { $('go').before($('scrub')); $('go').after($('pickr')); $('s0').append($('phase'), $('spd'), $('pump')); $('s1').append($('color'), $('layer'), $('mass')); $('s2').append($('viewbar'), $('pad')); }
    else { $('ex').prepend($('pickr')); $('go').after($('phase'), $('scrub'), $('spd')); $('opts').prepend($('color'), $('layer'), $('mass'), $('pump')); $('dock').before($('viewbar'), $('pad')); }
    R.domElement.style.touchAction = s ? 'pan-y' : 'none'; // вбок — вращение, по вертикали — прокрутка к настройкам
  }
  dock(); small.addEventListener('change', dock);
  let going = 0; const HALF = .56, sheet = f => { if (!small.matches) return; going = performance.now() + 900; scrollTo({ top: Math.round(el.clientHeight * f), behavior: calm ? 'auto' : 'smooth' }); };
  function under() { // лист закрывает низ сцены: фигура целиком ужимается в оставшуюся часть
    const W = el.clientWidth, H = el.clientHeight, s = small.matches ? clamp(scrollY, 0, H * .62) : 0; if (s == cover && (s > 0) == !!(cam.view && cam.view.enabled)) return; cover = s; $('grip').setAttribute('aria-label', s > 40 ? 'Закрыть настройки' : 'Открыть настройки');
    if (!s) cam.clearViewOffset(); else { const k = (H - s) / H, w = W / k, h = H / k; cam.setViewOffset(W, H, (W - w) / 2, H / 2 - (H - s) / 2 / k, w, h); } dirty = true;
  }
  addEventListener('scroll', under, { passive: true });
  $('grip').onclick = () => sheet(cover > 40 ? 0 : HALF); $('toEx').onclick = () => setMode('ex');
  $('near').addEventListener('click', () => sheet(0)); $('mode').addEventListener('click', () => sheet(0)); $('pump').addEventListener('click', () => sheet(0)); $('list').addEventListener('click', () => sheet(HALF)); $('card').addEventListener('click', e => e.target.dataset.a && sheet(0));
  { // один палец: вбок — вращение, по вертикали — лист; два пальца — всегда камера
    let g = null, touch = 0, wait = 0, y0 = 0, dir = 0; const c = R.domElement, end = e => { touch = e.touches.length; if (!touch) { if (g && g.open) sheet(HALF); g = null; settle(); } };
    el.addEventListener('pointerdown', e => { if (e.pointerType != 'touch' || !small.matches || e.target != c) return; if (e.isPrimary) g = { x: e.clientX, y: e.clientY, way: 0, top: scrollY < 2 }; else if (g) g.way = 1; }, true);
    el.addEventListener('pointermove', e => { // пока направление неясно, вращение жеста не видит
      if (e.pointerType != 'touch' || !g || e.target != c) return; const x = Math.abs(e.clientX - g.x), y = e.clientY - g.y; if (!g.way && Math.hypot(x, y) > 8) g.way = x > Math.abs(y) ? 1 : 2;
      if (g.way != 1) e.stopPropagation();
    }, true);
    c.addEventListener('touchstart', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
    c.addEventListener('touchmove', e => { if (g && g.top && g.way != 1 && e.touches.length == 1) { const y = e.touches[0].clientY - g.y; g.open = y > 60 && y > Math.abs(e.touches[0].clientX - g.x) * 1.5; } }, { passive: true }); // палец вниз с самого верха тоже открывает лист
    addEventListener('touchstart', e => { touch = e.touches.length; going = 0; }, { passive: true }); addEventListener('touchend', end, { passive: true }); addEventListener('touchcancel', end, { passive: true });
    // лист не застревает чуть приоткрытым: доезжает туда, куда его вели
    const settle = () => { clearTimeout(wait); wait = setTimeout(() => { if (performance.now() < going) return settle(); const y = scrollY, H = el.clientHeight; if (small.matches && !touch && y > 1 && y < H * (HALF - .06)) sheet(dir > 0 && y > 24 ? HALF : 0); }, 130); };
    addEventListener('scroll', () => { const y = scrollY; if (y != y0) dir = y - y0; y0 = y; settle(); }, { passive: true });
  }
  const size = () => { const W = el.clientWidth, H = el.clientHeight; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(W, H); cam.aspect = W / H; cam.clearViewOffset(); cover = 0; under(); dirty = true; };
  size(); const mode0 = S.mode; enter(true); if (mode0 == 'ex') rewind();
  const ro = new ResizeObserver(() => { size(); if (vw && !mine) setView(vw, true); }); ro.observe(el);
  $('wait').hidden = true; requestAnimationFrame(step);
  who(); other(); pumpUI();
  window.claude?.hot?.snapshot(() => { const { F, ...o } = S; return o; });
  window.__app = { S, get parts() { return parts; }, bodies, setBody, world, props, pose() { S.mode == 'ex' ? applyPose(poseAt(S.p), S.p) : applyPose(A.freeState(S.F)); }, setPart, setEx, setMode, setView, paint, pick, syncFree, setOwn, fullB, look, bodyAt, focus, get held() { return held; }, get spot() { return spot; }, get mine() { return mine; }, rewind, PU, pumpStart, get A() { return A; }, get X() { return X; }, poseAt, get frames() { return frames; }, el, cam, ctl, size, frame() { dirty = true; } };
}
const start = d => boot(d).catch(e => { console.error(e); const w = $('waitT'); $('wait').hidden = false; if (w) w.parentNode.textContent = 'Модель не запустилась. Нужен браузер с WebGL 2: обновите его или откройте страницу на другом устройстве.'; });
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
