{
// Дневник: хранение, экраны, ввод. Расчёты — catalog.js, тело — body.js, фото — photo.js.
const $ = id => document.getElementById(id), { GROUPS, CATS, EX, HOLD, shareOf, setsOf, total, scope } = CAT;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
// ---------- даты: всё по местному времени
const D = s => new Date(s + 'T12:00'), iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), today = () => iso(new Date());
const shift = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); }, monday = s => shift(s, -((D(s).getDay() + 6) % 7));
const fmt = (s, o) => D(s).toLocaleDateString('ru-RU', o), dShort = s => fmt(s, { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', ''), dLong = s => { const t = fmt(s, { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1) + (s.slice(0, 4) != today().slice(0, 4) ? ' ' + s.slice(0, 4) : ''); };
const wName = m => { const e = shift(m, 6), a = D(m), b = D(e), mo = d => d.toLocaleDateString('ru-RU', { month: 'short', day: 'numeric' }).replace('.', ''); return a.getMonth() == b.getMonth() ? a.getDate() + '–' + mo(b) : mo(a) + ' – ' + mo(b); };
const nf = (v, d = 1) => (+v).toLocaleString('ru-RU', { maximumFractionDigits: d }), pl = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return Number.isInteger(n) ? (x > 10 && x < 20 ? c : y == 1 ? a : y > 1 && y < 5 ? b : c) : b; }, setsT = n => { n = Math.round(n * 10) / 10; return nf(n) + ' ' + pl(n, 'подход', 'подхода', 'подходов'); };
const low1 = s => s[0].toLowerCase() + s.slice(1), listT = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' и ' + a[a.length - 1];

// ---------- данные
const P0 = { body: 'm', nd: 5, nw: 10, legs: 'auto', al: {}, cu: {} };
const S = { ready: false, tab: 'body', mode: 'day', day: null, week: monday(today()), docs: [], prefs: P0, pick: null, logN: 20, note: '' };
let col = null, sample = null, limits = null, draft = null; // draft = { list: [тренировка], i, cu, id }
const P = () => S.prefs, own = () => ({ ...P().cu, ...(draft ? draft.cu : {}) }), exName = x => EX[x.id] ? EX[x.id].n : (own()[x.id] || {}).n || x.n || 'Упражнение';
const works = () => S.docs, on = d => works().filter(w => w.date == d), between = (a, b) => works().filter(w => w.date >= a && w.date <= b), days = () => [...new Set(works().map(w => w.date))].sort();

async function connect() {
  const slow = setTimeout(() => { if (!S.ready) { S.note = 'Хранилище пока не отвечает. Записи появятся, как только будет связь.'; S.ready = true; draw(); } }, 12000);
  const use = n => window.claude && claude.use ? claude.use(n).catch(() => null) : Promise.resolve(null);
  use('sample').then(async s => { sample = s; limits = s && await s.limits().catch(() => null); });
  const [db, user] = await Promise.all([use('db'), use('user')]), uid = user && await user.id();
  if (!db || !uid) { clearTimeout(slow); S.local = true; S.docs = store.get('gym-docs') || []; S.prefs = { ...P0, ...store.get('gym-prefs') }; S.note = 'Общее хранилище недоступно, поэтому записи сохраняются только в этом браузере.'; return arrive(); }
  col = db.collection('data/users/' + uid); let first = true;
  col.onSnapshot(snap => {
    const all = snap.docs.map(d => ({ ...d.data(), _id: d.id })); S.docs = all.filter(d => d.k == 'w' && d.date && Array.isArray(d.ex)); const p = all.find(d => d._id == 'prefs'); if (p) S.prefs = { ...P0, ...p, al: p.al || {}, cu: p.cu || {} };
    if (!snap.metadata.fromCache) { clearTimeout(slow); S.note = ''; if (first) { first = false; for (const w of store.get('gym-docs') || []) { const { _id, ...b } = w; col.doc(_id).set(b).catch(() => {}); } store.set('gym-docs', null); } }
    if (!snap.metadata.fromCache || S.docs.length) arrive();
  }, () => { clearTimeout(slow); S.note = 'Связь с хранилищем потеряна. Откройте страницу заново, чтобы увидеть свежие записи.'; S.ready = true; draw(); });
}
function arrive() { const f = !S.ready || !S.day; S.ready = true; if (f && !S.day) { const d = days().filter(x => x <= today()); S.day = d.length ? d[d.length - 1] : today(); } if (B.sex != P().body) body(); draw(); }
const saveLocal = () => { store.set('gym-docs', S.docs); store.set('gym-prefs', S.prefs); };
async function putDoc(id, b) { if (S.local) { S.docs = S.docs.filter(d => d._id != id).concat({ ...b, _id: id }); return saveLocal(); } if (!col) throw { code: 'unavailable' }; try { await col.doc(id).set(b); } catch (e) { if (e && e.code == 'unavailable') { await new Promise(r => setTimeout(r, 900 + Math.random() * 900)); return col.doc(id).set(b); } throw e; } }
async function delDoc(id) { if (S.local) { S.docs = S.docs.filter(d => d._id != id); return saveLocal(); } if (!col) throw 0; await col.doc(id).delete(); }
let pq = Promise.resolve(); const setPrefs = o => { S.prefs = { ...S.prefs, ...o }; const { _id, ...b } = S.prefs; if (S.local) { saveLocal(); return Promise.resolve(); } const run = () => col ? col.doc('prefs').set({ ...b, k: 'p' }) : Promise.reject(0); return pq = pq.catch(() => {}).then(run); };

let barT = 0; const say = (t, act, fn) => { const b = $('bar'); b.replaceChildren(Object.assign(document.createElement('span'), { textContent: t })); if (act) b.append(Object.assign(document.createElement('button'), { textContent: act, onclick() { b.hidden = true; fn(); } })); b.hidden = false; clearTimeout(barT); barT = setTimeout(() => b.hidden = true, act ? 9000 : 4500); };

// ---------- тело
const B = { v: null, sex: null };
async function body() {
  const sex = B.sex = P().body; store.set('gym-body', sex); $('waitP').removeAttribute('value'); $('wait').hidden = false;
  try { B.v = B.v || Body($('stage'), { size: { m: 2951272, f: 3153224 }, tap: k => { S.pick = k && k != S.pick ? k : null; draw(); if (S.pick && !$('stage').classList.contains('full')) document.querySelector(`[data-g="${S.pick}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, side: () => $('stage').clientWidth < 560 ? 34 : 130, max: () => $('stage').clientHeight > 640 ? 14 : 8, top: () => 66, bottom: () => 92, wheel: () => matchMedia('(min-width:900px)').matches });
    await B.v.load(sex, (n, all) => { if (B.sex != sex) return; $('waitP').value = Math.min(1, n / all); $('waitT').textContent = `Загружаю тело: ${nf(n / 1e6)} из ${nf(all / 1e6)} МБ`; }); if (B.sex != sex) return; $('wait').hidden = true; if (!B.set) { B.set = 1; B.v.view('front'); } drawBody(); }
  catch (e) { console.error(e); B.sex = B.v ? null : sex; $('waitT').textContent = B.v ? 'Тело не загрузилось: проверьте связь и откройте страницу заново.' : 'Для 3D нужен браузер с WebGL 2. Записи и цифры работают и без него.'; $('waitP').hidden = true; }
}
// Что показать за выбранный день или неделю
function period() {
  const wk = S.mode == 'week', a = wk ? S.week : S.day || today(), b = wk ? shift(a, 6) : a, list = between(a, b), t = total(list, own()), norm = wk ? P().nw : P().nd, sc = scope(t, P().legs), pct = k => (t.g[k] || 0) / norm * 100, floor = wk ? 40 : 20;
  const rank = sc.slice().sort((x, y) => pct(y) - pct(x)), few = t.sets ? rank.filter(k => pct(k) < floor).reverse() : [], rest = Object.keys(GROUPS).filter(k => !sc.includes(k) && pct(k) >= 8).sort((x, y) => pct(y) - pct(x));
  return { wk, a, b, list, t, norm, sc, pct, rank, few, rest, floor };
}
function drawBody() {
  if (!B.v) return; const p = period(), m = {}; for (const k in p.t.m) m[k] = Math.min(1.15, p.t.m[k] / p.norm); const legs = p.sc.includes('quad') || p.rest.some(k => GROUPS[k].r == 'l' && p.pct(k) >= 30); if (B.legs !== legs) { B.legs = legs; B.v.frame(!legs); }
  const tag = k => ({ k, n: GROUPS[k].s || GROUPS[k].n, v: Math.round(p.pct(k)) + '%', c: p.few.includes(k) ? 'lo' : p.pct(k) >= 60 ? 'hi' : '' }), show = [...p.rank, ...p.rest], hi = show.filter(k => !p.few.includes(k));
  const mix = []; const lo = p.few.slice(); while (hi.length || lo.length) { mix.push(...hi.splice(0, 2)); if (lo.length) mix.push(lo.shift()); } // подписи: два нагруженных, один отстающий
  B.v.paint({ m, low: p.few, pick: S.pick, tags: S.pick ? [tag(S.pick)] : p.t.sets ? mix.map(tag) : [] }); $('keyLo').hidden = !p.few.length;
}

// ---------- экран «Тело»
const btns = (id, v) => { for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset.v == v || b.dataset.t == v); };
const topEx = (id, n = 3) => { const c = {}; for (const w of works()) for (const x of w.ex) if ((shareOf(x.id, own()).g[id] || 0) >= .9) c[x.id] = (c[x.id] || 0) + 1; const mine = Object.keys(c).sort((a, b) => c[b] - c[a]); return [...new Set([...mine, ...GROUPS[id].ex])].slice(0, n).map(i => exName({ id: i })); };
function advice() { // что нагрузить в следующий раз: последние 7 дней против недельной нормы, свежую нагрузку пропускаем
  const now = today(), t14 = total(between(shift(now, -13), now), own()); if (!t14.sets) return ''; const t = total(between(shift(now, -6), now), own()), fresh = total(between(shift(now, -1), now), own()), side = { fore: .12, obl: .12, low: .12, add: .1 };
  const c = Object.keys(GROUPS).filter(k => !GROUPS[k].minor && (GROUPS[k].r == 'u' || scope(t14, P().legs).includes(k))).map(k => ({ k, v: (t.g[k] || 0) / P().nw, f: (fresh.g[k] || 0) / P().nd })).filter(x => x.v < .8 && x.f < .6).sort((a, b) => a.v + (side[a.k] || 0) - b.v - (side[b.k] || 0)).slice(0, 3);
  if (!c.length) return `<section class="next"><h3>Отстающих нет</h3><p>За последние 7 дней всё, что вы тренируете, получило не меньше 80% недельной нормы или работало вчера и сегодня.</p></section>`;
  return `<section class="next"><h3>В следующий раз сделайте акцент</h3><ul>${c.map(({ k }) => `<li><b>${GROUPS[k].n}</b>: ${nf(t.g[k] || 0)} из ${P().nw} подходов за 7 дней<p>Подойдут: ${esc(listT(topEx(k).map(low1)))}.</p></li>`).join('')}</ul></section>`;
}
const barRow = (p, k) => { const v = p.pct(k), by = Object.entries(p.t.by[k] || {}).sort((a, b) => b[1] - a[1]); return `<li class="${p.few.includes(k) ? 'lo' : ''}" data-g="${k}"><button aria-expanded="${S.pick == k}"><strong>${GROUPS[k].n}</strong><em><small>${setsT(p.t.g[k] || 0)}</small>${Math.round(v)}%</em><span class="bar"><i style="width:${Math.min(100, v)}%"></i></span></button>${S.pick == k ? `<div class="why">${by.length ? by.map(([id, n]) => `<div><span>${esc(exName({ id }))}</span><span>${setsT(n)}</span></div>`).join('') : `В этот период не работала. Подойдут: ${esc(listT(topEx(k).map(low1)))}.`}</div>` : ''}</li>`; };
const HOW = () => `<details><summary>Как считается нагрузка</summary><p>100% за день — это ${setsT(P().nd)} на мышечную группу, за неделю — ${setsT(P().nw)}. Обе нормы можно поменять в настройках журнала. Больше 100% значит, что сделано больше нормы.</p><p>Главной мышце упражнения засчитывается целый подход, помощникам — часть. Например, подход жима лёжа даёт груди 1, трицепсу и передней дельте примерно по 0,7. Доли взяты из уровней работы мышц в «Теле в движении»: это обобщённая оценка по ЭМГ-исследованиям, а не измерение вашего тела.</p><p>Вес и повторы на процент не влияют, разминка не считается. Вес виден в «Динамике», где показан прогресс по упражнениям.</p><p>Синим отмечены группы, которые получили меньше 20% дневной или 40% недельной нормы. Если ноги заняли меньше четверти подходов, они в отстающие не попадают, и наоборот.</p><p>Модель: <a href="https://github.com/Z-Anatomy/Models-of-human-anatomy">Z-Anatomy</a>, CC BY-SA 4.0, на основе <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html">BodyParts3D</a> © The Database Center for Life Science, CC BY 4.0, из набора Svitylo 3D Anatomy Atlas. Сетки упрощены, верх и низ соединены в одной позе, скрытые внутри поверхности убраны; женское тело получено изменением пропорций. Изменённая модель распространяется по <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ru">CC BY-SA 4.0</a>.</p></details>`;
const START = () => `<h2>Запишите первую тренировку</h2><p class="sub">Сфотографируйте страницу тетради: упражнения, подходы и повторы перенесутся сами, а ошибки можно поправить. На теле появится, что нагружено, а что нет.</p><div class="act"><button class="btn go big" data-a="photo">Сфотографировать тетрадь</button><button class="btn big" data-a="hand">Вписать вручную</button></div>`;
function pageBody() {
  if (!works().length) return START() + HOW(); const p = period(), { t } = p, nm = k => low1(GROUPS[k].n); let h = '';
  const strip = !p.wk ? '' : `<div class="week" role="group" aria-label="Дни недели">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = shift(p.a, i), n = total(on(d), own()).sets; return `<button data-day="${d}" class="${n ? 'on' : ''}" ${n ? '' : 'disabled'} aria-label="${dLong(d)}: ${n ? setsT(n) : 'нет записи'}"><span>${fmt(d, { weekday: 'short' })}</span><b>${D(d).getDate()}</b><small>${n || '–'}</small></button>`; }).join('')}</div><p class="note">Внизу — сколько подходов за день. Нажмите на день, чтобы открыть его.</p>`;
  if (!t.sets) return `<h2>${p.wk ? 'На этой неделе записей нет' : 'В этот день записей нет'}</h2><div class="act"><button class="btn go" data-a="add">Записать тренировку</button></div>${strip}${advice()}${HOW()}`;
  const top = p.rank.filter(k => p.pct(k) >= Math.max(p.floor, p.pct(p.rank[0]) - 12)).slice(0, 2), zero = p.few.filter(k => p.pct(k) < 1), least = p.few.length ? p.few : [p.rank[p.rank.length - 1]], nx = p.list.reduce((s, w) => s + w.ex.length, 0);
  h += `<h2>${top.length ? `Больше всего: ${listT(top.map(nm))}` : 'Лёгкая нагрузка'}</h2><p class="sub">${nx} ${pl(nx, 'упражнение', 'упражнения', 'упражнений')}, ${setsT(t.sets)}${t.ton ? ', поднято ' + nf(t.ton / 1000) + ' т' : ''}. ${zero.length == p.few.length && zero.length ? 'Не работали' : 'Меньше всего'}: ${least.slice(0, 4).map(nm).join(', ')}${least.length > 4 ? ` и ещё ${least.length - 4}` : ''}.</p>`;
  h += strip + `<ul class="bars">${p.rank.concat(p.rest).map(k => barRow(p, k)).join('')}</ul>`; if (!p.sc.includes('quad')) h += '<p class="note">Ноги почти не тренировались, поэтому среди отстающих их нет.</p>'; else if (!p.sc.includes('chest')) h += '<p class="note">Тренировались в основном ноги, поэтому верх среди отстающих не показан.</p>';
  if (p.wk) h += dayLines(p); return h + advice() + HOW();
}
function dayLines(p) { const l = [0, 1, 2, 3, 4, 5, 6].map(i => shift(p.a, i)).filter(d => on(d).length); return `<h3>По дням</h3><ul class="log">${l.map(d => { const t = total(on(d), own()), sc = scope(t, P().legs).sort((a, b) => (t.g[b] || 0) - (t.g[a] || 0)), pc = k => Math.round((t.g[k] || 0) / P().nd * 100), few = sc.filter(k => pc(k) < 20).reverse(); return `<li><h4>${dLong(d)}</h4><div class="ex"><span>Больше: ${sc.slice(0, 3).filter(k => pc(k) >= 20).map(k => `${low1(GROUPS[k].n)} ${pc(k)}%`).join(', ') || 'всё понемногу'}</span></div>${few.length ? `<div class="ex"><span>Меньше: ${few.slice(0, 3).map(k => `${low1(GROUPS[k].n)} ${pc(k)}%`).join(', ')}</span></div>` : ''}</li>`; }).join('')}</ul>`; }

// ---------- экран «Динамика»
const best = x => { let b = null; for (const r of x.rows) if (!r.u && r.r) { const v = r.w ? r.w * (1 + r.r / 30) : r.r; if (!b || (!!r.w > !!b.w) || (!!r.w == !!b.w && v > b.v)) b = { v, w: r.w, r: r.r }; } return b; }, bT = (b, id) => b.w ? `${nf(b.w, 2)} кг × ${b.r}` : `${b.r} ${HOLD.has(id) ? 'с' : pl(b.r, 'повтор', 'повтора', 'повторов')}`;
function pageDyn() {
  if (!works().length) return `<h2>Динамика появится после первых записей</h2><p class="sub">Здесь будет видно, какие мышцы за неделю получили больше, какие меньше, и как растут веса.</p><div class="act"><button class="btn go" data-a="add">Записать тренировку</button></div>`;
  const cur = monday(today()), N = 6, wks = Array.from({ length: N }, (_, i) => shift(cur, (i - N + 1) * 7)), T = wks.map(m => total(between(m, shift(m, 6)), own())), dow = (D(today()).getDay() + 6) % 7, prev = total(between(shift(cur, -7), shift(cur, -7 + dow)), own()), now = T[N - 1], all = total(between(wks[0], shift(cur, 6)), own()), sc = scope(all, P().legs), mx = Math.max(1, ...T.map(t => t.sets)), dS = now.sets - prev.sets;
  const word = !prev.sets ? '' : dS ? `, на ${Math.abs(dS)} ${dS > 0 ? 'больше' : 'меньше'}, чем к этому дню прошлой недели` : ', столько же, сколько к этому дню прошлой недели';
  let h = `<h2>${now.sets ? `На этой неделе ${setsT(now.sets)}${word}` : 'На этой неделе записей ещё нет'}</h2>`;
  const cell = (t, k) => { if (!t.sets) return '<td>·</td>'; const v = Math.round((t.g[k] || 0) / P().nw * 100), q = Math.min(1, v / 100); return `<td style="background:color-mix(in srgb,var(--fill) ${Math.round(q * 88)}%,var(--soft));${q > .5 ? 'color:#fff' : ''}" title="${GROUPS[k].n}: ${setsT(t.g[k] || 0)}">${v}</td>`; };
  h += `<table class="heat"><caption class="note" style="text-align:left;margin:0 0 8px">Процент недельной нормы (${setsT(P().nw)}) по неделям. Нажмите на неделю, чтобы увидеть её на теле.</caption><thead><tr><th scope="col">Подходов всего</th>${T.map((t, i) => `<th><div class="col">${t.sets || ''}<i class="${i == N - 1 ? 'now' : ''}" style="height:${t.sets / mx * 50}px"></i></div></th>`).join('')}</tr><tr><th></th>${wks.map((m, i) => `<th scope="col"><button data-week="${m}" aria-label="Неделя ${wName(m)}">${i == N - 1 ? 'сейчас' : D(m).getDate() + '.' + String(D(m).getMonth() + 1).padStart(2, '0')}</button></th>`).join('')}</tr></thead><tbody>${sc.map(k => `<tr><th scope="row">${GROUPS[k].n}</th>${T.map(t => cell(t, k)).join('')}</tr>`).join('')}</tbody></table>`;
  if (now.sets && prev.sets) { const ch = sc.map(k => [k, (now.g[k] || 0) - (prev.g[k] || 0)]).filter(x => Math.abs(x[1]) >= .75).sort((a, b) => b[1] - a[1]), up = ch.filter(x => x[1] > 0).slice(0, 4), dn = ch.filter(x => x[1] < 0).slice(-4); if (ch.length) h += `<h3>Что изменилось к этому дню недели</h3><ul class="chg">${up.concat(dn).map(([k, v]) => `<li><span>${GROUPS[k].n}</span><b class="${v > 0 ? 'up' : 'dn'}">${v > 0 ? '▲ больше на ' : '▼ меньше на '}${setsT(Math.abs(v))}</b></li>`).join('')}</ul>`; }
  const H = {}; for (const w of works().slice().sort((a, b) => a.date < b.date ? -1 : 1)) for (const x of w.ex) { const b = best(x); if (b) { const l = H[x.id] || (H[x.id] = []); if (l.length && l[l.length - 1].d == w.date) { if (b.v > l[l.length - 1].v) l[l.length - 1] = { ...b, d: w.date }; } else l.push({ ...b, d: w.date }); } }
  const pr = Object.entries(H).filter(([, l]) => l.length > 1).sort((a, b) => a[1][a[1].length - 1].d < b[1][b[1].length - 1].d ? 1 : -1);
  if (pr.length) h += `<h3>Прогресс в упражнениях</h3><ul class="prog">${pr.slice(0, 14).map(([id, l]) => { const z = l.slice(-10), a = z[z.length - 2], b = z[z.length - 1], lo = Math.min(...z.map(q => q.v)), hi = Math.max(...z.map(q => q.v)), X = i => 4 + i / (z.length - 1) * 82, Y = v => hi == lo ? 17 : 29 - (v - lo) / (hi - lo) * 24, d = b.v - a.v, up = Math.abs(d) < a.v * .005 ? 0 : Math.sign(d); return `<li><strong>${esc(exName({ id }))}</strong><svg aria-hidden="true"><path d="M${z.map((q, i) => X(i).toFixed(1) + ' ' + Y(q.v).toFixed(1)).join('L')}" fill="none" stroke="var(--mute)" stroke-width="2"/><circle cx="86" cy="${Y(b.v).toFixed(1)}" r="4" fill="var(--red)"/></svg><small>${bT(a, id)} → <b style="color:var(--ink)">${bT(b, id)}</b> ${up > 0 ? '<span class="up">▲</span>' : up < 0 ? '<span class="dn">▼</span>' : '='}</small></li>`; }).join('')}</ul><p class="note">Сравниваются лучшие подходы двух последних тренировок. Лучший выбирается по весу и повторам вместе: 80 × 8 сильнее, чем 82,5 × 4.</p>`;
  return h;
}

// ---------- экран «Журнал»
const rowsT = x => x.rows.filter(r => !r.u).map(r => `${r.s}×${r.r ?? '?'}${HOLD.has(x.id) ? ' с' : ''}${r.w ? ' · ' + nf(r.w, 2) + ' кг' : ''}`).join(', ') || 'разминка';
function pageLog() {
  const l = works().slice().sort((a, b) => a.date == b.date ? (a.at < b.at ? 1 : -1) : a.date < b.date ? 1 : -1);
  return `<div class="head"><h2>Журнал</h2><button class="btn" data-a="set">Настройки</button></div>${l.length ? `<ul class="log" style="margin-top:14px">${l.slice(0, S.logN).map(w => { const t = total([w], own()), g = Object.keys(t.g).filter(k => !GROUPS[k].minor).sort((a, b) => t.g[b] - t.g[a]).slice(0, 3); return `<li><h4>${dLong(w.date)}</h4><p class="note" style="margin:2px 0 6px">${setsT(t.sets)}: ${g.map(k => low1(GROUPS[k].n)).join(', ')}</p>${w.ex.map(x => `<div class="ex"><span>${esc(exName(x))}</span><span>${esc(rowsT(x))}</span></div>`).join('')}<div class="act"><button class="btn" data-edit="${esc(w._id)}">Изменить</button><button class="btn" data-again="${esc(w._id)}">Повторить</button><button class="btn" data-day="${esc(w.date)}">На теле</button></div></li>`; }).join('')}</ul>${l.length > S.logN ? '<div class="act"><button class="btn big" data-a="more">Показать ещё</button></div>' : ''}` : '<p class="sub">Записей пока нет.</p><div class="act"><button class="btn go" data-a="add">Записать тренировку</button></div>'}`;
}

function draw() {
  btns('nav', S.tab); btns('mode', S.mode); $('stage').classList.toggle('off', S.tab != 'body'); if (S.tab != 'body') unfull(); $('stage').classList.toggle('sm', S.ready && !works().length);
  if (!S.ready) return; const wk = S.mode == 'week', D0 = days(), cur = S.day || today(); $('when').textContent = wk ? wName(S.week) : dShort(cur); $('next').disabled = wk ? S.week >= monday(today()) : !D0.some(d => d > cur) && cur >= today(); $('prev').disabled = wk ? !D0.some(d => d < S.week) : !D0.some(d => d < cur);
  $('panel').innerHTML = (S.note ? `<p class="warnb" style="margin:0 0 16px">${S.note}</p>` : '') + (hasDraft() ? '<p class="warnb" style="margin:0 0 16px">Есть незаконченная запись.<span class="act" style="margin-top:8px"><button class="btn go" data-a="resume">Продолжить</button><button class="btn" data-a="drop">Удалить</button></span></p>' : '') + (S.tab == 'body' ? pageBody() : S.tab == 'dyn' ? pageDyn() : pageLog()); drawBody();
}
const go = tab => { S.tab = tab; S.pick = null; draw(); $('main').scrollTop = 0; $('panel').scrollTop = 0; B.v && B.v.size(); };
$('nav').onclick = e => { const b = e.target.closest('button'); if (!b) return; b.id == 'add' ? addMenu() : go(b.dataset.t); };
$('mode').onclick = e => { const v = e.target.dataset.v; if (!v || v == S.mode) return; if (v == 'week') S.week = monday(S.day || today()); else { const l = days().filter(d => d >= S.week && d <= shift(S.week, 6)); if (l.length && !l.includes(S.day)) S.day = l[l.length - 1]; } S.mode = v; S.pick = null; draw(); };
const move = n => { S.pick = null; if (S.mode == 'week') S.week = shift(S.week, 7 * n); else { const c = S.day || today(), l = days(), x = n < 0 ? l.filter(d => d < c).pop() : l.find(d => d > c); S.day = x || (n > 0 ? today() : c); } draw(); };
$('prev').onclick = () => move(-1); $('next').onclick = () => move(1);
$('views').onclick = e => { if (!e.target.dataset.v || !B.v) return; B.v.view(e.target.dataset.v); };
const unfull = () => { if (!$('stage').classList.contains('full')) return; $('stage').classList.remove('full'); $('fullB').textContent = 'Во весь экран'; if (B.v) { B.v.free = false; B.legs = null; B.v.size(); } };
$('fullB').onclick = () => { if ($('stage').classList.contains('full')) { unfull(); drawBody(); return; } $('stage').classList.add('full'); $('fullB').textContent = 'Закрыть'; if (B.v) { B.v.free = true; B.v.size(); say('Два пальца приближают и двигают'); } };
addEventListener('keydown', e => { if (e.key == 'Escape' && !$('dlg').open) { unfull(); drawBody(); } });
$('panel').onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset, g = b.closest('[data-g]');
  if (d.a) return ({ photo: () => pickPhoto(), hand: () => edit([blank()]), add: addMenu, set: settings, more() { S.logN += 20; draw(); }, resume() { const s = store.get('gym-draft'); if (s) { draft = s; openEdit(); } }, drop() { store.set('gym-draft', null); draw(); } })[d.a]();
  if (d.day) { S.day = d.day; S.mode = 'day'; go('body'); } else if (d.week) { S.week = d.week; S.mode = 'week'; go('body'); } else if (d.edit) { const w = works().find(x => x._id == d.edit); if (w) edit([JSON.parse(JSON.stringify(w))], {}, w._id); } else if (d.again) { const w = works().find(x => x._id == d.again); if (w) edit([copyOf(w)]); } else if (g) { S.pick = S.pick == g.dataset.g ? null : g.dataset.g; const y = [$('main').scrollTop, $('panel').scrollTop]; draw(); [$('main').scrollTop, $('panel').scrollTop] = y; } };

// ---------- окна
const dlg = $('dlg'), box = dlg.firstElementChild, dlg2 = $('dlg2'), box2 = dlg2.firstElementChild, HEAD = (t, x = 'Закрыть') => `<div class="dh"><h2>${t}</h2><button class="x" data-a="x" aria-label="${x}">×</button></div>`;
const open = (d, tall) => { d.classList.toggle('tall', !!tall); if (!d.open) d.showModal(); };
for (const d of [dlg, dlg2]) d.addEventListener('click', e => { if (e.target == d && !d.classList.contains('tall')) d.close(); });
function addMenu() {
  if (!S.ready) return say('Дневник ещё открывается'); const last = works().slice().sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 4);
  box.innerHTML = HEAD('Записать тренировку') + `<div class="db"><button class="btn go big" data-a="photo">Сфотографировать тетрадь</button><p class="note">Можно снять страницу или выбрать готовые фото, до нескольких сразу.</p><div class="act"><button class="btn big" data-a="hand">Вписать вручную</button></div>${last.length ? `<h3>Повторить прошлую</h3><ul class="pick">${last.map(w => `<li><button data-again="${esc(w._id)}">${dLong(w.date)}<small>${esc(w.ex.slice(0, 4).map(x => exName(x)).join(', '))}${w.ex.length > 4 ? '…' : ''}</small></button></li>`).join('')}</ul>` : ''}</div>`;
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.again) { const w = works().find(x => x._id == b.dataset.again); dlg.close(); return w && edit([copyOf(w)]); } const a = b.dataset.a; dlg.close(); if (a == 'photo') pickPhoto(); if (a == 'hand') edit([blank()]); }; open(dlg);
}
const blank = () => ({ date: S.tab == 'body' && S.mode == 'day' && S.day && !on(S.day).length ? S.day : today(), ex: [] }), copyOf = w => ({ date: today(), ex: JSON.parse(JSON.stringify(w.ex)).map(({ raw, q, ...x }) => x) });
function settings() {
  const seg = (k, o) => `<div class="seg" data-k="${k}">${o.map(([v, n]) => `<button data-v="${v}" aria-pressed="${P()[k] == v}">${n}</button>`).join('')}</div>`, stp = (k, n) => `<div><b>${n}</b><div class="stp" style="width:170px;margin-top:8px"><button data-s="-1" data-k="${k}" aria-label="Меньше">−</button><output>${P()[k]}</output><button data-s="1" data-k="${k}" aria-label="Больше">+</button></div></div>`;
  box.innerHTML = HEAD('Настройки') + `<div class="db set"><div><b>Тело</b>${seg('body', [['m', 'Мужское'], ['f', 'Женское']])}</div>${stp('nd', '100% за день, подходов на группу')}${stp('nw', '100% за неделю, подходов на группу')}<div><b>Ноги среди отстающих</b>${seg('legs', [['auto', 'Если тренирую'], ['yes', 'Всегда'], ['no', 'Никогда']])}</div><p class="note">Дневник запоминает ваши сокращения из тетради: ${Object.keys(P().al).length || 'пока ни одного'}. Записи видны только вам, даже если вы поделитесь страницей. Фото не сохраняются.</p></div>`;
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a == 'x') return dlg.close(); let o; if (b.dataset.s) { const k = b.dataset.k, v = P()[k] + +b.dataset.s; if (v < 1 || v > 40) return; o = { [k]: v }; } else o = { [b.closest('.seg').dataset.k]: b.dataset.v }; const y = box.querySelector('.db').scrollTop; setPrefs(o).catch(() => say('Настройка не сохранилась: нет связи')); settings(); box.querySelector('.db').scrollTop = y; if (o.body) body(); draw(); }; open(dlg);
}

// ---------- фото
let photos = []; const dropPhotos = () => { photos.forEach(u => URL.revokeObjectURL(u)); photos = []; };
const pickPhoto = () => { if (!sample || !limits || !limits.images) return say(sample === null && window.claude ? 'Здесь нельзя отправить фото. Впишите вручную или пришлите фото Claude в чат' : 'Распознавание фото работает только в Claude', 'Вписать', () => edit([blank()])); $('file').value = ''; $('file').click(); };
$('file').onchange = async e => {
  const files = [...e.target.files].slice(0, limits.images.maxCount); if (!files.length) return; const ctl = new AbortController(); let done = false;
  box.innerHTML = HEAD('Читаю страницу', 'Отменить') + `<div class="db read"><p id="rd">Готовлю фото…</p><div class="spin"></div></div>`; box.onclick = b => { if (b.target.closest('[data-a=x]')) dlg.close(); }; const stop = () => { if (!done) ctl.abort(); }; dlg.addEventListener('close', stop, { once: true }); open(dlg);
  const fail = t => { done = true; if (!dlg.open) return; box.innerHTML = HEAD('Не получилось') + `<div class="db"><p>${esc(t)}</p><div class="act"><button class="btn go" data-a="photo">Другое фото</button><button class="btn" data-a="hand">Вписать вручную</button></div></div>`; box.onclick = b => { const a = b.target.dataset.a; if (!a) return; dlg.close(); if (a == 'photo') pickPhoto(); if (a == 'hand') edit([blank()]); }; };
  try {
    const { out, prev, halves } = await Photo.prepare(files, limits.images.maxCount); dropPhotos(); photos = prev.map(b => URL.createObjectURL(b)); if (ctl.signal.aborted) return;
    box.querySelector('.read').insertAdjacentHTML('afterbegin', `<img src="${photos[0]}" alt="Ваша страница">`); $('rd').textContent = 'Claude разбирает почерк. Обычно это занимает до минуты.';
    const cats = CATS.map(c => c + ': ' + Object.values(EX).filter(x => x.c == c).map(x => x.id + ' ' + x.n).join('; ')).join('\n'), own1 = Object.entries(P().cu).map(([id, c]) => id + ' ' + c.n).join('; '), alias = Object.entries(P().al).slice(-120).map(([a, id]) => `${a} → ${id}`).join('\n');
    const j = await sample.json(Photo.ask({ today: today(), cats: cats + (own1 ? '\nСвои упражнения: ' + own1 : ''), alias, n: files.length, halves }), { images: out, modelTier: 'complex', signal: ctl.signal, onText: () => { const r = $('rd'); if (r) r.textContent = 'Переношу упражнения…'; } });
    done = true; if (!dlg.open) return; const r = Photo.clean(j, today(), P().cu); if (!r.days.length) return fail('На фото не видно записей о тренировке. Снимите страницу целиком, ровно и при хорошем свете.');
    dlg.close(); edit(r.days.map(d => ({ ...d, date: d.date || today(), nod: !d.date })), r.cu, null, true);
  } catch (er) { if (er && er.code == 'cancelled') return; console.warn(er); fail(Photo.say(er)); }
};

// ---------- запись и правка
const hasDraft = () => { const d = !dlg.open && store.get('gym-draft'); return !!(d && d.list && d.list.length); }, keep = () => store.set('gym-draft', draft);
function edit(list, cu = {}, id = null, ph = false) { if (!ph) dropPhotos(); draft = { list, i: 0, n: list.length, cu, id, ph }; keep(); openEdit(); }
const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-1L19 8l-3-3L5 16z"/></svg>';
const cardOf = (x, i) => { const hold = HOLD.has(x.id); return `<section class="card ${x.q ? 'q' : ''}" data-i="${i}"><button class="nm" data-e="name"><span>${esc(exName(x))}</span>${PEN}</button>${x.raw || x.q ? `<p class="raw">${x.raw ? `В тетради: «${esc(x.raw)}». ` : ''}${x.q ? '<b>Проверьте, прочитано неуверенно.</b>' : ''}</p>` : ''}<div class="rows"><small>Подходы</small><small>${hold ? 'Секунды' : 'Повторы'}</small><small>Вес, кг</small><span></span>${x.rows.map((r, j) => `<div style="display:contents" class="${r.u ? 'warm' : ''}" data-j="${j}"><div class="stp"><button data-e="-" aria-label="Меньше подходов">−</button><output>${r.s}</output><button data-e="+" aria-label="Больше подходов">+</button></div><input id="r${i}-${j}" inputmode="numeric" data-f="r" value="${r.r ?? ''}" aria-label="${hold ? 'Секунды' : 'Повторы'}" placeholder="–"><input id="w${i}-${j}" inputmode="decimal" data-f="w" value="${r.w == null ? '' : String(r.w).replace('.', ',')}" aria-label="Вес" placeholder="свой"><button class="x" data-e="row" aria-label="Убрать строку">×</button></div>`).join('')}</div><div class="links"><button data-e="add">+ Подход</button><button data-e="warm">${x.rows[0].u ? '1-я не разминка' : '1-я разминка'}</button><button data-e="del">Удалить</button></div></section>`; };
function openEdit() {
  const w = draft.list[draft.i], left = draft.n - draft.list.length + 1, same = !draft.id && on(w.date), y = box.querySelector('.db.ed')?.scrollTop || 0;
  box.innerHTML = HEAD(draft.id ? 'Правка записи' : draft.n > 1 ? `Тренировка ${left} из ${draft.n}` : draft.ph ? 'Проверьте запись' : 'Новая тренировка') + `<div class="db ed">${photos.length && draft.ph ? `<div class="ph">${photos.map(u => `<img src="${u}" alt="Страница тетради, нажмите, чтобы увеличить">`).join('')}</div>` : ''}<label class="fld">Дата<input type="date" id="edD" value="${w.date}" max="${today()}"></label>${w.nod ? '<p class="note">Даты на странице нет, поставлена сегодняшняя.</p>' : ''}${same && same.length ? `<div class="warnb">За этот день уже есть запись.<div class="seg"><button data-e="merge" aria-pressed="${!w.rep}">Добавить к ней</button><button data-e="repl" aria-pressed="${!!w.rep}">Заменить её</button></div></div>` : ''}${w.ex.map(cardOf).join('')}<div class="act"><button class="btn big" data-e="new">+ Упражнение</button></div>${draft.id ? '<div class="links" style="margin-top:18px"><button data-e="kill">Удалить всю тренировку</button></div>' : ''}</div><div class="df"><button class="btn go big" data-e="save">${draft.list.length > 1 ? 'Сохранить и дальше' : 'Сохранить'}</button></div>`;
  open(dlg, true); box.querySelector('.ed').scrollTop = y; box.onclick = onEdit; box.oninput = onInput; $('edD').onchange = e => { if (e.target.value) { w.date = e.target.value > today() ? today() : e.target.value; delete w.nod; keep(); openEdit(); } };
}
const okX = x => { if (x.q) delete x.q; };
function onInput(e) { const f = e.target.dataset.f; if (!f) return; const x = draft.list[draft.i].ex[e.target.closest('[data-i]').dataset.i], r = x.rows[e.target.closest('[data-j]').dataset.j], v = parseFloat(e.target.value.replace(',', '.')); r[f] = Number.isFinite(v) && v >= 0 ? Math.min(1000, f == 'r' ? Math.round(v) : v) : null; keep(); }
async function onEdit(e) {
  if (e.target.matches('.ph img')) return e.target.classList.toggle('z'); const b = e.target.closest('button'); if (!b) return; if (b.dataset.a == 'x') { return dlg.close(); }
  const a = b.dataset.e, w = draft.list[draft.i], c = b.closest('[data-i]'), i = c && +c.dataset.i, x = c && w.ex[i], j = b.closest('[data-j]') ? +b.closest('[data-j]').dataset.j : 0, again = () => { keep(); openEdit(); };
  if (a == '+' || a == '-') { const r = x.rows[j]; r.s = Math.min(30, Math.max(1, r.s + (a == '+' ? 1 : -1))); b.parentNode.querySelector('output').textContent = r.s; return keep(); }
  if (a == 'name') return choose(id => { x.id = id; x.n = exName({ id }); okX(x); again(); }, x);
  if (a == 'new') return choose(id => { const p = lastOf(id); w.ex.push({ id, n: exName({ id }), rows: p ? JSON.parse(JSON.stringify(p.rows)) : [{ s: 3, r: 10, w: null }] }); again(); box.querySelector('.card:last-of-type')?.scrollIntoView({ block: 'center' }); if (p) say('Подставлены подходы с прошлого раза'); });
  if (a == 'add') { const l = x.rows[x.rows.length - 1]; x.rows.push({ s: 1, r: l.r, w: l.w }); return again(); }
  if (a == 'row') { if (x.rows.length > 1) x.rows.splice(j, 1); else w.ex.splice(i, 1); return again(); }
  if (a == 'warm') { x.rows[0].u ? delete x.rows[0].u : x.rows[0].u = true; return again(); }
  if (a == 'del') { const [q] = w.ex.splice(i, 1); again(); return say('Упражнение удалено', 'Вернуть', () => { if (draft) { w.ex.splice(i, 0, q); again(); } }); }
  if (a == 'merge' || a == 'repl') { w.rep = a == 'repl'; return again(); }
  if (a == 'kill') { const id = draft.id, old = works().find(q => q._id == id); try { await delDoc(id); } catch { return say('Не удалось удалить: нет связи'); } finish(); draw(); return say('Тренировка удалена', 'Вернуть', () => { const { _id, ...o } = old; putDoc(id, o).then(draw).catch(() => say('Не удалось вернуть: нет связи')); }); }
  if (a == 'save') return save(b);
}
const finish = () => { draft = null; store.set('gym-draft', null); dropPhotos(); dlg.close(); };
const lastOf = id => { for (const w of works().slice().sort((a, b) => a.date < b.date ? 1 : -1)) { const x = w.ex.find(q => q.id == id); if (x) return x; } return null; };
const norm = s => s.toLowerCase().replace(/[^\p{L}\s/.-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
async function save(b) {
  const w = draft.list[draft.i]; if (!w.ex.length) return say('Добавьте хотя бы одно упражнение'); b.disabled = true; b.textContent = 'Сохраняю…';
  const old = on(w.date).filter(q => q._id != draft.id), id = draft.id || 'w-' + w.date + '-' + Math.random().toString(36).slice(2, 8), was = works().find(q => q._id == id);
  const doc = { k: 'w', date: w.date, at: was && was.at || new Date().toISOString(), ex: w.ex.map(x => { const o = { id: x.id, n: exName(x), rows: x.rows.map(r => ({ s: r.s, r: r.r ?? null, w: r.w ?? null, ...(r.u ? { u: true } : {}) })) }; if (x.raw) o.raw = x.raw; return o; }) };
  const al = { ...P().al }, cu = { ...P().cu }; let ch = false; for (const x of w.ex) { const k = x.raw && norm(x.raw); if (k && al[k] != x.id) { delete al[k]; al[k] = x.id; ch = true; } if (draft.cu[x.id] && JSON.stringify(cu[x.id]) != JSON.stringify(draft.cu[x.id])) { cu[x.id] = draft.cu[x.id]; ch = true; } }
  try { if (ch) await setPrefs({ al: Object.fromEntries(Object.entries(al).slice(-200)), cu }); await putDoc(id, doc); if (w.rep && !draft.id) for (const o of old) await delDoc(o._id); }
  catch (er) { console.warn(er); b.disabled = false; b.textContent = 'Сохранить'; return say(er && er.code == 'quota_exceeded' ? 'Хранилище заполнено' : 'Не сохранилось: нет связи. Запись не потеряна, нажмите ещё раз'); }
  S.day = w.date; S.mode = 'day'; draft.id = null; draft.list.shift(); if (draft.list.length) { keep(); box.querySelector('.ed').scrollTop = 0; openEdit(); return say('Сохранено, теперь следующая'); }
  finish(); go('body'); say('Тренировка сохранена');
}
dlg.addEventListener('close', () => { if (!dlg.open && draft && box.querySelector('.ed')) { draft = null; draw(); } });

// ---------- выбор упражнения
function choose(cb, was) {
  let cat = was && EX[was.id] ? EX[was.id].c : 'Мои', q = '', mk = null; const cnt = {}; for (const w of works()) for (const x of w.ex) cnt[x.id] = (cnt[x.id] || 0) + 1;
  const mine = Object.keys(cnt).filter(id => EX[id] || own()[id]).sort((a, b) => cnt[b] - cnt[a]); if (cat == 'Мои' && !mine.length) cat = CATS[0];
  const sub = id => { const g = shareOf(id, own()).g; return Object.keys(g).filter(k => !GROUPS[k].minor && g[k] >= .25).sort((a, b) => g[b] - g[a]).slice(0, 4).map(k => low1(GROUPS[k].n)).join(', ') || 'мышцы не указаны'; };
  const list = () => { const all = [...Object.values(EX), ...Object.entries(own()).map(([id, c]) => ({ id, n: c.n, c: 'Мои' }))], ws = q.toLowerCase().replace(/ё/g, 'е').split(/\s+/).filter(Boolean), L = ws.length ? all.filter(x => { const t = (x.n + ' ' + x.c).toLowerCase().replace(/ё/g, 'е'); return ws.every(z => t.includes(z)); }) : cat == 'Мои' ? mine.map(id => ({ id, n: exName({ id }) })) : all.filter(x => x.c == cat); box2.querySelector('.pick').innerHTML = L.map(x => `<li><button data-x="${esc(x.id)}">${esc(x.n)}<small>${esc(sub(x.id))}</small></button></li>`).join('') + `<li><button data-a="own">+ Своё упражнение${q ? ` «${esc(q)}»` : ''}<small>если в списке нет подходящего</small></button></li>`; for (const b of box2.querySelectorAll('.cats button')) b.setAttribute('aria-pressed', !q && b.textContent == cat); };
  box2.innerHTML = HEAD('Упражнение') + `<div class="db"><input type="search" id="exQ" placeholder="Найти: жим, тяга, бицепс" aria-label="Найти упражнение" autocomplete="off"><div class="cats">${['Мои', ...CATS].map(c => `<button>${c}</button>`).join('')}</div><ul class="pick"></ul></div>`; list();
  box2.oninput = e => { if (e.target.id == 'exQ') { q = e.target.value.trim(); list(); } else if (e.target.id == 'ownN') mk.n = e.target.value; };
  const ownForm = () => { box2.innerHTML = HEAD('Своё упражнение') + `<div class="db"><label class="fld">Название<input type="text" id="ownN" maxlength="80" value="${esc(mk.n)}"></label><p class="note" style="margin-top:16px">Отметьте мышцы. Одно нажатие — основная, два — помогает, три — убрать.</p><div class="grp">${Object.entries(GROUPS).filter(([, g]) => !g.minor).map(([k, g]) => `<button data-k="${k}" data-v="${mk.m[k] || 0}">${g.n}${mk.m[k] == .5 ? ' · помогает' : ''}</button>`).join('')}</div></div><div class="df"><button class="btn go big" data-a="ok">Готово</button></div>`; };
  box2.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a == 'x') return dlg2.close(); if (b.dataset.x) { dlg2.close(); return cb(b.dataset.x); }
    if (b.closest('.cats')) { cat = b.textContent; q = ''; $('exQ').value = ''; return list(); }
    if (b.dataset.a == 'own') { const c = was && own()[was.id]; mk = { n: q || (c ? c.n : was && was.raw || ''), m: { ...(c ? c.m : {}) } }; return ownForm(); }
    if (b.dataset.k) { const k = b.dataset.k, v = mk.m[k] || 0; mk.m[k] = v == 0 ? 1 : v == 1 ? .5 : 0; if (!mk.m[k]) delete mk.m[k]; const y = box2.querySelector('.db').scrollTop; ownForm(); box2.querySelector('.db').scrollTop = y; return; }
    if (b.dataset.a == 'ok') { if (!mk.n.trim()) return $('ownN').focus(); if (!Object.keys(mk.m).length) return b.textContent = 'Отметьте хотя бы одну мышцу'; const id = 'c.' + Date.now().toString(36); draft.cu[id] = { n: mk.n.trim(), m: mk.m }; dlg2.close(); cb(id); } };
  open(dlg2, true);
}

// ---------- запуск
const start = d => { S.prefs = { ...P0, body: store.get('gym-body') == 'f' ? 'f' : 'm' }; if (d && d.tab) Object.assign(S, { tab: d.tab, mode: d.mode, day: d.day, week: d.week }); draw(); body(); connect().catch(e => { console.error(e); S.ready = true; S.note = 'Хранилище недоступно.'; draw(); }); };
window.claude?.hot?.snapshot?.(() => ({ tab: S.tab, mode: S.mode, day: S.day, week: S.week }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
window.__d = { S, B, get draft() { return draft; } };
}
