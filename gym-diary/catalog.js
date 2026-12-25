// Справочник дневника: группы мышц, упражнения и расчёт нагрузки. Чистые функции, без страницы.
{
const L = window.LEVELS;
// r — верх (u) или низ (l); minor — мелкие мышцы: на теле видны, в подсказки об отстающих не попадают
const GROUPS = {
  chest: { n: 'Грудь', r: 'u', m: ['u.pecC', 'u.pecS', 'u.pmin'], ex: ['u.bench', 'u.incline', 'x.pecdeck'] },
  lats: { n: 'Широчайшие', r: 'u', m: ['u.lat', 'u.tmaj'], ex: ['u.pulldown', 'x.pullup', 'x.dbrow'] },
  mid: { n: 'Середина спины', s: 'Сер. спины', r: 'u', m: ['u.trapM', 'u.trapL', 'u.rhom'], ex: ['x.cablerow', 'u.row', 'u.facepull'] },
  trap: { n: 'Верх трапеции', s: 'Трапеция', r: 'u', m: ['u.trapU', 'u.lev'], ex: ['u.shrug', 'x.shrugbar', 'u.upright'] },
  deltA: { n: 'Передняя дельта', s: 'Пер. дельта', r: 'u', m: ['u.deltA', 'u.corb'], ex: ['x.dbpress', 'u.press', 'u.front'] },
  deltM: { n: 'Средняя дельта', s: 'Ср. дельта', r: 'u', m: ['u.deltM', 'u.supra'], ex: ['u.lateral', 'u.latcable', 'u.upright'] },
  deltP: { n: 'Задняя дельта', s: 'Зад. дельта', r: 'u', m: ['u.deltP'], ex: ['u.reverse', 'x.revpec', 'u.revcable'] },
  bic: { n: 'Бицепс', r: 'u', m: ['u.bic', 'u.brach'], ex: ['u.curlB', 'u.curlD', 'u.hammer'] },
  tri: { n: 'Трицепс', r: 'u', m: ['u.triL', 'u.triS', 'u.anc'], ex: ['u.pushdown', 'u.skull', 'u.overhead'] },
  fore: { n: 'Предплечья', r: 'u', m: ['u.brad', 'u.flex', 'u.ext', 'u.pron', 'u.supi', 'u.hand'], ex: ['u.wcurl', 'u.wext', 'u.revcurl'] },
  abs: { n: 'Пресс', r: 'u', m: ['u.absU', 'u.absL'], ex: ['u.cablecr', 'u.hangknee', 'u.crunch'] },
  obl: { n: 'Косые живота', s: 'Косые', r: 'u', m: ['u.oblE', 'u.oblI'], ex: ['u.bicycle', 'u.pallof', 'u.sidebend'] },
  low: { n: 'Поясница', r: 'u', m: ['u.erec'], ex: ['l.hyper', 'l.dead', 'l.rdl'] },
  glute: { n: 'Ягодицы', r: 'l', m: ['l.gmaxU', 'l.gmaxL', 'l.gmed', 'l.gmin', 'l.tfl', 'l.rotat'], ex: ['l.thrust', 'l.bulgar', 'l.rdl'] },
  quad: { n: 'Квадрицепс', r: 'l', m: ['l.recF', 'l.vasL', 'l.vasM', 'l.vasI'], ex: ['l.squat', 'l.press', 'l.legext'] },
  ham: { n: 'Бицепс бедра', s: 'Биц. бедра', r: 'l', m: ['l.bicL', 'l.bicS', 'l.semt', 'l.semm'], ex: ['l.curl', 'l.rdl', 'l.curls'] },
  add: { n: 'Приводящие', r: 'l', m: ['l.addM', 'l.addL', 'l.pect', 'l.grac', 'l.sart'], ex: ['l.add', 'l.plie', 'l.addc'] },
  calf: { n: 'Икры', r: 'l', m: ['l.gasM', 'l.gasL', 'l.sol', 'l.tibP', 'l.per', 'l.popl'], ex: ['l.calf', 'l.calfs', 'l.calfp'] },
  cuff: { n: 'Вращатели плеча', r: 'u', minor: 1, m: ['u.infra', 'u.tmin', 'u.subsc'], ex: ['u.extrot', 'u.facepull'] },
  serr: { n: 'Зубчатые', r: 'u', minor: 1, m: ['u.serr'], ex: ['u.scappush'] },
  hipf: { n: 'Сгибатели бедра', r: 'l', minor: 1, m: ['l.ilps'], ex: ['l.raise'] },
  tib: { n: 'Передняя голень', r: 'l', minor: 1, m: ['l.tibA', 'l.exts'], ex: ['l.tib'] },
};
const CATS = ['Грудь', 'Спина', 'Плечи', 'Бицепс', 'Трицепс', 'Предплечья', 'Пресс', 'Квадрицепс', 'Задняя поверхность бедра', 'Ягодицы', 'Внутреннее бедро', 'Голень'], LEG = new Set(CATS.slice(7));
const EX = {}; for (const id in L) { const [n, g, a] = L[id]; EX[id] = { id, n, c: { 'Пресс и корпус': 'Пресс', 'Сгибатели бедра': 'Пресс', 'Задняя поверхность': 'Задняя поверхность бедра' }[g] || g, a }; }
Object.assign(EX['u.lateral'], { n: 'Махи гантелями в стороны' }); Object.assign(EX['u.pulldown'], { n: 'Тяга верхнего блока' }); Object.assign(EX['u.incline'], { n: 'Жим гантелей на наклонной' }); Object.assign(EX['l.raise'], { n: 'Подъём ног в висе' }); Object.assign(EX['u.pushdown'], { n: 'Разгибание на блоке с канатом' });
for (const id of ['l.dead', 'l.hyper']) EX[id].c = 'Спина';
const u = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.includes('.') ? k : 'u.' + k, v]));
Object.assign(EX['l.raise'].a, u({ absL: .88, absU: .74, oblE: .6, oblI: .55, flex: .5 }));
// махи заметно грузят верх трапеции, тяги сверху — бицепс
for (const id of ['u.lateral', 'u.latcable']) EX[id].a['u.trapU'] = .71; EX['u.pulldown'].a['u.bic'] = .71;
// похожие упражнения: берут уровни у исходного, отличия указаны
const add = (id, n, c, like, o = {}) => { EX['x.' + id] = { id: 'x.' + id, n, c, a: { ...(like ? EX[like].a : {}), ...u(o) } }; };
add('dbbench', 'Жим гантелей лёжа', 'Грудь', 'u.bench', { triS: .62 });
add('incbar', 'Жим штанги на наклонной', 'Грудь', 'u.incline', { triS: .7 });
add('decline', 'Жим на скамье головой вниз', 'Грудь', 'u.bench', { pecC: .42, deltA: .5 });
add('machbench', 'Жим от груди в тренажёре', 'Грудь', 'u.bench', { serr: .3 });
add('smith', 'Жим лёжа в Смите', 'Грудь', 'u.bench');
add('pecdeck', '«Бабочка», сведения в тренажёре', 'Грудь', 'u.fly', { bic: .15, flex: .2 });
add('incfly', 'Разведения на наклонной', 'Грудь', 'u.fly', { pecC: .9, pecS: .64 });
add('crosslow', 'Сведения в кроссовере снизу вверх', 'Грудь', 'u.cross', { pecC: .9, pecS: .56, deltA: .55 });
add('pullup', 'Подтягивания', 'Спина', 'u.pulldown', { bic: .76, brach: .7 });
add('chin', 'Подтягивания обратным хватом', 'Спина', 'u.pulldown', { bic: .84, brach: .78 });
add('pdnarrow', 'Тяга верхнего блока узким хватом', 'Спина', 'u.pulldown', { bic: .76 });
add('cablerow', 'Тяга горизонтального блока', 'Спина', 'u.row', { erec: .35, flex: .5 });
add('dbrow', 'Тяга гантели в наклоне', 'Спина', 'u.row', { lat: .88, trapM: .74, rhom: .74, erec: .35, flex: .55 });
add('tbar', 'Тяга Т-грифа', 'Спина', 'u.row');
add('machrow', 'Тяга в тренажёре с упором в грудь', 'Спина', 'u.row', { erec: .15, flex: .5 });
add('dbpull', 'Пуловер с гантелью', 'Спина', 'u.pullover', { pecS: .62 });
add('shrugbar', 'Шраги со штангой', 'Спина', 'u.shrug');
add('ohp', 'Жим штанги стоя, армейский', 'Плечи', 'u.press', { erec: .35 });
add('dbpress', 'Жим гантелей сидя', 'Плечи', 'u.press');
add('machpress', 'Жим вверх в тренажёре', 'Плечи', 'u.press', { serr: .55, trapU: .5 });
add('arnold', 'Жим Арнольда', 'Плечи', 'u.press', { deltA: .95 });
add('latmach', 'Махи в стороны в тренажёре', 'Плечи', 'u.lateral');
add('revpec', '«Бабочка» на заднюю дельту', 'Плечи', 'u.reverse', { erec: 0 });
add('ez', 'Подъём EZ-штанги на бицепс', 'Бицепс', 'u.curlB');
add('cablecurl', 'Сгибания рук на нижнем блоке', 'Бицепс', 'u.curlB');
add('conc', 'Концентрированный подъём', 'Бицепс', 'u.scott');
add('machcurl', 'Сгибания рук в тренажёре', 'Бицепс', 'u.scott');
add('ropeham', '«Молотки» с канатом на блоке', 'Бицепс', 'u.hammer');
add('pushbar', 'Разгибание на блоке, прямая рукоять', 'Трицепс', 'u.pushdown');
add('skullbar', 'Французский жим со штангой', 'Трицепс', 'u.skull');
add('overcab', 'Разгибание из-за головы на блоке', 'Трицепс', 'u.overhead');
add('close', 'Жим узким хватом', 'Трицепс', 'u.bench', { triS: .92, triL: .55, pecS: .74, pecC: .6, deltA: .66 });
add('benchdip', 'Отжимания от скамьи', 'Трицепс', 'u.dips', { pecS: .45, pmin: .3, triS: .88, triL: .66, deltA: .52 });
add('farmer', 'Прогулка фермера', 'Предплечья', null, { flex: .95, ext: .6, trapU: .7, lev: .5, trapM: .4, erec: .45, oblE: .45 });
add('hang', 'Вис на турнике', 'Предплечья', null, { flex: .9, ext: .4, lat: .3 });
add('legup', 'Подъём ног лёжа', 'Пресс', 'u.revcrunch', { 'l.ilps': .7, 'l.recF': .4 });
add('roman', 'Скручивания на римском стуле', 'Пресс', 'u.situp');
add('crmach', 'Скручивания в тренажёре', 'Пресс', 'u.cablecr', { flex: .15 });
add('sideplank', 'Боковая планка', 'Пресс', null, { oblE: .8, oblI: .76, 'l.gmed': .55, absU: .3, absL: .3 });
add('smithsq', 'Присед в Смите', 'Квадрицепс', 'l.squat', { erec: .35 });
add('split', 'Обратные выпады', 'Квадрицепс', 'l.lunge');
add('trapdead', 'Становая тяга с трэп-грифом', 'Спина', 'l.dead', { erec: .8, 'l.vasL': .78, 'l.vasM': .78 });

