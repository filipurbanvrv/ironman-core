// Program Síla pro ženy: posilovna i doma. Vlastní data (imc_gym_*), pomocné funkce sdílí s app.js přes window.App.
{
'use strict';
const A = window.App, { $, esc, store, utc, fmtD, mmss, addDays, today, DAYN, say, beep, buzz } = A, G = Engine.Gym;
const DEF = { loc: 'gym', goal: 'shape', focus: 'balanced', level: 0, days: [0, 2, 4], bodyKg: null, contra: [], missing: [], homeKit: ['loop', 'band', 'wheel'], homeDb: [1, 2, 3], walk: 'medium', supersets: false, music: false, voiceWho: 'm', durGym: 60, durHome: 30, painUntil: {} };
const DURG = { gym: [30, 45, 60, 75], home: [15, 20, 30, 45] };
const LIM = { knee: 'Koleno', lumbar: 'Bedra', shoulder: 'Rameno', pf: 'Pánevní dno' };
const ACC = { knee: 'koleno', lumbar: 'bedra', shoulder: 'rameno', pf: 'pánevní dno' };
const KIT = { loop: 'Krátká guma na nohy', band: 'Dlouhá odporová guma', wheel: 'Posilovací kolečko na břicho' };
const PARTN = { warm: 'Zahřátí', main: 'Hlavní část', finish: 'Kardio na konec', cool: 'Protažení' }, PARTC = { warm: 'var(--warmup)', main: 'var(--main)', finish: 'var(--acc)', cool: 'var(--cooldown)' };
const PATN = { squat: 'Dřepy', hinge: 'Mrtvé tahy', thrust: 'Hýždě', kick: 'Hýždě', lunge: 'Výpady a výstupy', ham: 'Zadní stehna', quad: 'Přední stehna', abd: 'Boky', add: 'Vnitřní stehna', calf: 'Lýtka', hpush: 'Prsa a tlaky', chest: 'Prsa a tlaky', vpush: 'Ramena', side: 'Ramena', rear: 'Zadní ramena', hpull: 'Záda', vpull: 'Záda', bi: 'Paže', tri: 'Paže', core: 'Břicho a střed těla', rot: 'Břicho a střed těla', cardio: 'Kardio', warm: 'Zahřátí', stretch: 'Protažení' };
let gs = { ...DEF, ...store.get('gym_settings', {}) }, logs = store.get('gym_logs', []), loads = store.get('gym_loads', {});
let all = [], byId = new Map(), dur = null, pick = null, cache = null;
const saveS = () => { store.set('gym_settings', gs); cache = null; };
const kgN = n => String(Math.round(n * 100) / 100).replace('.', ',');
const ex = id => byId.get(id), nm = id => ex(id)?.name.cs || id;
const poster = id => 'videos/g/' + id + '.jpg';
const isHome = () => gs.loc === 'home';

// ---------- plán ----------
const counts = l => !l.total || l.done / l.total >= .5;
const doneN = () => logs.filter(counts).length;
const perWeek = () => gs.days.length;
const painNow = () => Object.keys(LIM).filter(k => (gs.painUntil[k] || '') >= today());
const nextDay = () => { const s = G.splitOf(perWeek()), l = logs.filter(counts).at(-1), i = l ? s.findIndex(d => d[0] === l.key) : -1; return (i + 1) % s.length; };
const curDay = () => pick ?? nextDay();
const gapDays = () => { const l = logs.at(-1); return l ? (utc(today()) - utc(l.date)) / 864e5 : 0; };
const crowded = () => gs.crowdedDate === today(), easy = () => gs.easyDate === today();
const input = () => ({
  loc: gs.loc, durationMin: dur, level: +gs.level, goal: gs.goal, focus: gs.focus, perWeek: perWeek(), done: doneN(), day: curDay(), bodyKg: +gs.bodyKg || 65,
  contra: [...new Set([...gs.contra, ...painNow()])], missing: gs.missing, homeKit: gs.homeKit, homeDb: gs.homeDb, walk: gs.walk, crowded: crowded() && !isHome(), easy: easy(), supersets: gs.supersets, loads, gapDays: gapDays(),
});
function workout() {
  dur ??= isHome() ? gs.durHome : gs.durGym;
  const i = input(), key = JSON.stringify(i);
  if (cache?.key !== key) cache = { key, input: i, wo: G.buildGym(all, i) };
  return cache;
}
const zn = z => G.ZONES[z][0];
const lbl = (id, kg) => G.loadLabel(ex(id), kg);
const doseTxt = it => `${it.sets}× ${it.hold ? it.hold + ' s' : it.reps}${ex(it.ex).perSide ? ' na stranu' : ''}`;
const loadTxt = (id, kg) => { const l = lbl(id, kg); return l.main; };

// ---------- domů ----------
const ACTIVE_MAX = 4 * 36e5;
const saved = () => { const a = store.get('gym_active', null); return a && Date.now() - a.at < ACTIVE_MAX && a.wo?.steps?.every(s => ex(s.ex)) ? a : null; };
function home() {
  if (!all.length) return;
  const { wo } = workout(), split = G.splitOf(perWeek()), day = curDay(), t = today();
  const isDay = gs.days.includes((utc(t).getUTCDay() + 6) % 7), doneToday = logs.some(l => l.date === t && counts(l));
  $('gHeroTop').textContent = `Blok ${wo.block}`; $('gWeek').textContent = wo.week; $('gWeekOf').textContent = `. týden z ${G.WEEKS}`;
  $('gTag').textContent = wo.deload ? 'Lehčí týden' : wo.week === 1 ? 'Rozjezd' : 'Přidáváme';
  $('gTagInfo').textContent = wo.deload ? 'tělo si odpočine, pak nový blok' : `trénink ${doneN() % perWeek() + 1} z ${perWeek()} v týdnu`;
  for (const b of $('gLoc').children) b.setAttribute('aria-pressed', String(b.dataset.l === gs.loc));
  $('gName2').textContent = (doneToday ? 'Příště: ' : isDay ? 'Dnes: ' : 'Další: ') + wo.name;
  const nd = Array.from({ length: 7 }, (_, i) => addDays(t, i + 1)).find(d => gs.days.includes((utc(d).getUTCDay() + 6) % 7));
  $('gNextSub').textContent = doneToday ? `Dnešek máš hotový. Další tréninkový den: ${fmtD(nd)}` : isDay ? 'Podle plánu. Délku a místo si můžeš změnit.' : `Podle plánu ${fmtD(nd)} Klidně si zacvič i dnes.`;
  $('gDur').innerHTML = DURG[gs.loc].map(d => `<button data-d="${d}" aria-pressed="${d === dur}">${d}′</button>`).join('');
  $('gRoute').innerHTML = routeHtml(wo); 
  $('gRouteInfo').textContent = isHome() ? `Asi ${Math.round(wo.totalSec / 60)} min. Připrav si: ${kitFor(wo)}.` : `Asi ${Math.round(wo.totalSec / 60)} min, z toho přesuny a nastavení strojů ${Math.max(1, Math.round(wo.moveSec / 60))} min.`;
  $('gCrowdBox').classList.toggle('hidden', isHome()); $('gCrowd').checked = crowded(); $('gEasy').checked = easy();
  $('gDays').innerHTML = split.map((d, i) => `<button data-i="${i}" aria-pressed="${i === day}">${d[1]}</button>`).join('');
  $('gPrev').textContent = wo.items.map(x => nm(x.ex)).join(', ') + '.';
  notes(gapDays());
  const mon = addDays(t, -((utc(t).getUTCDay() + 6) % 7)), done = new Set(logs.filter(counts).map(l => l.date));
  $('gStrip').innerHTML = DAYN.map((n, i) => { const d = addDays(mon, i); return `<div class="${gs.days.includes(i) ? 's' : ''} ${done.has(d) ? 'done' : ''} ${d === t ? 'today' : ''}">${n}<br><b>${utc(d).getUTCDate()}</b>${done.has(d) ? '<br>✓' : ''}</div>`; }).join('');
  const vol = logs.reduce((a, l) => a + (l.vol || 0), 0), sec = logs.reduce((a, l) => a + (l.sec || 0), 0);
  $('gStats').innerHTML = `<div><b>${logs.length}</b><span class="mute">tréninků</span></div><div><b>${Math.round(sec / 60)}</b><span class="mute">minut</span></div><div><b>${vol >= 1000 ? kgN(Math.round(vol / 100) / 10) + ' t' : Math.round(vol)}</b><span class="mute">${vol >= 1000 ? 'zvednuto' : 'kg zvednuto'}</span></div>`;
}
function kitFor(wo) {
  const s = new Set();
  for (const x of wo.items) { const e = ex(x.ex); if (/^db/.test(e.load)) s.add('činky ' + kgN(x.kg) + ' kg'); else if (KIT[e.load]) s.add(e.load === 'wheel' ? 'kolečko' : e.load === 'loop' ? 'krátká guma' : 'dlouhá guma'); if (e.id === 'band_kickback' || e.id === 'bulgarian_split_squat') s.add('židle'); }
  return ['podložka', ...s].join(', ');
}
// Trasa: zóny po sobě s minutami; cur = zóna, kde právě jsi
function routeHtml(wo, cur = -1) {
  const r = [];
  wo.steps.forEach(s => { const e = ex(s.ex); if (e.st === 'floor' && r.length) { r.at(-1).sec += s.seconds; return; } const z = isHomeWo(wo) ? s.part : G.zoneOf(e, 'gym'); if (r.at(-1)?.z !== z) r.push({ z, sec: 0 }); r.at(-1).sec += s.seconds; });
  return r.map((x, i) => `<li><span class="${i === cur ? 'on' : i < cur ? 'was' : ''}">${isHomeWo(wo) ? PARTN[x.z] : zn(x.z)} ${Math.max(1, Math.round(x.sec / 60))}′</span></li>`).join('');
}
const isHomeWo = wo => wo.route[0] === 'home';
function notes(gap) {
  const out = [], a = saved(), n = logs.length - (gs.backupN || 0);
  if (a) out.push(`<div class="note"><p><b>Rozdělaný trénink:</b> ${esc(a.wo.name)}. Skončilo to u cviku ${esc(nm(a.wo.steps[a.i]?.ex))}.</p><button data-a="resume">Pokračovat</button><button data-a="forget">Zahodit</button></div>`);
  for (const k of painNow()) {
    const again = logs.filter(l => l.pain?.includes(k) && (utc(today()) - utc(l.date)) / 864e5 <= 28).length > 1;
    out.push(`<div class="note"><p><b>Šetříme ${ACC[k]}</b> do ${fmtD(gs.painUntil[k])} Rizikové cviky jsou vynechané.${again ? ' Bolest se vrací, nech si ji zkontrolovat u lékaře nebo fyzioterapeuta.' : ''}</p><button data-pain="${k}">Už to nebolí</button></div>`);
  }
  if (gap >= 14) out.push('<div class="note"><p style="margin:0"><b>Vítej zpátky.</b> Po pauze začneme s lehčími váhami.</p></div>');
  if (n >= 10 && logs.length >= (gs.backupSnooze || 0)) out.push(`<div class="note"><p><b>Čas na zálohu.</b> Nezálohovaných tréninků: ${n}. Data jsou jen v tomto prohlížeči.</p><button data-a="backup">${A.CAN_EMBED ? 'Stáhnout zálohu' : 'Kopírovat zálohu'}</button><button data-a="later">Později</button></div>`);
  $('gNotes').innerHTML = out.join('');
}
$('gNotes').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.pain) delete gs.painUntil[b.dataset.pain];
  else if (b.dataset.a === 'resume') return resume();
  else if (b.dataset.a === 'forget') store.set('gym_active', null);
  else if (b.dataset.a === 'later') gs.backupSnooze = logs.length + 5;
  else { if (A.CAN_EMBED) A.downloadBackup(); else if (!(await A.copyBackup())) { openSettings(); $('bkCopy').click(); $('bkBox').scrollIntoView(); return; } b.closest('.note').innerHTML = `<p style="margin:0">${A.CAN_EMBED ? 'Záloha je připravená ke stažení.' : 'Záloha je zkopírovaná, vlož si ji třeba do e-mailu.'}</p>`; return; }
  saveS(); home();
});
$('gLoc').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { gs.loc = b.dataset.l; dur = null; saveS(); home(); } });
$('gDur').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { dur = +b.dataset.d; gs[isHome() ? 'durHome' : 'durGym'] = dur; saveS(); home(); } });
$('gCrowd').addEventListener('change', e => { gs.crowdedDate = e.target.checked ? today() : null; saveS(); home(); });
$('gEasy').addEventListener('change', e => { gs.easyDate = e.target.checked ? today() : null; saveS(); home(); });
$('gOther').addEventListener('click', () => { const h = $('gDays').classList.toggle('hidden'); $('gOther').setAttribute('aria-expanded', String(!h)); });
$('gDays').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pick = +b.dataset.i; home(); } });

