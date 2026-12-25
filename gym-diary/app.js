{
// Дневник: хранение, экраны, ввод. Расчёты — catalog.js, тело — body.js, фото — photo.js.
const $ = id => document.getElementById(id), { GROUPS, CATS, EX, HOLD, real, shareOf, setsOf, total, scope } = CAT;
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
const P0 = { body: 'm', nd: 5, nw: 10, legs: 'auto', al: {}, cu: {}, ov: {} };
const S = { ready: false, tab: 'body', mode: 'day', day: null, week: monday(today()), docs: [], prefs: P0, pick: null, logN: 20, note: '' };
let col = null, sample = null, limits = null, draft = null; // draft = { list: [тренировка], i, cu, id }
const P = () => S.prefs, own = () => ({ ...P().cu, ...(draft ? draft.cu : {}), ...Object.fromEntries(Object.entries(P().ov).map(([k, m]) => ['@' + k, m])) }), exName = x => { const o = own(), id = real(x.id, o); return EX[id] ? EX[id].n : (o[id] || {}).n || x.n || 'Упражнение'; };
const loadOf = id => { const g = shareOf(id, own()).g; return Object.keys(g).filter(k => g[k] >= .1).sort((a, b) => (GROUPS[a].minor || 0) - (GROUPS[b].minor || 0) || g[b] - g[a]).map(k => [k, g[k]]); }, loadT = (id, n = 4) => loadOf(id).filter(([k]) => !GROUPS[k].minor).slice(0, n).map(([k, v]) => `${low1(GROUPS[k].s || GROUPS[k].n)} ${Math.round(v * 100)}%`).join(', '), known = id => loadOf(id).length > 0;
const lostEx = () => { const c = {}; for (const w of works()) for (const x of w.ex) if (!known(x.id)) c[x.id] = (c[x.id] || 0) + setsOf(x); return Object.entries(c); };
const works = () => S.docs, on = d => works().filter(w => w.date == d), between = (a, b) => works().filter(w => w.date >= a && w.date <= b), days = () => [...new Set(works().map(w => w.date))].sort();

async function connect() {
  const slow = setTimeout(() => { if (!S.ready) { S.note = 'Хранилище пока не отвечает. Записи появятся, как только будет связь.'; S.ready = true; draw(); } }, 12000);
  const use = n => window.claude && claude.use ? claude.use(n).catch(() => null) : Promise.resolve(null);
  use('sample').then(async s => { sample = s; limits = s && await s.limits().catch(() => null); });
  const [db, user] = await Promise.all([use('db'), use('user')]), uid = user && await user.id();
  if (!db || !uid) { clearTimeout(slow); S.local = true; S.docs = store.get('gym-docs') || []; S.prefs = { ...P0, ...store.get('gym-prefs') }; S.note = 'Общее хранилище недоступно, поэтому записи сохраняются только в этом браузере.'; return arrive(); }
  col = db.collection('data/users/' + uid); let first = true;
  col.onSnapshot(snap => {
    const all = snap.docs.map(d => ({ ...d.data(), _id: d.id })); S.docs = all.filter(d => d.k == 'w' && d.date && Array.isArray(d.ex)); const p = all.find(d => d._id == 'prefs'); if (p) S.prefs = { ...P0, ...p, al: p.al || {}, cu: p.cu || {}, ov: p.ov || {} };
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
const topEx = (id, n = 3) => { const c = {}; for (const w of works()) for (const x of w.ex) if ((shareOf(x.id, own()).g[id] || 0) >= .9) c[real(x.id, own())] = (c[real(x.id, own())] || 0) + 1; const mine = Object.keys(c).sort((a, b) => c[b] - c[a]); return [...new Set([...mine, ...GROUPS[id].ex])].slice(0, n).map(i => exName({ id: i })); };
const lastDay = () => { const l = days().filter(d => d <= today()); return l[l.length - 1]; };
function advice() { // что нагрузить в следующий раз: 7 дней до последней тренировки против недельной нормы, свежую нагрузку пропускаем
  const end = lastDay(); if (!end) return ''; const old = shift(end, 6) < today(), now = old ? end : today(), t14 = total(between(shift(now, -13), now), own()), t = total(between(shift(now, -6), now), own()), fresh = total(between(shift(today(), -1), today()), own()), side = { fore: .12, obl: .12, low: .12, add: .1 };
  const c = Object.keys(GROUPS).filter(k => !GROUPS[k].minor && (GROUPS[k].r == 'u' || scope(t14, P().legs).includes(k))).map(k => ({ k, v: (t.g[k] || 0) / P().nw, f: (fresh.g[k] || 0) / P().nd })).filter(x => x.v < .8 && x.f < .6).sort((a, b) => a.v + (side[a.k] || 0) - b.v - (side[b.k] || 0)).slice(0, 3);
  return `<section class="next"><h3>${c.length ? 'В следующий раз' : 'Отстающих нет'}</h3><p>${c.length ? `Меньше всего получили за ${wName(shift(now, -6))}:` : 'За неделю всё, что вы тренируете, получило не меньше 80% нормы.'}</p>${c.length ? `<ul>${c.map(({ k, v }) => `<li><b>${GROUPS[k].n}, ${Math.round(v * 100)}%</b><p>${esc(topEx(k, 2).join(', '))}</p></li>`).join('')}</ul>` : ''}</section>`;
}
const whyT = (by, none) => { const l = Object.entries(by || {}).sort((a, b) => b[1] - a[1]); return `<div class="why">${l.length ? l.map(([id, n]) => `<button data-ex="${esc(id)}"><span>${esc(exName({ id }))}</span><span>${setsT(n)}</span></button>`).join('') + '<p class="note">Нажмите на упражнение, чтобы изменить, что оно грузит.</p>' : none}</div>`; };
const barRow = (p, k) => { const v = p.pct(k), on = S.pick == k; return `<li class="${p.few.includes(k) ? 'lo' : ''}" data-g="${k}"><button aria-expanded="${on}"><strong>${GROUPS[k].n}</strong><span class="bar"><i style="width:${Math.min(100, v)}%"></i></span><small>${nf(p.t.g[k] || 0)} подх.</small><em>${Math.round(v)}%</em></button>${on ? whyT(p.t.by[k], `<p>Не работала. Подойдут: ${esc(topEx(k).join(', '))}.</p>`) : ''}</li>`; };
const HOW = () => `<details><summary>Как считается нагрузка</summary><p>100% за день — это ${setsT(P().nd)} на мышечную группу, за неделю — ${setsT(P().nw)}. Обе нормы можно поменять в настройках журнала. Больше 100% значит, что сделано больше нормы.</p><p>Главной мышце упражнения засчитывается целый подход, помощникам — часть. Например, подход жима лёжа даёт груди 1, трицепсу и передней дельте примерно по 0,7. Исходные доли взяты из уровней работы мышц в «Теле в движении»: это обобщённая оценка по ЭМГ-исследованиям, а не измерение вашего тела.</p><p>Вес и повторы на процент не влияют, разминка не считается.</p><p>Что и насколько грузит упражнение, можно поменять: нажмите на него в списке. Синим отмечены группы, которые получили меньше 20% дневной или 40% недельной нормы. Если ноги заняли меньше четверти подходов, они в отстающие не попадают, и наоборот.</p><p>Модель: <a href="https://github.com/Z-Anatomy/Models-of-human-anatomy">Z-Anatomy</a>, CC BY-SA 4.0, на основе <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html">BodyParts3D</a> © The Database Center for Life Science, CC BY 4.0, из набора Svitylo 3D Anatomy Atlas. Сетки упрощены, верх и низ соединены в одной позе, скрытые внутри поверхности убраны; женское тело получено изменением пропорций. Изменённая модель распространяется по <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ru">CC BY-SA 4.0</a>.</p></details>`;
const START = () => `<h2>Запишите первую тренировку</h2><p class="sub">Сфотографируйте страницу тетради: упражнения, подходы и повторы перенесутся сами, а ошибки можно поправить. На теле появится, что нагружено, а что нет.</p><div class="act"><button class="btn go big" data-a="photo">Сфотографировать тетрадь</button><button class="btn big" data-a="hand">Вписать вручную</button></div>`;
function pageBody() {
  if (!works().length) return START() + HOW(); const p = period(), { t } = p, nm = k => low1(GROUPS[k].n); let h = '';
  const strip = !p.wk ? '' : `<div class="week" role="group" aria-label="Дни недели">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = shift(p.a, i), n = total(on(d), own()).sets; return `<button data-day="${d}" class="${n ? 'on' : ''}" ${n ? '' : 'disabled'} aria-label="${dLong(d)}: ${n ? setsT(n) : 'нет записи'}"><span>${fmt(d, { weekday: 'short' })}</span><b>${D(d).getDate()}</b><small>${n || '–'}</small></button>`; }).join('')}</div>`;
  if (!t.sets) return `<h2>${p.wk ? 'На этой неделе записей нет' : 'В этот день записей нет'}</h2><div class="act"><button class="btn go" data-a="add">Записать тренировку</button></div>${strip}${advice()}${HOW()}`;
  const top = p.rank.filter(k => p.pct(k) >= Math.max(p.floor, p.pct(p.rank[0]) - 12)).slice(0, 2), zero = p.rank.filter(k => p.pct(k) < 3), rows = p.rank.concat(p.rest).filter(k => !zero.includes(k)), nx = p.list.reduce((s, w) => s + w.ex.length, 0);
  h += `<h2>${top.length ? `Больше всего: ${listT(top.map(nm))}` : 'Лёгкая нагрузка'}</h2><p class="sub">${nx} ${pl(nx, 'упражнение', 'упражнения', 'упражнений')}, ${setsT(t.sets)}</p>${strip}<ul class="bars">${rows.map(k => barRow(p, k)).join('')}</ul>`;
  if (zero.length) h += `<p class="zero"><b>Не работали:</b> ${zero.map(k => `<button data-zero="${k}" aria-pressed="${S.pick == k}">${GROUPS[k].n}</button>`).join('')}</p>${zero.includes(S.pick) ? `<p class="note">Подойдут: ${esc(topEx(S.pick).join(', '))}.</p>` : ''}`;
  return h + advice() + HOW();
}

// ---------- экран «Динамика»
// Динамика нагрузки: каждая группа — строка с шестью неделями, числом за выбранную и разницей с предыдущей
const NW = 6;
function pageDyn() {
  if (!works().length) return `<h2>Динамика появится после первых записей</h2><p class="sub">Здесь будет видно, какие мышцы за неделю получили больше, а какие меньше.</p><div class="act"><button class="btn go" data-a="add">Записать тренировку</button></div>`;
  const cur = monday(today()), wk = S.week, wks = Array.from({ length: NW }, (_, i) => shift(wk, (i - NW + 1) * 7)), T = wks.map(m => total(between(m, shift(m, 6)), own())), now = T[NW - 1], live = wk == cur, dow = (D(today()).getDay() + 6) % 7, prev = live ? total(between(shift(wk, -7), shift(wk, -7 + dow)), own()) : T[NW - 2], all = total(between(wks[0], shift(wk, 6)), own()), pc = (t, k) => Math.round((t.g[k] || 0) / P().nw * 100);
  const sc = scope(all, P().legs), ks = [...sc, ...Object.keys(GROUPS).filter(k => !sc.includes(k) && T.some(t => pc(t, k) >= 15))], live0 = ks.filter(k => T.some(t => pc(t, k) >= 3)).sort((a, b) => pc(now, b) - pc(now, a) || pc(all, b) - pc(all, a)), none = sc.filter(k => !live0.includes(k)), mx = Math.max(100, ...live0.flatMap(k => T.map(t => pc(t, k)))), d = k => pc(now, k) - pc(prev, k);
  const up = live0.filter(k => d(k) >= 10).sort((a, b) => d(b) - d(a)), dn = live0.filter(k => d(k) <= -10).sort((a, b) => d(a) - d(b)), nm = l => l.slice(0, 3).map(k => low1(GROUPS[k].n)).join(', '), can = prev.sets && now.sets;
  let h = `<div class="head wk"><button id="wPrev" class="x" data-w="-1" aria-label="Неделя раньше" ${days().some(x => x < wk) ? '' : 'disabled'}>‹</button><h2>${wName(wk)}</h2><button class="x" data-w="1" aria-label="Неделя позже" ${wk < cur ? '' : 'disabled'}>›</button></div>`;
  h += `<p class="sub">${!now.sets ? 'На этой неделе записей нет.' : !can ? `${setsT(now.sets)}. Сравнить пока не с чем: ${live ? 'к этому дню на прошлой неделе' : 'неделей раньше'} записей нет.` : `${up.length ? `<b class="up">Больше:</b> ${nm(up)}. ` : ''}${dn.length ? `<b class="dn">Меньше:</b> ${nm(dn)}.` : ''}${!up.length && !dn.length ? 'Нагрузка почти как неделей раньше.' : ''}`}</p>`;
  h += `<div class="dynh" aria-hidden="true"><span>Группа</span><span>${NW} недель</span><span>Нагрузка</span><span>${can ? 'Разница' : ''}</span></div><ul class="dyn">${live0.map(k => { const on = S.pick == k, v = d(k); return `<li data-g="${k}"><button aria-expanded="${on}" aria-label="${GROUPS[k].n}: ${pc(now, k)}%${can ? `, разница ${v}` : ''}"><strong>${GROUPS[k].n}</strong><span class="mini">${T.map((t, i) => `<i class="${i == NW - 1 ? 'now' : ''}" style="height:${Math.max(t.sets ? 6 : 0, pc(t, k) / mx * 100)}%"></i>`).join('')}</span><em>${pc(now, k)}%</em><small class="${!can || Math.abs(v) < 1 ? '' : v > 0 ? 'up' : 'dn'}">${!can ? '' : Math.abs(v) < 1 ? '=' : (v > 0 ? '▲ ' : '▼ ') + Math.abs(v)}</small></button>${on ? `<div class="cols">${T.map((t, i) => `<div><b>${t.sets ? pc(t, k) + '%' : '–'}</b><span><i class="${i == NW - 1 ? 'now' : ''}" style="height:${pc(t, k) / mx * 100}%"></i></span><small>${D(wks[i]).getDate()}.${String(D(wks[i]).getMonth() + 1).padStart(2, '0')}</small></div>`).join('')}</div>${whyT(now.by[k], '<p>На этой неделе не работала.</p>')}` : ''}</li>`; }).join('')}</ul>`;
  if (none.length) h += `<p class="zero"><b>Не работали все ${NW} недель:</b> ${none.map(k => low1(GROUPS[k].n)).join(', ')}.</p>`;
  return h + `<p class="note" style="margin-top:14px">100% — ${setsT(P().nw)} за неделю.${live && can ? ' Неделя ещё идёт, поэтому разница считается к этому же дню прошлой недели.' : ''}</p><div class="act"><button class="btn" data-week="${wk}">Показать неделю на теле</button></div>`;
}

// ---------- экран «Журнал»
const rowsT = x => { const l = x.rows.filter(r => !r.u), one = l.every(r => r.w == l[0].w), k = r => (r.s > 1 ? r.s + '×' : '') + (r.r ?? '?') + (!one && r.w ? ' по ' + nf(r.w, 2) : ''); return l.length ? l.map(k).join(', ') + (HOLD.has(x.id) ? ' с' : '') + (one && l[0].w ? ' · ' + nf(l[0].w, 2) : '') + (l.some(r => r.w) ? ' кг' : '') : 'разминка'; };
function pageLog() {
  const l = works().slice().sort((a, b) => a.date == b.date ? (a.at < b.at ? 1 : -1) : a.date < b.date ? 1 : -1);
  return `<div class="head"><h2>Журнал</h2><span class="act" style="margin:0"><button class="btn" data-a="exs">Упражнения</button><button class="btn ic" data-a="set" aria-label="Настройки">${GEAR}</button></span></div>${l.length ? `<ul class="log" style="margin-top:14px">${l.slice(0, S.logN).map(w => { const t = total([w], own()), sc = scope(t, P().legs).sort((a, b) => (t.g[b] || 0) - (t.g[a] || 0)), pc = k => Math.round((t.g[k] || 0) / P().nd * 100), few = sc.filter(k => pc(k) < 20).reverse(), on = S.logOpen == w._id; return `<li><button class="day" data-log="${esc(w._id)}" aria-expanded="${on}"><span class="head"><b>${dLong(w.date)}</b><small>${setsT(t.sets)}</small></span><span>${sc.slice(0, 3).filter(k => pc(k) >= 20).map(k => `${low1(GROUPS[k].n)} ${pc(k)}%`).join(', ')}</span>${few.length ? `<span class="dn">Меньше всего: ${few.slice(0, 3).map(k => low1(GROUPS[k].n)).join(', ')}</span>` : ''}</button>${on ? w.ex.map((x, i) => `<button class="ex" data-ex="${esc(x.id)}" data-i="${i}"><span>${esc(exName(x))}<small class="${known(x.id) ? '' : 'dn'}">${known(x.id) ? loadT(x.id, 3) : 'не засчитано: укажите мышцы'}</small></span><span>${esc(rowsT(x))}</span></button>`).join('') + `<div class="act"><button class="btn" data-edit="${esc(w._id)}">Изменить</button><button class="btn" data-again="${esc(w._id)}">Повторить</button><button class="btn" data-day="${esc(w.date)}">На теле</button></div>` : ''}</li>`; }).join('')}</ul>${l.length > S.logN ? '<div class="act"><button class="btn big" data-a="more">Показать ещё</button></div>' : ''}` : '<p class="sub">Записей пока нет.</p><div class="act"><button class="btn go" data-a="add">Записать тренировку</button></div>'}`;
}
const GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/></svg>';

function draw() {
  btns('nav', S.tab); btns('mode', S.mode); $('stage').classList.toggle('off', S.tab != 'body'); if (S.tab != 'body') unfull(); $('stage').classList.toggle('sm', S.ready && !works().length);
  if (!S.ready) return; const wk = S.mode == 'week', D0 = days(), cur = S.day || today(); $('when').textContent = wk ? wName(S.week) : dShort(cur); $('next').disabled = wk ? S.week >= monday(today()) : !D0.some(d => d > cur) && cur >= today(); $('prev').disabled = wk ? !D0.some(d => d < S.week) : !D0.some(d => d < cur);
  $('panel').innerHTML = (S.note ? `<p class="warnb" style="margin:0 0 16px">${S.note}</p>` : '') + (hasDraft() ? '<p class="warnb" style="margin:0 0 16px">Есть незаконченная запись.<span class="act" style="margin-top:8px"><button class="btn go" data-a="resume">Продолжить</button><button class="btn" data-a="drop">Удалить</button></span></p>' : '') + lostEx().map(([id, n]) => `<p class="warnb lost"><b>«${esc(exName({ id }))}»</b>: ${n ? setsT(n) + ' не засчитано' : 'не засчитано'}, потому что не указано, что оно грузит.<span class="act" style="margin-top:8px"><button class="btn go" data-ex="${esc(id)}">Указать</button></span></p>`).join('') + (S.tab == 'body' ? pageBody() : S.tab == 'dyn' ? pageDyn() : pageLog()); drawBody();
}
const go = tab => { S.tab = tab; S.pick = null; draw(); $('main').scrollTop = 0; $('panel').scrollTop = 0; B.v && B.v.size(); };
$('nav').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.t == 'dyn' && !between(S.week, shift(S.week, 6)).length && lastDay()) S.week = monday(lastDay()); b.id == 'add' ? addMenu() : go(b.dataset.t); };
$('mode').onclick = e => { const v = e.target.dataset.v; if (!v || v == S.mode) return; if (v == 'week') S.week = monday(S.day || today()); else { const l = days().filter(d => d >= S.week && d <= shift(S.week, 6)); if (l.length && !l.includes(S.day)) S.day = l[l.length - 1]; } S.mode = v; S.pick = null; draw(); };
const move = n => { S.pick = null; if (S.mode == 'week') S.week = shift(S.week, 7 * n); else { const c = S.day || today(), l = days(), x = n < 0 ? l.filter(d => d < c).pop() : l.find(d => d > c); S.day = x || (n > 0 ? today() : c); } draw(); };
$('prev').onclick = () => move(-1); $('next').onclick = () => move(1);
$('views').onclick = e => { if (!e.target.dataset.v || !B.v) return; B.v.view(e.target.dataset.v); };
const fullIc = v => { $('fullB').innerHTML = v ? 'Закрыть' : '<svg class="ch" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'; $('fullB').setAttribute('aria-label', v ? 'Закрыть' : 'Во весь экран'); }; fullIc(0);
const unfull = () => { if (!$('stage').classList.contains('full')) return; $('stage').classList.remove('full'); fullIc(0); if (B.v) { B.v.free = false; B.legs = null; B.v.size(); } };
$('fullB').onclick = () => { if ($('stage').classList.contains('full')) { unfull(); drawBody(); return; } $('stage').classList.add('full'); fullIc(1); if (B.v) { B.v.free = true; B.v.size(); say('Два пальца приближают и двигают'); } };
addEventListener('keydown', e => { if (e.key == 'Escape' && !$('dlg').open) { unfull(); drawBody(); } });
$('panel').onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset, g = b.closest('[data-g]');
  if (d.a) return ({ photo: () => pickPhoto(), hand: () => edit([blank()]), add: addMenu, set: settings, exs: exList, more() { S.logN += 20; draw(); }, resume() { const s = store.get('gym-draft'); if (s) { draft = s; openEdit(); } }, drop() { store.set('gym-draft', null); draw(); } })[d.a]();
  const keepY = () => { const y = [$('main').scrollTop, $('panel').scrollTop]; draw(); [$('main').scrollTop, $('panel').scrollTop] = y; };
  if (d.ex) return exSheet(d.ex, d.i ? { w: works().find(x => x._id == S.logOpen), i: +d.i } : null);
  if (d.w) { S.week = shift(S.week, 7 * d.w); S.pick = null; return keepY(); }
  if (d.log) { S.logOpen = S.logOpen == d.log ? null : d.log; return keepY(); }
  if (d.zero) { S.pick = S.pick == d.zero ? null : d.zero; return keepY(); }
  if (d.day) { S.day = d.day; S.mode = 'day'; go('body'); } else if (d.week) { S.week = d.week; S.mode = 'week'; go('body'); } else if (d.edit) { const w = works().find(x => x._id == d.edit); if (w) edit([JSON.parse(JSON.stringify(w))], {}, w._id); } else if (d.again) { const w = works().find(x => x._id == d.again); if (w) edit([copyOf(w)]); } else if (g) { S.pick = S.pick == g.dataset.g ? null : g.dataset.g; keepY(); } };

// ---------- окна
const dlg = $('dlg'), box = dlg.firstElementChild, dlg2 = $('dlg2'), box2 = dlg2.firstElementChild, HEAD = (t, x = 'Закрыть') => `<div class="dh"><h2>${t}</h2><button class="x" data-a="x" aria-label="${x}">×</button></div>`;
const open = (d, tall) => { d.classList.toggle('tall', !!tall); if (!d.open) d.showModal(); };
for (const d of [dlg, dlg2]) d.addEventListener('click', e => { if (e.target == d && !d.classList.contains('tall')) d.close(); });
function addMenu() {
  if (!S.ready) return say('Дневник ещё открывается'); const last = works().slice().sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 4);
  box.innerHTML = HEAD('Записать тренировку') + `<div class="db"><button class="btn go big" data-a="photo">Сфотографировать тетрадь</button><p class="note">Можно снять страницу или выбрать готовые фото, до нескольких сразу.</p><div class="act"><button class="btn big" data-a="hand">Вписать вручную</button></div>${last.length ? `<h3>Повторить прошлую</h3><ul class="pick">${last.map(w => `<li><button data-again="${esc(w._id)}">${dLong(w.date)}<small>${esc(w.ex.slice(0, 4).map(x => exName(x)).join(', '))}${w.ex.length > 4 ? '…' : ''}</small></button></li>`).join('')}</ul>` : ''}</div>`;
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.again) { const w = works().find(x => x._id == b.dataset.again); dlg.close(); return w && edit([copyOf(w)]); } const a = b.dataset.a; dlg.close(); if (a == 'photo') pickPhoto(); if (a == 'hand') edit([blank()]); }; open(dlg);
}
const blank = () => ({ date: S.tab == 'body' && S.mode == 'day' && S.day && !on(S.day).length ? S.day : today(), ex: [] }), copyOf = w => ({ date: today(), ex: JSON.parse(JSON.stringify(w.ex)).map(({ raw, q, ...x }) => ({ ...x, id: real(x.id, own()) })) });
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
  box.innerHTML = HEAD('Читаю страницу', 'Отменить') + `<div class="db read"><p id="rd">Готовлю фото…</p><div class="spin"></div></div>`; box.onclick = b => { if (b.target.closest('[data-a=x]')) dlg.close(); }; const stop = () => { if (dlg.open) return; dlg.removeEventListener('close', stop); if (!done) ctl.abort(); }; dlg.addEventListener('close', stop); open(dlg);
  const fail = t => { done = true; if (!dlg.open) return; box.innerHTML = HEAD('Не получилось') + `<div class="db"><p>${esc(t)}</p><div class="act"><button class="btn go" data-a="photo">Другое фото</button><button class="btn" data-a="hand">Вписать вручную</button></div></div>`; box.onclick = b => { const a = b.target.dataset.a; if (!a) return; dlg.close(); if (a == 'photo') pickPhoto(); if (a == 'hand') edit([blank()]); }; };
  try {
    const { out, prev, halves } = await Photo.prepare(files, limits.images.maxCount); dropPhotos(); photos = prev.map(b => URL.createObjectURL(b)); if (ctl.signal.aborted) return;
    box.querySelector('.read').insertAdjacentHTML('afterbegin', `<img src="${photos[0]}" alt="Ваша страница">`); $('rd').textContent = 'Claude разбирает почерк. Обычно это занимает до минуты.';
    const cats = CATS.map(c => c + ': ' + Object.values(EX).filter(x => x.c == c).map(x => x.id + ' ' + x.n).join('; ')).join('\n'), own1 = Object.entries(P().cu).filter(([, c]) => !c.as).map(([id, c]) => id + ' ' + c.n).join('; '), alias = Object.entries(P().al).slice(-120).map(([a, id]) => `${a} → ${[].concat(id).map(i => real(i, own())).join(' + ')}${Array.isArray(id) ? ' (два упражнения)' : ''}`).join('\n');
    const j = await sample.json(Photo.ask({ today: today(), cats: cats + (own1 ? '\nСвои упражнения: ' + own1 : ''), alias, n: files.length, halves }), { images: out, modelTier: 'complex', signal: ctl.signal, onText: () => { const r = $('rd'); if (r) r.textContent = 'Переношу упражнения…'; } });
    done = true; if (!dlg.open) return; const r = Photo.clean(j, today(), P().cu, raw => { const a = P().al[norm(raw)]; return typeof a == 'string' && (EX[a] || P().cu[a]) ? a : null; }); if (!r.days.length) return fail('На фото не видно записей о тренировке. Снимите страницу целиком, ровно и при хорошем свете.');
    dlg.close(); edit(r.days.map(d => ({ ...d, date: d.date || today(), nod: !d.date })), r.cu, null, true);
  } catch (er) { if (er && er.code == 'cancelled') return; console.warn(er); fail(Photo.say(er)); }
};