const HOLD = new Set(['u.plank', 'x.sideplank', 'x.hang', 'x.farmer']); // здесь считают секунды, а не повторы
// Доля подхода, которая достаётся мышце: главной — целый подход, помощникам меньше, почти не занятым — ноль
const part = (v, top) => Math.pow(Math.min(1, Math.max(0, (v / top - .35) / .57)), 1.7);
// own — упражнения человека: «c.…» { n, m: доли по группам, as: каким упражнением считать }, «@id» — его поправка к долям упражнения из справочника
const real = (id, own = {}) => own[id] && own[id].as && own[id].as != id ? own[id].as : id;
const cache = {}, shareOf = (id, own = {}) => {
  id = real(id, own); const fix = own['@' + id]; if (fix) { const b = shareOf(id), m = {}, g = {}; for (const k in fix) if (GROUPS[k] && fix[k] > 0) { g[k] = Math.min(1, fix[k]); for (const q of GROUPS[k].m) m[q] = b.g[k] ? Math.min(1, (b.m[q] || 0) * g[k] / b.g[k]) : g[k]; } return { m, g }; }
  const e = EX[id]; if (e) return cache[id] || (cache[id] = (() => { const top = Math.max(...Object.values(e.a)), m = {}, g = {}; for (const k in e.a) { const s = part(e.a[k], top); if (s > .04) m[k] = s; } for (const k in GROUPS) { const s = Math.max(0, ...GROUPS[k].m.map(q => m[q] || 0)); if (s) g[k] = s; } return { m, g }; })());
  const c = own[id], m = {}, g = {}; for (const k in c && c.m || {}) if (GROUPS[k] && c.m[k] > 0) { g[k] = Math.min(1, c.m[k]); for (const q of GROUPS[k].m) m[q] = g[k]; } return { m, g };
};
const isLeg = (id, own = {}) => { id = real(id, own); if (EX[id]) return LEG.has(EX[id].c); const g = shareOf(id, own).g, k = Object.keys(g).sort((a, b) => g[b] - g[a])[0]; return !!k && GROUPS[k].r == 'l'; };
const setsOf = x => (x.rows || []).reduce((s, r) => s + (r.u ? 0 : +r.s || 0), 0); // разминка не считается
// Сумма по тренировкам: подходы на мышцы, на группы, какие упражнения их дали, сколько подходов пришлось на ноги
const total = (list, own) => { const t = { m: {}, g: {}, by: {}, sets: 0, leg: 0, ton: 0 }; for (const w of list) for (const x of w.ex || []) { const s = setsOf(x); if (!s) continue; const h = shareOf(x.id, own); t.sets += s; if (isLeg(x.id, own)) t.leg += s; for (const r of x.rows) if (!r.u) t.ton += (+r.s || 0) * (+r.r || 0) * (+r.w || 0); for (const k in h.m) t.m[k] = (t.m[k] || 0) + s * h.m[k]; for (const k in h.g) { const v = s * h.g[k]; t.g[k] = (t.g[k] || 0) + v; const b = t.by[k] || (t.by[k] = {}); const i = real(x.id, own); b[i] = (b[i] || 0) + v; } } return t; };
// Какие группы сравнивать: если почти всё — верх, ноги не «отстают», и наоборот
const scope = (t, legs = 'auto') => { const f = t.sets ? t.leg / t.sets : 0, low = legs == 'yes' || legs == 'auto' && f >= .25, up = legs == 'yes' || f <= .75 || legs == 'no'; return Object.keys(GROUPS).filter(k => !GROUPS[k].minor && (GROUPS[k].r == 'l' ? low : up)); };
window.CAT = { GROUPS, CATS, EX, HOLD, real, shareOf, isLeg, setsOf, total, scope };
}