// ---------- hlas ----------
const plural = n => (n === 1 ? 'kilogram' : n >= 2 && n <= 4 && Number.isInteger(n) ? 'kilogramy' : Number.isInteger(n) ? 'kilogramů' : 'kilogramu');
const gT = (k, t) => A.T(`g${gs.voiceWho === 'f' ? 'f' : 'm'}/${k}`, t), T = gT;
const nameT = id => gT('n_' + id, nm(id) + '.');
const infoT = id => { const e = ex(id); return gT('i_' + id, `${e.why} ${e.technique.join('. ')}.`); };
const goT = z => gT('go_' + z, G.ZONES[z][1] + '.');
const kgT = (id, kg) => { const e = ex(id); if (G.hasLevel(e.load)) return [gT('band_' + kg, ['', 'Lehká guma.', 'Střední guma.', 'Silná guma.'][kg])]; if (!G.hasKg(e.load)) return []; return [gT((e.load === 'assist' ? 'as_' : 'kg_') + String(kg).replace('.', '_'), `${e.load === 'assist' ? 'Dopomoc' : 'Závaží'} ${kgN(kg)} ${plural(kg)}.`)]; };
const repT = n => T('reps_' + Math.min(40, n), `${n} opakování.`);

// ---------- přehrávač ----------
const P = { active: false };
const step = () => P.wo.steps[P.i];
// série odcvičené před odložením cviku se počítají dál (from), aby je nové série nepřepsaly
const itOf = id => P.wo.items.find(x => x.ex === id), setNo = s => s.set + (itOf(s.ex)?.from || 0), allSets = x => x.sets + (x.from || 0), isDone = x => (P.res[x.ex]?.length || 0) >= allSets(x);
const nextSet = (from = P.i + 1) => { for (let k = from; k < P.wo.steps.length; k++) if (P.wo.steps[k].kind === 'set') return P.wo.steps[k]; };
function start() {
  const { wo, input: inp } = workout();
  Object.assign(P, { active: true, wo: structuredClone(wo), input: structuredClone(inp), i: 0, res: {}, timed: 0, started: Date.now(), base: 0, paused: false, seen: new Set(), tried: new Set(), last: null });
  open(); go(0);
}
function resume() {
  const a = saved(); if (!a) return home();
  Object.assign(P, { active: true, wo: a.wo, input: a.input, res: a.res, timed: a.timed, base: a.base, started: Date.now(), paused: false, seen: new Set(a.seen), tried: new Set(), last: a.last, early: false });
  gs.loc = a.input.loc; open(); go(Math.min(a.i, a.wo.steps.length - 1));
}
function open() { $('gplayer').classList.remove('hidden'); A.lockScreen(); A.getCtx(); bar(); musicBtn(); moreSet(); toTop(); clearInterval(P.timer); P.timer = setInterval(tick, 200); if (A.useClips()) A.preloadClips([...new Set(P.wo.items.flatMap(x => [nameT(x.ex)[0], ...kgT(x.ex, x.kg).map(t => t[0])]))]); }
const persist = () => store.set('gym_active', { at: Date.now(), wo: P.wo, input: P.input, i: P.i, res: P.res, timed: P.timed, base: elapsed(), seen: [...P.seen], last: P.last });
const elapsed = () => P.base + Math.round((Date.now() - P.started) / 1000);
// pruh průběhu: díl za zahřátí, každý cvik a protažení
function bar() {
  const seg = []; for (const [k, s] of P.wo.steps.entries()) { const id = s.part === 'main' ? 'm' + (s.pair ? [s.ex, s.pair].sort().join() : segOf(k)) : s.part; if (seg.at(-1)?.id !== id) seg.push({ id, a: k, b: k, sec: 0, c: PARTC[s.part] }); seg.at(-1).b = k; seg.at(-1).sec += s.seconds; }
  P.segs = seg; $('gBar').innerHTML = seg.map(s => `<i style="flex:${s.sec};--c:${s.c}"></i>`).join('');
}
const segOf = k => { for (let j = k; j >= 0; j--) if (P.wo.steps[j].kind === 'move' && P.wo.steps[j].part === 'main') { const n = P.wo.steps.slice(j).find(s => s.kind === 'set'); return n.pair ? [n.ex, n.pair].sort().join() : n.ex; } return ''; };
function media(id) {
  if (P.fig === id) return; P.fig = id;
  const v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, autoplay: !matchMedia('(prefers-reduced-motion: reduce)').matches, poster: poster(id), src: `videos/g/${id}.mp4` });
  if (!v.autoplay) v.controls = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.setAttribute('aria-label', 'Video cviku ' + nm(id));
  $('gMedia').replaceChildren(v); if (v.autoplay) v.play().catch(() => {});
}
function go(i) {
  if (i >= P.wo.steps.length) return finish(false);
  if (i > 0 && P.wo.steps[i].kind === 'move' && P.wo.steps[i].part === 'main' && !open1(P.wo.steps[i])) i = nextOpen(i);   // hotové cviky přejdi
  P.i = Math.max(0, i); P.spoken = {}; P.run = false; P.over = false;
  const s = step(), e = ex(s.ex);
  P.left = s.kind === 'set' && s.hold ? s.hold : s.seconds; P.ends = Date.now() + P.left * 1000;
  try { Music.setPart(s.kind === 'rest' ? 'activation' : s.part === 'warm' ? 'warmup' : s.part === 'cool' ? 'cooldown' : 'main'); } catch {}
  const fresh = !P.seen.has(s.ex);
  if (s.kind === 'move') {
    const n = s.part === 'main' ? P.wo.steps.slice(P.i).find(x => x.kind === 'set') : null;
    say([...(!isHomeWo(P.wo) && !s.same ? [goT(s.zone)] : [T('dalsi_cvik', 'Další cvik:')]), nameT(s.ex), ...(n ? kgT(s.ex, n.kg) : [])]);
  } else if (s.kind === 'set') {
    beep(1046, 160); buzz(150);
    say([...(s.ramp ? [gT('ramp', 'Rozcvičovací série.')] : s.set === s.sets ? [gT('last', 'Poslední série.')] : []), ...(s.pair && s.set > 1 ? [nameT(s.ex)] : []), ...(s.reps ? [repT(s.reps)] : []), ...(A.audio().explain && fresh ? [infoT(s.ex)] : [])]); P.seen.add(s.ex);
  } else if (s.kind === 'rest') {
    say(s.swap ? [nameT(s.ex)] : [T('pauza', 'Dej si pauzu.')]);
  } else { beep(880, 140); say([nameT(s.ex), ...(A.audio().explain && fresh ? [infoT(s.ex)] : [])]); P.seen.add(s.ex); }
  persist(); render();
}
function tick() {
  if (!P.active || P.paused) return;
  const s = step(); P.left = (P.ends - Date.now()) / 1000; const n = Math.ceil(P.left);
  const runs = s.kind === 'timed' || s.kind === 'rest' || (s.kind === 'set' && s.hold && P.run);
  if (runs) {
    if (n <= 3 && n >= 1 && !P.spoken[n]) { P.spoken[n] = 1; beep(n === 1 ? 990 : 740, 110); }
    if (s.kind !== 'rest' && P.left < s.seconds / 2 && !P.spoken.half && ex(s.ex).technique.some(t => /^V polovině/.test(t))) { P.spoken.half = 1; beep(660, 160); say([gT('switch', 'Vyměň strany.')]); }
    if (P.left <= 0) {
      if (s.kind === 'set') { if (ex(s.ex).perSide && P.run === 1) { P.run = 2; P.spoken = {}; P.left = s.hold + 4; P.ends = Date.now() + P.left * 1000; say([gT('switch', 'Vyměň strany.')]); return render(); } return doneSet(); }
      if (s.kind === 'timed') P.timed++;
      if (s.kind === 'rest') { beep(1318, 260); buzz([200, 100, 200]); }
      return go(P.i + 1);
    }
  } else if (s.kind === 'move' && P.left <= 0 && !P.over) { P.over = true; beep(660, 160); return render(); }
  clock();
}
const remaining = () => Math.max(0, P.wo.steps.slice(P.i + 1).reduce((a, s) => a + s.seconds, 0) + Math.max(0, P.left));
function clock() {
  const s = step(); $('gLeft').textContent = Math.max(1, Math.ceil(remaining() / 60)) + ' min';
  const c = v => (v >= 60 ? mmss(v) : `${Math.max(0, Math.ceil(v))}<small> s</small>`);
  if (s.kind === 'timed' || s.kind === 'rest') $('gBig').innerHTML = c(P.left);
  else if (s.kind === 'set') $('gBig').innerHTML = s.hold ? c(P.run ? P.left : s.hold) : `${s.reps}×`;
  P.segs.forEach((g, k) => { const el = $('gBar').children[k]; el.style.setProperty('--f', P.i > g.b ? '100%' : P.i < g.a ? '0' : Math.round((P.i - g.a) / (g.b - g.a + 1) * 100) + '%'); });
}
const show = (id, on) => $(id).classList.toggle('hidden', !on);
function render() {
  const s = step(), e = ex(s.ex), homeW = isHomeWo(P.wo), it = P.wo.items.find(x => x.ex === s.ex), k = P.wo.items.indexOf(it);
  $('gPart').textContent = s.kind === 'move' ? (homeW ? 'Příprava' : 'Přesun') : s.kind === 'rest' ? 'Pauza' : s.part === 'main' ? `Cvik ${k + 1} z ${P.wo.items.length}` : PARTN[s.part];
  $('gPart').style.color = s.kind === 'move' ? 'var(--activation)' : s.kind === 'rest' ? 'var(--cooldown)' : PARTC[s.part];
  media(s.ex); $('gBusy').disabled = false;
  $('gBusy').innerHTML = s.kind === 'rest' || s.kind === 'timed' ? '+15 s' : homeW ? '⇄<br><small>vyměnit</small>' : '⇄<br><small>obsazeno</small>';
  const nset = s.kind === 'set' ? s : s.kind === 'move' && s.part !== 'main' ? null : nextSet(P.i), kgEx = nset && (s.kind === 'set' || s.kind === 'move' || (s.kind === 'rest' && nset.ex === s.ex)) ? nset : null;
  const canKg = kgEx && (G.hasKg(ex(kgEx.ex).load) || G.hasLevel(ex(kgEx.ex).load));
  show('gKg', canKg); if (canKg) {
    const l = lbl(kgEx.ex, kgEx.kg), i2 = P.wo.items.find(x => x.ex === kgEx.ex);
    $('gKgTxt').textContent = l.main; const top = G.scale(ex(kgEx.ex), P.input.loc, P.input.homeDb).at(-1);
    $('gKgInfo').textContent = kgEx.ramp ? 'rozcvičení, půlka pracovní váhy' : i2?.isNew && !P.res[kgEx.ex]?.length ? `Doporučený začátek: ${l.detail}` : homeW && !G.hasLevel(ex(kgEx.ex).load) && kgEx.kg === top && kgEx.reps >= i2.hi ? 'Těžší činky nemáš: dolů počítej do tří a dole vydrž' : l.detail || 'podle sady, kterou máš po ruce';
  }
  show('gSetup', s.kind === 'move'); show('gFeel', false); show('gReps', false);
  const last = P.last && P.res[P.last.ex]?.find(r => r.set === P.last.set);
  if ((s.kind === 'rest' && !s.swap || s.kind === 'move') && last) {
    show('gFeel', true); $('gFeelTxt').textContent = `Jaká byla ${last.set}. série${s.kind === 'move' || P.last.ex !== s.ex ? ' (' + nm(P.last.ex) + ')' : ''}?` + (P.msg ? ' ' + P.msg : '');
    for (const b of $('gFeel').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.f === last.feel));
    if (s.kind === 'rest' && !last.hold) { show('gReps', true); $('gRepTxt').textContent = `${last.reps}×`; }
  }
  const go_ = $('gGo'); go_.classList.remove('hidden');
  if (s.kind === 'move') {
    const main = s.part === 'main';
    $('gname').textContent = homeW ? e.name.cs : s.same ? e.name.cs : G.ZONES[s.zone][1];
    $('gmeta').textContent = main ? (homeW ? doseTxt(it) : `${s.same ? 'Stejná zóna · ' : ''}${[...new Set([G.STATIONS[e.st][1], ...(s.same ? [] : [e.name.cs]), doseTxt(it)])].join(' · ')}`) : e.name.cs;
    $('gBig').innerHTML = ''; const pair = it?.pairWith;
    $('gSetup').innerHTML = `<p class="lab">${homeW ? 'Připrav si' : `Nastavení${P.over ? '' : ` · přesun asi ${s.seconds < 60 ? s.seconds + ' s' : Math.round(s.seconds / 60) + ' min'}`}`}</p><p>${esc(e.setup || 'Vezmi si podložku.')}</p>${pair ? `<p style="margin-top:6px"><b>Ve dvojici s:</b> ${esc(nm(pair))}, ${esc(loadTxt(pair, P.wo.items.find(x => x.ex === pair).kg))}. ${esc(ex(pair).setup)}</p>` : ''}${homeW || !main ? '' : `<p class="lab" style="margin-top:6px">Po předchozím stroji utři madla a vrať závaží.</p>`}`;
    go_.textContent = homeW ? 'Mám připraveno' : 'Jsem na místě';
  } else if (s.kind === 'set') {
    $('gname').textContent = e.name.cs;
    $('gmeta').textContent = (s.ramp ? 'Rozcvičovací série' : `Série ${setNo(s)} z ${allSets(itOf(s.ex))}`) + (e.perSide ? ' · na každou stranu' : '') + (s.pair ? ' · dvojice' : '');
    go_.textContent = s.hold ? (P.run ? 'Hotovo dřív' : 'Spustit odpočet') : 'Série hotová';
  } else if (s.kind === 'rest') {
    const n = nextSet(); $('gname').textContent = s.swap ? nm(s.ex) : 'Pauza'; $('gmeta').textContent = n ? `Pak: ${n.ex !== s.ex || s.swap ? nm(n.ex) + ', ' : ''}${s.swap ? '' : (n.ramp ? 'rozcvičení, ' : `${setNo(n)}. série, `)}${n.hold ? n.hold + ' s' : n.reps + '×'}` : ''; go_.textContent = 'Začít hned';
  } else {
    $('gname').textContent = e.name.cs; $('gmeta').textContent = s.note || e.technique[0]; go_.textContent = 'Další';
  }
  go_.style.background = s.kind === 'rest' || s.kind === 'timed' ? 'var(--card)' : '';
  clock(); more();
}
$('gGo').addEventListener('click', () => {
  if (!P.active) return; const s = step(); if (P.paused) pause();
  if (s.kind === 'set') { if (s.hold && !P.run) { P.run = 1; P.spoken = {}; P.left = s.hold; P.ends = Date.now() + s.hold * 1000; beep(1046, 160); return render(); } return doneSet(); }
  if (s.kind === 'timed' && P.left <= s.seconds / 2) P.timed++;
  go(P.i + 1);
});
function doneSet() {
  const s = step();
  if (!s.ramp) {
    const r = (P.res[s.ex] ||= []).filter(x => x.set !== setNo(s)), it = itOf(s.ex);
    r.push({ set: setNo(s), kg: s.kg, reps: s.hold ? (P.input.loads[G.loadKey(s.ex, P.input.loc)]?.reps ?? it.lo) : s.reps, ...(s.hold ? { hold: s.hold } : {}) });
    P.res[s.ex] = r.sort((a, b) => a.set - b.set); P.last = { ex: s.ex, set: setNo(s) }; P.msg = '';
  }
  go(P.i + 1);
}
// změna váhy platí pro všechny zbývající série cviku
function setKg(id, kg, from) { P.wo.steps.forEach((s, k) => { if (k >= from && s.kind === 'set' && s.ex === id && !s.ramp) s.kg = kg; }); const it = P.wo.items.find(x => x.ex === id); if (it) it.kg = kg; }
for (const [id, d] of [['gKgDown', -1], ['gKgUp', 1]]) $(id).addEventListener('click', () => {
  const s = step(), n = s.kind === 'set' ? s : nextSet(P.i); if (!n) return; const e = ex(n.ex), kg = G.stepKg(e, P.input.loc, P.input.homeDb, n.kg, e.load === 'assist' ? -d : d);
  if (n.ramp) n.kg = kg; else setKg(n.ex, kg, P.i); persist(); render();
});
$('gFeel').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !P.last) return;
  const r = P.res[P.last.ex].find(x => x.set === P.last.set), x = ex(P.last.ex), it = P.wo.items.find(y => y.ex === P.last.ex), later = P.wo.steps.some((s, k) => k > P.i && s.kind === 'set' && s.ex === P.last.ex);
  r.feel = b.dataset.f; P.msg = '';
  if (later && !r.hold && G.scale(x, P.input.loc, P.input.homeDb).length) {
    const lighter = P.wo.deload || P.input.easy, d = r.feel === 'easy' && !lighter ? 1 : r.feel === 'hard' && r.reps < it.lo ? -1 : 0, kg = G.stepKg(x, P.input.loc, P.input.homeDb, r.kg, d);
    setKg(x.id, kg, P.i); if (kg !== r.kg) P.msg = `Další série: ${loadTxt(x.id, kg)}.`; else if (r.feel === 'hard') P.msg = 'Váhu nech, klidně uber opakování.'; else if (d) P.msg = 'Těžší nemáš, zpomal pohyb dolů.';
  }
  persist(); render();
});
for (const [id, d] of [['gRepDown', -1], ['gRepUp', 1]]) $(id).addEventListener('click', () => { const r = P.last && P.res[P.last.ex].find(x => x.set === P.last.set); if (r) { r.reps = Math.max(0, Math.min(60, r.reps + d)); if (r.feel === 'hard') $('gFeel').querySelector('[data-f=hard]').click(); persist(); render(); } });
function pause() { P.paused = !P.paused; if (P.paused) { P.left = (P.ends - Date.now()) / 1000; Music.stop(); } else { P.ends = Date.now() + P.left * 1000; music(); } $('gPause').textContent = P.paused ? '▶' : '❚❚'; $('gPause').setAttribute('aria-label', P.paused ? 'Pokračovat' : 'Pauza'); }
$('gPause').addEventListener('click', () => { if (P.active) pause(); });
$('gSkip').addEventListener('click', () => { if (!P.active) return; if (P.paused) pause(); const s = step(); if (s.kind === 'timed' && P.left <= s.seconds / 2) P.timed++; go(P.i + 1); });
$('gPrevBtn').addEventListener('click', () => {
  if (!P.active) return; if (P.paused) pause(); let j = P.i - 1; while (j > 0 && P.wo.steps[j].kind === 'rest') j--; j = Math.max(0, j);
  const s = P.wo.steps[j]; if (s.kind === 'set' && P.res[s.ex]) { P.res[s.ex] = P.res[s.ex].filter(r => r.set !== setNo(s)); P.last = null; } go(j);
});
let endArm = 0; const END = $('gEnd').innerHTML;
$('gEnd').addEventListener('click', () => { if (!P.active) return; if (Date.now() - endArm < 3000) { endArm = 0; $('gEnd').innerHTML = END; return finish(true); } endArm = Date.now(); $('gEnd').innerHTML = 'Opravdu<br><small>ukončit?</small>'; setTimeout(() => { if (endArm && Date.now() - endArm >= 2900) { endArm = 0; $('gEnd').innerHTML = END; } }, 3000); });
const music = () => { if (gs.music && P.active && !P.paused) { Music.setVolume(A.audio().musicVol ?? .6); Music.start(A.getCtx(), A.isSpeaking); } };
function musicBtn() { $('gMusic').textContent = gs.music ? '♪ zap.' : '♪ vyp.'; $('gMusic').style.opacity = gs.music ? 1 : .55; music(); }
$('gMusic').addEventListener('click', () => { gs.music = !gs.music; store.set('gym_settings', gs); if (!gs.music) Music.stop(); musicBtn(); });