// ---------- запись и правка
const hasDraft = () => { const d = !dlg.open && store.get('gym-draft'); return !!(d && d.list && d.list.length); }, keep = () => store.set('gym-draft', draft);
function edit(list, cu = {}, id = null, ph = false) { if (!ph) dropPhotos(); draft = { list, i: 0, n: list.length, cu, id, ph }; keep(); openEdit(); }
const CH = '<svg class="ch" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
// Что это могло быть: варианты от Claude, затем похожие по словам из справочника
const ABB = [[/^(г|гант\p{L}*)$/u, 'гантел'], [/^(шт|штанг\p{L}*)$/u, 'штанг'], [/^крос/, 'кроссовер'], [/^тр(ен|ен\p{L}*)$/u, 'тренаж'], [/^плеч/, 'плечи'], [/^спин/, 'спина'], [/^груд/, 'грудь'], [/^биц/, 'бицепс'], [/^триц/, 'трицепс'], [/^подт/, 'подтяг'], [/^брус/, 'брусья'], [/^бабоч/, 'бабочк'], [/^верх/, 'верхн'], [/^ниж/, 'нижн'], [/^гориз/, 'горизонт'], [/^ног/, 'ног'], [/^ягод/, 'ягод'], [/^икр/, 'носк']];
const guess = x => { const ws = String(x.raw || exName(x)).toLowerCase().replace(/ё/g, 'е').split(/[^\p{L}]+/u).filter(Boolean).map(w => (ABB.find(([q]) => q.test(w)) || [0, w.length > 4 ? w.slice(0, -2) : w])[1]).filter(w => w.length > 2), used = {}; for (const w of works()) for (const y of w.ex) used[y.id] = 1; const L = Object.values(EX).map(e => { const t = (e.n + ' ' + e.c).toLowerCase().replace(/ё/g, 'е'); return [e.id, ws.filter(w => t.includes(w)).length + (used[e.id] ? .4 : 0)]; }).filter(e => e[1] >= 1).sort((a, b) => b[1] - a[1]).map(e => e[0]); return [...new Set([...(x.op || []), ...L])].filter(id => id != x.id).slice(0, 4); };
const cardOf = (x, i) => {
  const hold = HOLD.has(real(x.id, own())), ok = known(x.id), ask = !ok || x.q;
  if (!x.o && !ask) return `<section class="card" data-i="${i}"><button class="nm" data-e="open" aria-expanded="false"><span>${esc(exName(x))}<small>${esc(rowsT(x))}</small><small>${loadT(x.id, 3)}</small></span>${CH}</button></section>`;
  return `<section class="card ${ask ? 'q' : ''}" data-i="${i}"><button class="nm" data-e="${ask ? 'ok' : 'open'}" aria-expanded="true"><span>${esc(exName(x))}${x.raw ? `<small>В тетради: «${esc(x.raw)}»</small>` : ''}</span>${ask ? '' : CH}</button>`
    + (ask ? `<p class="raw"><b>${ok ? 'Проверьте: это то упражнение?' : 'Что это за упражнение? Пока оно не засчитывается.'}</b></p><div class="grp">${ok ? '<button class="yes" data-e="ok">Да, верно</button>' : ''}${guess(x).map(id => `<button data-to="${id}">${esc(EX[id].n)}</button>`).join('')}</div>` : '')
    + `<div class="links"><button data-e="name">${ask ? 'Другое из списка' : 'Заменить упражнение'}</button><button data-e="load">${ok ? 'Что грузит' : 'Указать мышцы самому'}</button></div>${ok ? `<p class="raw">${loadT(x.id, 5)}</p>` : ''}`
    + `<div class="rows"><small>Подходы</small><small>${hold ? 'Секунды' : 'Повторы'}</small><small>Вес, кг</small><span></span>${x.rows.map((r, j) => `<div style="display:contents" class="${r.u ? 'warm' : ''}" data-j="${j}"><div class="stp"><button data-e="-" aria-label="Меньше подходов">−</button><output>${r.s}</output><button data-e="+" aria-label="Больше подходов">+</button></div><input id="r${i}-${j}" inputmode="numeric" data-f="r" value="${r.r ?? ''}" aria-label="${hold ? 'Секунды' : 'Повторы'}" placeholder="–"><input id="w${i}-${j}" inputmode="decimal" data-f="w" value="${r.w == null ? '' : String(r.w).replace('.', ',')}" aria-label="Вес" placeholder="свой"><button class="x" data-e="row" aria-label="Убрать строку">×</button></div>`).join('')}</div><div class="links"><button data-e="add">+ Подход</button><button data-e="warm">${x.rows[0].u ? 'Первая не разминка' : 'Первая — разминка'}</button><button data-e="del">Удалить</button></div></section>`; };
