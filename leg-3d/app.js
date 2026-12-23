{
const $ = id => document.getElementById(id), { clamp, lerp, sst } = Kin, M = window.MODEL, T3 = THREE;
const small = matchMedia('(max-width:820px)'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const MU = M.muscles, NM = MU.length, IX = Object.fromEntries(MU.map((m, i) => [m.key, i])), OUTER = ['gmaxU', 'gmaxL', 'tfl', 'sart', 'recF', 'gasM', 'gasL', 'semt', 'bicL', 'grac', 'gmed', 'vasL'];
const S = { mode: 'ex', ex: 'squat', play: !calm, spd: 1, p: 1, color: 'work', layer: 'all', mass: 45, sel: null, hide: [], free: { hf: 45, ab: 4, hr: 0, kf: 60, df: 5, lean: 0, kg: 20, load: 'two' } };
// сила на ногу: куда, к чему приложена; опора считает вес тела 75 кг плюс вес из ползунка
const LOADS = { two: ['Стою на двух ногах', 'sole'], one: ['Стою на одной ноге', 'sole'], toes: ['Стою на носках', 'ball'], plate: ['Жму платформу двумя ногами', 'sole'], legx: ['Сижу в тренажёре, разгибаю колено', 'shin'], legc: ['Сижу в тренажёре, сгибаю колено', 'shin'], down: ['Утяжелитель на голени: вниз', 'shin', [0, -1, 0]], front: ['Блок спереди тянет вперёд', 'shin', [0, 0, 1]], back: ['Блок сзади тянет назад', 'shin', [0, 0, -1]], inn: ['Блок тянет внутрь', 'shin', [1, 0, 0]], out: ['Блок тянет наружу', 'shin', [-1, 0, 0]] };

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
  keyL.castShadow = true; keyL.shadow.mapSize.set(2048, 2048); Object.assign(keyL.shadow.camera, { left: -11, right: 11, top: 12, bottom: -11, near: 1, far: 60 }); keyL.shadow.bias = -.0006; keyL.shadow.normalBias = .035; keyL.shadow.radius = 5;

  const PIV = rig.HP, lean = new T3.Group(), body = new T3.Group(); body.scale.setScalar(.01); body.position.set(0, -PIV[1] / 100, -PIV[2] / 100); lean.add(body); scene.add(lean);

  // ---------- материал мышц: двойные кватернионы + натянутые волокна + масса
  const mkTex = () => { const t = new T3.DataTexture(new Float32Array(K * N * 4), K, N, T3.RGBAFormat, T3.FloatType); t.magFilter = t.minFilter = T3.NearestFilter; return t; };
  const arr = v => new Float32Array(NM).fill(v), col = new Float32Array(NM * 3).fill(.62);
  MU.forEach((m, i) => { const c = new T3.Color(INFO[m.key] ? INFO[m.key].c : '#b9a99c').convertSRGBToLinear(); c.toArray(col, i * 3); });
  const BIAS = { gmaxU: 12, gmaxL: 12, gmed: 5, tfl: 9, sart: 7, recF: 5, vasL: 3, vasM: 3, bicL: 4, semt: 4, grac: 4, gasM: 5, gasL: 5, sol: 2, addL: 2, erec: 4 };
  const own = () => ({ uT: { value: mkTex() }, uR: { value: [0, 1, 2, 3, 4, 5].map(() => new T3.Vector4(0, 0, 0, 1)) }, uD: { value: [0, 1, 2, 3, 4, 5].map(() => new T3.Vector4()) }, uAct: { value: arr(0) }, uLen: { value: arr(.5) } }), UH = [own(), own()];
  const U = { uMass: { value: .3 }, uVis: { value: arr(1) }, uSel: { value: arr(0) }, uCol: { value: col }, uMode: { value: 0 }, uBias: { value: Float32Array.from(MU, m => (BIAS[m.key] || 0) / 100) }, uHas: { value: Float32Array.from(MU, m => m.strands[1] ? 1 : 0) } };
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
  const patch = (m, pass, frag, h) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, U, UH[h], { uPass: { value: pass } }); s.vertexShader = VS + s.vertexShader.replace('#include <beginnormal_vertex>', 'prep();vec3 objectNormal=qr(gQ,normal);').replace('#include <begin_vertex>', (m.isMeshDepthMaterial || m.isMeshBasicMaterial ? 'prep();' : '') + 'vec3 transformed=flesh(position);').replace('#include <project_vertex>', '#include <project_vertex>\n' + (m.isMeshDepthMaterial ? KILL.replace('uBias[gI]', '0.') : KILL)); if (frag) s.fragmentShader = frag(s.fragmentShader); }; m.customProgramCacheKey = () => m.type + pass; return m; };
  const FIB = `varying float vS,vA,vTn,vM,vTt;uniform float uMode,uLen[${NM}],uSel[${NM}],uMass;uniform vec3 uCol[${NM}];
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float fib(){float s=vS+n1(vTt*7.+floor(vS*.12)*3.)*1.6,w=fwidth(s);return n1(s*.22)*.42*(1.-smoothstep(1.5,4.,w))+n1(s*.62+9.)*.34*(1.-smoothstep(.55,1.5,w))+n1(s*1.7+31.)*.24*(1.-smoothstep(.2,.55,w));}
`;
  const muscleMat = h => patch(new T3.MeshStandardMaterial({ roughness: .68, side: T3.DoubleSide }), 0, f => FIB + f.replace('#include <color_fragment>', `
 int id=int(vM+.5);float fb=fib();vec3 clay=vec3(.50,.415,.355),c;float glow=0.;
 if(uMode<.5){float a=smoothstep(.04,1.,vA);c=mix(clay,vec3(.86,.36,.26),smoothstep(0.,.32,a));c=mix(c,vec3(.80,.055,.025),smoothstep(.25,.8,a));glow=a*a*.34;}
 else if(uMode<1.5){float l=uLen[id];if(l<0.)c=clay*.8;else c=l<.5?mix(vec3(.80,.06,.03),clay,smoothstep(.04,.5,l)):mix(clay,vec3(.03,.22,.80),smoothstep(.5,.96,l));}
 else c=uCol[id];
 float tn=smoothstep(.35,.85,vTn);c=mix(c,mix(vec3(.80,.74,.64),c,.22),tn*.85);
 c*=mix(.58,1.2,fb)*mix(1.,.94,tn);c=mix(c,c*.32,step(.5,-uSel[id]));glow*=step(-.5,uSel[id]);
 diffuseColor.rgb=c;`).replace('#include <normal_fragment_maps>', `
 {vec3 sp=-vViewPosition,dx=dFdx(sp),dy=dFdy(sp);float h=fb*(1.-tn*.7)*(.016+.02*uMass);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 g=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize(abs(dt)*normal-g);}`)
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.,.13,.04)*glow+vec3(.10,.09,.07)*max(uSel[id],0.);'), h);
  const ghostMat = h => patch(new T3.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .8 }), 1, f => FIB + f.replace('#include <color_fragment>', 'diffuseColor.rgb=vec3(.55,.72,.70);').replace('#include <output_fragment>', 'float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.2);diffuseColor.a=.05+fr*.42;\n#include <output_fragment>'), h);
  const depthMat = h => patch(new T3.MeshDepthMaterial({ depthPacking: T3.RGBADepthPacking, side: T3.DoubleSide }), 0, null, h);
  const idMat = h => patch(new T3.MeshBasicMaterial({ side: T3.DoubleSide }), 0, f => 'varying float vM;\n' + f.replace('#include <output_fragment>', 'gl_FragColor=vec4((vM+1.)/255.,0.,0.,1.);'), h), idBone = new T3.MeshBasicMaterial({ color: 0 });

  const mg = new T3.BufferGeometry(), at = (n, a, c, nz) => mg.setAttribute(n, new T3.BufferAttribute(a, c, nz)), w = view('mw'), nv = w.length / 6, w0 = new Uint8Array(nv * 4), w1 = new Uint8Array(nv * 4);
  for (let i = 0; i < nv; i++) for (let a = 0; a < 3; a++) { w0[i * 4 + a] = w[i * 6 + a]; w1[i * 4 + a] = w[i * 6 + 3 + a]; }
  const mpos = pos('mp'); at('position', mpos, 3); at('normal', unit('mn'), 3); at('mo', unit('mo'), 3); at('w0', w0, 4, true); at('w1', w1, 4, true); at('ma', view('ma'), 4, true); at('mb', view('mb'), 4); at('ms', view('ms'), 1); mg.setIndex(new T3.BufferAttribute(view('mi'), 1));

  const boneMat = new T3.MeshStandardMaterial({ color: 0xd9c9aa, roughness: .62 }), cartMat = new T3.MeshStandardMaterial({ color: 0x9fb3ab, roughness: .5 }), steel = new T3.MeshStandardMaterial({ color: 0x20292b, roughness: .35, metalness: .6 }), chrome = new T3.MeshStandardMaterial({ color: 0xc9d2d2, roughness: .25, metalness: .7 });
  const bg = n => { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(pos('b' + n + 'p'), 3)); g.setAttribute('normal', new T3.BufferAttribute(unit('b' + n + 'n'), 3)); g.setIndex(new T3.BufferAttribute(view('b' + n + 'i'), 1)); return g; };
  const mesh = (g, m, p, id) => { const x = new T3.Mesh(g, m); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; x.userData.id = id || idBone; p.add(x); return x; };
  // торс и руки — полупрозрачный силуэт: видно наклон корпуса и хват, но внимание остаётся на ногах
  const veil = new T3.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .8 }); veil.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vec3(.60,.76,.74);').replace('#include <output_fragment>', 'float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),1.8);diffuseColor.a=.035+fr*.30;\n#include <output_fragment>'); };
  const veils = [], ghosts = [], ghost = (g, p) => { const x = new T3.Mesh(g, veil); x.frustumCulled = false; x.renderOrder = 6; p.add(x); veils.push(x); return x; };
  mesh(bg('Pc'), boneMat, body); ghost(bg('Gc'), body);
  const geo = [bg('P'), bg('F'), bg('K'), bg('T'), bg('A'), bg('D')], gT = bg('Gp'), gA = bg('Ga'), gF = bg('Gf');
  const cyl = (r, h, m, r2) => { const x = new T3.Mesh(new T3.CylinderGeometry(r2 || r, r, h, 32), m); x.castShadow = x.receiveShadow = true; x.userData.id = idBone; return x; };
  const box = (a, b, c, m) => { const x = new T3.Mesh(new T3.BoxGeometry(a / 100, b / 100, c / 100), m); x.castShadow = x.receiveShadow = true; x.userData.id = idBone; return x; };
  const halves = [1, -1].map((sx, hi) => {
    const g = new T3.Group(); g.scale.x = sx; body.add(g); const h = { g, b: [] };
    for (let i = 0; i < 6; i++) { h.b[i] = mesh(geo[i], boneMat, g); h.b[i].matrixAutoUpdate = false; }
    const m = mesh(mg, muscleMat(hi), g, idMat(hi)); m.customDepthMaterial = depthMat(hi); const gh = mesh(mg, ghostMat(hi), g); gh.castShadow = false; gh.renderOrder = 5; gh.visible = false; ghosts.push(gh);
    ghost(gT, g); h.arm = ghost(gA, g); h.fore = ghost(gF, g); h.arm.matrixAutoUpdate = h.fore.matrixAutoUpdate = false;
    h.db = new T3.Group(); h.db.add(cyl(14, 150, chrome)); for (const s of [-1, 1]) { const a = cyl(56, 36, steel), b = cyl(46, 26, steel); a.position.y = s * 86; b.position.y = s * 116; h.db.add(a, b); } g.add(h.db);
    h.cab = cyl(4, 1, chrome); h.cuff = cyl(47, 46, steel, 50); g.add(h.cab, h.cuff); return h;
  });
  // штанга, скамья, упоры — в мировых координатах (1 = 10 см)
  const pad = new T3.MeshStandardMaterial({ color: 0x0f3033, roughness: .85 }), disc = steel.clone(); disc.transparent = true; const world = new T3.Group(); scene.add(world);
  const bar = new T3.Group(); { const b = cyl(.14, 21, chrome); bar.add(b); for (const s of [-1, 1]) for (const [r, w, x] of [[2.25, .42, 6.9], [2.25, .42, 7.4], [1.6, .3, 7.8]]) { const p = cyl(r, w, disc); p.position.y = s * x; bar.add(p); } bar.rotation.z = Math.PI / 2; world.add(bar); }
  const seat = box(440, 80, 420, pad), backR = box(460, 640, 70, pad), step_ = box(620, 90, 260, steel), plate = box(700, 30, 420, steel), roll = cyl(.42, 4.6, pad), roll2 = cyl(.42, 4.6, pad), padL = box(30, 90, 150, pad), padR = box(30, 90, 150, pad); roll.rotation.z = roll2.rotation.z = Math.PI / 2;
  const props = { seat, backR, step_, plate, roll, roll2, padL, padR }; Object.values(props).forEach(p => world.add(p));
  const floor = new T3.Mesh(new T3.CircleGeometry(14, 64), new T3.ShadowMaterial({ opacity: .34 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.userData.id = idBone; floor.userData.skip = true; scene.add(floor);
  const ring = new T3.Mesh(new T3.RingGeometry(9.9, 10, 96), new T3.MeshBasicMaterial({ color: 0x8fc4bf, transparent: true, opacity: .28, side: T3.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .01; ring.userData.skip = true; scene.add(ring);
  const arrow = new T3.Group(); { const m = new T3.MeshBasicMaterial({ color: 0xffd9d2 }), s = new T3.Mesh(new T3.CylinderGeometry(.08, .08, 1.5, 12), m), c = new T3.Mesh(new T3.ConeGeometry(.26, .6, 20), m); s.position.y = .75; c.position.y = 1.75; arrow.add(s, c); [s, c].forEach(x => x.userData.id = idBone); scene.add(arrow); }

  // ---------- поза -> сцена
  // st = { root:{lean,y,z}, P:[правая, левая] }
  const act = new Float64Array(NM), act2 = new Float64Array(NM), want = new Float64Array(NM), want2 = new Float64Array(NM), lenPct = new Float64Array(NM).fill(-1); let X, cur, XX = [], leanNow = 0;
  const V = a => new T3.Vector3(a[0], a[1], a[2]), Y = new T3.Vector3(0, 1, 0), Qt = q => new T3.Quaternion(...q), ONE = new T3.Vector3(1, 1, 1);
  const TOP = J.HJ[1], W = p => Kin.app0(rig.root(cur.root), p), WS = p => W(p).map(v => v / 100);
  const mirror = p => [-p[0], p[1], p[2]];
  function applyPose(st) {
    cur = st;
    for (let h = 0; h < 2; h++) {
      const same = h && st.P[1] === st.P[0], u = UH[h], L = new Float64Array(N); let x;
      if (same) { x = XX[0]; u.uT.value.image.data.set(UH[0].uT.value.image.data); u.uLen.value.set(UH[0].uLen.value); }
      else { x = rig.solve(st.P[h]); rig.offsets(x, u.uT.value.image.data, L); const mean = rig.byMuscle(L); MU.forEach((m, i) => { const l = M.rom[i] ? clamp((mean[i] - M.rom[i][0]) / (M.rom[i][1] - M.rom[i][0]), 0, 1) : -1; u.uLen.value[i] = l; if (!h) lenPct[i] = l; }); }
      XX[h] = x; u.uT.value.needsUpdate = true;
      for (let i = 0; i < 6; i++) { u.uR.value[i].fromArray(x[i].q); u.uD.value[i].fromArray(x[i].d); const m = halves[h].b[i]; m.matrix.compose(V(x[i].t), Qt(x[i].q), ONE); m.matrixWorldNeedsUpdate = true; }
    }
    X = XX[0]; leanNow = st.root.lean; lean.rotation.x = leanNow * Kin.D; lean.position.set(0, st.root.y / 100, st.root.z / 100); gear();
  }
  // руки силуэта: двухзвенная цепь плечо — локоть — кисть
  const la = Kin.len(Kin.sub(J.EL, J.GH)), lf = Kin.len(Kin.sub(J.GR, J.EL));
  function reach(h, target, pole) { // всё в системе таза, правая половина
    const s = J.GH; let d = Kin.sub(target, s), l = clamp(Kin.len(d), 80, (la + lf) * .995); d = Kin.norm(d); const a = (la * la - lf * lf + l * l) / (2 * l), b = Math.sqrt(Math.max(0, la * la - a * a)), n = Kin.norm(Kin.sub(pole, Kin.mul(d, Kin.dot(pole, d)))), e = Kin.add(s, Kin.add(Kin.mul(d, a), Kin.mul(n, b))), t = Kin.add(s, Kin.mul(d, l));
    const put = (m, p0, p1, q0, q1) => { const q = new T3.Quaternion().setFromUnitVectors(V(Kin.norm(Kin.sub(p1, p0))), V(Kin.norm(Kin.sub(q1, q0)))), o = V(p0).applyQuaternion(q); m.matrix.compose(V(q0).sub(o), q, ONE); m.matrixWorldNeedsUpdate = true; };
    put(h.arm, J.GH, J.EL, s, e); put(h.fore, J.EL, J.GR, e, t); return t;
  }
  const place3 = (o, p, rx = 0) => { o.visible = true; o.position.set(p[0] / 100, p[1] / 100, p[2] / 100); o.rotation.x = rx; };
  function gear() {
    const free = S.mode == 'free', eq = free ? null : E.eq, r = rig.root(cur.root), un = p => rig.unroot(r, p), ln = leanNow * Kin.D, sh = W(J.GH), gx = J.GH[0];
    const thin = eq == 'hip' || eq == 'hands' && Math.abs(cam.position.x - ctl.target.x) > .82 * cam.position.distanceTo(ctl.target); disc.opacity = thin ? .16 : 1; disc.depthWrite = !thin; bar.visible = false; Object.values(props).forEach(p => p.visible = false); halves.forEach(h => h.db.visible = h.cab.visible = h.cuff.visible = false);
    let hand = [gx - 60, 790, 60], pole = [-.3, 0, -1];
    if (eq == 'back') { const p = W([0, 1452, -72]); place3(bar, p); hand = un([gx - 190, p[1], p[2]]); pole = [-.2, -1, -.6]; }
    if (eq == 'hands') { const z = lerp(sh[2], 92, .8), y = sh[1] - Math.sqrt(Math.max(0, ((la + lf) * .985) ** 2 - (sh[2] - z) ** 2)); place3(bar, [0, y, z]); hand = un([gx - (E.id == 'sumo' ? -30 : 40), y, z]); }
    if (eq == 'hip') { const p = W([0, 905, 140]); place3(bar, p); hand = un([gx - 90, p[1] + 10, p[2]]); place3(seat, [0, 166, -500]); seat.scale.set(2.2, 4.15, .75); }
    if (eq == 'db') { const y = sh[1] - (la + lf) * .985; hand = un([gx - 45, y, sh[2]]); halves.forEach(h => { h.db.visible = true; h.db.position.set(...hand); h.db.quaternion.setFromUnitVectors(Y, V(rig.unroot({ q: r.q, t: [0, 0, 0] }, [0, 0, 1]))); }); }
    const sitOn = (dy = 100) => { place3(seat, [0, cur.root.y - dy, cur.root.z + 105]); seat.scale.set(1, 1, 1); const b = W([0, 1190, -140]); place3(backR, b, ln); };
    const front = Kin.add(rig.app(X[3], J.AN), Kin.qrot(X[3].q, [0, 45, 62])), rear = Kin.add(rig.app(X[3], J.AN), Kin.qrot(X[3].q, [0, 45, -88]));
    if (eq == 'ext') { sitOn(); place3(roll, [0, ...W(front).slice(1)]); hand = un([gx - 90, cur.root.y - 30, cur.root.z + 10]); }
    if (eq == 'curlS') { sitOn(); place3(roll, [0, ...W(rear).slice(1)]); place3(roll2, [0, ...W(Kin.add(rig.app(X[1], Kin.lerp3(J.HJ, J.KN, .84)), [0, 0, 118])).slice(1)]); hand = un([gx - 90, cur.root.y - 30, cur.root.z + 10]); }
    if (eq == 'curlP') { place3(seat, [0, cur.root.y - 172, cur.root.z + 200]); seat.scale.set(1, 1, 3.2); place3(roll, [0, ...W(rear).slice(1)]); hand = [gx - 40, 1650, 190]; pole = [-1, 0, .3]; }
    if (eq == 'press') { const c = W(rig.app(X[4], Kin.mul(Kin.add(J.HE, J.BA), .5))), n = Kin.qrot(rig.root(cur.root).q, Kin.qrot(X[4].q, [0, -1, 0])); place3(plate, [0, c[1] + n[1] * 17, c[2] + n[2] * 17], Math.atan2(-n[2], -n[1])); plate.scale.set(1, 1, 1); place3(seat, [0, cur.root.y - 128, cur.root.z + 25], -.25); seat.scale.set(1, 1, .8); place3(backR, W([0, 1190, -140]), ln); hand = un([gx - 90, cur.root.y - 60, cur.root.z + 60]); }
    if (eq == 'calf') { place3(step_, [0, 45, 165]); hand = [gx - 60, 1330, 330]; pole = [-.6, -1, 0]; const p = W([0, 1452, -72]); place3(bar, p); hand = un([gx - 190, p[1], p[2]]); pole = [-.2, -1, -.6]; }
    if (eq == 'calfS') { place3(step_, [0, 30, 165]); step_.scale.y = .66; place3(seat, [0, cur.root.y - 100, cur.root.z + 40]); seat.scale.set(1, 1, .8); const k = W(rig.app(X[1], Kin.add(J.KN, [0, 40, 95]))); place3(roll, [0, k[1] + 12, k[2]]); hand = un([gx + 40, k[1] + 60, k[2] - 40]); } else step_.scale.y = 1;
    if (eq == 'abd' || eq == 'add') { sitOn(); if (eq == 'abd') backR.visible = false; const s = eq == 'abd' ? -1 : 1, k = W(rig.app(X[1], Kin.add(J.KN, [s * 92, 50, 0]))); place3(padR, k); place3(padL, mirror(k)); hand = un([gx - 90, cur.root.y - 30, cur.root.z + 10]); }
    if (eq == 'cable') { const h = halves[0], a = rig.app(X[3], Kin.add(J.AN, [0, 40, 0])), to = un([-88, 130, 1050]), d = Kin.sub(to, a), l = Kin.len(d); h.cab.visible = h.cuff.visible = true; h.cab.position.set(...Kin.add(a, Kin.mul(d, .5))); h.cab.scale.y = l; h.cab.quaternion.setFromUnitVectors(Y, V(Kin.norm(d))); h.cuff.position.set(...a); h.cuff.quaternion.set(...X[3].q); hand = un([gx + 40, 1060, 560]); pole = [-.4, -1, 0]; }
    if (eq == 'hyper') { const t = W(rig.app(X[1], Kin.add(Kin.lerp3(J.HJ, J.KN, .32), [0, 0, 150]))); const a = Math.atan2(-Kin.qrot(rig.root(cur.root).q, Kin.qrot(X[1].q, [0, 0, 1]))[1], Kin.qrot(rig.root(cur.root).q, Kin.qrot(X[1].q, [0, 0, 1]))[2]); place3(seat, t, a); seat.scale.set(.9, 3, .22); place3(roll, [0, ...W(rear).slice(1)]); hand = [gx + 110, 1300, 200]; pole = [-1, -.4, 0]; }
    if (eq == 'hang') { hand = un([gx - 60, sh[1] + la + lf - 12, sh[2]]); pole = [-1, 0, .2]; place3(roll, [0, sh[1] + la + lf, sh[2]]); roll.scale.set(.3, 2, .3); } else roll.scale.set(1, 1, 1);
    if (!eq && E && !free && E.pose) { hand = [gx - 70, 930, 110]; pole = [-1, 0, -.4]; }
    halves.forEach(h => reach(h, hand, pole));
    arrow.visible = free; if (free) { const f = loadF(), d = Kin.qrot(r.q, Kin.norm(f.f)), at = W(f.pt); arrow.position.set(...Kin.add(at, Kin.mul(d, f.at == 'shin' ? 70 : -200)).map(v => v / 100)); arrow.quaternion.setFromUnitVectors(Y, V(d)); }
  }
  function loadF() { // сила на ногу в системе таза; в опоре она проходит через центр масс корпуса
    const F = S.free, k = F.load, at = LOADS[k][1], up = toTorso([0, 1, 0], F.lean), N9 = 9.81, x = X || rig.solve(F), g = toTorso([0, -1, 0], F.lean);
    if (k == 'two' || k == 'one' || k == 'toes') {
      const c = [k == 'one' ? -15 : J.HJ[0], J.HJ[1] + (250 * 62 + 470 * F.kg) / (62 + F.kg), J.HJ[2] + 10], h = rig.app(x[4], J.HE), b = rig.app(x[4], J.BA), fw = toTorso([0, 0, 1], F.lean), t = k == 'toes' ? 1 : clamp(Kin.dot(Kin.sub(c, h), fw) / (Kin.dot(Kin.sub(b, h), fw) || 1), .25, .9), pt = Kin.lerp3(h, b, t);
      return { f: Kin.mul(Kin.norm(Kin.sub(c, pt)), (k == 'one' ? 1 : .5) * (62 + F.kg) * N9), at, t, pt, g };
    }
    const pt = at == 'shin' ? rig.app(x[3], J.AN) : rig.sole(x), f = k == 'plate' ? Kin.mul(Kin.norm(Kin.sub(Kin.lerp3(rig.app(x[3], J.KN), J.HJ, .4), pt)), Math.max(1, F.kg) * N9 / 2) : k == 'legx' || k == 'legc' ? Kin.mul(Kin.qrot(x[3].q, [0, 0, k == 'legx' ? -1 : 1]), Math.max(.5, F.kg) * N9 / 2) : Kin.mul(k == 'down' ? up.map(v => -v) : LOADS[k][2], Math.max(.5, F.kg) * N9);
    return { f, at, pt, g, bench: k == 'legx' || k == 'legc' };
  }
  const toTorso = (v, deg) => Kin.qrot(Kin.qax([1, 0, 0], -deg * Kin.D), v);

  // ---------- упражнения
  let E, prof, path;
  const quad = (a, b, c, p) => { const m = 2 * b - (a + c) / 2; return lerp(lerp(a, m, p), lerp(m, c, p), p); }, NS = 24, AK = ['hf', 'ab', 'hr', 'kf', 'df', 'inv', 'toe'];
  const mix = (k, p) => { if (!Array.isArray(k)) return k; const o = {}; for (const n of new Set(k.flatMap(Object.keys))) { const v = k.map(q => q[n] || 0); o[n] = quad(v[0], v[1], v[2], p); } return o; };
  const REST = { hf: 0, ab: 0, hr: 0, kf: 0, df: 0, inv: 0, toe: 0 };
  function buildPath(e) { // стопы стоят на опоре: углы суставов ищет обратная кинематика
    const out = []; let g = e.g || {}, g2 = {};
    for (let i = 0; i <= NS; i++) {
      const p = i / NS, st = { P: [] };
      const foot = (F, r, gs) => { const f = { ...mix(F, p) }; if (e.slide) { const a = (-f.pitch - 90) * Kin.D, s = quad(...e.slide, p); f.y = r.y + s * Math.sin(a) + 120 * Math.cos(a); f.z = r.z + s * Math.cos(a) - 120 * Math.sin(a); } return rig.ik(r, f, gs); };
      if (e.ik) { const q = mix(e.ik, p); st.root = { lean: q.lean, y: TOP - q.d, z: q.z }; st.P[0] = g = foot(e.foot, st.root, g); }
      else { st.root = { lean: e.leans ? quad(...e.leans, p) : e.lean, y: e.y !== undefined ? e.y : TOP - e.d2, z: J.HJ[2] }; st.P[0] = { ...REST, ...mix(e.fk, p) }; }
      st.P[1] = e.foot2 ? (g2 = foot(e.foot2, st.root, g2)) : st.P[0]; out.push(st);
    }
    return out;
  }
  const poseAt = (e, p) => { const u = clamp(p, 0, 1) * NS, i = Math.min(NS - 1, Math.floor(u)), f = u - i, a = path[i], b = path[i + 1], L = (x, y) => { const o = {}; for (const k in x) o[k] = lerp(x[k], y[k], f); return o; }, P0 = L(a.P[0], b.P[0]); return { root: L(a.root, b.root), P: [P0, a.P[1] === a.P[0] ? P0 : L(a.P[1], b.P[1])] }; };
  const lv = (a, p) => p < .5 ? lerp(a[0], a[1], p * 2) : lerp(a[1], a[2], p * 2 - 1);
  const actAt = (e, i, p) => { const a = INFO[MU[i].key] && e.a[MU[i].key]; return a ? lv(a, p) : INFO[MU[i].key] ? .03 : 0; };
  const actAt2 = (e, i, p) => { if (!e.foot2) return actAt(e, i, p); if (typeof e.o == 'number') return actAt(e, i, p) * e.o; const a = e.o && e.o[MU[i].key]; return MU[i].key == 'erec' ? actAt(e, i, p) : a ? lv(a, p) : INFO[MU[i].key] ? .05 : 0; };
  function setEx(id) {
    E = EX.find(e => e.id == id); S.ex = id; path = buildPath(E); prof = []; for (let i = 0; i <= 12; i++) prof.push(rig.byMuscle(rig.lengths(rig.solve(poseAt(E, i / 12).P[0]))));
    try { history.replaceState(null, '', '#' + id); } catch { }
    S.hide = E.hide || []; paint(); setView(E.view); buildList(); drawEx(); dirty = true;
  }
  const slope = (i, p) => { const k = clamp(Math.floor(p * 12), 0, 11); return prof[0][i] ? (prof[k + 1][i] - prof[k][i]) * 12 / prof[0][i] : 0; };

  // ---------- камера
  const VW = { front: ['Спереди', 0, 4], front34: ['¾ спереди', -40, 8], side: ['Сбоку', -90, 4], back34: ['¾ сзади', -142, 8], back: ['Сзади', 180, 6], top: ['', -24, 44] };
  let fly = null, vw;
  // кадр: box = [низ, верх, половина ширины, центр вперёд-назад] в мм, вписывается между верхом сцены и нижней панелью
  let fd = 24; const HI = Math.tan(15 * Kin.D) * 2;
  function aim() { const b = S.mode == 'ex' && E && E.box || [0, 1110, 330, 0], H = R.domElement.clientHeight || 700, top = small.matches ? 96 : 14, use = Math.max(.4, (H - $('dock').offsetHeight - (small.matches ? 10 : 22) - top) / H);
    fd = clamp(Math.max((b[1] - b[0]) / 100 / HI / use, b[2] / 50 / HI / cam.aspect) + (b[2] > 400 ? 2 : 1), 12, 58);
    return new T3.Vector3(0, (b[0] + b[1]) / 200 - ((1 - use) / 2 - top / H) * HI * fd, b[3] / 100); }
  function setView(k, now) {
    vw = k; const [, az, up] = VW[k], a = az * Kin.D, e = up * Kin.D, t = aim(), d = fd;
    const p = new T3.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(d).add(t);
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
      if (m.key == 'core') v = v && !S.sel && S.layer != 'bone' ? .5 : 0; U.uVis.value[i] = v; U.uSel.value[i] = !S.sel ? 0 : m.key == S.sel ? 1 : -1;
    });
    ghosts.forEach(g => g.visible = [...U.uVis.value].some(v => v == .5)); U.uMass.value = S.mass / 100 * .62 - .02; dirty = true; idAt = 0;
  }
  function card() {
    const c = $('card'), k = S.sel; c.hidden = !k; if (!k) return; const m = INFO[k];
    c.innerHTML = `<h2>${m.n}</h2><p>${m.f}</p><dl><dt>Начало</dt><dd>${m.o}</dd><dt>Крепится к</dt><dd>${m.i}</dd><dt>Длина</dt><dd>${m.s}</dd><dt>Чем качать</dt><dd>${m.b}</dd></dl><div class="act"><button data-a="x">Закрыть</button><button data-a="h">Скрыть эту мышцу</button></div>`;
  }
  $('card').onclick = e => { const a = e.target.dataset.a; if (!a) return; if (a == 'h') S.hide = [...S.hide, S.sel]; S.sel = null; card(); paint(); buildList(); };
  function pick(k) { S.sel = S.sel == k ? null : k; S.hide = S.hide.filter(x => x != k); card(); paint(); buildList(); }
  const go = id => { setEx(id); S.p = E.low ? 1 : 0; clock = E.low ? .5 : 0; if (!calm) S.play = true; icon(); };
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
    if (act[i] < .12) return 'почти не занята' + ln; if (M.rom[i] === null) return 'держит'; const s = slope(i, S.p) * way;
    return (hold || !S.play && (S.p < .015 || S.p > .985) || Math.abs(s) < .035 ? 'держит' : s < 0 ? 'сокращается' : 'растягивается под нагрузкой') + ln;
  }
  let rowAt = 0;
  function drawRows(t) { if (t - rowAt < 120) return; rowAt = t; for (const r of rows) { const v = Math.round(act[r.i] * 100); r.em.textContent = v + '%'; r.bar.style.width = v + '%'; r.sm.textContent = state(r.i); } }

  // ---------- свободный режим
  const SL = [['hf', 'Бедро вперёд', -20, 125, '°', 'назад', 'к животу'], ['ab', 'Бедро в сторону', -20, 45, '°', 'внутрь', 'наружу'], ['hr', 'Поворот бедра', -35, 45, '°', 'внутрь', 'наружу'], ['kf', 'Сгиб колена', 0, 140, '°', 'прямое', 'согнуто'], ['df', 'Стопа', -45, 30, '°', 'на носок', 'на себя'], ['lean', 'Наклон корпуса', -90, 90, '°', 'на спине', 'в наклоне'], ['kg', 'Вес', 0, 100, ' кг', '0', '100 кг']];
  $('free').innerHTML = `<p style="margin:16px 0 0;font-size:15px">Тащите красные точки на модели или двигайте ползунки. Программа сама посчитает, какие мышцы правой ноги удержат нагрузку.</p><div class="two">` + SL.map(([k, n, a, b, u, l, r]) => `<label for="f_${k}">${n}<output id="o_${k}"></output><input type="range" id="f_${k}" min="${a}" max="${b}" step="${u == '%' ? .02 : 1}"><small><span>${l}</span><span>${r}</span></small></label>`).join('') + `</div><label for="f_load">Что нагружает ногу<select id="f_load">${Object.entries(LOADS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label><div class="act"><button id="reset">Сбросить позу</button><button id="undo">Отменить</button></div>`;
  const past = []; let calc = true;
  const save = () => { past.push(JSON.stringify(S.free)); if (past.length > 40) past.shift(); };
  function syncFree() { for (const [k, , , , u] of SL) { $('f_' + k).value = S.free[k]; $('o_' + k).textContent = u == '%' ? Math.round(S.free[k] * 100) + '%' : Math.round(S.free[k]) + u; } $('f_load').value = S.free.load; calc = dirty = true; }
  for (const [k] of SL) { const i = $('f_' + k); i.onpointerdown = save; i.oninput = () => { S.free[k] = +i.value; syncFree(); }; }
  $('f_load').onchange = e => { save(); S.free.load = e.target.value; syncFree(); };
  $('reset').onclick = () => { save(); S.free = { hf: 8, ab: 2, hr: 2, kf: 8, df: 4, lean: 0, kg: 20, load: 'two' }; syncFree(); };
  $('undo').onclick = () => { if (past.length) { S.free = JSON.parse(past.pop()); syncFree(); } };
  $('mode').onclick = e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.m); };
  function setMode(m) {
    if (m == 'free' && S.mode == 'ex' && E) { const p = poseAt(E, S.p), q = { ...p.P[0], lean: p.root.lean }; for (const [k, , a, b] of SL) if (k in q) S.free[k] = +clamp(q[k], a, b).toFixed(1); }
    S.mode = m; press('mode', m); $('ex').hidden = m != 'ex'; $('free').hidden = m == 'ex'; $('play').hidden = m != 'ex'; $('kE').hidden = $('kW').hidden = m == 'ex';
    syncFree(); buildList(); dirty = true;
  }
  // перетаскивание локтя и кисти
  const ray = new T3.Raycaster(), inv = new T3.Matrix4();
  function onSphere(ev, c, r, now) { // ближайшая к текущему положению точка пересечения луча со сферой, в координатах тела
    const b = R.domElement.getBoundingClientRect(); ray.setFromCamera({ x: (ev.clientX - b.left) / b.width * 2 - 1, y: 1 - (ev.clientY - b.top) / b.height * 2 }, cam);
    inv.copy(body.matrixWorld).invert(); const o = ray.ray.origin.clone().applyMatrix4(inv), d = ray.ray.direction.clone().transformDirection(inv), O = o.toArray(), Dv = d.toArray();
    if (Math.abs(Dv[0]) > .8) return Kin.norm(Kin.sub(Kin.add(O, Kin.mul(Dv, Kin.dot(Kin.sub(now, O), Dv))), c)); // сбоку двигаем в плоскости экрана, иначе нога уезжает вбок
    const m = Kin.dot(Kin.sub(c, O), Dv), q = Kin.add(O, Kin.mul(Dv, m)), h = Kin.len(Kin.sub(q, c)); if (h >= r) return Kin.norm(Kin.sub(q, c));
    const s = Math.sqrt(r * r - h * h), A = Kin.add(q, Kin.mul(Dv, -s)), B = Kin.add(q, Kin.mul(Dv, s)); return Kin.norm(Kin.sub(Kin.len(Kin.sub(A, now)) < Kin.len(Kin.sub(B, now)) * 1.15 ? A : B, c));
  }
  const drag = (id, f) => { const k = $(id).firstChild; k.onpointerdown = e => { save(); k.setPointerCapture(e.pointerId); k.onpointermove = f; }; k.onpointerup = k.onpointercancel = () => k.onpointermove = null; };
  const dirK = Kin.norm(Kin.sub(J.KN, J.HJ)), dirA = Kin.norm(Kin.sub(J.AN, J.KN)), ab0 = Math.asin(-dirK[0]) / Kin.D, hf0 = Math.atan2(dirK[2], -dirK[1]) / Kin.D;
  drag('kE', ev => { const d = onSphere(ev, J.HJ, Kin.len(Kin.sub(J.KN, J.HJ)), rig.app(X[1], J.KN)), F = S.free; F.ab = clamp(Math.asin(clamp(-d[0], -1, 1)) / Kin.D - ab0, -20, 45); let h = Math.atan2(d[2], -d[1]) / Kin.D - hf0; if (h < -110) h += 360; F.hf = clamp(h, -20, 125); syncFree(); });
  drag('kW', ev => { const c = rig.app(X[3], J.KN), d = onSphere(ev, c, Kin.len(Kin.sub(J.AN, J.KN)), rig.app(X[3], J.AN)), F = S.free, f = Kin.qrot(Kin.qinv(X[1].q), d), s = Kin.sub(f, Kin.mul(J.KA, Kin.dot(f, J.KA))), s0 = Kin.sub(dirA, Kin.mul(J.KA, Kin.dot(dirA, J.KA))); let k = -Math.atan2(Kin.dot(Kin.cross(s0, s), J.KA), Kin.dot(s0, s)) / Kin.D * rig.SGN; if (k < -60) k += 360; F.kf = clamp(k, 0, 140); if (F.kf > 30) F.hr = clamp(F.hr + Math.atan2(Kin.dot(f, J.KA), .6) / Kin.D * .35, -35, 45); syncFree(); });

  // ---------- подписи на модели
  const anchors = {}; { const mb = view('mb'), ma = view('ma'), mo = view('mo'); MU.forEach((m, i) => { if (!INFO[m.key]) return; const c = []; for (let v = m.v0; v < m.v0 + m.n; v++) c.push([ma[v * 4 + 1] * (1 - Math.abs(ma[v * 4 + 2] / 255 - .45)) * (ma[v * 4 + 3] < 90 ? 1 : .1), v]); c.sort((a, b) => b[0] - a[0]); anchors[m.key] = []; for (const [, v] of c.slice(0, Math.max(60, m.n >> 1))) { const p = [mpos[v * 3], mpos[v * 3 + 1], mpos[v * 3 + 2]]; if (anchors[m.key].every(q => Kin.len(Kin.sub(q.p, p)) > 26)) anchors[m.key].push({ p, o: [mo[v * 3] / 127, mo[v * 3 + 1] / 127, mo[v * 3 + 2] / 127], w: [...w.slice(v * 6, v * 6 + 6)].map(x => x / 255), T: ma[v * 4] / 4 }); if (anchors[m.key].length > 9) break; } }); }
  const idRT = new T3.WebGLRenderTarget(4, 4), px = { w: 0, h: 0, d: null }; let idAt = 0; const lab = {};
  function idPass() {
    const s = R.getSize(new T3.Vector2()), W = Math.max(2, s.x >> 1), H = Math.max(2, s.y >> 1); if (px.w != W || px.h != H) { idRT.setSize(W, H); px.w = W; px.h = H; px.d = new Uint8Array(W * H * 4); }
    const swap = []; scene.traverse(o => { if (o.isMesh) { swap.push([o, o.material, o.visible]); if (ghosts.includes(o) || veils.includes(o) || o.userData.skip) o.visible = false; else o.material = o.userData.id; } });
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
    if (S.mode == 'free') { const e = scr(rig.app(X[1], J.KN)), q = scr(rig.app(X[3], J.AN)); $('kE').style.transform = `translate(${e[0]}px,${e[1]}px)`; $('kW').style.transform = `translate(${q[0]}px,${q[1]}px)`; }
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
      const ec = S.play && way < 0 && !hold && !E.pose ? .72 : 1; for (let i = 0; i < NM; i++) { want[i] = actAt(E, i, S.p) * ec; want2[i] = actAt2(E, i, S.p) * ec; }
      $('phase').textContent = E.pose ? (S.p > .97 ? 'Пик напряжения' : way > 0 ? 'Напрягаем' : 'Отпускаем') : S.p > .985 ? (E.low ? 'Вверху' : 'Конечная точка') : S.p < .015 ? (E.low ? 'Внизу' : 'Старт') : way > 0 ? 'Усилие' : 'Возврат';
      if (dirty) applyPose(poseAt(E, S.p));
    } else if (dirty) {
      const F = S.free, P = { ...REST, ...F }, st = { root: { lean: F.lean, y: 900, z: J.HJ[2] }, P: [P, { ...REST, hf: Math.max(0, F.lean), kf: 6 }] }; applyPose(st);
      if (calc) { calc = false; const r = rig.activations(P, loadF()); for (let i = 0; i < NM; i++) { want[i] = r.a[i]; want2[i] = 0; } want[IX.erec] = Math.min(.8, Math.abs(Math.sin(F.lean * Kin.D)) * .6 + .05); }
    }
    let mv = 0; for (let i = 0; i < NM; i++) { const d = want[i] - act[i]; act[i] += d * (calm ? 1 : Math.min(1, dt * 11)); const d2 = want2[i] - act2[i]; act2[i] += d2 * (calm ? 1 : Math.min(1, dt * 11)); mv = Math.max(mv, Math.abs(d), Math.abs(d2)); UH[0].uAct.value[i] = act[i]; UH[1].uAct.value[i] = act2[i]; } if (mv > .004) dirty = true;
    if (fly) { const u = ease((t - fly.s) / 700); const a = fly.p0.clone().sub(fly.t0), b = fly.p.clone().sub(fly.t), sa = new T3.Spherical().setFromVector3(a), sb = new T3.Spherical().setFromVector3(b); let dth = sb.theta - sa.theta; if (dth > Math.PI) dth -= 2 * Math.PI; if (dth < -Math.PI) dth += 2 * Math.PI; ctl.target.lerpVectors(fly.t0, fly.t, u); cam.position.setFromSpherical(new T3.Spherical(lerp(sa.radius, sb.radius, u), lerp(sa.phi, sb.phi, u), sa.theta + dth * u)).add(ctl.target); if (u >= 1) fly = null; dirty = true; }
    ctl.update(); drawRows(t); if (!dirty && (fresh || t - idAt < 150)) return; dirty = false; if (mv > .004 || fly) queueMicrotask(() => dirty = true);
    const was = idAt; scene.updateMatrixWorld(); R.render(scene, cam); labels(t, dt); fresh = idAt != was; frames++; // в простое кадры не рисуются
  }
  // на телефоне слои и масса уходят со сцены в панель
  const place = () => { if (small.matches) $('mode').after($('layer'), $('mass')); else $('color').after($('layer'), $('mass')); }; place(); small.addEventListener('change', place);
  const size = () => { const W = el.clientWidth, H = el.clientHeight; R.setPixelRatio(Math.min(devicePixelRatio, small.matches ? 2 : 2)); R.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); dirty = true; };
  size(); setEx(S.ex); S.p = E.low ? 1 : 0; clock = E.low ? .5 : 0; setMode(S.mode); setView(S.mode == 'ex' ? E.view : 'back34', true); paint(); icon(); drawEx();
  const ro = new ResizeObserver(() => { size(); if (vw) setView(vw, true); }); ro.observe(el);
  $('wait').remove(); requestAnimationFrame(step);
  window.claude?.hot?.snapshot(() => S);
  window.__app = { S, rig, setEx, setMode, setView, paint, pick, syncFree, get X() { return X; }, poseAt, get E() { return E; }, get frames() { return frames; }, act, el, cam, ctl, size, frame() { dirty = true; } };
}
const start = d => boot(d).catch(e => { console.error(e); const w = $('waitT'); if (w) w.parentNode.textContent = 'Модель не запустилась. Нужен браузер с WebGL 2: обновите его или откройте страницу на другом устройстве.'; });
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