// ---------- nabídka pod přehrávačem (stačí sjet níž nebo ☰ nahoře) ----------
function more() {
  const s = step(), homeW = isHomeWo(P.wo), cur = itOf(s.ex), rest = P.wo.items.filter(x => !isDone(x) && x !== cur);
  const html = (cur && !isDone(cur) && s.part === 'main' ? `<button class="go" data-m="busy" style="font-size:19px;min-height:52px">⇄ ${homeW ? 'Vyměnit' : 'Stroj je obsazený'}: ${esc(nm(cur.ex))}</button>` : '')
    + (rest.length ? `<h3>${homeW ? 'Zbývající cviky' : 'Je tu plno? Vezmi, co je volné'}</h3>` + rest.map(x => `<button class="alt" data-now="${x.ex}"><img src="${poster(x.ex)}" alt="" loading="lazy"><span><b>${esc(nm(x.ex))}</b><small>${[homeW ? '' : G.STATIONS[ex(x.ex).st][1], doseTxt(x), loadTxt(x.ex, x.kg)].filter(Boolean).map(esc).join(' · ')}</small><small style="color:var(--activation);font-weight:600">${s.part === 'warm' ? 'Dát jako první' : 'Cvičit teď'}</small></span></button>`).join('') : '');
  if ($('gMoreList').dataset.h !== html) { $('gMoreList').dataset.h = html; $('gMoreList').innerHTML = html; }
}
const toTop = () => $('gplayer').scrollTo({ top: 0, behavior: 'instant' });
$('gMoreBtn').addEventListener('click', () => { const g = $('gplayer'); if (g.scrollTop > 40) toTop(); else g.scrollTo({ top: $('gMore').offsetTop - 8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); });
$('gMoreList').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !P.active) return; if (P.paused) pause();
  if (b.dataset.m === 'busy') { const s = step(); if (s.kind === 'rest') { const k = P.wo.steps.findIndex((x, j) => j > P.i && x.kind === 'set' && x.ex === s.ex); if (k < 0) return; } return openAlt(); }
  if (!b.dataset.now) return;
  const s = step(), main = s.part === 'main', cur = itOf(s.ex), at = main && cur && !isDone(cur) ? cur : P.wo.items.find((x, k) => k > P.wo.items.indexOf(cur) && s.part !== 'cool' && s.part !== 'finish' && !isDone(x)) || P.wo.items.find(x => !isDone(x)); if (!at) return;
  if (at.ex !== b.dataset.now) { const r = G.regym(all, P.input, P.wo, at.ex, { now: b.dataset.now }, (P.res[at.ex]?.length || 0) - (at.from || 0)); if (!r) return; P.wo = r.wo; bar(); toTop(); if (s.part === 'warm') { persist(); return render(); } return go(r.index); }
  toTop(); if (s.part === 'warm') return; const j = P.wo.steps.findLastIndex(x => x.kind === 'move' && x.part === 'main' && [x.ex, itOf(x.ex)?.pairWith].includes(at.ex)); if (j >= 0) go(j);
});
function moreSet() { const a = A.audio(); $('gmVoice').checked = a.voice; $('gmWho').value = gs.voiceWho; $('gmExplain').checked = a.explain; $('gmBeep').checked = a.beep; $('gmMusic').checked = gs.music; }
$('gMoreSet').addEventListener('change', () => {
  A.saveAudio({ voice: $('gmVoice').checked, explain: $('gmExplain').checked, beep: $('gmBeep').checked });
  gs.voiceWho = $('gmWho').value; gs.music = $('gmMusic').checked; store.set('gym_settings', gs); hush(); if (!gs.music) Music.stop(); musicBtn();
});
const hush = () => { A.SP.token++; A.SP.busyUntil = 0; A.stopSpeech(); A.showSub(''); };
$('gSub').addEventListener('click', hush);                    // klepnutí na titulek ztlumí právě čtený popis

