{
const $ = id => document.getElementById(id), { clamp, lerp, sst } = Kin, M = window.MODEL, T3 = THREE;
const small = matchMedia('(max-width:820px)'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const MU = M.muscles, NM = MU.length, IX = Object.fromEntries(MU.map((m, i) => [m.key, i])), OUTER = ['trapU', 'trapM', 'trapL', 'deltA', 'deltM', 'deltP', 'lat', 'pecC', 'pecS', 'core', 'neck'];
const S = { mode: 'ex', ex: 'lateral', play: !calm, spd: 1, p: 0, color: 'work', layer: 'all', mass: 45, sel: null, hide: [], free: { el: 60, pl: 15, rot: 0, elb: 15, pro: 80, sh: 0, ret: 0, lean: 0, kg: 5, load: 'down' } };
const LOADS = { down: ['Вниз: гантель', [0, -1, 0]], front: ['Вперёд: блок перед вами', [0, 0, 1]], up: ['Вверх: верхний блок', [0, 1, 0]], back: ['Назад: блок за спиной', [0, 0, -1]], inn: ['Внутрь: блок с другой стороны', [1, 0, 0]], out: ['Наружу: блок со своей стороны', [-1, 0, 0]] };

async function boot(saved) {
  if (saved && saved.free) Object.assign(S, saved, { free: { ...S.free, ...saved.free } });
  const hash = location.hash.slice(1); if (EX.some(e => e.id == hash)) { S.ex = hash; S.mode = 'ex'; }
  // ---------- распаковка сеток
  const bytes = Uint8Array.from(atob(M.b64), c => c.charCodeAt(0)); M.b64 = null;
  const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const TY = { i2: Int16Array, i1: Int8Array, u1: Uint8Array, u4: Uint32Array }, view = n => { const [o, c, t] = M.views[n]; return new TY[t](buf, o, c); };
  const pos = n => { const a = view(n), f = new Float32Array(a.length); for (let i = 0; i < a.length; i++) f[i] = a[i] / M.q + M.pos0[i % 3]; return f; };
  const unit = n => { const a = view(n), f = new Float32Array(a.length); for (let i = 0; i < a.length; i++) f[i] = a[i] / 127; return f; };
  const rig = Kin.Rig(M), J = M.joints, N = M.strands.length, K = rig.K;

  // ---------- сцена (1 единица = 10 см)
  const el = $('stage'), R = new T3.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.outputEncoding = T3.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFSoftShadowMap; R.setClearColor(0, 0);
  el.prepend(R.domElement);
  const scene = new T3.Scene(), cam = new T3.PerspectiveCamera(30, 1, .5, 120), ctl = new T3.OrbitControls(cam, R.domElement);
  ctl.enableDamping = !calm; ctl.dampingFactor = .09; ctl.minDistance = 4; ctl.maxDistance = 40; ctl.enablePan = false;
  scene.add(new T3.HemisphereLight(0xd8ecea, 0x142c2c, .42));
  const light = (c, i, x, y, z) => { const l = new T3.DirectionalLight(c, i); l.position.set(x, y, z); cam.add(l, l.target); l.target.position.set(0, 0, -20); return l; };
  scene.add(cam);
  const keyL = light(0xfff1e0, .84, -9, 13, 1); light(0xa9d8e8, .2, 14, 0, -6);
  const rim = light(0xd8fff6, .3, 6, 10, -44); rim.target.position.set(0, 0, -18);
  keyL.castShadow = true; keyL.shadow.mapSize.set(2048, 2048); Object.assign(keyL.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 }); keyL.shadow.bias = -.0006; keyL.shadow.normalBias = .035; keyL.shadow.radius = 5;

  const PIV = [0, 960, 0], lean = new T3.Group(), body = new T3.Group(); body.scale.setScalar(.01); body.position.set(0, -PIV[1] / 100, 0); lean.add(body); scene.add(lean);

  // ---------- материал мышц: двойные кватернионы + натянутые волокна + масса
  const tex = new T3.DataTexture(new Float32Array(K * N * 4), K, N, T3.RGBAFormat, T3.FloatType); tex.magFilter = tex.minFilter = T3.NearestFilter;
  const arr = v => new Float32Array(NM).fill(v), col = new Float32Array(NM * 3).fill(.62);
  MU.forEach((m, i) => { const c = new T3.Color(INFO[m.key] ? INFO[m.key].c : '#b9a99c').convertSRGBToLinear(); c.toArray(col, i * 3); });
  const BIAS = { trapU: 21, trapM: 21, trapL: 21, deltA: 6, deltM: 6, deltP: 6, lat: 18, infra: 3, tmaj: 3, tmin: 3, pecC: 6, pecS: 6, rhom: 3, serr: 9, core: 2, neck: 2 };
  const U = { uT: { value: tex }, uR: { value: [0, 1, 2, 3, 4, 5].map(() => new T3.Vector4(0, 0, 0, 1)) }, uD: { value: [0, 1, 2, 3, 4, 5].map(() => new T3.Vector4()) }, uMass: { value: .3 }, uAct: { value: arr(0) }, uLen: { value: arr(.5) }, uVis: { value: arr(1) }, uSel: { value: arr(0) }, uCol: { value: col }, uMode: { value: 0 }, uBias: { value: Float32Array.from(MU, m => (BIAS[m.key] || 0) / 100) }, uHas: { value: Float32Array.from(MU, m => m.strands[1] ? 1 : 0) } };
  const VS = `attribute vec3 mo,w0,w1;attribute vec4 ma,mb;attribute float ms;
uniform sampler2D uT;uniform vec4 uR[6],uD[6];uniform float uMass,uPass,uAct[${NM}],uVis[${NM}],uHas[${NM}],uBias[${NM}];
varying float vS,vA,vTn;varying float vM;varying float vTt;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec4 gQ,gE;int gI;
void prep(){gI=int(mb.w+.5);gQ=w0.x*uR[0]+w0.y*uR[1]+w0.z*uR[2]+w1.x*uR[3]+w1.y*uR[4]+w1.z*uR[5];gE=w0.x*uD[0]+w0.y*uD[1]+w0.z*uD[2]+w1.x*uD[3]+w1.y*uD[4]+w1.z*uD[5];float n=1./length(gQ);gQ*=n;gE*=n;}
vec3 flesh(vec3 p){vec4 o=vec4(0.,0.,0.,1.);float t=ma.z;
 if(uHas[gI]>.5){float x=t*${(K - 1).toFixed(1)};int k=min(int(x),${K - 2});float f=x-float(k);int a=int(mb.x+.5),b=int(mb.y+.5);
  o=mix(mix(texelFetch(uT,ivec2(k,a),0),texelFetch(uT,ivec2(k+1,a),0),f),mix(texelFetch(uT,ivec2(k,b),0),texelFetch(uT,ivec2(k+1,b),0),f),mb.z/255.);}
 float act=uAct[gI],belly=smoothstep(0.,.32,t)*smoothstep(1.,.62,t);
 float bulge=clamp(1./sqrt(max(o.a,.4))-1.,-.22,.42)*.8+act*.13*belly;
 p+=mo*(ma.x*63.75*uMass+ma.y*63.75*bulge*(1.+uMass));
 vS=ms*.02;vA=act;vTn=ma.w;vM=float(gI);vTt=t;
 return qr(gQ,p)+2.*(gQ.w*gE.xyz-gE.w*gQ.xyz+cross(gQ.xyz,gE.xyz))+o.xyz;}
`;
  const KILL = `{vec4 q=projectionMatrix*vec4(mvPosition.xy,mvPosition.z+uBias[gI],1.);gl_Position.z=q.z/q.w*gl_Position.w;}if(abs(uVis[gI]-(uPass>.5?.5:1.))>.1)gl_Position=vec4(2.,2.,2.,1.);`;
  const patch = (m, pass, frag) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uPass: { value: pass } }); s.vertexShader = VS + s.vertexShader.replace('#include <beginnormal_vertex>', 'prep();vec3 objectNormal=qr(gQ,normal);').replace('#include <begin_vertex>', (m.isMeshDepthMaterial || m.isMeshBasicMaterial ? 'prep();' : '') + 'vec3 transformed=flesh(position);').replace('#include <project_vertex>', '#include <project_vertex>\n' + (m.isMeshDepthMaterial ? KILL.replace('uBias[gI]', `(gI==${IX.core}?-.3:0.)`) : KILL)); if (frag) s.fragmentShader = frag(s.fragmentShader); }; m.customProgramCacheKey = () => m.type + pass; return m; };
  const FIB = `varying float vS,vA,vTn,vM,vTt;uniform float uMode,uLen[${NM}],uSel[${NM}],uMass;uniform vec3 uCol[${NM}];
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float fib(){float s=vS+n1(vTt*7.+floor(vS*.12)*3.)*1.6,w=fwidth(s);return n1(s*.22)*.42*(1.-smoothstep(1.5,4.,w))+n1(s*.62+9.)*.34*(1.-smoothstep(.55,1.5,w))+n1(s*1.7+31.)*.24*(1.-smoothstep(.2,.55,w));}
`;
  const muscleMat = patch(new T3.MeshStandardMaterial({ roughness: .68, side: T3.DoubleSide }), 0, f => FIB + f.replace('#include <color_fragment>', `
 int id=int(vM+.5);float fb=fib();vec3 clay=vec3(.50,.415,.355),c;float glow=0.;
 if(uMode<.5){float a=smoothstep(.04,1.,vA);c=mix(clay,vec3(.86,.36,.26),smoothstep(0.,.32,a));c=mix(c,vec3(.80,.055,.025),smoothstep(.25,.8,a));glow=a*a*.34;}
 else if(uMode<1.5){float l=uLen[id];if(l<0.)c=clay*.8;else c=l<.5?mix(vec3(.80,.06,.03),clay,smoothstep(.04,.5,l)):mix(clay,vec3(.03,.22,.80),smoothstep(.5,.96,l));}
 else c=uCol[id];
 float tn=smoothstep(.35,.85,vTn);c=mix(c,mix(vec3(.80,.74,.64),c,.22),tn*.85);
 c*=mix(.58,1.2,fb)*mix(1.,.94,tn);c=mix(c,c*.32,step(.5,-uSel[id]));glow*=step(-.5,uSel[id]);
 diffuseColor.rgb=c;`).replace('#include <normal_fragment_maps>', `
 {vec3 sp=-vViewPosition,dx=dFdx(sp),dy=dFdy(sp);float h=fb*(1.-tn*.7)*(.016+.02*uMass);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 g=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize(abs(dt)*normal-g);}`)
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.,.13,.04)*glow+vec3(.10,.09,.07)*max(uSel[id],0.);'));
  const ghostMat = patch(new T3.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .8 }), 1, f => FIB + f.replace('#include <color_fragment>', 'diffuseColor.rgb=vec3(.55,.72,.70);').replace('#include <output_fragment>', 'float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.2);diffuseColor.a=.05+fr*.42;\n#include <output_fragment>'));
  const depthMat = patch(new T3.MeshDepthMaterial({ depthPacking: T3.RGBADepthPacking, side: T3.DoubleSide }), 0);
  const idMat = patch(new T3.MeshBasicMaterial({ side: T3.DoubleSide }), 0, f => 'varying float vM;\n' + f.replace('#include <output_fragment>', 'gl_FragColor=vec4((vM+1.)/255.,0.,0.,1.);')), idBone = new T3.MeshBasicMaterial({ color: 0 });

  const mg = new T3.BufferGeometry(), at = (n, a, c, nz) => mg.setAttribute(n, new T3.BufferAttribute(a, c, nz)), w = view('mw'), nv = w.length / 6, w0 = new Uint8Array(nv * 4), w1 = new Uint8Array(nv * 4);
  for (let i = 0; i < nv; i++) for (let a = 0; a < 3; a++) { w0[i * 4 + a] = w[i * 6 + a]; w1[i * 4 + a] = w[i * 6 + 3 + a]; }
  const mpos = pos('mp'); at('position', mpos, 3); at('normal', unit('mn'), 3); at('mo', unit('mo'), 3); at('w0', w0, 4, true); at('w1', w1, 4, true); at('ma', view('ma'), 4, true); at('mb', view('mb'), 4); at('ms', view('ms'), 1); mg.setIndex(new T3.BufferAttribute(view('mi'), 1));

  const boneMat = new T3.MeshStandardMaterial({ color: 0xd9c9aa, roughness: .62 }), cartMat = new T3.MeshStandardMaterial({ color: 0x9fb3ab, roughness: .5 }), steel = new T3.MeshStandardMaterial({ color: 0x20292b, roughness: .35, metalness: .6 }), chrome = new T3.MeshStandardMaterial({ color: 0xc9d2d2, roughness: .25, metalness: .7 });
  const bg = n => { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(pos('b' + n + 'p'), 3)); g.setAttribute('normal', new T3.BufferAttribute(unit('b' + n + 'n'), 3)); g.setIndex(new T3.BufferAttribute(view('b' + n + 'i'), 1)); return g; };
  const mesh = (g, m, p, id) => { const x = new T3.Mesh(g, m); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; x.userData.id = id || idBone; p.add(x); return x; };
  mesh(bg('Tc'), boneMat, body);
  const geo = { T: bg('T'), Tk: bg('Tk'), 1: bg('C'), 2: bg('S'), 3: bg('H'), 4: bg('U'), 5: bg('R') };
  const cyl = (r, h, m) => { const x = new T3.Mesh(new T3.CylinderGeometry(r, r, h, 28), m); x.castShadow = x.receiveShadow = true; x.userData.id = idBone; return x; };
  const ghosts = [], halves = [1, -1].map(sx => {
    const g = new T3.Group(); g.scale.x = sx; body.add(g); mesh(geo.T, boneMat, g); mesh(geo.Tk, cartMat, g);
    const h = { g, b: [null] }; for (let i = 1; i < 6; i++) { h.b[i] = mesh(geo[i], boneMat, g); h.b[i].matrixAutoUpdate = false; }
    const m = mesh(mg, muscleMat, g, idMat); m.customDepthMaterial = depthMat; const gh = mesh(mg, ghostMat, g); gh.castShadow = false; gh.renderOrder = 5; gh.visible = false; ghosts.push(gh);
    // снаряды
    h.db = new T3.Group(); h.db.add(cyl(14, 150, chrome)); for (const s of [-1, 1]) { const a = cyl(50, 34, steel), b = cyl(40, 24, steel); a.position.y = s * 84; b.position.y = s * 112; h.db.add(a, b); } g.add(h.db);
    h.bar = new T3.Group(); const b1 = cyl(13, 1, chrome), pl = cyl(150, 26, steel), pl2 = cyl(120, 22, steel); h.bar.add(b1, pl, pl2); h.bar.userData = { b1, pl, pl2 }; g.add(h.bar);
    h.cab = cyl(4, 1, chrome); g.add(h.cab); return h;
  });
  const arrow = new T3.Group(); { const m = new T3.MeshBasicMaterial({ color: 0xffd9d2 }), s = new T3.Mesh(new T3.CylinderGeometry(7, 7, 120, 12), m), c = new T3.Mesh(new T3.ConeGeometry(22, 50, 20), m); s.position.y = 60; c.position.y = 140; arrow.add(s, c); [s, c].forEach(x => x.userData.id = idBone); halves[0].g.add(arrow); }

  // ---------- поза -> сцена
  const act = new Float64Array(NM), want = new Float64Array(NM), L = new Float64Array(N), lenPct = new Float64Array(NM).fill(-1); let X, cur, leanNow = 0;
  const V = (a, b) => new T3.Vector3(a[0], a[1], a[2]);
  function applyPose(P) {
    X = rig.solve(P); cur = P; rig.offsets(X, tex.image.data, L); tex.needsUpdate = true;
    for (let i = 0; i < 6; i++) { U.uR.value[i].fromArray(X[i].q); U.uD.value[i].fromArray(X[i].d); }
    for (const h of halves) for (let i = 1; i < 6; i++) { const m = h.b[i]; m.matrix.compose(V(X[i].t), new T3.Quaternion(...X[i].q), new T3.Vector3(1, 1, 1)); m.matrixWorldNeedsUpdate = true; }
    const mean = rig.byMuscle(L); MU.forEach((m, i) => { lenPct[i] = M.rom[i] ? clamp((mean[i] - M.rom[i][0]) / (M.rom[i][1] - M.rom[i][0]), 0, 1) : -1; });
    U.uLen.value.set(lenPct); leanNow = P.lean || 0; lean.rotation.x = leanNow * Math.PI / 180;
    gear(P);
  }
  const Y = new T3.Vector3(0, 1, 0);
  function gear(P) {
    const e = S.mode == 'ex' ? EX.find(x => x.id == S.ex) : { eq: S.free.kg ? (S.free.load == 'down' ? 'db' : 'cable') : null }, gp = rig.app(X[5], J.GR), ga = Kin.qrot(X[5].q, J.GA);
    for (const h of halves) {
      h.db.visible = e.eq == 'db'; h.bar.visible = e.eq == 'bar' || e.eq == 'barUp'; h.cab.visible = e.eq == 'cable' || e.eq == 'barUp';
      if (h.db.visible) { h.db.position.set(...gp); h.db.quaternion.setFromUnitVectors(Y, V(ga)); if (S.mode == 'free') h.db.scale.setScalar(.7 + S.free.kg / 40); else h.db.scale.setScalar(1); }
      if (h.bar.visible) { const { b1, pl, pl2 } = h.bar.userData, up = e.eq == 'barUp', out = up ? -gp[0] + 110 : 620; h.bar.position.set(0, gp[1], gp[2]); h.bar.rotation.z = Math.PI / 2; b1.scale.y = out; b1.position.y = out / 2; pl.visible = pl2.visible = !up; pl.position.y = 560; pl2.position.y = 586; }
      if (h.cab.visible) { let to; if (e.eq == 'barUp') { to = [0, 2350, gp[2]]; } else if (e.from) to = Kin.add([0, 1300, 0], e.from); else to = Kin.add(gp, Kin.mul(loadDir(), 700)); const fr = e.eq == 'barUp' ? [0, gp[1], gp[2]] : gp, d = Kin.sub(to, fr), l = Kin.len(d); h.cab.position.set(...Kin.add(fr, Kin.mul(d, .5))); h.cab.scale.y = l; h.cab.quaternion.setFromUnitVectors(Y, V(Kin.norm(d))); }
    }
    arrow.visible = S.mode == 'free' && S.free.kg > 0; if (arrow.visible) { const d = loadDir(); arrow.position.set(...Kin.add(rig.app(X[5], J.GR), Kin.mul(d, 70))); arrow.quaternion.setFromUnitVectors(Y, V(d)); }
  }
  const toTorso = (v, deg) => { const a = -deg * Kin.D; return Kin.qrot(Kin.qax([1, 0, 0], a), v); }, loadDir = () => S.free.load == 'down' ? toTorso(LOADS.down[1], S.free.lean) : LOADS[S.free.load][1];

  // ---------- упражнения
  let E, prof;
  const quad = (a, b, c, p) => { const m = 2 * b - (a + c) / 2; return lerp(lerp(a, m, p), lerp(m, c, p), p); };
  const poseAt = (e, p) => { const o = { sh: 0, ret: 0, lean: e.lean || 0 }; for (const k of ['el', 'pl', 'rot', 'elb', 'pro', 'sh', 'ret']) { const v = e.k.map(q => q[k] || 0); o[k] = quad(v[0], v[1], v[2], p); } o.el = Math.max(4, o.el); o.elb = Math.max(0, o.elb); return o; };
  const actAt = (e, i, p) => { const a = INFO[MU[i].key] && e.a[MU[i].key]; return a ? p < .5 ? lerp(a[0], a[1], p * 2) : lerp(a[1], a[2], p * 2 - 1) : INFO[MU[i].key] ? .03 : 0; };
  function setEx(id) {
    E = EX.find(e => e.id == id); S.ex = id; prof = []; for (let i = 0; i <= 12; i++) prof.push(rig.byMuscle(rig.lengths(rig.solve(poseAt(E, i / 12)))));
    try { history.replaceState(null, '', '#' + id); } catch { }
    S.hide = E.hide || []; paint(); setView(E.view); buildList(); drawEx(); dirty = true;
  }
  const slope = (i, p) => { const k = clamp(Math.floor(p * 12), 0, 11); return (prof[k + 1][i] - prof[k][i]) * 12 / prof[0][i]; };

  // ---------- камера
  const VW = { front: ['Спереди', 0, 4], front34: ['¾ спереди', -42, 8], side: ['Сбоку', -90, 4], back34: ['¾ сзади', -138, 12], back: ['Сзади', 180, 6], top: ['', -24, 44] };
  let fly = null, vw;
  function aim() { const y = 1270 + (S.mode == 'ex' && E && E.up || 0), a = leanNow * Kin.D, dy = (y - PIV[1]) / 100; return new T3.Vector3(0, dy * Math.cos(a), dy * Math.sin(a) + .1); }
  function setView(k, now) {
    vw = k; const [, az, up] = VW[k], a = az * Kin.D, asp = cam.aspect, L0 = E && S.mode == 'ex' ? E.lean || 0 : S.free.lean;
    let e = up * Kin.D; if (k.startsWith('back') && Math.abs(L0) > 40) e = 38 * Kin.D; if (L0 < -40) e = 34 * Kin.D;
    const d = clamp(17 / Math.min(1, asp * 1.02), 13, 29), ln = leanNow; leanNow = L0; const t = aim(); leanNow = ln;
    if (!small.matches) t.y -= .25; else t.y -= .5;
    const p = new T3.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(d * (S.mode == 'ex' && E.z || 1)).add(t);
    if (now || calm) { fly = null; cam.position.copy(p); ctl.target.copy(t); ctl.update(); } else fly = { p, t, s: performance.now(), p0: cam.position.clone(), t0: ctl.target.clone() };
    press('views', k); dirty = true;
  }
  ctl.addEventListener('start', () => { fly = null; press('views', ''); });
  ctl.addEventListener('change', () => dirty = true);

  // ---------- панель
  const press = (id, v) => { for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.m == v); };
  const seg = (id, o, f) => { $(id).innerHTML = Object.entries(o).map(([k, v]) => `<button data-m="${k}">${v}</button>`).join(''); $(id).onclick = e => { const b = e.target.closest('button'); if (b) f(b.dataset.m); }; };
  seg('views', Object.fromEntries(Object.entries(VW).filter(([, v]) => v[0]).map(([k, v]) => [k, v[0]])), k => setView(k));
  seg('color', { work: 'Работа', length: 'Длина', anat: 'Анатомия' }, k => { S.color = k; paint(); });
  seg('layer', { all: 'Все слои', deep: 'Глубокие', bone: 'Скелет' }, k => { S.layer = k; S.hide = []; S.sel = null; card(); paint(); });
  const KEY = { work: ['отдыхает', 'работает', 'linear-gradient(90deg,#cbbfb3,#e8907d,#e8391f)'], length: ['укорочена', 'растянута', 'linear-gradient(90deg,#e8391f,#cbbfb3,#3b78e8)'], anat: ['', '', 'none'] };
  function paint() {
    press('color', S.color); press('layer', S.sel ? '' : S.layer); U.uMode.value = { work: 0, length: 1, anat: 2 }[S.color];
    $('k0').textContent = KEY[S.color][0]; $('k1').textContent = KEY[S.color][1]; $('key').querySelector('b').style.background = KEY[S.color][2]; $('key').hidden = S.color == 'anat';
    MU.forEach((m, i) => {
      let v = 1; if (S.layer == 'deep' && OUTER.includes(m.key)) v = 0; if (S.layer == 'bone') v = 0; if (S.hide.includes(m.key)) v = 0;
      if (S.sel) { const s = m.key == S.sel; if (s) v = 1; else if (v) v = OUTER.includes(m.key) && !OUTER.includes(S.sel) ? .5 : v; }
      U.uVis.value[i] = v; U.uSel.value[i] = !S.sel ? 0 : m.key == S.sel ? 1 : -1;
    });
    ghosts.forEach(g => g.visible = [...U.uVis.value].some(v => v == .5)); U.uMass.value = S.mass / 100 * .62 - .02; dirty = true; idAt = 0;
  }
  function card() {
    const c = $('card'), k = S.sel; c.hidden = !k; if (!k) return; const m = INFO[k];
    c.innerHTML = `<h2>${m.n}</h2><p>${m.f}</p><dl><dt>Начало</dt><dd>${m.o}</dd><dt>Крепится к</dt><dd>${m.i}</dd><dt>Длина</dt><dd>${m.s}</dd><dt>Чем качать</dt><dd>${m.b}</dd></dl><div class="act"><button data-a="x">Закрыть</button><button data-a="h">Скрыть эту мышцу</button></div>`;
  }
  $('card').onclick = e => { const a = e.target.dataset.a; if (!a) return; if (a == 'h') S.hide = [...S.hide, S.sel]; S.sel = null; card(); paint(); buildList(); };
  function pick(k) { S.sel = S.sel == k ? null : k; S.hide = S.hide.filter(x => x != k); card(); paint(); buildList(); }
  const go = id => { S.p = 0; clock = 0; setEx(id); if (!calm) S.play = true; icon(); };
  const opt = e => `<option value="${e.id}">${e.n}</option>`;
  $('exS').innerHTML = `<optgroup label="Упражнения">${EX.filter(e => !e.pose).map(opt).join('')}</optgroup><optgroup label="Позы на сцене">${EX.filter(e => e.pose).map(opt).join('')}</optgroup>`;
  $('exS').onchange = e => go(e.target.value);
  const hop = d => go(EX[(EX.indexOf(E) + d + EX.length) % EX.length].id); $('prev').onclick = () => hop(-1); $('next').onclick = () => hop(1);
  function drawEx() { $('exS').value = S.ex; $('tip').textContent = E.t; }
  let rows = [];
  function buildList() {
    let a = MU.map((m, i) => i).filter(i => INFO[MU[i].key]);
    if (S.mode == 'ex') { const pk = i => Math.max(0, ...(E.a[MU[i].key] || [0])); a = a.filter(i => pk(i) >= .2 || MU[i].key == S.sel).sort((x, y) => pk(y) - pk(x)); }
    else a.sort((x, y) => GROUPS.indexOf(INFO[MU[x].key].g) - GROUPS.indexOf(INFO[MU[y].key].g));
    $('lt').textContent = S.mode == 'ex' ? (E.pose ? 'Что напряжено' : 'Кто работает') : 'Кто держит эту позу';
    $('list').innerHTML = a.map(i => `<li><button data-i="${i}" aria-pressed="${MU[i].key == S.sel}"><strong>${INFO[MU[i].key].n}</strong><em></em><span><b></b></span><small></small></button></li>`).join('');
    rows = [...$('list').querySelectorAll('button')].map(b => ({ i: +b.dataset.i, em: b.querySelector('em'), bar: b.querySelector('b'), sm: b.querySelector('small') }));
    rowAt = 0;
  }
  $('list').onclick = e => { const b = e.target.closest('button'); if (b) pick(MU[+b.dataset.i].key); };
  function state(i) {
    const l = lenPct[i], ln = l < 0 ? '' : ' · длина ' + Math.round(l * 100) + '%';
    if (S.mode == 'free' || E.pose) return (act[i] < .1 ? 'почти не занята' : 'держит') + ln;
    if (act[i] < .12) return 'почти не занята' + ln; const s = slope(i, S.p) * way;
    return (hold || S.p > .985 || Math.abs(s) < .035 ? 'держит' : s < 0 ? 'сокращается' : 'растягивается под нагрузкой') + ln;
  }
  let rowAt = 0;
  function drawRows(t) { if (t - rowAt < 120) return; rowAt = t; for (const r of rows) { const v = Math.round(act[r.i] * 100); r.em.textContent = v + '%'; r.bar.style.width = v + '%'; r.sm.textContent = state(r.i); } }

  // ---------- свободный режим
  const SL = [['el', 'Подъём руки', 5, 170, '°', 'вниз', 'над головой'], ['pl', 'Направление', -90, 120, '°', 'назад', 'к груди'], ['rot', 'Вращение плеча', -80, 90, '°', 'внутрь', 'наружу'], ['elb', 'Сгиб локтя', 0, 140, '°', 'прямой', 'согнут'], ['pro', 'Поворот кисти', 0, 150, '°', 'вверх', 'вниз'], ['sh', 'Высота лопаток', -1, 1, '%', 'опущены', 'подняты'], ['ret', 'Сведение лопаток', -1, 1, '%', 'разведены', 'сведены'], ['lean', 'Наклон корпуса', -90, 90, '°', 'на спине', 'в наклоне'], ['kg', 'Вес в руке', 0, 20, ' кг', 'пусто', '20 кг']];
  $('free').innerHTML = `<p style="margin:16px 0 0;font-size:15px">Тащите красные точки на модели или двигайте ползунки. Программа сама посчитает, какие мышцы удержат вес.</p><div class="two">` + SL.map(([k, n, a, b, u, l, r]) => `<label for="f_${k}">${n}<output id="o_${k}"></output><input type="range" id="f_${k}" min="${a}" max="${b}" step="${u == '%' ? .02 : 1}"><small><span>${l}</span><span>${r}</span></small></label>`).join('') + `</div><label for="f_load">Куда тянет нагрузка<select id="f_load">${Object.entries(LOADS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label><div class="act"><button id="reset">Сбросить позу</button><button id="undo">Отменить</button></div>`;
  const past = []; let calc = true;
  const save = () => { past.push(JSON.stringify(S.free)); if (past.length > 40) past.shift(); };
  function syncFree() { for (const [k, , , , u] of SL) { $('f_' + k).value = S.free[k]; $('o_' + k).textContent = u == '%' ? Math.round(S.free[k] * 100) + '%' : Math.round(S.free[k]) + u; } $('f_load').value = S.free.load; calc = dirty = true; }
  for (const [k] of SL) { const i = $('f_' + k); i.onpointerdown = save; i.oninput = () => { S.free[k] = +i.value; syncFree(); }; }
  $('f_load').onchange = e => { save(); S.free.load = e.target.value; syncFree(); };
  $('reset').onclick = () => { save(); S.free = { el: 12, pl: 0, rot: 0, elb: 8, pro: 60, sh: 0, ret: 0, lean: 0, kg: 5, load: 'down' }; syncFree(); };
  $('undo').onclick = () => { if (past.length) { S.free = JSON.parse(past.pop()); syncFree(); } };
  $('mode').onclick = e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.m); };
  function setMode(m) {
    if (m == 'free' && S.mode == 'ex' && E) { const p = poseAt(E, S.p); for (const k of ['el', 'pl', 'rot', 'elb', 'pro', 'sh', 'ret', 'lean']) S.free[k] = +p[k].toFixed(2); }
    S.mode = m; press('mode', m); $('ex').hidden = m != 'ex'; $('free').hidden = m == 'ex'; $('play').hidden = m != 'ex'; $('kE').hidden = $('kW').hidden = m == 'ex';
    syncFree(); buildList(); dirty = true;
  }
  // перетаскивание локтя и кисти
  const ray = new T3.Raycaster(), inv = new T3.Matrix4();
  function onSphere(ev, c, r, now) { // ближайшая к текущему положению точка пересечения луча со сферой, в координатах тела
    const b = R.domElement.getBoundingClientRect(); ray.setFromCamera({ x: (ev.clientX - b.left) / b.width * 2 - 1, y: 1 - (ev.clientY - b.top) / b.height * 2 }, cam);
    inv.copy(body.matrixWorld).invert(); const o = ray.ray.origin.clone().applyMatrix4(inv), d = ray.ray.direction.clone().transformDirection(inv), O = o.toArray(), Dv = d.toArray();
    const m = Kin.dot(Kin.sub(c, O), Dv), q = Kin.add(O, Kin.mul(Dv, m)), h = Kin.len(Kin.sub(q, c)); if (h >= r) return Kin.norm(Kin.sub(q, c));
    const s = Math.sqrt(r * r - h * h), A = Kin.add(q, Kin.mul(Dv, -s)), B = Kin.add(q, Kin.mul(Dv, s)); return Kin.norm(Kin.sub(Kin.len(Kin.sub(A, now)) < Kin.len(Kin.sub(B, now)) * 1.15 ? A : B, c));
  }
  const drag = (id, f) => { const k = $(id).firstChild; k.onpointerdown = e => { save(); k.setPointerCapture(e.pointerId); k.onpointermove = f; }; k.onpointerup = k.onpointercancel = () => k.onpointermove = null; };
  drag('kE', ev => { const c = rig.app(X[3], J.GH), d = onSphere(ev, c, Kin.len(Kin.sub(J.EL, J.GH)), rig.app(X[3], J.EL)), F = S.free; const e = Math.acos(clamp(-d[1], -1, 1)) / Kin.D; F.el = clamp(e, 5, 170); if (e > 6) { let p = Math.atan2(d[2], -d[0]) / Kin.D; if (p < -120) p += 360; F.pl = clamp(p > 180 ? 120 : p, -90, 120); } syncFree(); });
  drag('kW', ev => { const c = rig.app(X[3], J.EL), d = onSphere(ev, c, Kin.len(Kin.sub(J.UH, J.EL)), rig.app(X[5], J.UH)), F = S.free, h = X.dir; const ax = Kin.cross([0, -1, 0], h), an = Math.acos(clamp(-h[1], -1, 1)), f = Kin.len(ax) < 1e-4 ? d : Kin.qrot(Kin.qax(ax, -an), d); F.elb = clamp(Math.acos(clamp(-f[1], -1, 1)) / Kin.D, 0, 140); if (F.elb > 12) F.rot = clamp(Math.atan2(-f[0], f[2]) / Kin.D, -80, 90); syncFree(); });

  // ---------- подписи на модели
  const anchors = {}; { const mb = view('mb'), ma = view('ma'), mo = view('mo'); MU.forEach((m, i) => { if (!INFO[m.key]) return; const c = []; for (let v = m.v0; v < m.v0 + m.n; v++) c.push([ma[v * 4 + 1] * (1 - Math.abs(ma[v * 4 + 2] / 255 - .45)) * (ma[v * 4 + 3] < 90 ? 1 : .1), v]); c.sort((a, b) => b[0] - a[0]); anchors[m.key] = []; for (const [, v] of c.slice(0, Math.max(60, m.n >> 1))) { const p = [mpos[v * 3], mpos[v * 3 + 1], mpos[v * 3 + 2]]; if (anchors[m.key].every(q => Kin.len(Kin.sub(q.p, p)) > 26)) anchors[m.key].push({ p, o: [mo[v * 3] / 127, mo[v * 3 + 1] / 127, mo[v * 3 + 2] / 127], w: [...w.slice(v * 6, v * 6 + 6)].map(x => x / 255), T: ma[v * 4] / 4 }); if (anchors[m.key].length > 9) break; } }); }
  const idRT = new T3.WebGLRenderTarget(4, 4), px = { w: 0, h: 0, d: null }; let idAt = 0; const lab = {};
  function idPass() {
    const s = R.getSize(new T3.Vector2()), W = Math.max(2, s.x >> 1), H = Math.max(2, s.y >> 1); if (px.w != W || px.h != H) { idRT.setSize(W, H); px.w = W; px.h = H; px.d = new Uint8Array(W * H * 4); }
    const swap = []; scene.traverse(o => { if (o.isMesh) { swap.push([o, o.material, o.visible]); if (ghosts.includes(o)) o.visible = false; else o.material = o.userData.id; } });
    const sh = R.shadowMap.enabled; R.shadowMap.autoUpdate = false; R.setRenderTarget(idRT); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(idRT, 0, 0, W, H, px.d); R.setRenderTarget(null); R.shadowMap.autoUpdate = true; swap.forEach(([o, m, v]) => { o.material = m; o.visible = v; });
  }
  const idOf = (x, y) => { const a = Math.round(x / 2), b = px.h - 1 - Math.round(y / 2); return a < 0 || b < 0 || a >= px.w || b >= px.h ? 0 : px.d[(b * px.w + a) * 4]; };
  const pv = new T3.Vector3(), scr = p => { pv.set(p[0], p[1], p[2]).applyMatrix4(halves[0].g.matrixWorld).project(cam); return [(pv.x + 1) / 2 * el.clientWidth, (1 - pv.y) / 2 * el.clientHeight]; };
  const surf = a => { const p = Kin.add(a.p, Kin.mul(a.o, a.T * U.uMass.value)); return rig.skin(X, p, a.w); };
  function labels(t, dt) {
    const W = el.clientWidth, H = el.clientHeight; if (t - idAt > 140) { idAt = t; idPass();
      const score = i => S.color == 'work' ? act[i] : S.color == 'length' ? Math.abs(lenPct[i] - .5) * 1.6 : .5;
      const list = MU.map((m, i) => i).filter(i => INFO[MU[i].key] && U.uVis.value[i] == 1 && (S.sel ? MU[i].key == S.sel : score(i) > .28));
      for (const k in lab) { lab[k].was = lab[k].on; lab[k].on = false; }
      for (const i of list) { const k = MU[i].key; let best = null; const an = anchors[k], old = lab[k] && lab[k].a; const vis = a => { const [x, y] = scr(surf(a)); return idOf(x, y) == i + 1 && idOf(x + 4, y) == i + 1 && idOf(x, y + 4) == i + 1; }; if (old && vis(old)) best = old; else best = an.find(vis); if (best) { lab[k] = lab[k] || {}; lab[k].a = best; if (!lab[k].was) lab[k].y = undefined; lab[k].on = true; lab[k].s = score(i); lab[k].i = i; } } }
    const max = small.matches ? 4 : 7, on = Object.entries(lab).filter(([, l]) => l.on).sort((a, b) => b[1].s - a[1].s).slice(0, max); let svg = '';
    const host = $('labels'); for (const b of host.children) b.dataset.k && !on.some(([k]) => k == b.dataset.k) && (b.hidden = true);
    const sides = [[], []]; const cx = W / 2; for (const [k, l] of on) { l.p = scr(surf(l.a)); if (l.side === undefined || Math.abs(l.p[0] - cx) > 40) l.side = l.p[0] < cx ? 0 : 1; sides[l.side].push([k, l]); }
    const top = small.matches ? 98 : 116, bot = H - (small.matches ? 132 : 150), gap = small.matches ? 28 : 34;
    sides.forEach((s, sd) => {
      s.sort((a, b) => a[1].p[1] - b[1].p[1]); let y = top; const ys = s.map(([, l]) => y = Math.max(y + 0, Math.min(l.p[1] - 14, bot)) + gap).map(v => v - gap); for (let j = ys.length - 1, lim = bot; j >= 0; j--) { ys[j] = Math.min(ys[j], lim); lim = ys[j] - gap; }
      s.forEach(([k, l], j) => {
        let b = l.el; if (!b) { b = l.el = document.createElement('button'); b.dataset.k = k; b.innerHTML = (INFO[k].l || INFO[k].n) + '<i></i>'; b.onclick = () => pick(k); host.append(b); } b.hidden = false; b.lastChild.textContent = S.color == 'work' ? Math.round(act[l.i] * 100) + '%' : '';
        const bw = b.offsetWidth, reach = small.matches ? 8 : Math.max(14, Math.min(W * .5 - 330, 90)), tx = sd ? W - bw - reach : reach; l.y = l.y === undefined || calm ? ys[j] : lerp(l.y, ys[j], Math.min(1, dt * 14)); if (Math.abs(l.y - ys[j]) > .5) dirty = true;
        b.style.transform = `translate(${tx}px,${l.y}px)`; const x0 = sd ? tx : tx + bw; svg += `<path d="M${x0} ${l.y + 14}L${l.p[0]} ${l.p[1]}" stroke="#fff" stroke-opacity=".6" fill="none"/><circle cx="${l.p[0]}" cy="${l.p[1]}" r="3.5" fill="#fff"/>`;
      });
    });
    $('lines').innerHTML = svg;
    if (S.mode == 'free') { const e = scr(rig.app(X[3], J.EL)), q = scr(rig.app(X[5], J.UH)); $('kE').style.transform = `translate(${e[0]}px,${e[1]}px)`; $('kW').style.transform = `translate(${q[0]}px,${q[1]}px)`; }
  }
  let down; R.domElement.addEventListener('pointerdown', e => down = [e.clientX, e.clientY]);
  R.domElement.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const b = el.getBoundingClientRect(); idPass(); const i = idOf(e.clientX - b.left, e.clientY - b.top) - 1; if (i >= 0 && INFO[MU[i].key]) pick(MU[i].key); else if (S.sel) pick(S.sel); });

  // ---------- проигрывание
  let frames = 0, fresh = false, clock = 0, way = 1, hold = false, dirty = true, last = 0;
  const icon = () => { $('go').querySelector('path').setAttribute('d', S.play ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M5 2l13 8-13 8z'); $('go').setAttribute('aria-label', S.play ? 'Пауза' : 'Играть'); };
  $('go').onclick = () => { S.play = !S.play; if (S.play) { const u = Math.acos(1 - 2 * S.p) / Math.PI; clock = way > 0 ? u * .42 : .5 + (1 - u) * .42; } icon(); };
  $('scrub').oninput = e => { const v = e.target.value / 1000; way = v >= S.p ? 1 : -1; S.p = v; S.play = false; hold = false; icon(); dirty = true; };
  $('spd').onclick = () => { S.spd = { 1: .5, .5: .25, .25: 1 }[S.spd]; $('spd').textContent = { 1: '1×', .5: '½×', .25: '¼×' }[S.spd]; };
  $('massR').value = S.mass; $('massR').oninput = e => { S.mass = +e.target.value; paint(); };
  addEventListener('keydown', e => { if (e.target.matches('input,select,button')) return; if (e.key == ' ') { e.preventDefault(); $('go').click(); } });
  const ease = u => (1 - Math.cos(Math.PI * clamp(u, 0, 1))) / 2;
  function step(t) {
    requestAnimationFrame(step); const dt = Math.min(.05, (t - last) / 1000); last = t; if (document.hidden) return;
    if (S.mode == 'ex') {
      if (S.play) { clock = (clock + dt * S.spd / (E.d * 2.2)) % 1; const c = clock; if (c < .42) { S.p = ease(c / .42); way = 1; hold = false; } else if (c < .5) { S.p = 1; hold = true; } else if (c < .92) { S.p = 1 - ease((c - .5) / .42); way = -1; hold = false; } else { S.p = 0; hold = true; } $('scrub').value = S.p * 1000; dirty = true; }
      const ec = S.play && way < 0 && !hold && !E.pose ? .72 : 1; for (let i = 0; i < NM; i++) want[i] = actAt(E, i, S.p) * ec;
      $('phase').textContent = E.pose ? (S.p > .97 ? 'Пик напряжения' : way > 0 ? 'Напрягаем' : 'Отпускаем') : S.p > .985 ? 'Верхняя точка' : S.p < .015 ? 'Старт' : way > 0 ? 'Усилие' : 'Возврат';
      if (dirty) applyPose(poseAt(E, S.p));
    } else if (dirty) {
      const F = S.free; if (calc) { calc = false; const g = toTorso([0, -1, 0], F.lean), r = rig.activations(F, { f: loadDir(), g }, F.kg); for (let i = 0; i < NM; i++) want[i] = r.a[i]; } applyPose(F);
    }
    let mv = 0; for (let i = 0; i < NM; i++) { const d = want[i] - act[i]; act[i] += d * (calm ? 1 : Math.min(1, dt * 11)); mv = Math.max(mv, Math.abs(d)); U.uAct.value[i] = act[i]; } if (mv > .004) dirty = true;
    if (fly) { const u = ease((t - fly.s) / 700); const a = fly.p0.clone().sub(fly.t0), b = fly.p.clone().sub(fly.t), sa = new T3.Spherical().setFromVector3(a), sb = new T3.Spherical().setFromVector3(b); let dth = sb.theta - sa.theta; if (dth > Math.PI) dth -= 2 * Math.PI; if (dth < -Math.PI) dth += 2 * Math.PI; ctl.target.lerpVectors(fly.t0, fly.t, u); cam.position.setFromSpherical(new T3.Spherical(lerp(sa.radius, sb.radius, u), lerp(sa.phi, sb.phi, u), sa.theta + dth * u)).add(ctl.target); if (u >= 1) fly = null; dirty = true; }
    ctl.update(); drawRows(t); if (!dirty && (fresh || t - idAt < 150)) return; dirty = false; if (mv > .004 || fly) queueMicrotask(() => dirty = true);
    const was = idAt; scene.updateMatrixWorld(); R.render(scene, cam); labels(t, dt); fresh = idAt != was; frames++; // в простое кадры не рисуются
  }
  // на телефоне слои и масса уходят со сцены в панель
  const place = () => { if (small.matches) $('mode').after($('layer'), $('mass')); else $('color').after($('layer'), $('mass')); }; place(); small.addEventListener('change', place);
  const size = () => { const W = el.clientWidth, H = el.clientHeight; R.setPixelRatio(Math.min(devicePixelRatio, small.matches ? 2 : 2)); R.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); dirty = true; };
  size(); setEx(S.ex); setMode(S.mode); setView(S.mode == 'ex' ? E.view : 'back34', true); paint(); icon(); drawEx();
  const ro = new ResizeObserver(() => { size(); if (vw) setView(vw, true); }); ro.observe(el);
  $('wait').remove(); requestAnimationFrame(step);
  window.claude?.hot?.snapshot(() => S);
  window.__app = { S, rig, setEx, setMode, setView, paint, pick, syncFree, get X() { return X; }, get frames() { return frames; }, act, el, cam, ctl, size, frame() { dirty = true; } };
}
const start = d => boot(d).catch(e => { console.error(e); const w = $('waitT'); if (w) w.parentNode.textContent = 'Модель не запустилась. Нужен браузер с WebGL 2: обновите его или откройте страницу на другом устройстве.'; });
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