function openEdit() {
  const w = draft.list[draft.i], left = draft.n - draft.list.length + 1, same = !draft.id && on(w.date), y = box.querySelector('.db.ed')?.scrollTop || 0;
  box.innerHTML = HEAD(draft.id ? 'Правка записи' : draft.n > 1 ? `Тренировка ${left} из ${draft.n}` : draft.ph ? 'Проверьте запись' : 'Новая тренировка') + `<div class="db ed">${photos.length && draft.ph ? `<div class="ph">${photos.map(u => `<img src="${u}" alt="Страница тетради, нажмите, чтобы увеличить">`).join('')}</div>` : ''}<label class="fld">Дата<input type="date" id="edD" value="${w.date}" max="${today()}"></label>${w.nod ? '<p class="note">Даты на странице нет, поставлена сегодняшняя.</p>' : ''}${same && same.length ? `<div class="warnb">За этот день уже есть запись.<div class="seg"><button data-e="merge" aria-pressed="${!w.rep}">Добавить к ней</button><button data-e="repl" aria-pressed="${!!w.rep}">Заменить её</button></div></div>` : ''}${w.ex.map(cardOf).join('')}<div class="act"><button class="btn big" data-e="new">+ Упражнение</button></div>${draft.id ? '<div class="links" style="margin-top:18px"><button data-e="kill">Удалить всю тренировку</button></div>' : ''}</div><div class="df"><button class="btn go big" data-e="save">${draft.list.length > 1 ? 'Сохранить и дальше' : 'Сохранить'}</button></div>`;
  open(dlg, true); box.querySelector('.ed').scrollTop = y; box.onclick = onEdit; box.oninput = onInput; $('edD').onchange = e => { if (e.target.value) { w.date = e.target.value > today() ? today() : e.target.value; delete w.nod; keep(); openEdit(); } };
}
const okX = x => { delete x.q; delete x.op; };
function onInput(e) { const f = e.target.dataset.f; if (!f) return; const x = draft.list[draft.i].ex[e.target.closest('[data-i]').dataset.i], r = x.rows[e.target.closest('[data-j]').dataset.j], v = parseFloat(e.target.value.replace(',', '.')); r[f] = Number.isFinite(v) && v >= 0 ? Math.min(1000, f == 'r' ? Math.round(v) : v) : null; keep(); }
async function onEdit(e) {
  if (e.target.matches('.ph img')) return e.target.classList.toggle('z'); const b = e.target.closest('button'); if (!b) return; if (b.dataset.a == 'x') { return dlg.close(); }
  const a = b.dataset.e, w = draft.list[draft.i], c = b.closest('[data-i]'), i = c && +c.dataset.i, x = c && w.ex[i], j = b.closest('[data-j]') ? +b.closest('[data-j]').dataset.j : 0, again = () => { keep(); openEdit(); };
  if (a == '+' || a == '-') { const r = x.rows[j]; r.s = Math.min(30, Math.max(1, r.s + (a == '+' ? 1 : -1))); b.parentNode.querySelector('output').textContent = r.s; return keep(); }
  // раз выбрали, что это, старые записи с тем же неопознанным упражнением тоже засчитываются
  const link = to => { const c = P().cu[x.id]; if (c && !known(x.id)) setPrefs({ cu: { ...P().cu, [x.id]: { n: c.n, m: {}, as: to } } }).catch(() => {}); };
  if (b.dataset.to) { link(b.dataset.to); x.id = b.dataset.to; x.n = EX[x.id].n; okX(x); return again(); }
  if (a == 'open') { x.o = !x.o; return again(); }
  if (a == 'ok') { okX(x); return again(); }
  if (a == 'load') return exSheet(x.id, null, () => { okX(x); again(); });
  if (a == 'name') return choose(id => { if (EX[id]) link(id); x.id = id; x.n = exName({ id }); okX(x); again(); }, x);
  if (a == 'new') return choose(id => { const p = lastOf(id); w.ex.push({ id, n: exName({ id }), o: true, rows: p ? JSON.parse(JSON.stringify(p.rows)) : [{ s: 3, r: 10, w: null }] }); again(); box.querySelector('.card:last-of-type')?.scrollIntoView({ block: 'center' }); if (p) say('Подставлены подходы с прошлого раза'); });
  if (a == 'add') { const l = x.rows[x.rows.length - 1]; x.rows.push({ s: 1, r: l.r, w: l.w }); return again(); }
  if (a == 'row') { if (x.rows.length > 1) x.rows.splice(j, 1); else w.ex.splice(i, 1); return again(); }
  if (a == 'warm') { x.rows[0].u ? delete x.rows[0].u : x.rows[0].u = true; return again(); }
  if (a == 'del') { const [q] = w.ex.splice(i, 1); again(); return say('Упражнение удалено', 'Вернуть', () => { if (draft) { w.ex.splice(i, 0, q); again(); } }); }
  if (a == 'merge' || a == 'repl') { w.rep = a == 'repl'; return again(); }
  if (a == 'kill') { const id = draft.id, old = works().find(q => q._id == id); try { await delDoc(id); } catch { return say('Не удалось удалить: нет связи'); } finish(); draw(); return say('Тренировка удалена', 'Вернуть', () => { const { _id, ...o } = old; putDoc(id, o).then(draw).catch(() => say('Не удалось вернуть: нет связи')); }); }
  if (a == 'save') return save(b);
}
const finish = () => { draft = null; store.set('gym-draft', null); dropPhotos(); dlg.close(); };
const lastOf = id => { for (const w of works().slice().sort((a, b) => a.date < b.date ? 1 : -1)) { const x = w.ex.find(q => real(q.id, own()) == real(id, own())); if (x) return x; } return null; };
const norm = s => s.toLowerCase().replace(/[^\p{L}\s/.-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
async function save(b) {
  const w = draft.list[draft.i]; if (!w.ex.length) return say('Добавьте хотя бы одно упражнение'); b.disabled = true; b.textContent = 'Сохраняю…';
  const old = on(w.date).filter(q => q._id != draft.id), id = draft.id || 'w-' + w.date + '-' + Math.random().toString(36).slice(2, 8), was = works().find(q => q._id == id);
  const doc = { k: 'w', date: w.date, at: was && was.at || new Date().toISOString(), ex: w.ex.map(x => { const o = { id: x.id, n: exName(x), rows: x.rows.map(r => ({ s: r.s, r: r.r ?? null, w: r.w ?? null, ...(r.u ? { u: true } : {}) })) }; if (x.raw) o.raw = x.raw; return o; }) };
  const al = { ...P().al }, cu = { ...P().cu }; let ch = false; const seen = {}; for (const x of w.ex) { const k = x.raw && norm(x.raw); if (k) (seen[k] = seen[k] || []).push(x.id); }
  for (const k in seen) { const ids = [...new Set(seen[k])], v = ids.length > 1 ? ids : ids[0]; if (ids.length < 2 && /\p{L}{3,}\.?\s*[\/+]\s*\p{L}{3,}/u.test(k)) continue; if (JSON.stringify(al[k]) != JSON.stringify(v)) { delete al[k]; al[k] = v; ch = true; } } // одна запись на два упражнения запоминается парой
  for (const x of w.ex) { if (draft.cu[x.id] && JSON.stringify(cu[x.id]) != JSON.stringify(draft.cu[x.id])) { cu[x.id] = draft.cu[x.id]; ch = true; } }
  try { if (ch) await setPrefs({ al: Object.fromEntries(Object.entries(al).slice(-200)), cu }); await putDoc(id, doc); if (w.rep && !draft.id) for (const o of old) await delDoc(o._id); }
  catch (er) { console.warn(er); b.disabled = false; b.textContent = 'Сохранить'; return say(er && er.code == 'quota_exceeded' ? 'Хранилище заполнено' : 'Не сохранилось: нет связи. Запись не потеряна, нажмите ещё раз'); }
  S.day = w.date; S.mode = 'day'; draft.id = null; draft.list.shift(); if (draft.list.length) { keep(); box.querySelector('.ed').scrollTop = 0; openEdit(); return say('Сохранено, теперь следующая'); }
  finish(); go('body'); say('Тренировка сохранена');
}
dlg.addEventListener('close', () => { if (!dlg.open && draft && box.querySelector('.ed')) { draft = null; draw(); } });

// ---------- выбор упражнения
function choose(cb, was) {
  let cat = was && EX[was.id] ? EX[was.id].c : 'Мои', q = ''; const cnt = {}; for (const w of works()) for (const x of w.ex) cnt[x.id] = (cnt[x.id] || 0) + 1;
  const mine = [...new Set(Object.keys(cnt).map(id => real(id, own())))].filter(id => EX[id] || own()[id]).sort((a, b) => cnt[b] - cnt[a]); if (cat == 'Мои' && !mine.length) cat = CATS[0];
  const sub = id => loadT(id) || 'мышцы не указаны';
  const list = () => { const all = [...Object.values(EX), ...Object.entries({ ...P().cu, ...(draft ? draft.cu : {}) }).filter(([, c]) => !c.as).map(([id, c]) => ({ id, n: c.n, c: 'Мои' }))], ws = q.toLowerCase().replace(/ё/g, 'е').split(/\s+/).filter(Boolean), L = ws.length ? all.filter(x => { const t = (x.n + ' ' + x.c).toLowerCase().replace(/ё/g, 'е'); return ws.every(z => t.includes(z)); }) : cat == 'Мои' ? mine.map(id => ({ id, n: exName({ id }) })) : all.filter(x => x.c == cat); box2.querySelector('.pick').innerHTML = L.map(x => `<li><button data-x="${esc(x.id)}">${esc(x.n)}<small>${esc(sub(x.id))}</small></button></li>`).join('') + `<li><button data-a="own">+ Своё упражнение${q ? ` «${esc(q)}»` : ''}<small>если в списке нет подходящего</small></button></li>`; for (const b of box2.querySelectorAll('.cats button')) b.setAttribute('aria-pressed', !q && b.textContent == cat); };
  box2.innerHTML = HEAD('Упражнение') + `<div class="db"><input type="search" id="exQ" placeholder="Найти: жим, тяга, бицепс" aria-label="Найти упражнение" autocomplete="off"><div class="cats">${['Мои', ...CATS].map(c => `<button>${c}</button>`).join('')}</div><ul class="pick"></ul></div>`; list();
  box2.oninput = e => { if (e.target.id == 'exQ') { q = e.target.value.trim(); list(); } };
  box2.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a == 'x') return dlg2.close(); if (b.dataset.x) { dlg2.close(); return cb(b.dataset.x); }
    if (b.closest('.cats')) { cat = b.textContent; q = ''; $('exQ').value = ''; return list(); }
    if (b.dataset.a == 'own') return exSheet(null, null, cb, { n: q || (was && !known(was.id) ? was.raw || was.n : '') || '', m: {} }); };
  open(dlg2, true);
}