// ---------- obsazený stroj / výměna ----------
$('gBusy').addEventListener('click', () => {
  if (!P.active) return; const s = step();
  if (s.kind === 'rest' || s.kind === 'timed') { P.ends += 15000; P.left += 15; s.seconds += 15; return clock(); }
  const homeW = isHomeWo(P.wo);
  if (s.part !== 'main') {                                    // kardio na zahřátí: nabídni jiný trenažér
    if (ex(s.ex).pat !== 'cardio') return go(P.i + 1);
    const c = all.filter(e => e.pat === 'cardio' && e.id !== s.ex && G.available(e, P.input)); return sheet(s, c.map(e => ({ ex: e, near: true, kg: 0 })), homeW, true);
  }
  openAlt();
});
function openAlt() { const s = step(); sheet(s, G.gymAlternatives(all, P.input, s.ex, [...P.wo.items.map(x => x.ex), ...P.tried]), isHomeWo(P.wo), false); }
function sheet(s, alts, homeW, cardio) {
  const id = s.ex, k = P.wo.items.findIndex(x => x.ex === id), left = P.wo.items.slice(k + 1).some(x => x.ex !== P.wo.items[k]?.pairWith), started = (P.res[id] || []).length - (P.wo.items[k]?.from || 0);
  $('gAltBody').innerHTML = `<h2 style="font-size:28px">${homeW ? 'Vyměnit cvik' : 'Stroj je obsazený?'}</h2><p class="mute" style="margin:4px 0 0">${esc(nm(id))}${started ? ` · hotové série: ${started}` : ''}</p>`
    + (alts.length ? alts.map(a => `<button class="alt" data-s="${a.ex.id}"><img src="${poster(a.ex.id)}" alt=""><span><b>${esc(a.ex.name.cs)}</b><small>${[!homeW && !cardio ? (a.near ? 'stejná zóna' : zn(G.zoneOf(a.ex, 'gym'))) : '', a.ex.muscles.slice(0, 2).join(', '), a.kg ? loadTxt(a.ex.id, a.kg) : ''].filter(Boolean).map(esc).join(' · ')}</small></span></button>`).join('') : '<p>Podobný cvik pro tvoje možnosti už není.</p>')
    + `<div class="seg" style="flex-wrap:wrap">${!cardio && left ? '<button data-a="later" style="background:var(--card)">Udělat později</button>' : ''}${homeW ? '' : '<button data-a="missing" style="background:var(--card)">Tenhle stroj tu nemají</button>'}</div><button class="go" data-a="close" style="margin-top:12px">${homeW ? 'Nechat, jak je' : 'Počkám'}</button>`;
  $('gAlt').classList.remove('hidden');
  $('gAltBody').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const act = b.dataset.a, to = b.dataset.s || (act === 'missing' ? alts.find(a => a.ex.st !== ex(id).st)?.ex.id : null);
    $('gAlt').classList.add('hidden'); toTop(); if (act === 'close') return;
    if (act === 'missing') { const st = ex(id).st; gs.missing = [...new Set([...gs.missing, st])]; P.input.missing = [...new Set([...P.input.missing, st])]; saveS(); }
    if (act !== 'later' && !to) return go(P.i + 1);
    if (cardio) { P.wo.steps.forEach((x, j) => { if (j >= P.i && x.part === s.part && x.ex === id) x.ex = to; }); P.fig = null; return go(P.i); }
    if (to) P.tried.add(id);
    const r = G.regym(all, P.input, P.wo, id, act === 'later' ? { later: true } : { swap: to }, started); if (!r) return go(P.i + 1);
    // hotové série vyměněného cviku zůstanou v záznamu; pokračuje se přesunem k novému cviku
    P.wo = r.wo; let j = r.index; if (isDone(itOf(P.wo.steps[j].ex))) j = nextOpen(j);
    bar(); if (A.useClips()) A.preloadClips([nameT(P.wo.steps[j].ex)[0]]); go(j);
  };
}
// první cvik, který ještě není hotový
const open1 = s => { const a = itOf(s.ex), b = a?.pairWith && itOf(a.pairWith); return !a || !isDone(a) || (b && !isDone(b)); };
function nextOpen(j) { for (let k = j; k < P.wo.steps.length; k++) { const s = P.wo.steps[k]; if (s.part !== 'main' || (s.kind === 'move' && open1(s))) return k; } return P.wo.steps.length - 1; }

