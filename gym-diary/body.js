// Неподвижное тело с раскраской по нагрузке. Рисует кадр только тогда, когда что-то изменилось, чтобы не греть телефон.
window.Body = function (el, opt) {
  const T3 = THREE, R = new T3.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }), scene = new T3.Scene(), cam = new T3.PerspectiveCamera(24, 1, .5, 140);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  R.outputEncoding = T3.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFSoftShadowMap; R.setClearColor(0, 0); el.prepend(R.domElement);
  scene.add(new T3.HemisphereLight(0xe2efed, 0x1c3434, .42), cam);
  const light = (c, i, x, y, z, tz = -30) => { const l = new T3.DirectionalLight(c, i); l.position.set(x, y, z); cam.add(l, l.target); l.target.position.set(0, 0, tz); return l; };
  const key = light(0xfff1e0, 1.02, -9, 13, 1); light(0xa9d8e8, .24, 14, 0, -6); light(0xd8fff6, .5, 6, 10, -60);
  key.castShadow = true; key.shadow.mapSize.set(1536, 1536); Object.assign(key.shadow.camera, { left: -11, right: 11, top: 12, bottom: -11, near: 1, far: 90 }); key.shadow.bias = -.0008; key.shadow.normalBias = .06; key.shadow.radius = 4;
  const ring = new T3.Mesh(new T3.RingGeometry(5.9, 6, 96), new T3.MeshBasicMaterial({ color: 0x8fc4bf, transparent: true, opacity: .3, side: T3.DoubleSide })); ring.rotation.x = -Math.PI / 2; scene.add(ring);

  // рисунок пучков: объёмная ячеистая текстура, как в «Теле в движении»
  const fib = (() => { const n = 48, C = 11, d = new Uint8Array(n * n * n * 2); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, J = Float32Array.from({ length: C * C * C * 3 }, rnd), V = Float32Array.from({ length: 216 }, rnd), sm = x => x * x * (3 - 2 * x);
    for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 2) { const X = x * C / n, Y = y * C / n, Z = z * C / n, a = X | 0, b = Y | 0, c = Z | 0; let p = 9, q = 9;
      for (let k = c - 1; k < c + 2; k++) for (let j = b - 1; j < b + 2; j++) for (let i = a - 1; i < a + 2; i++) { const w = (((k + C) % C * C + (j + C) % C) * C + (i + C) % C) * 3, u = i + J[w] - X, v = j + J[w + 1] - Y, t = k + J[w + 2] - Z, r = u * u + v * v + t * t; if (r < p) { q = p; p = r; } else if (r < q) q = r; }
      d[o] = 255 * Math.min(1, Math.pow(Math.min(1, (Math.sqrt(q) - Math.sqrt(p)) * 1.7), .55));
      const U = x / 8, G = y / 8, H = z / 8, i = U | 0, j = G | 0, k = H | 0, f = sm(U - i), g = sm(G - j), h = sm(H - k), e = (i, j, k) => V[(k % 6 * 6 + j % 6) * 6 + i % 6], l = (a, b, t) => a + (b - a) * t; d[o + 1] = 255 * l(l(l(e(i, j, k), e(i + 1, j, k), f), l(e(i, j + 1, k), e(i + 1, j + 1, k), f), g), l(l(e(i, j, k + 1), e(i + 1, j, k + 1), f), l(e(i, j + 1, k + 1), e(i + 1, j + 1, k + 1), f), g), h); }
    const t = new T3.Data3DTexture(d, n, n, n); return Object.assign(t, { format: T3.RGFormat, wrapS: T3.RepeatWrapping, wrapT: T3.RepeatWrapping, wrapR: T3.RepeatWrapping, minFilter: T3.LinearMipmapLinearFilter, magFilter: T3.LinearFilter, generateMipmaps: true, unpackAlignment: 1, needsUpdate: true }); })();
  // uM: x — нагрузка 0…1, y — отстаёт, z — сдвиг глубины, w — приглушить
  const U = { uM: { value: Array.from({ length: 72 }, () => new T3.Vector4()) }, uFib: { value: fib } };
  const VS = 'attribute vec4 mq;attribute float mi,tn;uniform vec4 uM[72];varying vec3 vQ;varying vec3 vL;varying float vTn,vO,vB;\n';
  const vert = s => { s.vertexShader = VS + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;int gI=int(mi+.5);vec4 mm=uM[gI];vQ=mq.xyz*.0625;vO=mq.w*.001;vL=mm.xyw;vTn=tn;vB=mi<1.5?mi+1.:0.;').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=projectionMatrix*vec4(mvPosition.xy,mvPosition.z+mm.z,1.);gl_Position.z=q.z/q.w*gl_Position.w;}'); };
  const flesh = new T3.MeshStandardMaterial({ roughness: .52, side: T3.DoubleSide }); flesh.onBeforeCompile = s => { Object.assign(s.uniforms, U); vert(s);
    s.fragmentShader = 'varying vec3 vQ;varying vec3 vL;varying float vTn,vO,vB;uniform highp sampler3D uFib;\n' + s.fragmentShader.replace('#include <color_fragment>', `
 float bone=step(.5,vB),fa=texture(uFib,vQ*.0135).r,fb=fa*.62+texture(uFib,vQ*.047+.37).r*.38,big=texture(uFib,vQ*.006+.11).g,a=clamp(vL.x,0.,1.2);
 vec3 rest=vec3(.375,.30,.27),c=mix(rest,vec3(.66,.235,.16),smoothstep(.02,.42,a));c=mix(c,vec3(.70,.02,.01),smoothstep(.34,.95,a));c=mix(c,vec3(.10,.24,.47),vL.y*.62);
 float glow=a*a*.07,tn=smoothstep(.35,.85,vTn),ao=vO;c=mix(c,mix(vec3(.78,.71,.60),c,.22),tn*.85);
 c*=mix(mix(.66,1.14,fb),mix(.9,1.05,fb),tn)*mix(.9,1.1,big);c*=mix(vec3(.24,.16,.15),vec3(1.),smoothstep(.05,.95,ao));c=mix(c,c*.42,vL.z);glow*=(1.-vL.z)*(.35+.65*ao);
 vec3 bc=vB>1.5?vec3(.35,.45,.41):vec3(.69,.58,.40);c=mix(c,bc,bone);ao=mix(ao,1.,bone);glow*=1.-bone;tn=max(tn,bone);diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(.62,.46,fb)+.1*tn;')
      .replace('#include <normal_fragment_maps>', '{vec3 sp=-vViewPosition,dx=dFdx(sp),dy=dFdy(sp);float h=mix(fa,fb,.25)*(1.-tn*.75)*(1.-bone)*.012;vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 g=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2)*smoothstep(.04,.45,abs(dot(normalize(vViewPosition),normal)));normal=normalize(abs(dt)*normal-g);vec3 vd=normalize(vViewPosition);float fc=dot(normal,vd);if(fc<.25){vec3 gn=normalize(cross(dx,dy));gn*=sign(dot(gn,vd));normal=normalize(mix(normal,gn,smoothstep(.25,-.05,fc))+vd*.1);}}')
      .replace('#include <emissivemap_fragment>', 'float rm=pow(clamp(1.-abs(dot(normalize(vViewPosition),normal)),0.,1.),3.);totalEmissiveRadiance+=vec3(1.,.13,.04)*glow+(c*.55+vec3(.03,.05,.05))*rm*ao;')
      .replace('#include <aomap_fragment>', 'reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(min(.16,dot(reflectedLight.directDiffuse,vec3(.5)))))*ao;reflectedLight.indirectDiffuse*=ao;'); };
  const depth = new T3.MeshDepthMaterial({ depthPacking: T3.RGBADepthPacking, side: T3.DoubleSide });
  const headMat = pre => { const m = new T3.MeshStandardMaterial({ transparent: true, depthWrite: pre, colorWrite: !pre, roughness: .62 }); m.onBeforeCompile = s => { s.vertexShader = 'attribute float ha;varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;vH=ha;'); s.fragmentShader = 'varying float vH;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', pre ? 'if(vH<.5)discard;' : 'if(vH<.01)discard;').replace('#include <color_fragment>', 'diffuseColor.rgb=vec3(.93,.60,.46);').replace('#include <output_fragment>', 'float nv=clamp(1.-abs(dot(normalize(vViewPosition),normal)),0.,1.),fr=pow(nv,2.2),ed=pow(nv,5.);diffuseColor.a=min(1.,.42+fr*.42+ed*.15)*vH;outgoingLight=mix(max(outgoingLight,vec3(.15,.17,.155)),vec3(1.,.90,.80),fr*.28+ed*.3);\n#include <output_fragment>'); }; m.customProgramCacheKey = () => 'head' + pre; return m; };
  const hm = [headMat(true), headMat(false)];

  // ---------- данные
  const store = {}; let cur = null;
  async function fetchBody(sex, tick) {
    let b64; try { const r = await fetch(`body-${sex}.js`); if (!r.ok) throw 0; const rd = r.body.getReader(), all = opt.size[sex], ch = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); n += value.length; tick(n, all); } const s = new TextDecoder().decode(await new Blob(ch).arrayBuffer()); b64 = s.slice(s.indexOf('="') + 2, s.lastIndexOf('"')); }
    catch (e) { await new Promise((ok, no) => { const s = document.createElement('script'); s.src = `body-${sex}.js`; s.onload = ok; s.onerror = no; document.head.append(s); }); b64 = window.BODY[sex]; }
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), buf = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const hl = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), TY = { Int32Array, Int16Array, Int8Array, Uint8Array };
    const view = k => { const [o, n, t] = H.views[k]; return new TY[t](buf, 4 + hl + o, n); }, run = (k, w) => { const a = view(k); for (let i = w; i < a.length; i++) a[i] += a[i - w]; return a; };
    const f = (a, k) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * k; return o; }, at = (a, n, z) => new T3.BufferAttribute(a, n, z);
    const g = new T3.BufferGeometry(), p = f(run('p', 3), 1 / 1600), id = view('id'), nr = view('n'), n4 = (v, n) => { const o = new Int8Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = v[i * 3]; o[i * 4 + 1] = v[i * 3 + 1]; o[i * 4 + 2] = v[i * 3 + 2]; } return o; };
    g.setAttribute('position', at(p, 3)); g.setAttribute('normal', at(n4(nr, id.length), 4, true)); g.setAttribute('mq', at(run('q', 4), 4)); g.setAttribute('mi', at(Float32Array.from(id), 1)); g.setAttribute('tn', at(view('t'), 1, true)); g.setIndex(at(Uint32Array.from(run('ix', 1)), 1));
    const h = new T3.BufferGeometry(), hp = f(run('hp', 3), 1 / 1600); h.setAttribute('position', at(hp, 3)); h.setAttribute('normal', at(n4(view('hn'), hp.length / 3), 4, true)); h.setAttribute('ha', at(view('ha'), 1, true)); h.setIndex(at(Uint32Array.from(run('hi', 1)), 1));
    const grp = new T3.Group(); for (const s of [1, -1]) { const m = new T3.Mesh(g, flesh); m.scale.x = s; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; m.frustumCulled = false; grp.add(m); hm.forEach((q, i) => { const x = new T3.Mesh(h, q); x.scale.x = s; x.renderOrder = 7 + i; x.frustumCulled = false; grp.add(x); }); }
    // точки для подписей: места посередине мышцы, не у сухожилия
    const IX = Object.fromEntries(H.names.map((n, i) => [n, i])), own = {}, tn = view('t'), spots = {}; for (const k in CAT.GROUPS) for (const m of CAT.GROUPS[k].m) if (IX[m] !== undefined) own[IX[m]] = k;
    const step = 7; for (let i = 0; i < id.length; i += step) { const k = own[id[i]]; if (!k || tn[i] > 70) continue; const q = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], l = spots[k] || (spots[k] = []); if (l.length < 60 && l.every(s => Math.hypot(s.p[0] - q[0], s.p[1] - q[1], s.p[2] - q[2]) > .32)) l.push({ p: q, n: [nr[i * 3] / 127, nr[i * 3 + 1] / 127, nr[i * 3 + 2] / 127] }); }
    const seen = visible(g, H.names.length, own, spots); return { grp, IX, H, own, spots, seen, id };
  }
  // С 24 сторон проверяем, какие точки подписей не закрыты другими мышцами; s — сколько своей мышцы видно вокруг точки
  const NV = 24; function visible(g, n, own, spots) {
    const w = 220, h = 380, rt = new T3.WebGLRenderTarget(w, h, { minFilter: T3.NearestFilter, magFilter: T3.NearestFilter }), oc = new T3.OrthographicCamera(-5.3, 5.3, 18.3, 0, .1, 60), sc = new T3.Scene(), buf = new Uint8Array(w * h * 4), v = new T3.Vector3(), out = [];
    const mat = new T3.ShaderMaterial({ uniforms: { uM: U.uM }, side: T3.DoubleSide, vertexShader: 'attribute float mi;varying float v;void main(){v=mi;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;void main(){gl_FragColor=vec4((v+1.)/255.,0.,0.,1.);}' }); for (const s of [1, -1]) { const m = new T3.Mesh(g, mat); m.scale.x = s; m.frustumCulled = false; sc.add(m); }
    for (let a = 0; a < NV; a++) { const t = a / NV * Math.PI * 2; oc.position.set(Math.sin(t) * 25, 0, Math.cos(t) * 25); oc.lookAt(0, 0, 0); oc.updateMatrixWorld(); R.setRenderTarget(rt); R.clear(); R.render(sc, oc); R.readRenderTargetPixels(rt, 0, 0, w, h, buf); const res = out[a] = {};
      for (const k in spots) for (const q of spots[k]) for (const sx of [1, -1]) { v.set(q.p[0] * sx, q.p[1], q.p[2]).project(oc); const x = Math.round((v.x + 1) / 2 * w), y = Math.round((v.y + 1) / 2 * h); let c = 0; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h) { const z = buf[(Y * w + X) * 4]; if (z && own[z - 1] === k) c += Math.abs(i) < 2 && Math.abs(j) < 2 ? 4 : 1; } } if (c > 34) (res[k] || (res[k] = [])).push({ p: q.p, sx, s: c / 148 }); } }
    R.setRenderTarget(null); rt.dispose(); mat.dispose(); return out;
  }
  let last = ''; async function load(sex, tick = () => {}) { last = sex; const b = store[sex] || (store[sex] = fetchBody(sex, tick).catch(e => { delete store[sex]; throw e; })); const d = await b; if (last != sex) return d; if (cur) scene.remove(cur.grp); cur = d; scene.add(d.grp); d.H.bias.forEach((v, i) => U.uM.value[i].z = v / 100); paint(); return d; }

  // ---------- раскраска
  let look = { m: {}, low: [], pick: null, tags: [] };
  function paint(o) { if (o) look = { ...look, ...o }; if (!cur) return; cur.H.names.forEach((n, i) => { const k = cur.own[i], v = U.uM.value[i]; v.x = look.m[n] || 0; v.y = k && look.low.includes(k) ? 1 : 0; v.w = look.pick && k !== look.pick ? 1 : 0; }); dirty = true; }

  // ---------- камера
  const V = { az: 0, el: .04, y: 12.6, h: 12, x: 0 }, to = { ...V }; let dirty = true, W = 1, H = 1, free = false;
  const VIEWS = { front: .32, back: Math.PI - .32, side: -Math.PI / 2 };
  const near = a => { const t = Math.PI * 2; return a - Math.round((a - V.az) / t) * t; };
  function frame(up) { to.y = up ? 12.75 : 9; to.h = up ? 11.4 : 19.6; to.x = 0; to.el = .04; dirty = true; }
  function view(k) { to.az = near(VIEWS[k]); dirty = true; if (calm) Object.assign(V, to); }
  const fit = () => Math.max(V.h, 8.2 / Math.max(.2, W / H - opt.side() * 2 / H));
  function put() { const hh = free ? V.h : fit(), vy = V.y - (hh - V.h) * .42, d = hh / 2 / Math.tan(cam.fov * Math.PI / 360) + 2, cx = Math.cos(V.az) * V.x, cz = -Math.sin(V.az) * V.x; cam.position.set(cx + Math.sin(V.az) * Math.cos(V.el) * d, vy + Math.sin(V.el) * d, cz + Math.cos(V.az) * Math.cos(V.el) * d); cam.lookAt(cx, vy, cz); cam.updateMatrixWorld(); }
  const size = () => { W = el.clientWidth || 1; H = el.clientHeight || 1; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); dirty = true; };
  const ro = new ResizeObserver(size); ro.observe(el); size();
  const ptr = new Map(); let moved = 0, pin = 0; const c = R.domElement;
  c.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size == 1) moved = 0; pin = 0; try { c.setPointerCapture(e.pointerId); } catch {} });
  c.addEventListener('pointermove', e => { const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
    if (ptr.size == 1) { to.az -= dx * .009; V.az = to.az; if (free || e.pointerType == 'mouse') { to.el = clamp(to.el + dy * .006, -.6, 1.2); V.el = to.el; } }
    else if (free) { const [a, b] = [...ptr.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pin) to.h = clamp(to.h * pin / l, 3, 24); pin = l; to.y = clamp(to.y + dy / 2 * V.h / H, 1, 18); to.x = clamp(to.x - dx / 2 * V.h / H, -5, 5); Object.assign(V, { h: to.h, y: to.y, x: to.x }); } dirty = true; });
  const up = e => { const one = ptr.size == 1; ptr.delete(e.pointerId); pin = 0; if (e.type == 'pointerup' && one && moved < 8) { const r = c.getBoundingClientRect(); opt.tap(hit(e.clientX - r.left, e.clientY - r.top)); } }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', e => { if (!free && !e.ctrlKey && !opt.wheel()) return; e.preventDefault(); to.h = clamp(to.h * Math.exp(e.deltaY * .001), 3, 24); dirty = true; }, { passive: false });
  const ray = new T3.Raycaster(); // какая группа под пальцем
  function hit(x, y) { if (!cur) return null; put(); ray.setFromCamera({ x: x / W * 2 - 1, y: 1 - y / H * 2 }, cam); let best = null; for (const m of cur.grp.children) if (m.material == flesh) for (const h of ray.intersectObject(m)) if (!best || h.distance < best.distance) best = h; return best ? cur.own[cur.id[best.face.a]] || null : null; }

  // ---------- подписи: в два столбца по краям, с чертой к мышце
  const tags = el.querySelector('.tags'), svg = el.querySelector('svg'), pool = new Map(), P3 = new T3.Vector3();
  function labels() {
    const want = new Set(look.tags.map(t => t.k)); for (const [k, b] of pool) if (!want.has(k)) { b.remove(); pool.delete(k); }
    if (!cur) { svg.replaceChildren(); return; } const cols = [[], []], seen = cur.seen[((Math.round(V.az / (Math.PI * 2) * NV) % NV) + NV) % NV], max = opt.max(); let n = 0;
    for (const t of look.tags) { let b = pool.get(t.k); if (!b) { b = document.createElement('button'); b.append(document.createElement('span'), document.createElement('b')); b.onclick = () => opt.tap(t.k); tags.append(b); pool.set(t.k, b); }
      if (b.dataset.v != t.v + t.c) { b.children[0].textContent = t.n; b.children[1].textContent = t.v; b.className = t.c; b.dataset.v = t.v + t.c; b.w = 0; }
      let best = null; if (n < max) for (const s of seen[t.k] || []) { P3.set(s.p[0] * s.sx, s.p[1], s.p[2]).project(cam); const x = (P3.x + 1) / 2 * W, y = (1 - P3.y) / 2 * H; if (y < 60 || y > H - 66 || x < 4 || x > W - 4) continue; const q = s.s + (b.last === s.p && b.sx === s.sx ? .1 : 0) + (b.sx === s.sx ? .06 : 0); if (!best || q > best.q) best = { q, x, y, sx: s.sx, p: s.p, b, t }; }
      b.hidden = !best; if (best) { if (!b.w) { b.w = b.offsetWidth; b.h = b.offsetHeight; } n++; b.sx = best.sx; b.last = best.p; cols[best.x < W / 2 ? 0 : 1].push(best); } }
    while (cols[0].length > cols[1].length + 1) { cols[0].sort((a, b) => a.x - b.x); cols[1].push(cols[0].pop()); } while (cols[1].length > cols[0].length + 1) { cols[1].sort((a, b) => b.x - a.x); cols[0].push(cols[1].pop()); }
    const L = []; cols.forEach((c, s) => { c.sort((a, b) => a.y - b.y); const top = opt.top(), bot = H - opt.bottom(); let y = top; for (const o of c) { o.Y = Math.max(y, o.y - o.b.h / 2); y = o.Y + o.b.h + 5; } let e = bot; for (const o of c.slice().reverse()) { o.Y = Math.min(o.Y, e - o.b.h); e = o.Y - 5; }
      for (const o of c) { const X = s ? W - o.b.w - 10 : 10; o.b.style.transform = `translate(${X}px,${o.Y}px)`; const x0 = s ? X : X + o.b.w, y0 = o.Y + o.b.h / 2; L.push(`<path d="M${x0} ${y0}L${o.x} ${o.y}"/><circle cx="${o.x}" cy="${o.y}" r="3"/>`); } });
    svg.innerHTML = L.join('');
  }
  let raf = 0; const step = () => { raf = requestAnimationFrame(step); let mv = 0; for (const k in V) { const d = to[k] - V[k]; if (Math.abs(d) > .0008) { V[k] += calm ? d : d * .16; mv = 1; } else V[k] = to[k]; } if (!mv && !dirty) return; if (!cur || !el.clientHeight) return; dirty = false; put(); R.render(scene, cam); labels(); }; step();
  return { load, paint, view, frame, size, get free() { return free; }, set free(v) { if (v && !free) { size(); const h = Math.min(24, fit()); to.y = V.y = V.y - (h - V.h) * .3; to.h = V.h = h; } free = v; c.style.touchAction = v ? 'none' : 'pan-y'; if (!v) { to.x = 0; to.el = .04; } dirty = true; }, get V() { return to; }, redraw() { dirty = true; } };
};