// ---------- упражнение: что и насколько грузит. id = null — новое; ctx — место в журнале, откуда открыли
function exSheet(id, ctx, done, fresh) {
  const o = own(), rid = id && real(id, o), mineX = id && !EX[rid], c = mineX && o[rid] || {}, base = fresh ? {} : Object.fromEntries(loadOf(rid).map(([k, v]) => [k, Math.max(.05, Math.round(v * 20) / 20)])), m = { ...base }; let nm = fresh ? fresh.n : exName({ id: rid }), touched = false;
  const usedN = id ? works().filter(w => w.ex.some(x => real(x.id, o) == rid)).length : 0, asked = mineX && !Object.keys(base).length, order = Object.keys(m);
  const row = k => `<label class="sl" data-k="${k}"><span>${GROUPS[k].n}</span><output>${Math.round(m[k] * 100)}%</output><input type="range" min="0" max="100" step="5" value="${Math.round(m[k] * 100)}" aria-label="${GROUPS[k].n}, доля подхода"></label>`;
  const paint = () => { const y = box2.querySelector('.db')?.scrollTop || 0, left = Object.keys(GROUPS).filter(k => !order.includes(k));
    box2.innerHTML = HEAD(fresh ? 'Своё упражнение' : asked ? 'Что это за упражнение?' : 'Что грузит упражнение') + `<div class="db">${fresh || mineX ? `<label class="fld">Название<input type="text" id="ownN" maxlength="80" value="${esc(nm)}"></label>` : `<h2>${esc(nm)}</h2>`}${asked ? `<h3>Похоже на одно из этих?</h3><div class="grp">${guess({ id: rid, raw: nm }).map(i => `<button data-as="${i}">${esc(EX[i].n)}</button>`).join('')}<button data-a="other">Другое из списка</button></div><h3>Или отметьте мышцы сами</h3>` : ''}
      ${order.length ? `<p class="note" style="margin:10px 0 4px">100% — мышце засчитывается весь подход, 50% — половина.</p>${order.map(row).join('')}` : ''}<h3>${order.length ? 'Добавить мышцу' : fresh ? 'Какие мышцы работают' : asked ? '' : 'Добавить мышцу'}</h3><div class="grp">${left.map(k => `<button data-add="${k}">+ ${GROUPS[k].n}</button>`).join('')}</div>
      ${usedN ? `<p class="note" style="margin-top:18px">Изменение подействует на все записи с этим упражнением: ${usedN} ${pl(usedN, 'тренировка', 'тренировки', 'тренировок')}.</p>` : ''}<div class="act">${!fresh && !asked && (mineX || ctx) ? '<button class="btn" data-a="other">Это другое упражнение</button>' : ''}${rid && P().ov[rid] ? '<button class="btn" data-a="reset">Вернуть исходные</button>' : ''}</div></div><div class="df"><button class="btn go big" data-a="ok">Сохранить</button></div>`; box2.querySelector('.db').scrollTop = y; };
  const fail = () => say('Не сохранилось: нет связи'), after = t => { dlg2.close(); if (!draft) draw(); if (done) done(rid); if (t) say(t); };
  const linkTo = async to => { // «Плечи г.» = махи: своё упражнение привязывается целиком, ошибочно выбранное из справочника меняется в записях с тем же сокращением
    if (mineX) { const cu1 = { n: c.n || nm, m: {}, as: to }; if (draft && draft.cu[rid] && !P().cu[rid]) { draft.cu[rid] = cu1; return after(); } try { await setPrefs({ cu: { ...P().cu, [rid]: cu1 }, al: { ...P().al, ...Object.fromEntries(Object.entries(P().al).filter(([, v]) => v == rid).map(([k]) => [k, to])) } }); } catch { return fail(); } return after(`Теперь везде считается как «${EX[to] ? EX[to].n : exName({ id: to })}»`); }
    const raw = ctx.w.ex[ctx.i].raw, k = raw && norm(raw), L = works().filter(w => w._id == ctx.w._id || k && w.ex.some(x => x.id == id && x.raw && norm(x.raw) == k)); try { for (const w of L) { const { _id, ...b } = JSON.parse(JSON.stringify(w)); b.ex.forEach((x, i) => { if (x.id == id && (_id == ctx.w._id && i == ctx.i || k && x.raw && norm(x.raw) == k)) { x.id = to; x.n = exName({ id: to }); } }); await putDoc(_id, b); } if (k && typeof P().al[k] == 'string') await setPrefs({ al: { ...P().al, [k]: to } }); } catch { return fail(); } after(`Заменено в ${L.length} ${pl(L.length, 'тренировке', 'тренировках', 'тренировках')}`); };
  paint();
  box2.oninput = e => { if (e.target.id == 'ownN') { nm = e.target.value; touched = true; return; } const l = e.target.closest('.sl'); if (l) { m[l.dataset.k] = e.target.value / 100; l.querySelector('output').textContent = e.target.value + '%'; touched = true; } };
  box2.onclick = async e => { const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
    if (a == 'x') return dlg2.close(); if (b.dataset.add) { order.push(b.dataset.add); m[b.dataset.add] = Object.values(m).some(v => v >= .9) ? .5 : 1; touched = true; return paint(); } if (b.dataset.as) return linkTo(b.dataset.as); if (a == 'other') return choose(linkTo, { id: rid, raw: nm, n: nm });
    if (a == 'reset') { const { [rid]: _, ...ov } = P().ov; try { await setPrefs({ ov }); } catch { return fail(); } return after('Исходные доли возвращены'); }
    if (a == 'ok') { const g = Object.fromEntries(Object.entries(m).filter(([, v]) => v > 0)); if (!Object.keys(g).length) return say('Отметьте хотя бы одну мышцу'); if (!nm.trim()) return $('ownN').focus();
      if (fresh) { const nid = 'c.' + Date.now().toString(36); const v = { n: nm.trim(), m: g }; if (draft) draft.cu[nid] = v; else try { await setPrefs({ cu: { ...P().cu, [nid]: v } }); } catch { return fail(); } dlg2.close(); return done(nid); }
      if (!touched) return after(); if (mineX) { const v = { n: nm.trim(), m: g }; if (draft && draft.cu[rid]) draft.cu[rid] = v; if (draft && !P().cu[rid]) return after(); try { await setPrefs({ cu: { ...P().cu, [rid]: v } }); } catch { return fail(); } } else try { await setPrefs({ ov: { ...P().ov, [rid]: g } }); } catch { return fail(); } after('Сохранено, нагрузка пересчитана'); } };
  open(dlg2, true); box2.querySelector('.db').scrollTop = 0;
}
function exList() { // все упражнения человека с нагрузкой
  const c = {}; for (const w of works()) for (const x of w.ex) { const i = real(x.id, own()); c[i] = (c[i] || 0) + setsOf(x); } const l = Object.keys(c).sort((a, b) => known(a) - known(b) || c[b] - c[a]);
  box.innerHTML = HEAD('Мои упражнения') + `<div class="db"><p class="note" style="margin:0 0 10px">Нажмите, чтобы изменить, какие мышцы и насколько грузит упражнение.</p><ul class="pick">${l.map(id => `<li><button data-ex="${esc(id)}">${esc(exName({ id }))}<small class="${known(id) ? '' : 'dn'}">${loadT(id, 5) || 'мышцы не указаны'}</small></button></li>`).join('') || '<li><p class="sub">Появятся после первой записи.</p></li>'}</ul></div>`;
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a == 'x') return dlg.close(); if (b.dataset.ex) exSheet(b.dataset.ex, null, exList); }; box.oninput = null; open(dlg, true);
}

// ---------- запуск
const start = d => { S.prefs = { ...P0, body: store.get('gym-body') == 'f' ? 'f' : 'm' }; if (d && d.tab) Object.assign(S, { tab: d.tab, mode: d.mode, day: d.day, week: d.week }); draw(); body(); connect().catch(e => { console.error(e); S.ready = true; S.note = 'Хранилище недоступно.'; draw(); }); };
window.claude?.hot?.snapshot?.(() => ({ tab: S.tab, mode: S.mode, day: S.day, week: S.week }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
window.__d = { S, B, get draft() { return draft; } };
}