// ---------- konec a hodnocení ----------
const R = { rpe: 7, pain: [] };
function finish(early) {
  P.active = false; clearInterval(P.timer); Music.stop(); P.fig = null; $('gMedia').replaceChildren(); $('gPause').textContent = '❚❚'; A.unlockScreen(); $('gplayer').classList.add('hidden');
  if (early) { A.SP.token++; A.stopSpeech(); A.showSub(''); } else { say([T('hotovo', 'Hotovo. Skvělá práce!')]); beep(1318, 300); }
  const items = P.wo.items, planned = items.reduce((a, x) => a + allSets(x), 0), sets = Object.values(P.res).flat(), done = Math.min(planned, sets.length);
  const vol = Object.entries(P.res).reduce((a, [id, r]) => { const e = ex(id), k = !G.hasKg(e.load) || e.load === 'assist' ? 0 : (e.load === 'db2' ? 2 : 1) * (e.perSide ? 2 : 1); return a + r.reduce((b, s) => b + k * s.kg * s.reps, 0); }, 0);
  P.out = { sec: elapsed(), done, total: planned, vol: Math.round(vol), skipped: items.filter(x => !P.res[x.ex]?.length).map(x => x.ex) };
  R.rpe = 7; R.pain = []; $('gNote').value = ''; const ok = done / planned >= .5;
  $('gRateT').textContent = ok ? 'Hotovo!' : 'Konec tréninku';
  $('gRateSum').textContent = `${Math.round(P.out.sec / 60)} min · ${done} z ${planned} sérií${vol ? ` · zvednuto ${Math.round(vol).toLocaleString('cs')} kg` : ''}.` + (ok ? '' : ' Méně než polovina, plán zůstane na tomhle tréninku.');
  nextKg(); rateR(); $('grate').classList.remove('hidden');
}
const hurt = id => R.pain.some(p => ex(id).contra.includes(p));
function nextKg() {
  P.next = nextLoads();
  for (const k of Object.keys(P.next)) { const id = k.replace('@home', ''); if (hurt(id)) P.next[k] = { kg: G.stepKg(ex(id), P.input.loc, P.input.homeDb, P.res[id].at(-1).kg, -1), reps: P.wo.items.find(x => x.ex === id)?.lo ?? P.next[k].reps }; }
  const list = Object.keys(P.next).filter(k => G.scale(ex(k.replace('@home', '')), P.input.loc, P.input.homeDb).length || P.next[k]);
  $('gNextKg').innerHTML = list.length ? '<label>Příště nastav</label>' + list.map(k => { const id = k.replace('@home', ''), r = P.res[id], l = loadTxt(id, P.next[k].kg), up = r && P.next[k].kg !== r.at(-1).kg; return `<div class="ts"><span>${esc(nm(id))}</span><span></span><b>${esc(l)}${r[0].hold ? '' : ` · ${P.next[k].reps}×`}</b>${up ? `<small class="mute">dnes ${esc(loadTxt(id, r.at(-1).kg))}</small>` : ''}</div>`; }).join('') : '';
}
function nextLoads() {
  const out = {}, light = P.wo.deload || P.input.easy;
  for (const x of P.wo.items) { const r = P.res[x.ex]; if (!r?.length) continue; const k = G.loadKey(x.ex, P.input.loc), v = G.progress(ex(x.ex), { ...x, sets: allSets(x) }, r, P.input.loc, P.input.homeDb, { hold: light ? loads[k] || null : null }); out[k] = v; }
  // cvik vyměněný uprostřed: i jeho hotové série se počítají
  for (const [id, r] of Object.entries(P.res)) { const k = G.loadKey(id, P.input.loc); if (!r.length || out[k] || light) continue; const kg = r.at(-1).kg; out[k] = loads[k] || { kg, reps: r.at(-1).reps }; }
  return out;
}
function rateR() {
  $('gRpe').innerHTML = Array.from({ length: 10 }, (_, i) => `<button data-r="${i + 1}" aria-pressed="${R.rpe === i + 1}">${i + 1}</button>`).join('');
  $('gPain').innerHTML = [['', 'Nic'], ...Object.entries(LIM).filter(([k]) => k !== 'pf'), ['other', 'Jinde']].map(([k, n]) => `<button data-k="${k}" aria-pressed="${k ? R.pain.includes(k) : !R.pain.length}">${n}</button>`).join('');
  const kn = R.pain.filter(k => LIM[k]); $('gPainInfo').textContent = kn.length ? `Dalších 7 dní vynecháme cviky, které zatěžují ${kn.map(k => ACC[k]).join(' a ')}.` : R.pain.length ? 'Při ostré nebo přetrvávající bolesti se poraď s lékařem.' : '';
}
$('gRpe').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { R.rpe = +b.dataset.r; rateR(); } });
$('gPain').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; R.pain = !k ? [] : R.pain.includes(k) ? R.pain.filter(x => x !== k) : [...R.pain, k]; rateR(); nextKg(); });
$('gSave').addEventListener('click', () => {
  Object.assign(loads, P.next);
  logs.push({ date: today(), savedAt: new Date().toISOString(), loc: P.input.loc, key: P.wo.key, name: P.wo.name, week: P.wo.week, block: P.wo.block, rpe: R.rpe, pain: [...R.pain], note: $('gNote').value.trim(), easy: !!P.input.easy, ...P.out, ex: Object.entries(P.res).filter(([, r]) => r.length).map(([id, r]) => ({ id, sets: r.map(s => [s.kg, s.hold || s.reps]) })) });
  for (const p of R.pain) if (LIM[p]) gs.painUntil[p] = addDays(today(), 7);
  store.set('gym_logs', logs); store.set('gym_loads', loads); store.set('gym_active', null); pick = null; saveS(); $('grate').classList.add('hidden'); home(); scrollTo(0, 0);
});
let dropArm = 0;
$('gDrop').addEventListener('click', () => { if (Date.now() - dropArm > 3000) { dropArm = Date.now(); $('gDrop').textContent = 'Opravdu zahodit? Klepni znovu'; setTimeout(() => { $('gDrop').textContent = 'Neukládat tento trénink'; }, 3000); return; } dropArm = 0; store.set('gym_active', null); $('grate').classList.add('hidden'); home(); });
$('gStart').addEventListener('click', () => { A.getCtx(); if (!A.useClips()) try { speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch {} start(); });

// ---------- stránky: náhled, plán, cviky, pokrok ----------
function page(title, html) { $('gpTitle').textContent = title; $('gpBody').innerHTML = html; $('gpage').classList.remove('hidden'); $('gpage').scrollTop = 0; }
$('gpBack').addEventListener('click', () => { $('gpage').classList.add('hidden'); home(); });
$('gToPrev').addEventListener('click', () => {
  const { wo } = workout(), li = (id, txt, sub) => `<li data-ex="${id}"><img src="${poster(id)}" alt="" loading="lazy" width="96" height="72"><div><b>${esc(nm(id))}</b>${txt ? ' – ' + esc(txt) : ''}<br><span class="mute" style="font-size:14px">${esc(sub)}</span></div></li>`;
  let h = `<p class="mute">${esc(wo.name)} · asi ${Math.round(wo.totalSec / 60)} min</p><ul class="route" style="padding:0">${routeHtml(wo)}</ul>`, z = null, openUl = false;
  const seen = new Set();
  for (const s of wo.steps) {
    if (s.kind === 'move' && s.part !== 'warm' && !s.same && s.zone !== z && !isHomeWo(wo)) { h += (openUl ? '</ul>' : '') + `<p class="mv">→ ${G.ZONES[s.zone][1]}, asi ${s.seconds < 60 ? s.seconds + ' s' : Math.round(s.seconds / 60) + ' min'} i s nastavením</p>`; openUl = false; z = s.zone; }
    if ((s.kind !== 'timed' && s.kind !== 'set') || s.ramp || seen.has(s.part + s.ex)) continue; seen.add(s.part + s.ex);
    if (!seen.has('#' + s.part)) { seen.add('#' + s.part); h += (openUl ? '</ul>' : '') + `<h3 style="color:${PARTC[s.part]}">${PARTN[s.part]}</h3>`; openUl = false; }
    if (!openUl) { h += '<ul>'; openUl = true; }
    const it = wo.items.find(x => x.ex === s.ex), l = it && s.part === 'main' ? lbl(s.ex, it.kg) : null;
    h += li(s.ex, l ? `${doseTxt(it)}${l.main ? ' · ' + l.main : ''}` : s.seconds >= 60 ? Math.round(s.seconds / 60) + ' min' : s.seconds + ' s', l ? (it.isNew && l.detail ? 'doporučený začátek: ' + l.detail : l.detail || ex(s.ex).why) : ex(s.ex).why);
  }
  page('Náhled tréninku', h + (openUl ? '</ul>' : ''));
});
$('gToPlan').addEventListener('click', () => {
  const n = doneN(), pw = perWeek(), cur = G.blockOf(pw, n), split = G.splitOf(pw), b0 = (cur.block - 1) * G.WEEKS;
  page('Plán', `<p>Blok má ${G.WEEKS} týdnů: pět přidáváš a šestý je lehčí. V dalším bloku se cviky vymění, aby tělo dostalo nový podnět.</p>` + Array.from({ length: G.WEEKS }, (_, w) => {
    const d = Math.max(0, Math.min(pw, n - (b0 + w) * pw)), last = w === G.WEEKS - 1;
    return `<div class="wk${w + 1 === cur.week ? ' cur' : ''}"><span class="n">${w + 1}</span><div><div>${last ? 'Lehčí týden: méně sérií a nižší váhy' : w === 0 ? 'Rozjezd: hledáš správné váhy' : 'Přidáváš opakování, pak váhu'}</div><div class="bar" style="background:linear-gradient(90deg,${last ? 'var(--cooldown)' : 'var(--main)'} ${d / pw * 100}%,rgba(255,255,255,.12) ${d / pw * 100}%)"></div></div><span class="mute">${d}/${pw}</span></div>`;
  }).join('') + `<h3 class="lib-cat">Dny v týdnu plánu</h3>` + split.map((d, i) => `<div class="hs"><b>${esc(d[1])}</b>${i === nextDay() ? ' <span style="color:var(--activation)">· na řadě</span>' : ''}<br><span class="mute">${[...new Set(d[2].slice(0, 6).map(p => PATN[p].toLowerCase()))].join(', ')}</span></div>`).join(''));
});
let libLoc = null;
function library() {
  libLoc ??= gs.loc; const i = { ...input(), loc: libLoc }, L = all.filter(e => e.loc.includes(libLoc === 'home' ? 'h' : 'g')), cat = [...new Set(L.map(e => PATN[e.pat]))];
  page('Cviky', `<div class="seg" id="glSeg" style="margin:0 0 8px"><button data-l="gym" aria-pressed="${libLoc === 'gym'}">Posilovna</button><button data-l="home" aria-pressed="${libLoc === 'home'}">Doma</button></div><p class="mute">${L.length} cviků. Klepni na cvik pro video, nastavení a doporučené závaží. Šedé teď do tréninku nezařazujeme.</p>` + cat.map(c => `<h3 class="lib-cat">${c}</h3><div class="lib-grid">` + L.filter(e => PATN[e.pat] === c).map(e => `<button data-ex="${e.id}" style="${G.available(e, i) ? '' : 'opacity:.45'}"><img src="${poster(e.id)}" alt="" loading="lazy" width="280" height="210"><span>${esc(e.name.cs)}</span><small>${esc(libLoc === 'gym' ? G.STATIONS[e.st][1] : e.name.en)}</small></button>`).join('') + '</div>').join(''));
}
$('gToLib').addEventListener('click', () => { libLoc = null; library(); });
$('gpBody').addEventListener('click', e => { const s = e.target.closest('#glSeg button'); if (s) { libLoc = s.dataset.l; return library(); } const b = e.target.closest('[data-ex]'); if (b) detail(b.dataset.ex); });
function detail(id) {
  const e = ex(id), loc = e.loc.includes(gs.loc === 'home' ? 'h' : 'g') ? (libLoc && !$('gpage').classList.contains('hidden') && $('glSeg') && e.loc.includes(libLoc === 'home' ? 'h' : 'g') ? libLoc : gs.loc) : e.loc.includes('g') ? 'gym' : 'home';
  const i = { ...input(), loc }, st = loads[G.loadKey(id, loc)], sc = G.scale(e, loc, gs.homeDb), kg = sc.length ? st?.kg ?? G.startKg(e, i) : 0, l = lbl(id, kg);
  $('exdBody').innerHTML = `<div class="media" style="height:auto;aspect-ratio:4/3;max-width:none"><video src="videos/g/${id}.mp4" poster="${poster(id)}" muted loop playsinline ${matchMedia('(prefers-reduced-motion: reduce)').matches ? 'controls' : 'autoplay'} aria-label="Video cviku ${esc(e.name.cs)}"></video></div>
    <h2 style="font-size:30px">${esc(e.name.cs)}</h2><p class="mute" style="margin:2px 0 0">${esc(e.name.en)} · ${esc(e.muscles.join(', '))}</p><p style="margin:10px 0 0">${esc(e.why)}</p>
    ${sc.length ? `<div class="gset" style="max-width:none;margin-top:12px"><p class="lab">${st ? 'Příště nastav' : 'Doporučený začátek pro tebe'}</p><p style="font-size:24px;font-weight:700">${esc(l.main)}${st ? ` · ${st.reps}×` : ''}</p><p class="lab">${esc(l.detail)}</p>${st ? '' : '<p class="lab" style="margin-top:6px">Je to odhad, stroje se liší. Správná váha: poslední dvě až tři opakování jsou těžká, ale zvládneš je čistě.</p>'}</div>` : ''}
    ${e.setup ? `<h3>${loc === 'home' ? 'Příprava' : 'Nastavení · ' + esc(G.STATIONS[e.st][1])}</h3><p style="margin:0">${esc(e.setup)}</p>` : ''}
    <h3>Technika</h3><ul>${e.technique.map(t => `<li>${esc(t)}</li>`).join('')}</ul><h3>Častá chyba</h3><p style="margin:0">${esc(e.mistake)}</p>
    <p style="margin:14px 0 0"><a href="${A.ytSearch(e)}" target="_blank" rel="noopener" style="color:var(--activation);font-weight:600">Najít ukázku na YouTube</a></p><button class="go" id="gdClose" style="margin-top:16px">Zavřít</button>`;
  $('exd').classList.remove('hidden'); $('exdBody').scrollTop = 0; $('gdClose').addEventListener('click', () => { $('exd').classList.add('hidden'); $('exdBody').innerHTML = ''; });
}
$('gToProg').addEventListener('click', () => {
  if (!logs.length) return page('Pokrok', '<p class="mute">Zatím žádný trénink. Po prvním tu uvidíš váhy, série a historii.</p>');
  const wk = new Map(); for (const l of logs) { const m = addDays(l.date, -((utc(l.date).getUTCDay() + 6) % 7)); wk.set(m, (wk.get(m) || 0) + (l.sec || 0) / 60); }
  const ws = [...wk].sort().slice(-10), mx = Math.max(...ws.map(x => x[1]), 1), hist = {};
  for (const l of logs) for (const x of l.ex) (hist[G.loadKey(x.id, l.loc)] ||= []).push(Math.max(...x.sets.map(s => (G.hasKg(ex(x.id).load) ? s[0] : s[1]))));
  const row = ([k, h]) => { const id = k.replace('@home', ''), e = ex(id), kg = G.hasKg(e.load), u = kg ? ' kg' : e.load === 'time' ? ' s' : '×'; return `<div class="ts" data-ex="${id}" style="cursor:pointer"><span>${esc(e.name.cs)}${k.endsWith('@home') ? ' <span class="mute">doma</span>' : ''}</span>${h.length > 1 ? A.spark(h.slice(-20)) : '<span></span>'}<b>${kgN(h.at(-1))}${u}</b>${loads[k] && G.scale(e, k.endsWith('@home') ? 'home' : 'gym', gs.homeDb).length ? `<small class="mute">příště ${esc(loadTxt(id, loads[k].kg))} · ${loads[k].reps}×</small>` : ''}</div>`; };
  page('Pokrok', `<h3 class="lib-cat">Minuty po týdnech</h3>${ws.map(([m, v]) => `<div class="pr"><span>${fmtD(m).slice(3)}</span><div><i style="width:${(v / mx * 100).toFixed(1)}%"></i></div><b>${Math.round(v)}</b></div>`).join('')}<h3 class="lib-cat">Cviky</h3>${Object.entries(hist).sort((a, b) => b[1].length - a[1].length).map(row).join('')}<h3 class="lib-cat">Historie</h3>` + [...logs].reverse().slice(0, 40).map(l => `<div class="hs"><b>${fmtD(l.date)}</b> ${esc(l.name)} · ${l.loc === 'home' ? 'doma' : 'posilovna'} · ${Math.round(l.sec / 60)} min · ${l.done} z ${l.total} sérií${counts(l) ? '' : ' (částečný)'}${l.vol ? ` · ${l.vol.toLocaleString('cs')} kg` : ''} · RPE ${l.rpe}${l.pain?.length ? ' · bolest: ' + l.pain.map(p => LIM[p]?.toLowerCase() || 'jinde').join(', ') : ''}<br><span class="mute">${esc(l.ex.map(x => nm(x.id) + ' ' + x.sets.map(s => (G.hasKg(ex(x.id).load) ? kgN(s[0]) + '×' : '') + s[1]).join(', ')).join(' · '))}</span>${l.note ? `<br><span class="mute">${esc(l.note)}</span>` : ''}</div>`).join('') + '<div class="seg" style="margin-top:16px"><button id="gCsv">Kopírovat CSV</button></div><p class="mute" id="gCsvMsg" role="status"></p>');
  $('gCsv').addEventListener('click', async () => {
    const rows = [['datum', 'misto', 'trenink', 'cvik', 'serie', 'vaha_kg', 'opakovani_nebo_s', 'rpe', 'poznamka'], ...logs.flatMap(l => l.ex.flatMap(x => x.sets.map((s, k) => [l.date, l.loc === 'home' ? 'doma' : 'posilovna', l.name, nm(x.id), k + 1, G.hasKg(ex(x.id).load) ? kgN(s[0]) : '', s[1], l.rpe, l.note])))].map(r => r.map(A.csvCell).join(';')).join('\n');
    try { await navigator.clipboard.writeText(rows); $('gCsvMsg').textContent = 'Zkopírováno, vlož do Excelu.'; } catch { $('gCsvMsg').textContent = 'Kopírování prohlížeč nepovolil.'; }
  });
});

// ---------- nastavení ----------
const pressed = box => [...box.children].filter(b => b.getAttribute('aria-pressed') === 'true');
const chk = (id, k, t, on) => `<label class="chk"><input type="checkbox" data-k="${k}" ${on ? 'checked' : ''}> ${t}</label>`;
const DBO = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10];
const missSum = () => { const n = $('gsMiss').querySelectorAll('input:checked').length; $('gsMissSum').textContent = n ? `Chybí: ${n}` : 'Mají všechno'; };
function openSettings(first = false) {
  const s = first ? { ...DEF, ...gs } : gs;
  $('gsTitle').textContent = first ? 'Nastav si trénink' : 'Nastavení'; show('gsIntro', first); show('gsBack', !first); show('gsHave', first); show('gsMore', !first); $('gsSave').textContent = first ? 'Sestavit plán' : 'Uložit';
  $('gBkSlot').append($('bkBox')); $('gsErr').textContent = ''; $('bkMsg').textContent = '';
  for (const b of $('gsLoc').children) b.setAttribute('aria-pressed', String(b.dataset.v === s.loc));
  $('gsGoal').value = s.goal; $('gsFocus').value = s.focus; $('gsLevel').value = String(s.level); $('gsKg').value = s.bodyKg || ''; A.dayChips($('gsDays'), s.days); $('gsWalk').value = s.walk;
  $('gsMiss').innerHTML = Object.entries(G.ZONES).filter(([z]) => z !== 'home').map(([z, [n]]) => { const st = Object.entries(G.STATIONS).filter(([k, v]) => v[0] === z && !['mat', 'floor'].includes(k)); return st.length ? `<p class="mute" style="margin:10px 0 0">${n}</p>` + st.map(([k, v]) => chk('', k, v[1], s.missing.includes(k))).join('') : ''; }).join('') + chk('', 'wheel', 'Posilovací kolečko', s.missing.includes('wheel')); missSum();
  $('gsDb').innerHTML = DBO.map(k => `<button type="button" data-k="${k}" aria-pressed="${s.homeDb.includes(k)}">${kgN(k)}</button>`).join('');
  $('gsKit').innerHTML = Object.entries(KIT).map(([k, t]) => chk('', k, t, s.homeKit.includes(k))).join('');
  $('gsContra').innerHTML = [['knee', 'Citlivé koleno (bez dřepů a výpadů)'], ['lumbar', 'Citlivá bedra (bez předklonů s váhou)'], ['shoulder', 'Citlivé rameno (bez tlaků a upažování)'], ['pf', 'Oslabené pánevní dno nebo po porodu (bez skoků a velkého tlaku v břiše)']].map(([k, t]) => chk('', k, t, s.contra.includes(k))).join('');
  const a = A.audio(); $('gsSuper').checked = s.supersets; $('gsVoice').checked = a.voice; $('gsWho').value = s.voiceWho; $('gsBeep').checked = a.beep; $('gsMusic').checked = s.music;
  $('gset').classList.remove('hidden'); $('gset').scrollTop = 0;
}
const toggle = e => { const b = e.target.closest('button'); if (b) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); $('gsErr').textContent = ''; };
$('gsDays').addEventListener('click', toggle); $('gsDb').addEventListener('click', toggle); $('gsMiss').addEventListener('change', missSum);
$('gsLoc').addEventListener('click', e => { const b = e.target.closest('button'); if (b) for (const x of $('gsLoc').children) x.setAttribute('aria-pressed', String(x === b)); });
$('gToSet').addEventListener('click', () => openSettings());
$('gsBack').addEventListener('click', () => { $('gset').classList.add('hidden'); home(); });
$('gsHave').addEventListener('click', () => { show('gsMore', true); $('bkBox').scrollIntoView({ block: 'start' }); });
$('gForm').addEventListener('submit', e => {
  e.preventDefault(); const days = A.chipDays($('gsDays')), kg = +$('gsKg').value;
  const err = days.length < 2 || days.length > 5 ? 'Vyber 2 až 5 tréninkových dnů.' : $('gsKg').value && !(kg >= 35 && kg <= 180) ? 'Hmotnost zadej mezi 35 a 180 kg, nebo pole nech prázdné.' : '';
  if (err) { $('gsErr').textContent = err; return; }
  const on = id => [...$(id).querySelectorAll('input:checked')].map(i => i.dataset.k);
  if (days.length !== gs.days.length) pick = null;
  Object.assign(gs, { setup: true, loc: pressed($('gsLoc'))[0]?.dataset.v || 'gym', goal: $('gsGoal').value, focus: $('gsFocus').value, level: +$('gsLevel').value, bodyKg: kg || null, days, walk: $('gsWalk').value, missing: on('gsMiss'), homeDb: pressed($('gsDb')).map(b => +b.dataset.k), homeKit: on('gsKit'), contra: on('gsContra'), supersets: $('gsSuper').checked, voiceWho: $('gsWho').value, music: $('gsMusic').checked });
  A.saveAudio({ voice: $('gsVoice').checked, beep: $('gsBeep').checked }); dur = null; saveS(); $('gset').classList.add('hidden'); home(); scrollTo(0, 0);
});

// ---------- napojení na zbytek aplikace ----------
A.gymActive = () => P.active;
A.gymVoice = () => gs.voiceWho;
$('gsTry').addEventListener('click', () => {               // ukázka vybraného hlasu, volba se uloží až tlačítkem Uložit
  const who = gs.voiceWho, on = A.audio().voice; gs.voiceWho = $('gsWho').value; A.audio().voice = true; A.getCtx();
  say([gT('voicetest', 'Ahoj, tady je tvůj trenérský hlas. Nadechni se, uvolni ramena a jdeme na to.')]); gs.voiceWho = who; A.audio().voice = on;
});
A.gymHome = home;
A.gymStart = () => { if (!all.length) { A.gymPending = true; return; } home(); if (!gs.setup && !logs.length) openSettings(true); };
A.gymReload = () => { gs = { ...DEF, ...store.get('gym_settings', {}) }; logs = store.get('gym_logs', []); loads = store.get('gym_loads', {}); cache = null; dur = null; pick = null; if (all.length) home(); if (!$('gset').classList.contains('hidden')) openSettings(!gs.setup); };
A.gymBackedUp = () => { if (!store.get('gym_settings', null)) return; gs.backupN = logs.length; gs.backupSnooze = 0; store.set('gym_settings', gs); };
A.gymUrls = () => [...all.flatMap(e => [`videos/g/${e.id}.mp4`, poster(e.id)]), ...A.voicePacks(p => p.startsWith(gs.voiceWho === 'f' ? 'gf' : 'gm'))];
// Ze zálohy převezme jen známé položky ve správném tvaru.
A.gymParse = o => {
  const { isObj, num, oneOf, arr, isDate } = A, s = o.settings, set = { ...DEF }, keys = (v, ok) => arr(v).filter(k => Object.hasOwn(ok, k)), kg = v => num(v, 0, 300, 0), idOf = k => String(k).replace('@home', '');
  set.setup = !!s.setup; set.loc = oneOf(s.loc, ['gym', 'home'], 'gym'); set.goal = oneOf(s.goal, ['shape', 'strength', 'fit'], 'shape'); set.focus = oneOf(s.focus, ['balanced', 'glutes', 'back', 'arms', 'core'], 'balanced'); set.level = oneOf(s.level, [0, 1, 2], 0); set.walk = oneOf(s.walk, ['small', 'medium', 'large'], 'medium');
  const d = [...new Set(arr(s.days).filter(x => Number.isInteger(x) && x >= 0 && x <= 6))].sort(); if (d.length >= 2 && d.length <= 5) set.days = d;
  set.bodyKg = num(s.bodyKg, 35, 180, null); set.contra = keys(s.contra, LIM); set.missing = keys(s.missing, { ...G.STATIONS, wheel: 1 }); set.homeKit = keys(s.homeKit, KIT); set.homeDb = DBO.filter(k => arr(s.homeDb).includes(k));
  set.supersets = !!s.supersets; set.music = !!s.music; set.voiceWho = oneOf(s.voiceWho, ['m', 'f', 'device'], 'm'); set.durGym = oneOf(s.durGym, DURG.gym, 60); set.durHome = oneOf(s.durHome, DURG.home, 30); set.painUntil = Object.fromEntries(Object.keys(LIM).filter(k => isDate(s.painUntil?.[k])).map(k => [k, s.painUntil[k]]));
  const lg = arr(o.logs).filter(l => isObj(l) && isDate(l.date)).map(l => ({ date: l.date, savedAt: String(l.savedAt || ''), loc: oneOf(l.loc, ['gym', 'home'], 'gym'), key: oneOf(l.key, ['A', 'B', 'C', 'D', 'E'], 'A'), name: String(l.name || ''), week: num(l.week, 1, 6, 1), block: num(l.block, 1, 999, 1), rpe: num(l.rpe, 1, 10, 7), pain: arr(l.pain).filter(k => k === 'other' || Object.hasOwn(LIM, k)), note: String(l.note || ''), easy: !!l.easy, sec: num(l.sec, 0, 86400, 0), done: num(l.done, 0, 200, 0), total: num(l.total, 1, 200, 1), vol: num(l.vol, 0, 1e6, 0), skipped: arr(l.skipped).filter(k => byId.has(k)), ex: arr(l.ex).filter(x => byId.has(x?.id)).map(x => ({ id: x.id, sets: arr(x.sets).filter(Array.isArray).map(v => [kg(v[0]), num(v[1], 0, 600, 0)]) })).filter(x => x.sets.length) }));
  const ld = Object.fromEntries(Object.entries(isObj(o.loads) ? o.loads : {}).filter(([k, v]) => byId.has(idOf(k)) && isObj(v)).map(([k, v]) => [k, { kg: kg(v.kg), reps: Math.round(num(v.reps, 0, 60, 10)) }]));
  set.backupN = lg.length; return { settings: set, logs: lg, loads: ld };
};
fetch('gym.json').then(r => r.json()).then(d => { all = d.exercises; byId = new Map(all.map(e => [e.id, e])); if (A.gymPending) { A.gymPending = false; A.gymStart(); } }).catch(err => { $('gName2').textContent = 'Cviky se nepodařilo načíst'; console.error(err); });
}
