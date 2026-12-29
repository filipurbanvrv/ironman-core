{
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DURS = [15, 20, 25, 30, 45, 60];
const PART = { warmup: 'Zahřátí', activation: 'Aktivace', main: 'Hlavní blok', test: 'Testy', cooldown: 'Zklidnění' };
const PHASE = { base: 'Base', build: 'Build', peak: 'Peak', taper: 'Ladění', recovery: 'Regenerace' };
const PHASE_C = { base: '#3fb6ff', build: '#ff7a45', peak: '#ff5a3c', taper: '#ffc145', recovery: '#6fd39a' };
const EQUIP = { band: 'Odporová guma', db_light: 'Jednoručky (0,5–4 kg)', wrist_weight: 'Závaží 0,5 kg', ball: 'Švýcarský míč', trx: 'TRX', bar: 'Hrazda' };
const DOW = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];

// ---------- úložiště: sync.js (prohlížeč, v Claude i účet) ----------
const store = window.Store;
const localISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const utc = iso => new Date(iso + 'T00:00:00Z');
const fmtD = iso => { const d = utc(iso); return `${DOW[d.getUTCDay()]} ${d.getUTCDate()}. ${d.getUTCMonth() + 1}.`; };
const mmss = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const hash = s => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

const DEFAULTS = () => ({
  raceDate: '2027-06-13', level: 'advanced', sessionsPerWeek: 3,
  equipment: ['band', 'db_light', 'wrist_weight'], contraTags: [], dbMax: 4,
  voice: true, voiceWho: 'm', beep: true, explain: true, video: true, music: false, musicVol: 0.6, planStart: localISO(), progression: 0,
});
// Zvuk je společný pro oba programy. Dřív měl každý svoje nastavení: převezme se volba z toho, který se používá.
function audioFrom(s, g, prog) {
  if (s && ['m', 'f', 'device'].includes(s.voiceWho)) return {};
  const gym = g?.setup && (prog === 'gym' || !s?.setup);
  return { voiceWho: g?.setup && ['m', 'f', 'device'].includes(g.voiceWho) ? g.voiceWho : s?.voiceMode === 'device' ? 'device' : 'm', ...(gym ? { music: !!g.music } : {}) };
}
const loadSettings = () => { const s = store.get('settings', null); return { ...DEFAULTS(), ...s, ...audioFrom(s, store.get('gym_settings', null), store.get('program', null)) }; };
let settings = loadSettings();
const firstRun = () => (s => !s || s.setup === false)(store.get('settings', null));   // nastavení (a začátek plánu) uloží až úvodní obrazovka
const saveSettings = () => store.set('settings', { ...settings, setup: settings.setup || false });
let logs = store.get('logs', []);           // {date, durationMin, rpe, pain, note, sec, db}
let loads = store.get('loads', {});         // naučené váhy činek: {id cviku: {kg, reps, easy}}
let lib = [], byId = new Map(), plan = [], dur = null;

const profile = () => ({ raceDate: settings.raceDate, level: settings.level, equipment: settings.equipment, sessionsPerWeek: +settings.sessionsPerWeek, contraTags: settings.contraTags });
const DAYN = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];           // 0 = pondělí
const daysOf = s => (Array.isArray(s.days) && s.days.length >= 2 ? s.days : Engine.DEFAULT_DAYS[s.sessionsPerWeek] || Engine.DEFAULT_DAYS[3]);
const planFor = days => Engine.buildPlan({ ...profile(), trainingDays: days }, utc(settings.planStart));
// Po změně tréninkových dnů zůstane minulost podle původních dnů, nové platí až ode dne změny.
function planWithHistory() {
  const now = planFor(daysOf(settings));
  for (const h of [...(settings.daysLog || [])].reverse()) planFor(h.days).forEach((w, i) => {
    const all = [...w.sessions, ...now[i].sessions], cut = [...w.sessions.filter(s => s.date < h.until), ...now[i].sessions.filter(s => s.date >= h.until)];
    const tests = cut.filter(s => s.type === 'test');
    tests.slice(1).forEach(s => { s.type = 'training'; });     // v týdnu nejvýš jeden test
    if (!tests.length && cut.length && all.some(s => s.type === 'test')) cut.at(-1).type = 'test';
    now[i].sessions = cut;
  });
  return now;
}
const dayChips = (box, days) => { box.innerHTML = DAYN.map((n, i) => `<button type="button" data-i="${i}" aria-pressed="${days.includes(i)}">${n}</button>`).join(''); };
const chipDays = box => [...box.children].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => +b.dataset.i);
const DAY_ERR = 'Vyber 2 až 4 tréninkové dny.', dayOk = d => d.length >= 2 && d.length <= 4;
for (const id of ['days', 'su_days']) $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); $('su_dayErr').textContent = $('setErr').textContent = ''; } });
const rebuildPlan = () => {
  plan = planWithHistory();
  for (const m of settings.moves || []) {                    // přesunuté a vynechané tréninky
    const i = plan.findIndex(w => w.sessions.some(s => s.date === m.date)); if (i < 0) continue;
    if (m.act === 'move') plan[i] = Engine.rescheduleSession(plan[i], m.date);
    else plan[i].sessions.find(s => s.date === m.date).status = 'skipped';
  }
  plan.forEach(w => w.sessions.sort((a, b) => a.date < b.date ? -1 : 1));
};
const today = () => localISO();
// Trénink se počítá do plánu, když je hotová aspoň polovina cviků (starší záznamy tenhle údaj nemají).
const counts = l => !l.total || l.done / l.total >= .5;
const doneDates = () => new Set(logs.filter(counts).map(l => l.date));

// ---------- bolest: dočasné vynechání rizikových cviků ----------
const PAIN = { shoulder: ['Rameno', ['shoulder_overhead', 'shoulder_load']], lumbar: ['Bedra', ['lumbar_flexion', 'lumbar_load', 'impact']], elbow: ['Loket', ['elbow_load']] };
const PAIN_ACC = { shoulder: 'rameno', lumbar: 'bedra', elbow: 'loket' }, PAIN_DAYS = 7;
const painNow = () => Object.keys(PAIN).filter(k => (settings.painUntil?.[k] || '') >= today());
const contraNow = () => [...new Set([...settings.contraTags, ...painNow().flatMap(k => PAIN[k][1])])];

function currentWeek() {
  const t = today();
  return plan.find(w => { const end = new Date(utc(w.start).getTime() + 6 * 864e5).toISOString().slice(0, 10); return t >= w.start && t <= end; }) || plan[0];
}
function nextSession() {
  const t = today(), done = doneDates();   // částečný trénink nabídne dnešek znovu
  for (const w of plan) for (const s of w.sessions) if (s.date >= t && s.status !== 'skipped' && !(s.date === t && done.has(t))) return { s, w };
  return null;
}

// Zmeškaný test se přenese na nejbližší další trénink (do 3 týdnů)
function isTest(s) {
  if (s.type === 'test') return true;
  const late = plan.flatMap(w => w.sessions).filter(x => x.type === 'test' && x.status !== 'skipped' && x.date < s.date && (utc(s.date) - utc(x.date)) / 864e5 <= 21).at(-1);
  return !!late && !logs.some(l => l.tests && l.date >= late.date);
}

// ---------- domů ----------
function renderHome() {
  const days = Math.ceil((utc(settings.raceDate) - utc(today())) / 864e5);
  $('daysLeft').textContent = Math.max(0, days);
  $('raceLabel').textContent = settings.noRace ? 'Do cíle plánu zbývá' : 'Do závodu Ironman zbývá';
  const w = currentWeek();
  if (w) {
    $('phaseTag').textContent = PHASE[w.phase] + (w.deload ? ' · odlehčení' : '');
    $('phaseTag').style.background = PHASE_C[w.phase];
    $('phaseTag').style.color = '#07222f';
    $('weekInfo').textContent = `týden ${w.index} z ${plan.length}`;
  }
  const n = nextSession();
  if (n) {
    const isToday = n.s.date === today();
    if (isToday) {
      $('nextTitle').textContent = 'Dnes' + (isTest(n.s) ? ' · test + trénink' : ' · trénink');
      $('nextSub').textContent = `${PHASE[n.s.phase]}${n.s.deload ? ', odlehčovací týden' : ''} · doporučeno ${n.s.durationMin} min. Délku si můžeš změnit.`;
    } else {
      $('nextTitle').textContent = 'Dnes volný trénink';
      $('nextSub').textContent = `Další plánovaný: ${fmtD(n.s.date)}${isTest(n.s) ? ' (s testem)' : ''}, ${n.s.durationMin} min. Klidně si zacvič i dnes.`;
    }
    if (dur == null) dur = n.s.durationMin;
  } else {
    $('nextTitle').textContent = 'Volný trénink';
    $('nextSub').textContent = 'Plán je u konce, můžeš cvičit volně.';
    if (dur == null) dur = 20;
  }
  $('moveRow').classList.toggle('hidden', !n); $('moveRow').dataset.date = n?.s.date || '';
  $('durChips').innerHTML = DURS.map(d => `<button aria-pressed="${d === dur}" data-d="${d}">${d}′</button>`).join('');
  $('easyLegs').checked = easyToday();
  const wo = makeWorkout();
  const mainEx = [...new Set(wo.steps.filter(s => (s.part === 'main' || s.part === 'test') && s.exerciseId).map(s => byId.get(s.exerciseId).name.cs))];
  const eqTxt = settings.equipment.length ? settings.equipment.map(k => EQUIP[k]).join(', ') : 'jen podložka';
  $('previewLine').textContent = wo.format + ': ' + mainEx.slice(0, 4).join(', ') + (mainEx.length > 4 ? '…' : '') + ` · Sestaveno pro vybavení: ${eqTxt}.`;

  renderNotes();

  // týdenní pruh
  const done = doneDates(), t = today();
  const wk = currentWeek();
  const mon = wk ? utc(wk.start) : utc(t);
  const sDates = new Set((wk?.sessions || []).filter(s => s.status !== 'skipped').map(s => s.date));
  $('weekStrip').innerHTML = Array.from({ length: 7 }, (_, i) => {
    const iso = new Date(mon.getTime() + i * 864e5).toISOString().slice(0, 10);
    const cls = [sDates.has(iso) ? 's' : '', done.has(iso) ? 'done' : '', iso === t ? 'today' : ''].join(' ');
    return `<div class="${cls}">${DOW[utc(iso).getUTCDay()]}<br><b>${utc(iso).getUTCDate()}</b>${done.has(iso) ? '<br>✓' : ''}</div>`;
  }).join('');

  // statistiky
  const total = logs.reduce((a, l) => a + (l.sec || l.durationMin * 60), 0);
  let streak = 0; // počet po sobě jdoucích plánovaných tréninků, které jsou hotové
  const past = plan.flatMap(w => w.sessions).filter(s => s.date <= t && s.status !== 'skipped').reverse();
  for (const s of past) { if (done.has(s.date)) streak++; else if (s.date < t) break; }
  $('stats').innerHTML = `<div><b>${logs.length}</b><span class="mute">tréninků</span></div><div><b>${Math.round(total / 60)}</b><span class="mute">minut</span></div><div><b>${streak}</b><span class="mute">v řadě</span></div>`;
}

// Upozornění na úvodní stránce: šetřená partie a dlouho nezálohovaná data
const BACKUP_EVERY = 10;
function renderNotes() {
  const pains = painNow(), n = logs.length - (settings.backupN || 0), out = [], act = savedCore();
  if (act) out.push(`<div class="note"><p><b>Rozdělaný trénink</b> z ${mmss(act.wo.totalSec)} min. Skončilo to v části ${PART[act.wo.steps[act.i].part]}.</p><button data-w="resume">Pokračovat</button><button data-w="forget">Zahodit</button></div>`);
  for (const k of pains) {
    const again = logs.filter(l => l.painAt?.includes(k) && (utc(today()) - utc(l.date)) / 864e5 <= 28).length > 1;
    out.push(`<div class="note"><p><b>Šetříme ${PAIN_ACC[k]}</b> do ${fmtD(settings.painUntil[k])} Rizikové cviky jsou vynechané a testy počkají.${again ? ' Bolest se vrací, nech si ji zkontrolovat u lékaře nebo fyzioterapeuta.' : ''}</p><button data-pain="${k}">Už to nebolí</button></div>`);
  }
  if (!store.cloud && n >= BACKUP_EVERY && logs.length >= (settings.backupSnooze || 0)) out.push(`<div class="note"><p><b>Čas na zálohu.</b> Nezálohovaných tréninků: ${n}. Data jsou jen v tomto prohlížeči.</p><button data-bk="do">${canSave() ? 'Stáhnout zálohu' : 'Kopírovat zálohu'}</button><button data-bk="later">Později</button></div>`);
  $('notes').innerHTML = out.join('');
}
$('notes').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.w === 'resume') return resumeWorkout();
  if (b.dataset.w) { store.set('core_active', null); return renderNotes(); }
  if (b.dataset.pain) delete settings.painUntil[b.dataset.pain];
  else if (b.dataset.bk === 'later') settings.backupSnooze = logs.length + 5;
  else {
    return backupNote(b.closest('.note'));
  }
  store.set('settings', settings); workoutCache = null; renderHome();
});

// „Den po náročném kole/běhu“ platí jen pro dnešek
const easyToday = () => settings.easyDate === today();
$('easyLegs').addEventListener('change', e => { settings.easyDate = e.target.checked ? today() : null; store.set('settings', settings); renderHome(); });
let workoutCache = null;
function makeWorkout() {
  const n = nextSession();
  const w = n?.w || currentWeek();
  const s = n?.s;
  const key = [dur, s?.date, easyToday(), settings.progression, JSON.stringify(settings.equipment), JSON.stringify(contraNow()), settings.level, logs.length, settings.dbMax, JSON.stringify(loads)].join('|');
  if (workoutCache?.key === key) return workoutCache.wo;
  const input = {
    durationMin: dur, phase: s?.phase || w?.phase || 'base', deload: !!s?.deload, level: settings.level,
    equipment: settings.equipment, contraTags: contraNow(), progression: settings.progression,
    weekLoad: w?.weekLoad || 1, seed: hash((s?.date || today()) + dur + logs.length),
    recentIds: logs.slice(-4).reverse().map(l => l.mainIds || []), loads, maxKg: settings.dbMax, test: !!s && s.date === today() && isTest(s) && !easyToday() && !painNow().length, afterHardLegs: easyToday(),
  };
  const wo = Engine.generateWorkout(lib, input);
  workoutCache = { key, wo, input };
  return wo;
}

// ---------- zvuk a hlas ----------
let actx = null;
// iPhone: v tichém režimu (přepínač na boku) systém ztlumí zvuk webu. Relace „playback“ a přehrávaný tichý soubor ho povolí;
// bez nich by nebyl slyšet hlas, pípání ani hudba. Volitelně („iosLoud“ vypnuto) zvuk hraje přes hudbu z jiných aplikací, ale tichý režim ho ztlumí.
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let quiet = null, quietOff = 0;
function iosSession() {
  if (!IOS) return;
  if (training()) clearTimeout(quietOff); else audioRelease(); const loud = settings.iosLoud !== false;
  try { const t = loud ? 'playback' : 'ambient'; if (navigator.audioSession && navigator.audioSession.type !== t) navigator.audioSession.type = t; } catch {}
  if (!loud) { quiet?.pause(); return; }
  if (!quiet) { quiet = new Audio('silence.mp3'); quiet.loop = true; quiet.setAttribute('playsinline', ''); }
  if (quiet.paused) quiet.play().catch(() => {});             // mimo klepnutí smí selhat, zkusí se při dalším
}
// po tréninku vrať zvuk jiným aplikacím (až dozní poslední věta)
function audioRelease() { if (!IOS) return; clearTimeout(quietOff); quietOff = setTimeout(() => { if (training()) return; quiet?.pause(); try { navigator.audioSession.type = 'auto'; } catch {} }, 8000); }
const getCtx = () => { iosSession(); try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); if (actx.state !== 'running') actx.resume?.()?.catch?.(() => {}); } catch {} return actx; };
// Zvuk smí na iPhonu začít (i po hovoru nebo návratu do aplikace) jen při klepnutí, proto ho každé klepnutí během tréninku zkontroluje.
const training = () => P.active || !!window.App?.gymActive?.();
let ctxT = -1;
function wakeAudio() {
  if (!training()) return; const c = getCtx(); if (!IOS || !c || c.state !== 'running') return;
  if (c.currentTime === ctxT) c.suspend().then(() => c.resume()).catch(() => {});   // „běží“, ale hodiny stojí: známá chyba po přerušení
  const t = c.currentTime; setTimeout(() => { ctxT = c.currentTime === t ? t : -1; }, 400);
}
for (const ev of ['touchend', 'click']) document.addEventListener(ev, wakeAudio, { capture: true, passive: true });
function beep(f = 880, ms = 120) {
  if (!settings.beep) return;
  try {
    getCtx();
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = f; o.connect(g); g.connect(actx.destination);
    g.gain.setValueAtTime(0.25, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + ms / 1000);
    o.start(); o.stop(actx.currentTime + ms / 1000);
  } catch {}
}
let csVoice = null;
function pickVoice() {
  try { const vs = speechSynthesis.getVoices(); csVoice = vs.find(v => /^cs/i.test(v.lang) && /google/i.test(v.name)) || vs.find(v => /^cs/i.test(v.lang)) || null; } catch {}
}
try { speechSynthesis.onvoiceschanged = pickVoice; pickVoice(); } catch {}
// Hlas má dva režimy:
//  • nahrávky (voice/*.mp3, česky, offline) – fungují všude, i v aplikaci Claude a ve vestavěných prohlížečích,
//  • hlas zařízení (Web Speech) – použije se automaticky jen tam, kde má zařízení český hlas.
// say() dostává seznam dvojic [klíč nahrávky, text]; prostý text funguje jen s hlasem zařízení.
const SP = { token: 0, busyUntil: 0, timer: 0, src: null };
const VOICE = { buf: new Map(), loading: new Map() };
const T0 = (key, text) => [key, text];
// Oba programy mluví stejným hlasem: složky g? (společné hlášky) a c? (Core a paže), druhé písmeno = m/f.
const COMMON = /^(reps_|hotovo$|pauza$|dalsi_cvik$|voicetest$)/;
const vkey = k => (COMMON.test(k) ? 'g' : 'c') + (settings.voiceWho === 'f' ? 'f' : 'm') + '/' + k;
const T = (key, text) => [vkey(key), text];
const sideTok = side => side ? [T('side_' + side, side === 'L' ? 'Levá strana.' : 'Pravá strana.')] : [];
const nameTok = ex => T('n_' + ex.id, ex.name.cs + '.');
const infoTok = ex => T('i_' + ex.id, `${ex.swimTransfer} Technika: ${ex.technique.join('. ')}.`);
const kgTok = st => (st.kg === undefined ? [] : [T(st.kg > 0 ? `db${byId.get(st.exerciseId).dumbbell.hands}_${st.kg * 10}` : 'db_0', st.load[0].toUpperCase() + st.load.slice(1) + '.')]);
const TEST_KEYS = ['plank', 'pushup', 'side_plank:L', 'side_plank:P', 'hollow_hold'];
function useClips() {
  return settings.voiceWho !== 'device' || !('speechSynthesis' in window);
}
// Krátké nahrávky jsou v balíčcích (voice/p_*.mp3), rejstřík ve voice-pack.json říká, kde která leží.
const getAB = url => fetch(url).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); });
const PACK = { ab: new Map(), idx: null };
const packIdx = () => (PACK.idx ||= fetch('voice-pack.json').then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { PACK.idx = null; throw e; }));
const packUrl = (p, v) => `voice/p_${p}.mp3?v=${v}`;
let packVer = {}; const voicePacks = f => Object.keys(packVer).filter(f).map(p => packUrl(p, packVer[p]));
packIdx().then(x => { packVer = x.packs; }).catch(() => {});
async function clipData(key) {
  const x = await packIdx(), [p, a, n] = x.clips[key];
  if (!PACK.ab.has(p)) PACK.ab.set(p, getAB(packUrl(p, x.packs[p])).catch(e => { PACK.ab.delete(p); throw e; }));
  return (await PACK.ab.get(p)).slice(a, a + n);
}
function loadClip(key) {
  if (VOICE.buf.has(key)) return Promise.resolve(VOICE.buf.get(key));
  if (VOICE.loading.has(key)) return VOICE.loading.get(key);
  const pr = clipData(key)
    .then(ab => new Promise((res, rej) => getCtx().decodeAudioData(ab, res, rej)))
    .then(b => { VOICE.buf.set(key, b); return b; }).catch(() => { VOICE.loading.delete(key); return null; });
  VOICE.loading.set(key, pr); return pr;
}
function preloadClips(keys) { keys.forEach(k => loadClip(k)); }
function stopSpeech() {
  try { speechSynthesis.cancel(); } catch {}
  try { SP.src?.stop(); } catch {}
  SP.src = null;
}
function say(items, keep = false) {
  if (!settings.voice || !items) return;
  if (typeof items === 'string') items = [[null, items]];
  if (keep && Date.now() < SP.busyUntil) return;             // krátké hlášky nepřeruší čtení pokynů
  const tok = ++SP.token;
  const text = items.map(i => i[1]).join(' ');
  stopSpeech(); clearTimeout(SP.timer);
  if (useClips()) {
    const keys = items.map(i => i[0]).filter(Boolean);
    SP.busyUntil = Date.now() + keys.length * 2500;          // předběžně, upřesní se po načtení
    showSub(items[0][1]);
    Promise.all(keys.map(loadClip)).then(bufs => {
      if (tok !== SP.token) return;
      const ctx = getCtx(); let t = ctx.currentTime + .05, i = 0;
      const list = bufs.map((b, k) => [b, items.filter(x => x[0])[k][1]]).filter(x => x[0]);
      const total = list.reduce((a, [b]) => a + b.duration + .12, 0);
      SP.busyUntil = Date.now() + total * 1000 + 200;
      const playNext = () => {
        if (tok !== SP.token || i >= list.length) { if (tok === SP.token) showSub(''); return; }
        const [b, txt] = list[i++];
        const src = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = 1.15;
        src.buffer = b; src.connect(g); g.connect(ctx.destination);
        src.onended = () => setTimeout(playNext, 120);
        SP.src = src; showSub(txt); src.start();
      };
      playNext();
    });
    return;
  }
  // hlas zařízení: po větách (Chrome na Androidu dlouhé promluvy uřízne)
  const parts = text.replace(/\s+/g, ' ').split(/(?<=[.!?:])\s+/).map(t => t.trim()).filter(Boolean);
  const est = parts.reduce((a, t) => a + 400 + t.length * 75, 0);
  SP.busyUntil = Date.now() + est;
  showSub(parts[0]);
  setTimeout(() => { if (tok === SP.token) showSub(''); }, est + 1500);
  SP.timer = setTimeout(() => {
    if (tok !== SP.token) return;
    try {
      speechSynthesis.resume();
      parts.forEach((t, i) => {
        const u = new SpeechSynthesisUtterance(t);
        u.lang = 'cs-CZ'; if (csVoice) u.voice = csVoice; u.rate = 1.05;
        u.onstart = () => { if (tok === SP.token) showSub(t); };
        u.onend = u.onerror = () => { if (tok === SP.token && i === parts.length - 1) { SP.busyUntil = 0; showSub(''); } };
        speechSynthesis.speak(u);
      });
    } catch {}
  }, 120);
}
// titulky: co se právě čte (i jako záloha, když hlas na zařízení nefunguje)
function showSub(t) { for (const id of ['subtitle', 'gSub']) { const el = $(id); el.textContent = t || ''; el.classList.toggle('hidden', !t); } }
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
let wakeLock = null;
async function lockScreen() { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if ((P.active || window.App.gymActive?.()) && document.visibilityState === 'visible') lockScreen(); });

// ---------- média cviku: 3D video (videos/<id>.mp4) a schéma svalů (SVG) ----------
// Která strana je ve videu; pro druhou stranu se obraz zrcadlí.
const VIDEO_SIDE = { tspine_rot_kneel: 'P', worlds_greatest: 'P', band_er: 'P', band_ir: 'P', sidelying_er: 'P', pallof_press: 'L', side_plank: 'L', side_plank_rotation: 'L', band_woodchop: 'L', single_leg_bridge: 'L', band_freestyle_pull: 'P', triceps_kickback: 'P', lat_stretch: 'P', doorway_pec: 'P', cross_body: 'P', triceps_stretch: 'P', thread_needle: 'P', hip_flexor_stretch: 'P', figure4: 'P' };
const poster = id => 'videos/' + id + '.jpg';
function setMirror(box, id, side) { const v = box.querySelector('video'); if (v) v.style.transform = side && VIDEO_SIDE[id] && side !== VIDEO_SIDE[id] ? 'scaleX(-1)' : ''; }
function showMedia(box, id, side) {
  const ex = byId.get(id), view = settings.view || 'video';
  let stop = () => {};
  const schema = () => { box.innerHTML = '<svg class="fig" aria-label="Schéma cviku"></svg>'; stop = Figures.animate(box.firstChild, id, ex.category); };
  if (view === 'schema') schema();
  else {
    const v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = !matchMedia('(prefers-reduced-motion: reduce)').matches; v.preload = 'auto'; v.poster = poster(id);
    if (!v.autoplay) v.controls = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-label', 'Video cviku ' + ex.name.cs);
    v.addEventListener('error', () => { if (v.isConnected) schema(); }, { once: true });
    v.src = 'videos/' + id + '.mp4';
    box.innerHTML = ''; box.appendChild(v); setMirror(box, id, side);
    if (v.autoplay) v.play().catch(() => {});
    stop = () => { v.pause(); };
  }
  return () => stop();
}
const viewLabel = () => (settings.view || 'video') === 'video' ? 'Ukázat schéma svalů' : 'Ukázat 3D video';
function toggleView() { settings.view = (settings.view || 'video') === 'video' ? 'schema' : 'video'; saveSettings(); if ($('viewSel')) $('viewSel').value = settings.view; }
$('viewBtn').addEventListener('click', () => { toggleView(); P.figId = null; if (P.active) render(true); });
const ytLink = ex => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(ex.name.en + ' exercise proper form');

// ---------- hudba ----------
const isSpeaking = () => Date.now() < SP.busyUntil;
function musicOn() { if (!settings.music || !P.active || P.paused) return; Music.setVolume(settings.musicVol ?? .6); Music.start(getCtx(), isSpeaking); }
function updateMusicBtn() { const b = $('musicBtn'); b.setAttribute('aria-pressed', String(!!settings.music)); b.textContent = settings.music ? '♪ zap.' : '♪ vyp.'; b.style.opacity = settings.music ? 1 : .55; }
$('musicBtn').addEventListener('click', () => {
  settings.music = !settings.music; saveSettings(); updateMusicBtn(); fillSound();
  if (settings.music) musicOn(); else Music.stop();
});


// ---------- Hlas a zvuk: jeden společný blok; přesouvá se mezi nastavením a nabídkou během tréninku ----------
const IOS_WEB = IOS && /github\.io$/.test(location.hostname) && !navigator.standalone;
function fillSound() {
  $('sVoice').checked = settings.voice; $('sWho').value = settings.voiceWho; $('sExplain').checked = settings.explain !== false; $('sBeep').checked = settings.beep;
  $('sMusic').checked = !!settings.music; $('sVol').value = String(Math.round((settings.musicVol ?? .6) * 100)); $('sLoud').checked = settings.iosLoud !== false; $('sLoudBox').classList.toggle('hidden', !IOS);
  $('sWho').disabled = $('sExplain').disabled = !settings.voice; $('sVol').disabled = !settings.music;
}
const mountSound = slot => { if ($('soundBox').parentNode !== slot) slot.append($('soundBox')); $('sInfo').textContent = ''; fillSound(); };
const hush = () => { SP.token++; SP.busyUntil = 0; stopSpeech(); showSub(''); };
$('soundBox').addEventListener('change', e => {
  Object.assign(settings, { voice: $('sVoice').checked, voiceWho: $('sWho').value, explain: $('sExplain').checked, beep: $('sBeep').checked, music: $('sMusic').checked, musicVol: +$('sVol').value / 100, iosLoud: $('sLoud').checked });
  saveSettings(); fillSound(); $('sInfo').textContent = '';
  if (['sVoice', 'sWho', 'sExplain'].includes(e.target.id)) hush();
  if (training()) { getCtx(); Music.setVolume(settings.musicVol); if (!settings.music) Music.stop(); updateMusicBtn(); musicOn(); window.App.gymMusic?.(); }
});
$('sTry').addEventListener('click', () => {
  const was = settings.voice; settings.voice = true; pickVoice(); getCtx();
  say([T('voicetest', 'Ahoj, tady je tvůj trenérský hlas. Nadechni se, uvolni ramena a jdeme na to.')]); settings.voice = was;
  $('sInfo').textContent = useClips() ? '' : csVoice ? `Hlas telefonu: ${csVoice.name}.` : 'Český hlas jsme v telefonu nenašli. Vyber raději mužský nebo ženský hlas.';
});
for (const id of ['subtitle', 'gSub']) $(id).addEventListener('click', hush);   // klepnutí na titulek ztlumí právě čtený popis

// ---------- YouTube ukázky (odkazy uložené v tomto prohlížeči) ----------
let ytMap = store.get('yt', {}), ytDefault = {};          // vlastní odkazy mají přednost před seznamem z youtube.json
const ytFor = id => ytMap[id] || ytDefault[id];
const CAN_EMBED = /github\.io$|^localhost$|^127\./.test(location.hostname);
function parseYt(url) {
  const m = String(url || '').trim().match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  if (!m) return null;
  const t = String(url).match(/[?&](?:t|start)=(\d+)(?:s)?/);
  return { id: m[1], start: t ? +t[1] : 0, url: String(url).trim() };
}
const ytEmbed = (v, autoplay) => `https://www.youtube-nocookie.com/embed/${v.id}?rel=0&modestbranding=1&playsinline=1&start=${v.start}${autoplay ? '&autoplay=1&mute=1' : ''}`;
const ytWatch = v => `https://www.youtube.com/watch?v=${v.id}${v.start ? '&t=' + v.start + 's' : ''}`;
function ytBlock(v, autoplay) {
  return CAN_EMBED
    ? `<div style="position:relative;width:100%;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#000"><iframe src="${esc(ytEmbed(v, autoplay))}" title="Ukázka cviku z YouTube" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>`
    : `<p><a href="${esc(ytWatch(v))}" target="_blank" rel="noopener" style="color:var(--activation);font-weight:600">▶ Přehrát ukázku na YouTube</a><br><span class="mute" style="font-size:14px">Přímo v aplikaci se video přehraje ve verzi na GitHub Pages.</span></p>`;
}
function openYt(id) {
  const v = ytFor(id); if (!v) return;
  $('ytBody').innerHTML = `<h3 style="font-size:22px;margin:0 0 10px">${esc(byId.get(id).name.cs)}</h3>${ytBlock(v, true)}<button class="go" id="ytClose" style="margin-top:12px">Zavřít</button>`;
  $('ytSheet').classList.remove('hidden');
  $('ytClose').addEventListener('click', () => { $('ytBody').innerHTML = ''; $('ytSheet').classList.add('hidden'); });
}
$('ytChip').addEventListener('click', () => { if (P.figId) openYt(P.figId); });

// ---------- přehrávač ----------
const P = { active: false, wo: null, i: 0, endsAt: 0, left: 0, paused: false, timer: null, spoken: {}, halfSaid: false, startedAt: 0, elapsedWork: 0 };

// Rozdělaný trénink se průběžně ukládá, aby šel po zavření nebo aktualizaci aplikace dokončit.
const ACTIVE_MAX = 4 * 36e5;
const persistCore = () => { if (P.active && P.i >= 0) store.set('core_active', { at: Date.now(), wo: P.wo, input: P.input, i: P.i, done: [...P.doneSteps], did: [...P.did], rates: P.rates, tests: P.tests, seen: [...P.seen], half: P.halfSaid, sec: Math.round((Date.now() - P.startedAt) / 1000) }); };
const savedCore = () => { const a = store.get('core_active', null); return a && Date.now() - a.at < ACTIVE_MAX && a.wo?.steps?.[a.i] && a.wo.steps.every(s => !s.exerciseId || byId.has(s.exerciseId)) ? a : null; };
function resumeWorkout() {
  const a = savedCore(); if (!a) return renderHome(); getCtx();
  Object.assign(P, { wo: a.wo, input: a.input, i: a.i, doneSteps: new Set(a.done), did: new Set(a.did), rates: a.rates || {}, tests: a.tests || {}, seen: new Set(a.seen), swapSeen: new Set(), swapped: false, active: true, paused: false, halfSaid: !!a.half, startedAt: Date.now() - (a.sec || 0) * 1000 });
  openPlayer(); go(a.i); clearInterval(P.timer); P.timer = setInterval(tick, 200);
}
function openPlayer() {
  $('player').classList.remove('hidden'); $('player').scrollTop = 0; mountSound($('pMoreSet'));
  const parts = ['warmup', 'activation', 'main', 'test', 'cooldown'].filter(p => P.wo.parts[p] > 0);
  $('pbar').innerHTML = parts.map(p => `<span style="flex:${P.wo.parts[p]};color:var(--${p})" data-p="${p}"><i></i></span>`).join('');
  lockScreen(); updateMusicBtn(); musicOn();
}
const toMenu = (box, menu) => { if (box.scrollTop > 40) box.scrollTo({ top: 0, behavior: 'instant' }); else box.scrollTo({ top: menu.offsetTop - 8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); };
$('pMoreBtn').addEventListener('click', () => toMenu($('player'), $('pMore')));
$('pSwap').addEventListener('click', () => { $('player').scrollTo({ top: 0, behavior: 'instant' }); swapNow(); });
function startWorkout() {
  P.wo = structuredClone(makeWorkout()); P.input = workoutCache.input; P.i = -1; P.doneSteps = new Set(); P.swapSeen = new Set(); P.swapped = false; P.active = true; P.paused = false; P.halfSaid = false; P.intro = null; P.startedAt = Date.now(); P.seen = new Set(); P.tests = {}; P.did = new Set(); P.rates = {};
  openPlayer(); beep(660, 80); Music.setPart('warmup');
  say([T('zaciname', 'Začínáme.')]);
  // přednačti nahrávky pro tento trénink
  if (useClips()) { const ids = [...new Set(P.wo.steps.filter(x => x.exerciseId).map(x => x.exerciseId))]; preloadClips([...['zaciname', 'pauza', 'dalsi_cvik', 'dalsi', 'druha_strana', 'deset', 'polovina', 'hotovo', 'side_L', 'side_P'].map(vkey), ...P.wo.steps.flatMap(kgTok).map(t => t[0]), ...ids.flatMap(id => ['n_' + id, 'i_' + id].map(vkey))]); }
  setTimeout(() => go(0), 1200);
  clearInterval(P.timer); P.timer = setInterval(tick, 200);
}

function go(i) {
  if (i >= P.wo.steps.length) return finish();
  P.i = Math.max(0, i); P.spoken = {};
  const st = P.wo.steps[P.i];
  try { Music.setPart(st.part); } catch {}
  P.left = st.seconds; P.endsAt = Date.now() + st.seconds * 1000;
  render(true);
  const ex = st.exerciseId ? byId.get(st.exerciseId) : null;
  const nxt = upcomingWork(P.i + 1);
  if (st.kind === 'work') {
    buzz(200); beep(1046, 180);
    let head;
    if (st.mode === 'max') { const k = TEST_KEYS.indexOf(ex.id + (st.side ? ':' + st.side : '')); head = [T('test_' + Math.max(0, k), st.label.replace('TEST: ', 'Test. ') + '.')]; }
    else head = [nameTok(ex), ...sideTok(st.side), ...(st.mode === 'reps' ? [T('reps_' + Math.min(40, st.reps), `${st.reps} opakování.`)] : [])];
    // u prvního výskytu cviku v tréninku přečti i popis a pokyny techniky
    if (P.swapped) { head.push(...kgTok(st)); P.swapped = false; }       // po výměně zazní i váha
    // popis z pauzy se nechá dočíst, strana a počet opakování zazní až po něm
    const wait = P.intro === ex.id && st.mode !== 'max' && settings.voice ? SP.busyUntil - Date.now() : 0; P.intro = null;
    if (wait > 0) { const at = P.i, tail = head.slice(1); if (tail.length) setTimeout(() => { if (P.active && !P.paused && P.i === at) say(tail, true); }, wait + 50); }
    else if (settings.explain && !P.seen.has(ex.id) && st.mode !== 'max') say([...head, infoTok(ex)]);
    else say(head);
    P.seen.add(ex.id);
  } else if (nxt && settings.explain && !P.seen.has(nxt.exerciseId) && st.seconds >= 12 && nxt.mode !== 'max') {
    const nex = byId.get(nxt.exerciseId);
    say([...(st.kind === 'rest' ? [T('pauza', 'Pauza.')] : []), T('dalsi_cvik', 'Další cvik:'), nameTok(nex), ...kgTok(nxt), infoTok(nex)]);
    P.seen.add(nex.id); P.intro = nex.id;
  } else if (nxt) {
    const nex = byId.get(nxt.exerciseId);
    say(st.kind === 'rest' ? [T('pauza', 'Pauza.'), T('dalsi_cvik', 'Další cvik:'), nameTok(nex), ...kgTok(nxt)] : (nxt.side === 'P' && P.wo.steps[P.i - 1]?.exerciseId === nxt.exerciseId ? [T('druha_strana', 'Druhá strana.')] : [T('dalsi', 'Další:'), nameTok(nex), ...kgTok(nxt)]));
  }
  const total = P.wo.totalSec, done = P.wo.steps.slice(0, P.i).reduce((a, s) => a + s.seconds, 0);
  if (!P.halfSaid && done >= total / 2) { P.halfSaid = true; setTimeout(() => say([T('polovina', 'Máš za sebou polovinu tréninku.')], true), 1500); }
  persistCore();
}
const markDone = st => { if (st.kind === 'work') { P.did.add(st.exerciseId); P.doneSteps.add(P.wo.steps.indexOf(st)); } };
// Výměna cviku za podobný, i v dalších kolech. Opakované klepnutí nabídne další možnost.
function swapNow() {
  const st = P.wo.steps[P.i]; if (st?.kind !== 'work' || st.part === 'test') return;
  const inUse = P.wo.steps.map(s => s.exerciseId).filter(Boolean);
  let alt = Engine.alternatives(lib, P.input, st.exerciseId, [...inUse, ...P.swapSeen])[0];
  if (!alt) { P.swapSeen.clear(); alt = Engine.alternatives(lib, P.input, st.exerciseId, inUse)[0]; }
  if (!alt) { showSub('Podobný cvik pro tvoje vybavení už není.'); setTimeout(() => showSub(''), 2500); return; }
  P.swapSeen.add(st.exerciseId);
  const r = Engine.swapExercise(lib, P.input, P.wo, P.i, alt.id);
  P.wo = r.wo; for (const i of [...P.doneSteps]) if (i >= r.index) P.doneSteps.delete(i);
  for (const sp of $('pbar').children) sp.style.flex = P.wo.parts[sp.dataset.p];
  if (useClips()) preloadClips([vkey('n_' + alt.id), vkey('i_' + alt.id), ...P.wo.steps.filter(s => s.exerciseId === alt.id).flatMap(kgTok).map(t => t[0])]);
  P.paused = false; $('pauseBtn').textContent = '❚❚'; musicOn(); P.swapped = true;
  go(r.index);
}
function upcomingWork(from) { return P.wo.steps.slice(from).find(s => s.kind === 'work'); }

function tick() {
  if (!P.active || P.paused || P.i < 0) return;
  const st = P.wo.steps[P.i];
  const reps = st.kind === 'work' && (st.mode === 'reps' || st.mode === 'max');
  P.left = (P.endsAt - Date.now()) / 1000;
  if (!reps) {
    const s = Math.ceil(P.left);
    if (st.kind === 'work' && st.seconds >= 25 && s === 10 && !P.spoken[10]) { P.spoken[10] = 1; say([T('deset', 'Ještě 10 sekund.')], true); }
    if (s <= 3 && s >= 1 && !P.spoken['b' + s]) { P.spoken['b' + s] = 1; beep(s === 1 ? 990 : 740, 110); }
    if (P.left <= 0) { markDone(st); return go(P.i + 1); }
  }
  render(false);
}

function render(full) {
  const st = P.wo.steps[P.i];
  const reps = st.kind === 'work' && (st.mode === 'reps' || st.mode === 'max');
  const color = st.kind === 'work' ? `var(--${st.part})` : 'var(--mute)';
  // velké číslo
  if (st.kind === 'work' && st.mode === 'reps') { $('bigNum').textContent = st.reps; $('bigUnit').textContent = `opakování · ${mmss(-P.left + st.seconds)}`; }
  else if (st.kind === 'work' && st.mode === 'max') { $('bigNum').textContent = mmss(st.seconds - P.left); $('bigUnit').textContent = 'max. výkon – ukonči tlačítkem'; }
  else { $('bigNum').textContent = Math.max(0, Math.ceil(P.left)); $('bigUnit').textContent = 'sekund'; }
  const frac = reps ? 1 : Math.max(0, Math.min(1, P.left / st.seconds));
  $('arc').style.strokeDashoffset = String(100 - frac * 100);
  $('arc').style.stroke = color;
  // zbývající čas celkem
  const rest = P.wo.steps.slice(P.i + 1).reduce((a, s) => a + s.seconds, 0) + (reps ? Math.max(0, P.left) : Math.max(0, P.left));
  $('totalLeft').textContent = mmss(rest);
  // progress fází
  updateSeek();
  for (const sp of $('pbar').children) {
    const p = sp.dataset.p, steps = P.wo.steps.filter(s => s.part === p), tot = P.wo.parts[p];
    let d = 0; for (const s of steps) { const k = P.wo.steps.indexOf(s); if (k < P.i) d += s.seconds; else if (k === P.i) d += s.seconds - Math.max(0, P.left); }
    sp.firstChild.style.width = Math.min(100, (d / tot) * 100) + '%';
  }
  if (!full) return;
  // animace: při práci aktuální cvik, v pauze náhled dalšího
  const figId = st.exerciseId || upcomingWork(P.i + 1)?.exerciseId;
  if (figId !== P.figId) { P.stopFig?.(); P.figId = figId; P.stopFig = figId ? showMedia($('media'), figId, st.side) : null; }
  if (figId) setMirror($('media'), figId, st.side || upcomingWork(P.i)?.side);
  $('viewBtn').textContent = viewLabel();
  $('media').style.opacity = st.kind === 'work' ? 1 : 0.55;
  $('ytChip').classList.toggle('hidden', !(figId && ytFor(figId)));
  $('partLabel').textContent = PART[st.part]; $('partLabel').style.color = `var(--${st.part})`;
  const ex = st.exerciseId ? byId.get(st.exerciseId) : null;
  const work = st.kind === 'work';
  $('exName').textContent = work ? (st.mode === 'max' ? st.label.replace('TEST: ', '') : ex.name.cs) : (st.kind === 'rest' ? 'Pauza' : 'Přechod');
  const meta = [];
  if (work && st.side) meta.push(st.side === 'L' ? 'levá strana' : 'pravá strana');
  if (work && st.rounds) meta.push(`kolo ${st.round}/${st.rounds}`);
  if (work && st.load && st.kg === undefined) meta.push(st.load);
  $('exMeta').textContent = meta.join(' · ');
  renderLoad();
  $('exTips').innerHTML = work && ex ? ex.technique.map(t => `<li>• ${esc(t)}</li>`).join('') : '';
  $('doneBtn').classList.toggle('hidden', !(work && (st.mode === 'reps' || st.mode === 'max')));
  const nxt = upcomingWork(P.i + 1);
  $('nextUp').classList.toggle('hidden', work || !nxt);
  if (!work && nxt) { const n = byId.get(nxt.exerciseId); $('nextUp').textContent = `Další: ${nxt.mode === 'max' ? nxt.label.replace('TEST: ', '') : n.name.cs}${nxt.side ? ' (' + nxt.side + ')' : ''}${nxt.reps ? ' – ' + nxt.reps + '×' : nxt.mode === 'time' ? ' – ' + nxt.seconds + ' s' : ''}${nxt.kg !== undefined ? ' · ' + nxt.load : ''}`; }
  // během cviku slouží stejné tlačítko k výměně cviku, v pauze k jejímu prodloužení
  $('addBtn').innerHTML = work ? '⇄<br><small>vyměnit</small>' : '+15 s'; $('addBtn').setAttribute('aria-label', work ? 'Vyměnit cvik za podobný' : 'Prodloužit pauzu');
  $('pSwap').classList.toggle('hidden', !work || st.part === 'test'); if (ex) $('pSwap').textContent = '⇄ Vyměnit: ' + ex.name.cs;
  $('addBtn').disabled = work && st.part === 'test'; $('addBtn').style.opacity = $('addBtn').disabled ? .4 : 1;
}

// ---------- činky: váha a hodnocení ----------
const RATE = { easy: 'Lehké', ok: 'Akorát', hard: 'Těžké' };
const kgTxt = kg => String(kg).replace('.', ',') + ' kg';
const doseTxt = l => (l.kg > 0 ? kgTxt(l.kg) : 'bez činky') + (l.reps ? ` × ${l.reps}` : '');
function renderLoad() {
  const st = P.wo.steps[P.i], work = st.kind === 'work';
  $('loadRow').classList.toggle('hidden', !(work && st.kg !== undefined));
  if (work && st.kg !== undefined) {
    $('loadTxt').textContent = st.load;
    $('kgDown').disabled = st.kg <= byId.get(st.exerciseId).dumbbell.min; $('kgUp').disabled = st.kg >= settings.dbMax;
    for (const b of [$('kgDown'), $('kgUp')]) b.style.opacity = b.disabled ? .35 : 1;
  }
  // v pauze po cviku s činkami se zeptej, jaká byla váha
  const prev = work ? null : P.wo.steps.slice(0, P.i).findLast(s => s.kind === 'work');
  const nxt = upcomingWork(P.i + 1), other = prev && !(nxt?.exerciseId === prev.exerciseId && nxt.side === 'P');
  const ask = !!prev && prev.kg !== undefined && other && P.did.has(prev.exerciseId);
  $('rateRow').classList.toggle('hidden', !ask);
  if (ask) {
    $('rateRow').dataset.ex = prev.exerciseId;
    $('rateTxt').textContent = `${byId.get(prev.exerciseId).name.cs}, ${prev.kg > 0 ? kgTxt(prev.kg) : 'bez činky'}:`;
    for (const b of $('rateRow').querySelectorAll('button')) b.setAttribute('aria-pressed', String(P.rates[prev.exerciseId] === b.dataset.r));
  }
}
function changeKg(d) {
  const st = P.active && P.wo.steps[P.i]; if (!st || st.kg === undefined) return;
  const spec = byId.get(st.exerciseId).dumbbell, kg = Math.max(spec.min, Math.min(settings.dbMax, st.kg + d));
  for (const s of P.wo.steps) if (s.exerciseId === st.exerciseId) { s.kg = kg; s.load = Engine.loadText(spec, kg); }
  renderLoad();
}
$('kgDown').addEventListener('click', () => changeKg(-Engine.KG_STEP));
$('kgUp').addEventListener('click', () => changeKg(Engine.KG_STEP));
$('rateRow').addEventListener('click', e => { const b = e.target.closest('button'); if (b && P.active) { P.rates[$('rateRow').dataset.ex] = b.dataset.r; buzz(30); renderLoad(); } });

// Odcvičené cviky s činkami; opakování jsou z uložené progrese, ne zkrácená odlehčovacím týdnem.
function dbDone() {
  const out = new Map();
  for (const s of P.wo.steps) if (s.kg !== undefined && P.did.has(s.exerciseId) && !out.has(s.exerciseId)) {
    const spec = byId.get(s.exerciseId).dumbbell, saved = loads[s.exerciseId];
    out.set(s.exerciseId, { id: s.exerciseId, kg: s.kg, reps: s.reps, cur: { kg: s.kg, reps: spec.reps && (saved?.reps ?? spec.reps[0]), easy: saved?.kg === s.kg ? saved.easy : 0 } });
  }
  return [...out.values()];
}
// Bolest se u činek týká jen cviků, které dané místo zatěžují; bez udání místa všech.
const painHits = id => !!rate.pain && (!rate.at.length || rate.at.includes('other') || rate.at.some(k => PAIN[k][1].some(t => byId.get(id).contraTags.includes(t))));
const nextLoad = d => Engine.adjustLoad(byId.get(d.id).dumbbell, d.cur, P.rates[d.id],
  { pain: painHits(d.id), hold: P.wo.deload || ['taper', 'recovery'].includes(P.wo.phase) || rate.rpe >= 9, maxKg: settings.dbMax });
function renderDb() {
  const list = P.result.db;
  $('dbBox').classList.toggle('hidden', !list.length);
  $('dbBox').innerHTML = '<label>Jaké byly činky?</label>' + list.map(d => `<div class="dbr" data-ex="${esc(d.id)}"><b>${esc(byId.get(d.id).name.cs)}</b> · ${doseTxt(d)}<br><small>příště ${doseTxt(nextLoad(d))}</small><div class="seg">${Object.entries(RATE).map(([k, v]) => `<button class="lr" data-r="${k}" aria-pressed="${P.rates[d.id] === k}">${v}</button>`).join('')}</div></div>`).join('')
    + '<p class="mute" style="font-size:14px;margin:6px 0 0">Bez hodnocení zůstane váha stejná. Při bolesti se ubere u cviků, které bolavé místo zatěžují.</p>';
}
$('dbBox').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { P.rates[b.closest('.dbr').dataset.ex] = b.dataset.r; renderDb(); } });

// ---------- posuvník celého tréninku ----------
const elapsedSec = () => P.wo.steps.slice(0, Math.max(0, P.i)).reduce((a, s) => a + s.seconds, 0) + (P.i >= 0 ? Math.min(P.wo.steps[P.i].seconds, Math.max(0, P.wo.steps[P.i].seconds - Math.max(0, P.left))) : 0);
const totalSec = () => P.wo.steps.reduce((a, s) => a + s.seconds, 0);
function stepAt(sec) {
  let acc = 0;
  for (let i = 0; i < P.wo.steps.length; i++) { const d = P.wo.steps[i].seconds; if (sec < acc + d) return { i, off: sec - acc }; acc += d; }
  return { i: P.wo.steps.length - 1, off: P.wo.steps.at(-1).seconds - 1 };
}
const seekDrag = { on: false, sec: 0 };
function updateSeek() {
  if (!P.wo) return;
  const tot = totalSec(), el = seekDrag.on ? seekDrag.sec : elapsedSec();
  $('sthumb').style.left = (el / tot * 100) + '%';
  $('tElapsed').textContent = mmss(el);
  $('tTotal').textContent = '−' + mmss(tot - el);
  const sk = $('seek'); sk.setAttribute('aria-valuemax', String(Math.round(tot))); sk.setAttribute('aria-valuenow', String(Math.round(el))); sk.setAttribute('aria-valuetext', `${mmss(el)} z ${mmss(tot)}`);
  if (seekDrag.on) {
    const { i } = stepAt(seekDrag.sec), st = P.wo.steps[i];
    const w = st.exerciseId ? st : upcomingWork(i + 1) || st;
    const nm = w.exerciseId ? (w.mode === 'max' ? w.label.replace('TEST: ', '') : byId.get(w.exerciseId).name.cs) : '';
    $('seekTip').textContent = `${PART[st.part]}${nm ? ' · ' + (st.kind === 'work' ? '' : 'před: ') + nm : ''}`;
  } else $('seekTip').textContent = '';
}
function seekTo(sec) {
  if (!P.active) return;
  const tot = totalSec(); sec = Math.max(0, Math.min(tot - 1, sec));
  const { i, off } = stepAt(sec);
  const wasPaused = P.paused;
  go(i);
  const st = P.wo.steps[i];
  P.left = st.seconds - off; P.endsAt = Date.now() + P.left * 1000;
  P.halfSaid = sec >= tot / 2;
  P.paused = wasPaused;
  render(false);
}
{
  const sk = $('seek');
  const secFromX = x => { const r = $('pbar').getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left) / r.width)) * totalSec(); };
  sk.addEventListener('pointerdown', e => { if (!P.active) return; seekDrag.on = true; seekDrag.sec = secFromX(e.clientX); sk.classList.add('drag'); try { sk.setPointerCapture(e.pointerId); } catch {} updateSeek(); });
  sk.addEventListener('pointermove', e => { if (!seekDrag.on) return; seekDrag.sec = secFromX(e.clientX); updateSeek(); });
  const end = () => { if (!seekDrag.on) return; seekDrag.on = false; sk.classList.remove('drag'); buzz(30); seekTo(seekDrag.sec); };
  sk.addEventListener('pointerup', end); sk.addEventListener('pointercancel', () => { seekDrag.on = false; sk.classList.remove('drag'); updateSeek(); });
  sk.addEventListener('keydown', e => {
    if (!P.active) return;
    const d = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, PageUp: 60, PageDown: -60 }[e.key];
    if (d) { e.preventDefault(); seekTo(elapsedSec() + d); }
    else if (e.key === 'Home') { e.preventDefault(); seekTo(0); }
    else if (e.key === 'End') { e.preventDefault(); seekTo(totalSec() - 1); }
  });
}

function togglePause() {
  if (!P.active) return;
  P.paused = !P.paused;
  if (P.paused) { P.left = (P.endsAt - Date.now()) / 1000; $('pauseBtn').textContent = '▶'; say([T('pauza', 'Pauza.')]); Music.stop(); }
  else { P.endsAt = Date.now() + P.left * 1000; $('pauseBtn').textContent = '❚❚'; musicOn(); }
}
function finish(early) {
  P.active = false; clearInterval(P.timer); P.stopFig?.(); P.figId = null; Music.stop();
  $('pauseBtn').textContent = '❚❚'; if (early) { SP.token++; stopSpeech(); showSub(''); }
  audioRelease();
  try { wakeLock?.release(); } catch {} wakeLock = null;
  $('player').classList.add('hidden');
  const sec = Math.round((Date.now() - P.startedAt) / 1000);
  const works = P.wo.steps.map((s, i) => [s, i]).filter(([s]) => s.kind === 'work');
  const done = works.filter(([, i]) => P.doneSteps.has(i)).length;
  const skipped = [...new Set(works.map(([s]) => s.exerciseId))].filter(id => !P.did.has(id));
  P.result = { sec, mainIds: [...new Set(P.wo.steps.filter(s => s.part === 'main' && P.did.has(s.exerciseId)).map(s => s.exerciseId))], durationMin: P.wo.durationMin, done, total: works.length, skipped, early: !!early, db: dbDone() };
  if (!early) { say([T('hotovo', 'Hotovo. Skvělá práce!')]); beep(1318, 300); }
  $('rateSum').textContent = `${mmss(sec)} min · hotovo ${done} z ${works.length} cvičení${early ? ' (ukončeno dříve)' : ''}` + (done / works.length < .5 ? '. Méně než polovina, do plánu se nezapočítá.' : skipped.length ? `. Vynecháno: ${skipped.map(id => byId.get(id).name.cs).join(', ')}.` : '');
  $('rate').querySelector('h2').textContent = done / works.length < .5 ? 'Konec tréninku' : 'Hotovo!';
  rate.rpe = 7; rate.pain = 0; rate.at = []; $('note').value = '';
  const isTest = P.wo.parts.test > 0;
  $('testBox').classList.toggle('hidden', !isTest);
  if (isTest) $('testBox').innerHTML = '<label>Výsledky testů (uprav podle skutečnosti)</label>' + TEST_DEF.map(([k, n, u]) => `<div class="tr"><span>${n}</span><input type="number" min="0" max="999" inputmode="numeric" id="t_${k}" value="${k === 'pushup' ? '' : P.tests[k] ?? ''}" placeholder="${u}"><span class="mute">${u}</span></div>`).join('');
  renderRate(); renderDb(); $('rate').classList.remove('hidden');
}

// ---------- hodnocení ----------
const TEST_DEF = [['plank', 'Plank', 's'], ['pushup', 'Kliky za 60 s', 'opak.'], ['side_plank_L', 'Boční plank vlevo', 's'], ['side_plank_P', 'Boční plank vpravo', 's'], ['hollow_hold', 'Hollow hold', 's']];
const rate = { rpe: 7, pain: 0, at: [] };
function renderRate() {
  $('rpeBtns').innerHTML = Array.from({ length: 10 }, (_, i) => `<button data-r="${i + 1}" aria-pressed="${rate.rpe === i + 1}">${i + 1}</button>`).join('');
  for (const b of $('painBtns').children) b.setAttribute('aria-pressed', String(+b.dataset.v === rate.pain));
  $('painBox').classList.toggle('hidden', !rate.pain);
  $('painAt').innerHTML = [...Object.entries(PAIN).map(([k, [n]]) => [k, n]), ['other', 'Jinde']].map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${rate.at.includes(k)}">${n}</button>`).join('');
  const known = rate.at.filter(k => PAIN[k]);
  $('painInfo').textContent = known.length ? `Dalších ${PAIN_DAYS} dní vynecháme cviky, které zatěžují ${known.map(k => PAIN_ACC[k]).join(' a ')}.` : 'Když vybereš místo, vynecháme jen rizikové cviky. Jinak bude celý příští trénink lehčí.';
}
$('rpeBtns').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { rate.rpe = +b.dataset.r; renderRate(); renderDb(); } });
$('painBtns').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { rate.pain = +b.dataset.v; renderRate(); renderDb(); } });
$('painAt').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { const k = b.dataset.k; rate.at = rate.at.includes(k) ? rate.at.filter(x => x !== k) : [...rate.at, k]; renderRate(); renderDb(); } });
let dropArm = false;
$('dropRate').addEventListener('click', () => {
  if (!dropArm) { dropArm = true; $('dropRate').textContent = 'Opravdu zahodit? Klepni znovu'; setTimeout(() => { dropArm = false; $('dropRate').textContent = 'Neukládat tento trénink'; }, 3000); return; }
  dropArm = false; $('dropRate').textContent = 'Neukládat tento trénink';
  store.set('core_active', null); $('rate').classList.add('hidden'); renderHome();
});
$('saveRate').addEventListener('click', () => {
  const prev = logs.at(-1);
  const entry = { date: today(), savedAt: new Date().toISOString(), rpe: rate.rpe, pain: !!rate.pain, painAt: rate.pain ? [...rate.at] : [], note: $('note').value.trim(), ...P.result };
  if (P.wo.parts.test > 0) { const r = {}; for (const [k] of TEST_DEF) { const v = +$('t_' + k).value; if (v > 0) r[k] = v; } if (Object.keys(r).length) entry.tests = r; }
  for (const d of P.result.db) loads[d.id] = nextLoad(d);
  store.set('loads', loads);
  entry.db = P.result.db.map(({ id, kg, reps }) => ({ id, kg, reps, rate: P.rates[id] }));
  logs.push(entry); store.set('logs', logs); store.set('core_active', null); store.persist();
  // Bolest na známém místě řeší vynechání rizikových cviků, obtížnost ostatních kvůli ní neklesá (ani neroste).
  const local = entry.painAt.length > 0 && !entry.painAt.includes('other');
  const next = Engine.adjustProgression(settings.progression, { rpe: entry.rpe, pain: entry.pain && !local }, prev && counts(prev) ? prev : undefined);
  if (counts(entry) || entry.pain || entry.rpe >= 9) settings.progression = entry.pain || !counts(entry) ? Math.min(settings.progression, next) : next;
  for (const k of entry.painAt) if (PAIN[k]) (settings.painUntil ||= {})[k] = addDays(today(), PAIN_DAYS);
  store.set('settings', settings);
  $('rate').classList.add('hidden'); dur = null; renderHome();
});

// ---------- plán a náhled ----------
function renderPlan() {
  const cw = currentWeek(), done = doneDates();
  const legend = Object.entries(PHASE).map(([k, v]) => `<span><i style="background:${PHASE_C[k]}"></i>${v}</span>`).join('');
  $('planBody').innerHTML = `<div class="legend">${legend}</div>` + plan.map(w => {
    const act = w.sessions.filter(s => s.status !== 'skipped'), d = act.filter(s => done.has(s.date)).length;
    const pct = act.length ? d / act.length * 100 : 0;
    return `<div class="wk${w === cw ? ' cur' : ''}"><span class="n">${w.index}</span><div><div>${fmtD(w.start)} · ${PHASE[w.phase]}${w.deload ? ' · odlehčení' : ''}${w.raceWeek ? settings.noRace ? ' · <b>CÍL PLÁNU</b>' : ' · <b>ZÁVOD</b>' : ''}${w.sessions.some(s => s.type === 'test') ? ' · test' : ''}</div><div class="bar" style="background:linear-gradient(90deg,${PHASE_C[w.phase]} ${pct}%,rgba(255,255,255,.12) ${pct}%)"></div></div><span class="mute">${d}/${act.length} · ${w.sessions[0]?.durationMin ?? '–'}′</span></div>`;
  }).join('') + `<p class="mute" style="font-size:14px">Silový trénink plánuj do dnů bez klíčového plaveckého tréninku, nebo až po lehkém tréninku.</p>`;
}
function renderPreview() {
  const wo = makeWorkout();
  const parts = ['warmup', 'activation', 'main', 'test', 'cooldown'].filter(p => wo.parts[p]);
  $('previewBody').innerHTML = `<p class="mute">${esc(wo.format)} · ${mmss(wo.totalSec)}</p>` + parts.map(p => {
    const seen = new Set();
    const items = wo.steps.filter(s => s.part === p && s.kind === 'work' && (p === 'main' ? s.round === 1 && s.side !== 'P' : true)).filter(s => { const k = p === 'test' ? s.label : s.exerciseId; if (seen.has(k)) return false; seen.add(k); return true; });
    const rounds = items[0]?.rounds;
    return `<h3 style="color:var(--${p})">${PART[p]} · ${mmss(wo.parts[p])}${p === 'main' && rounds ? ` · ${rounds} kola` : ''}</h3><ul>` + items.map(s => {
      const ex = byId.get(s.exerciseId);
      const dose = s.mode === 'max' ? 'max.' : s.reps ? `${s.reps}×` : `${s.seconds} s`;
      return `<li data-ex="${esc(s.exerciseId)}"><img src="${poster(esc(s.exerciseId))}" alt="" loading="lazy" width="96" height="72"><div><b>${esc(s.mode === 'max' ? s.label.replace('TEST: ', '') : ex.name.cs)}</b> – ${dose}${ex.perSide && s.mode !== 'max' ? ' / strana' : ''}${s.load ? ' · ' + esc(s.load) : ''}<br><span class="mute" style="font-size:14px">${esc(ex.swimTransfer)}</span></div></li>`;
    }).join('') + '</ul>';
  }).join('');
}

// ---------- knihovna a detail cviku ----------
const CATS = { warmup: 'Zahřátí a mobilita', activation: 'Aktivace lopatek a ramen', core_antiext: 'Core – anti-extenze', core_rotation: 'Core – anti-rotace a rotace', core_posterior: 'Core – zadní řetězec', arms: 'Paže a záběr', stretch: 'Protažení' };
function renderLib() {
  $('libBody').innerHTML = `<p class="mute">${lib.length} cviků. Klepni na cvik pro video a techniku. Šedé cviky teď do tréninku nezařazujeme (chybí vybavení, nebo je vylučuje omezení či bolest).</p>` + Object.entries(CATS).map(([c, n]) =>
    `<h3 class="lib-cat">${n}</h3><div class="lib-grid">` + lib.filter(e => e.category === c).map(e => {
      const ok = Engine.isAvailable(e, settings.equipment, contraNow());
      return `<button data-ex="${esc(e.id)}" style="${ok ? '' : 'opacity:.45'}"><img src="${poster(esc(e.id))}" alt="" loading="lazy" width="280" height="210"><span>${esc(e.name.cs)}</span><small>${esc(e.name.en)} · ${'●'.repeat(e.difficulty)}</small></button>`;
    }).join('') + '</div>').join('');
}
let stopExd = null;
function openExercise(id) {
  const e = byId.get(id); if (!e) return;
  const v = x => x.id && byId.get(x.id) ? `<b>${esc(byId.get(x.id).name.cs)}</b><br>` : '';
  $('exdBody').innerHTML = `<div class="media" id="exdMedia" style="height:min(46vh,400px);max-width:none"></div>
    <div class="seg" id="exdSeg"><button data-v="video" aria-pressed="${(settings.view || 'video') === 'video'}">3D video</button><button data-v="schema" aria-pressed="${settings.view === 'schema'}">Schéma svalů</button></div>
    <h2 style="font-size:30px">${esc(e.name.cs)}</h2><p class="mute" style="margin:2px 0 0">${esc(e.name.en)} · obtížnost ${e.difficulty}/5 · ${esc(e.muscles.join(', '))}</p>
    <p style="margin:10px 0 0"><b>Přenos do plavání:</b> ${esc(e.swimTransfer)}</p>
    <h3>Technika</h3><ul>${e.technique.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <h3>Časté chyby</h3><ul>${e.mistakes.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <div class="var"><div><span class="mute">Jednodušší</span><br>${v(e.easier)}${esc(e.easier.note)}</div><div><span class="mute">Těžší</span><br>${v(e.harder)}${esc(e.harder.note)}</div></div>
    <h3>Ukázka z YouTube</h3>
    <div id="exdYt">${ytFor(e.id) ? ytBlock(ytFor(e.id), false) : '<p class="mute" style="font-size:15px;margin:0">Zatím bez videa. Najdi ukázku, zkopíruj odkaz a vlož ho sem. Uloží se v tomto telefonu.</p>'}</div>
    <p style="margin:10px 0 6px"><a href="${ytLink(e)}" target="_blank" rel="noopener" style="color:var(--activation);font-weight:600">🔎 Najít video na YouTube</a></p>
    <div style="display:flex;gap:8px"><input id="ytInput" type="url" inputmode="url" placeholder="Vlož odkaz, např. https://youtu.be/…" value="${esc(ytMap[e.id]?.url || '')}"><button type="button" id="ytSave" style="background:var(--card);padding:0 14px">Uložit</button></div>
    <p class="mute" id="ytMsg" style="font-size:14px;margin:6px 0 0"></p>
    <button class="go" id="exdClose" style="margin-top:16px">Zavřít</button>`;
  stopExd?.(); stopExd = showMedia($('exdMedia'), e.id);
  $('exd').classList.remove('hidden'); $('exdBody').scrollTop = 0;
  $('exdSeg').addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    settings.view = b.dataset.v; store.set('settings', settings);
    for (const x of $('exdSeg').children) x.setAttribute('aria-pressed', String(x === b));
    stopExd?.(); stopExd = showMedia($('exdMedia'), e.id);
  });
  $('exdClose').addEventListener('click', () => { stopExd?.(); stopExd = null; $('exd').classList.add('hidden'); });
  $('ytSave').addEventListener('click', () => {
    const val = $('ytInput').value.trim();
    if (!val) { delete ytMap[e.id]; store.set('yt', ytMap); $('exdYt').innerHTML = '<p class="mute" style="font-size:15px;margin:0">Video odebráno.</p>'; $('ytMsg').textContent = ''; return; }
    const v = parseYt(val);
    if (!v) { $('ytMsg').textContent = 'Tohle nevypadá jako odkaz na YouTube video.'; return; }
    ytMap[e.id] = v; store.set('yt', ytMap); $('exdYt').innerHTML = ytBlock(v, false); $('ytMsg').textContent = 'Uloženo. Video se ukáže i v přehrávači (tlačítko ▶ Video).';
  });
}
$('libBody').addEventListener('click', ev => { const b = ev.target.closest('[data-ex]'); if (b) openExercise(b.dataset.ex); });
$('previewBody').addEventListener('click', ev => { const b = ev.target.closest('[data-ex]'); if (b) openExercise(b.dataset.ex); });

// ---------- nastavení ----------
const dbMaxOpts = () => Array.from({ length: 8 }, (_, i) => (i + 1) / 2).map(k => `<option value="${k}" ${k === settings.dbMax ? 'selected' : ''}>${kgTxt(k)}</option>`).join('');
function fillSettings() {
  $('raceDate').value = settings.raceDate; $('level').value = settings.level; dayChips($('days'), daysOf(settings)); $('setErr').textContent = '';
  $('equipBox').innerHTML = Object.entries(EQUIP).map(([k, v]) => `<label style="font-weight:400;margin:6px 0"><input type="checkbox" id="eq_${k}" data-k="${k}" style="width:auto" ${settings.equipment.includes(k) ? 'checked' : ''}> ${v}</label>`).join('');
  $('dbMax').innerHTML = dbMaxOpts();
  $('c_shoulder').checked = settings.contraTags.includes('shoulder_overhead');
  $('c_lumbar').checked = settings.contraTags.includes('lumbar_flexion');
  $('c_impact').checked = settings.contraTags.includes('impact');
  $('viewSel').value = settings.view || 'video';
}
$('ytCopy').addEventListener('click', async () => {
  const txt = JSON.stringify(Object.fromEntries(Object.entries(ytMap).map(([k, v]) => [k, v.url])));
  $('ytShare').value = txt;
  try { await navigator.clipboard.writeText(txt); $('ytShareMsg').textContent = `Zkopírováno (${Object.keys(ytMap).length} videí). Pošli kolegům, ti to vloží sem.`; }
  catch { $('ytShareMsg').textContent = 'Seznam je v poli níže, zkopíruj ho ručně.'; }
});
$('ytImport').addEventListener('click', () => {
  try {
    const obj = JSON.parse($('ytShare').value); let n = 0;
    for (const [k, u] of Object.entries(obj)) { const v = parseYt(u); if (v && byId.has(k)) { ytMap[k] = v; n++; } }
    store.set('yt', ytMap); $('ytShareMsg').textContent = `Načteno ${n} odkazů na videa.`;
  } catch { $('ytShareMsg').textContent = 'Vložený text není platný seznam videí.'; }
});
// ---------- záloha a obnova ----------
const BK_KEYS = ['settings', 'logs', 'loads', 'yt'], GYM_KEYS = ['gym_settings', 'gym_logs', 'gym_loads'];
const backupText = () => JSON.stringify({ app: 'ironman-core', version: 2, exported: new Date().toISOString(), data: { settings: { ...settings, setup: !!settings.setup || logs.length > 0 }, logs, loads, yt: ytMap, gym: { settings: store.get('gym_settings', null), logs: store.get('gym_logs', []), loads: store.get('gym_loads', {}) } } });
const logsN = () => { const g = store.get('gym_logs', []).length; return logs.length + (g ? ` + ${g} v programu Síla pro ženy` : ''); };
const isDate = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(utc(v));
const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const okDays = v => Array.isArray(v) && dayOk(v) && v.every((d, i) => Number.isInteger(d) && d >= 0 && d <= 6 && (!i || d > v[i - 1]));
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const oneOf = (v, list, d) => (list.includes(v) ? v : d);
const arr = v => (Array.isArray(v) ? v : []);
// Záloha může být poškozená nebo cizí: převezmou se jen známé položky ve správném tvaru.
function parseBackup(text) {
  const o = JSON.parse(text);
  if (!isObj(o) || o.app !== 'ironman-core' || !isObj(o.data) || !isObj(o.data.settings) || !Array.isArray(o.data.logs)) throw new Error('format');
  const s = o.data.settings, kg = v => Math.round(num(v, 0, 4, 0) * 2) / 2, reps = v => (typeof v === 'number' ? Math.round(num(v, 1, 40, 10)) : undefined);
  const known = id => byId.has(id), dbEx = id => !!byId.get(id)?.dumbbell;
  const set = { ...settings, setup: s.setup !== false, noRace: false };
  for (const k of ['voice', 'beep', 'explain', 'video', 'music', 'noRace', 'iosLoud']) if (typeof s[k] === 'boolean') set[k] = s[k];
  if (isDate(s.raceDate)) set.raceDate = s.raceDate;
  if (isDate(s.planStart)) set.planStart = s.planStart;
  set.easyDate = isDate(s.easyDate) ? s.easyDate : null;
  set.level = oneOf(s.level, ['beginner', 'advanced', 'expert'], set.level);
  set.sessionsPerWeek = oneOf(s.sessionsPerWeek, [2, 3, 4], set.sessionsPerWeek);
  if (okDays(s.days)) { set.days = [...s.days]; set.sessionsPerWeek = s.days.length; } else delete set.days;
  set.daysLog = arr(s.daysLog).filter(h => isDate(h?.until) && okDays(h.days)).map(h => ({ until: h.until, days: [...h.days] }));
  set.painUntil = Object.fromEntries(Object.keys(PAIN).filter(k => isDate(s.painUntil?.[k])).map(k => [k, s.painUntil[k]]));
  Object.assign(set, { voiceWho: oneOf(s.voiceWho, ['m', 'f', 'device'], 'm') }, audioFrom(s, o.data.gym?.settings, store.get('program', null))); delete set.voiceMode; set.view = oneOf(s.view, ['video', 'schema'], 'video');
  set.musicVol = num(s.musicVol, 0, 1, .6); set.progression = Math.round(num(s.progression, -2, 3, 0)); set.dbMax = Math.max(.5, kg(s.dbMax ?? 4));
  if (Array.isArray(s.equipment)) set.equipment = s.equipment.filter(k => Object.hasOwn(EQUIP, k));
  if (Array.isArray(s.contraTags)) set.contraTags = s.contraTags.filter(k => ['shoulder_overhead', 'lumbar_flexion', 'impact'].includes(k));
  set.moves = arr(s.moves).filter(m => isDate(m?.date) && ['move', 'skip'].includes(m.act)).map(m => ({ date: m.date, act: m.act }));
  const lg = o.data.logs.filter(l => isObj(l) && isDate(l.date)).map(l => {
    const e = { date: l.date, savedAt: String(l.savedAt || ''), rpe: num(l.rpe, 1, 10, 7), pain: !!l.pain, note: String(l.note || ''), sec: num(l.sec, 0, 86400, 0), mainIds: arr(l.mainIds).filter(known), durationMin: num(l.durationMin, 0, 600, 0), early: !!l.early };
    if (num(l.total, 0, 999, 0) > 0) { e.total = l.total; e.done = num(l.done, 0, l.total, 0); e.skipped = arr(l.skipped).filter(known); }
    e.painAt = arr(l.painAt).filter(k => k === 'other' || Object.hasOwn(PAIN, k));
    if (isObj(l.tests)) e.tests = Object.fromEntries(TEST_DEF.map(([k]) => [k, num(l.tests[k], 0, 999, 0)]).filter(x => x[1] > 0));
    e.db = arr(l.db).filter(d => dbEx(d?.id)).map(d => ({ id: d.id, kg: kg(d.kg), reps: reps(d.reps), rate: oneOf(d.rate, Object.keys(RATE), undefined) }));
    return e;
  });
  const ld = Object.fromEntries(Object.entries(isObj(o.data.loads) ? o.data.loads : {}).filter(([id, v]) => dbEx(id) && isObj(v)).map(([id, v]) => [id, { kg: kg(v.kg), reps: reps(v.reps), easy: num(v.easy, 0, 2, 0) }]));
  const yt = {};
  for (const [id, v] of Object.entries(isObj(o.data.yt) ? o.data.yt : {})) { const p = parseYt(v?.url); if (p && known(id)) yt[id] = p; }
  set.backupN = lg.length; set.backupSnooze = 0;             // co je v záloze, je zálohované
  // druhý program: starší záloha ho neobsahuje, pak jeho data zůstanou beze změny
  const g = isObj(o.data.gym) && isObj(o.data.gym.settings) ? window.App.gymParse(o.data.gym) : null;
  return { settings: set, logs: lg, loads: ld, yt, ...(g ? { gym_settings: g.settings, gym_logs: g.logs, gym_loads: g.loads } : {}) };
}
// Stažení souboru: na webu přímo, v aplikaci Claude přes její potvrzení (když ho nabízí).
let DL = null;
const canSave = () => CAN_EMBED || !!DL;
async function saveFile(name, text, type) {
  if (DL) { await DL.save({ filename: name, data: text }); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const saveUi = () => $('bkSave').classList.toggle('hidden', !canSave());
saveUi();
try { window.claude?.use?.('downloads').then(d => { DL = d; saveUi(); }).catch(() => {}); } catch {}
const markBackup = () => { settings.backupN = logs.length; settings.backupSnooze = 0; saveSettings(); window.App.gymBackedUp?.(); };
async function copyBackup() { try { await navigator.clipboard.writeText(backupText()); markBackup(); return true; } catch { return false; } }
async function downloadBackup() { try { await saveFile(`ironman-core-zaloha-${today()}.json`, backupText(), 'application/json'); markBackup(); return true; } catch { return false; } }
// Záloha z upozornění na úvodní stránce (oba programy)
async function backupNote(box) {
  const dl = canSave(), ok = dl ? await downloadBackup() : await copyBackup();
  if (!ok) return openBackup();
  box.innerHTML = `<p style="margin:0">${dl ? 'Záloha je stažená.' : 'Záloha je zkopírovaná, vlož si ji třeba do e-mailu.'}</p>`;
}
$('bkSave').addEventListener('click', async () => { $('bkMsg').textContent = await downloadBackup() ? `Záloha stažena (tréninků: ${logsN()}).` : 'Stažení se nepovedlo. Použij Kopírovat zálohu.'; });
$('bkCopy').addEventListener('click', async () => {
  if (await copyBackup()) $('bkMsg').textContent = `Zkopírováno (tréninků: ${logsN()}). Vlož si zálohu třeba do e-mailu.`;
  else { $('bkText').value = backupText(); $('bkMsg').textContent = 'Záloha je v poli výše, zkopíruj ji ručně.'; }
});
let bkArm = null;                                          // text zálohy čekající na potvrzení
const disarm = () => { bkArm = null; $('bkRestore').textContent = 'Obnovit zálohu'; };
$('bkText').addEventListener('input', disarm);
$('bkFile').addEventListener('change', async e => { disarm(); const f = e.target.files[0]; if (f) { $('bkText').value = await f.text(); $('bkMsg').textContent = 'Soubor načten, pokračuj tlačítkem Obnovit zálohu.'; } });
$('bkRestore').addEventListener('click', () => {
  const text = $('bkText').value.trim(); let b;
  try { b = parseBackup(text); } catch { disarm(); $('bkMsg').textContent = 'Tohle není platná záloha. Nic se nezměnilo.'; return; }
  if (bkArm !== text) {
    bkArm = text; $('bkRestore').textContent = 'Opravdu přepsat';
    $('bkMsg').textContent = `V záloze je tréninků: ${b.logs.length}${b.gym_logs ? ` + ${b.gym_logs.length} v programu Síla pro ženy` : ''}. Nahradí současná data (tréninků: ${logsN()}). Potvrď druhým klepnutím.`; return;
  }
  disarm();
  const keys = [...BK_KEYS, ...(b.gym_logs ? GYM_KEYS : [])], old = keys.map(k => store.get(k, null));
  if (!keys.every(k => store.set(k, b[k], true))) {         // plné úložiště: vrať původní data
    keys.forEach((k, i) => { if (old[i] !== null) store.set(k, old[i], true); });
    $('bkMsg').textContent = 'Zálohu se nepodařilo uložit. Původní data zůstala.'; return;
  }
  ({ settings, logs, loads } = b); ytMap = b.yt; window.App.gymReload(); fillSound();
  dur = null; workoutCache = null; rebuildPlan(); fillSettings(); renderHome(); showTabs();
  $('bkText').value = ''; $('bkFile').value = '';
  $('bkMsg').textContent = `Obnoveno, tréninků: ${logsN()}.`;
});
function setDays(days) {
  const old = daysOf(settings);
  if (String(old) !== String(days)) {
    const log = settings.daysLog || [];
    if (log.at(-1)?.until !== today()) log.push({ until: today(), days: old });
    settings.daysLog = log;
  }
  settings.days = days; settings.sessionsPerWeek = days.length;
}
let toastT = 0;
const toast = m => { $('toast').textContent = m; $('toast').classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.add('hidden'), 1800); };
// Změny v nastavení se ukládají hned.
function saveCore() {
  const days = chipDays($('days')), rd = $('raceDate').value || settings.raceDate;
  const err = !dayOk(days) ? DAY_ERR : rd !== settings.raceDate && rd <= today() ? 'Datum závodu musí být v budoucnu.' : '';
  $('setErr').textContent = err ? err + ' Změna zatím není uložená.' : ''; if (err) return;
  if (rd !== settings.raceDate) settings.noRace = false;    // zadaný termín = skutečný závod
  settings.raceDate = rd;
  settings.level = $('level').value; setDays(days);
  settings.equipment = [...$('equipBox').querySelectorAll('input:checked')].map(i => i.dataset.k);
  settings.dbMax = +$('dbMax').value || 4;
  settings.contraTags = [['c_shoulder', 'shoulder_overhead'], ['c_lumbar', 'lumbar_flexion'], ['c_impact', 'impact']].filter(([id]) => $(id).checked).map(([, t]) => t);
  settings.view = $('viewSel').value;
  settings.setup = true; store.set('settings', settings); rebuildPlan(); dur = null; workoutCache = null; renderHome(); toast('Uloženo');
}
$('setForm').addEventListener('submit', e => e.preventDefault());
$('setForm').addEventListener('change', saveCore);
$('days').addEventListener('click', e => { if (e.target.closest('button')) saveCore(); });

// ---------- navigace a ovládání ----------
// Jedna nabídka pro oba programy: Trénink, Plán, Cviky, Pokrok, Nastavení. Přepnutí programu nechá otevřenou stejnou záložku.
let tab = 'home';
const closePages = () => document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
const showTabs = () => { for (const b of $('tabs').children) b.setAttribute('aria-current', b.dataset.t === tab ? 'page' : 'false'); };
function openTab(t) {
  const gym = document.body.classList.contains('gym'); if (!lib.length) return;
  document.body.classList.remove('firstrun'); tab = t; closePages(); $('home').classList.toggle('hidden', gym || t !== 'home'); $('ghome').classList.toggle('hidden', !gym || t !== 'home'); showTabs(); scrollTo(0, 0);
  if (t === 'settings') return openSettings();
  if (gym) return t === 'home' ? window.App.gymStart() : window.App.gymTab(t);
  if (t === 'home') { renderHome(); return maybeSetup(); }
  ({ plan: renderPlan, lib: renderLib, progress: renderProgress })[t](); $(t).classList.remove('hidden');
}
function openSettings() {
  const gym = document.body.classList.contains('gym');
  $('setProg').textContent = gym ? 'Trénink: Síla pro ženy' : 'Trénink: Core a paže';
  $('setForm').classList.toggle('hidden', gym); $('gFormSlot').classList.toggle('hidden', !gym); $('secYt').classList.toggle('hidden', gym);
  if (gym) window.App.gymSettings(); else fillSettings();
  mountSound($('sndSlot')); storeInfo(); $('settings').classList.remove('hidden');
}
function openBackup() { $('setup').classList.add('hidden'); openTab('settings'); $('secData').open = true; $('bkMsg').textContent = ''; $('secData').scrollIntoView({ block: 'start' }); }
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) openTab(b.dataset.t); });
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => openTab('home')));
$('toPreview').addEventListener('click', () => { renderPreview(); $('home').classList.add('hidden'); $('preview').classList.remove('hidden'); scrollTo(0, 0); });

// Kde jsou data uložená
function storeInfo() {
  const s = store.state, at = store.last ? new Date(store.last).toLocaleTimeString('cs', { hour: '2-digit', minute: '2-digit' }) : '';
  const short = { local: 'Data jsou uložená v tomto prohlížeči.', connecting: 'Připojuji se k tvému účtu Claude…', saving: 'Ukládám do tvého účtu Claude…', saved: 'Data jsou uložená v tvém účtu Claude.', error: 'Uloženo v zařízení. Do účtu Claude to zkusím znovu za chvíli.' }[s];
  document.querySelectorAll('.savestate').forEach(e => { e.textContent = short; });
  $('dataInfo').textContent = s === 'local' ? 'Nastavení a tréninky zůstanou i po aktualizaci aplikace. Jsou jen v tomto prohlížeči: smazání dat prohlížeče je odstraní, proto si občas ulož zálohu.' + (IOS_WEB ? ' Safari navíc maže data webů, které delší dobu neotevřeš. Přidej si aplikaci na plochu (Sdílet → Přidat na plochu) a data do ní přenes zálohou.' : '')
    : `Nastavení i tréninky obou programů se ukládají k tvému účtu Claude. Zůstanou po aktualizaci aplikace a uvidíš je i na dalších zařízeních.${at ? ` Naposledy uloženo v ${at}.` : ''}`;
}
store.hooks({ state: storeInfo, change: reload, busy: () => training() || !$('rate').classList.contains('hidden') || !$('grate').classList.contains('hidden') });
// Z účtu přišla novější data
function reload() {
  settings = loadSettings(); logs = store.get('logs', []); loads = store.get('loads', {}); ytMap = store.get('yt', {}); dur = null; workoutCache = null; fillSound();
  if (!lib.length) return;
  rebuildPlan(); if (!store.get('safetyOk', false)) return renderHome(); for (const id of ['setup', 'choose', 'safety']) $(id).classList.add('hidden');
  window.App.gymReload(); const p = program(); if (p) setProgram(p); else begin();
}
$('moveRow').addEventListener('click', e => {
  const b = e.target.closest('button'), date = $('moveRow').dataset.date; if (!b || !date) return;
  settings.moves = [...(settings.moves || []), { date, act: b.dataset.act }];
  store.set('settings', settings); dur = null; workoutCache = null; rebuildPlan(); renderHome();
  const s = plan.flatMap(w => w.sessions);
  const n = nextSession();
  $('moveMsg').textContent = b.dataset.act === 'skip' || s.some(x => x.date === date && x.status === 'skipped') ? (b.dataset.act === 'skip' ? 'Trénink vynechán.' : 'V tomto týdnu už není volný den s odstupem, trénink je vynechaný.') : `Přesunuto. Další trénink: ${n ? fmtD(n.s.date) : '–'}`;
  $('undoMove').classList.remove('hidden');
});
$('undoMove').addEventListener('click', () => {
  settings.moves = (settings.moves || []).slice(0, -1); store.set('settings', settings); dur = null; workoutCache = null; rebuildPlan(); renderHome();
  $('moveMsg').textContent = 'Vráceno zpět.'; $('undoMove').classList.add('hidden');
});

// ---------- pokrok ----------
const csvCell = v => { v = String(v ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
function csv() {
  const head = ['datum', 'delka_min', 'skutecny_cas_s', 'rpe', 'bolest', 'hotovo', 'celkem', 'vynechano', 'poznamka', 'cinky', ...TEST_DEF.map(t => 'test_' + t[0])];
  return [head, ...logs.map(l => [l.date, l.durationMin, l.sec, l.rpe, l.pain ? ['ano', ...(l.painAt || []).map(k => PAIN[k]?.[0].toLowerCase() || 'jinde')].join(' ') : 'ne', l.done, l.total, (l.skipped || []).map(id => byId.get(id)?.name.cs || id).join(', '), l.note, (l.db || []).map(d => `${byId.get(d.id)?.name.cs || d.id} ${doseTxt(d)}`).join(', '), ...TEST_DEF.map(t => l.tests?.[t[0]] ?? '')])].map(r => r.map(csvCell).join(';')).join('\n');
}
function spark(vals) {
  const mx = Math.max(...vals), mn = Math.min(0, ...vals), W = 120, H = 36;
  const pt = vals.map((v, i) => [vals.length > 1 ? 4 + i * (W - 8) / (vals.length - 1) : W / 2, H - 4 - (v - mn) / ((mx - mn) || 1) * (H - 8)]);
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><polyline points="${pt.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--main)" stroke-width="2.5"/>${pt.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" fill="var(--ink)"/>`).join('')}</svg>`;
}
function renderProgress() {
  const weeks = new Map();
  for (const l of logs) { const d = utc(l.date), m = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10); weeks.set(m, (weeks.get(m) || 0) + (l.sec || l.durationMin * 60) / 60); }
  const ws = [...weeks].sort().slice(-10), mx = Math.max(1, ...ws.map(w => w[1]));
  const tl = logs.filter(l => l.tests);
  $('progBody').innerHTML = (logs.length ? `
    <h3 class="lib-cat">Minuty po týdnech</h3>${ws.map(([m, v]) => `<div class="pr"><span>${fmtD(m).slice(3)}</span><div><i style="width:${(v / mx * 100).toFixed(1)}%"></i></div><b>${Math.round(v)}</b></div>`).join('')}` : '<p class="mute">Zatím žádný trénink. Po prvním tréninku tady uvidíš objem po týdnech, výsledky testů a historii.</p>') + `
    <div id="dbProg"></div><h3 class="lib-cat">Testy</h3>${tl.length ? TEST_DEF.map(([k, n, u]) => { const v = tl.map(l => l.tests[k]).filter(Boolean); if (!v.length) return ''; const d = v.at(-1) - v[0]; return `<div class="ts"><span>${n}</span>${spark(v)}<b>${v.at(-1)} ${u}</b><small class="mute">${v.length > 1 ? (d >= 0 ? '+' : '−') + Math.abs(d) + ' od prvního testu' : 'první test'}</small></div>`; }).join('') : '<p class="mute">Testy jsou v plánu na začátku a pak v každém odlehčovacím týdnu. Výsledky se uloží po dokončení testovacího tréninku.</p>'}
    ${logs.length ? `<h3 class="lib-cat">Historie</h3>${[...logs].reverse().slice(0, 40).map(l => `<div class="hs"><b>${fmtD(l.date)}</b> ${mmss(l.sec || l.durationMin * 60)} · RPE ${+l.rpe}${l.total ? ` · ${+l.done} z ${+l.total} cvičení${counts(l) ? '' : ' (částečný)'}` : ''}${l.pain ? ' · bolest' + (l.painAt?.length ? ': ' + l.painAt.map(k => PAIN[k]?.[0].toLowerCase() || 'jinde').join(', ') : '') : ''}${l.tests ? ' · test' : ''}${l.skipped?.length ? `<br><span class="mute">Vynecháno: ${esc(l.skipped.map(id => byId.get(id)?.name.cs || id).join(', '))}</span>` : ''}${l.note ? `<br><span class="mute">${esc(l.note)}</span>` : ''}</div>`).join('')}
    <div class="seg" style="margin-top:16px"><button id="csvCopy">Kopírovat CSV</button>${canSave() ? '<button id="csvSave">Stáhnout CSV</button>' : ''}</div><p class="mute" id="csvMsg"></p>` : ''}`;
  const used = Object.keys(loads).filter(id => byId.get(id)?.dumbbell);
  if (used.length) $('dbProg').innerHTML = '<h3 class="lib-cat">Činky</h3>' + used.map(id => {
    const h = logs.flatMap(l => (l.db || []).filter(d => d.id === id).map(d => +d.kg)).slice(-20);
    return `<div class="ts"><span>${esc(byId.get(id).name.cs)}</span>${h.length ? spark(h) : '<span></span>'}<b>${h.length ? kgTxt(h.at(-1)) : ''}</b><small class="mute">příště ${doseTxt(loads[id])}</small></div>`;
  }).join('');
  $('csvCopy')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(csv()); $('csvMsg').textContent = 'Zkopírováno, vlož do Excelu.'; } catch { $('csvMsg').textContent = 'Kopírování prohlížeč nepovolil.'; } });
  $('csvSave')?.addEventListener('click', async () => { try { await saveFile('ironman-core-historie.csv', '\ufeff' + csv(), 'text/csv'); } catch { $('csvMsg').textContent = 'Stažení se nepovedlo, použij kopírování.'; } });
}
$('durChips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { dur = +b.dataset.d; renderHome(); } });
$('startBtn').addEventListener('click', () => { getCtx(); if (!useClips()) try { speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch {} startWorkout(); });
$('pauseBtn').addEventListener('click', togglePause);
// Přeskočený cvik se počítá jako hotový jen tehdy, když z něj uběhla aspoň polovina.
const halfDone = st => st.mode !== 'max' && P.left <= st.seconds / 2;
$('skipBtn').addEventListener('click', () => { if (P.active) { const st = P.wo.steps[P.i]; if (st && st.kind === 'work' && halfDone(st)) markDone(st); P.paused = false; $('pauseBtn').textContent = '❚❚'; musicOn(); go(P.i + 1); } });
$('doneBtn').addEventListener('click', () => {
  if (!P.active) return;
  const st = P.wo.steps[P.i];
  markDone(st);
  if (st.mode === 'max') P.tests[st.exerciseId + (st.side ? '_' + st.side : '')] = Math.max(1, Math.round(st.seconds - P.left));
  go(P.i + 1);
});
$('prevBtn').addEventListener('click', () => {
  if (!P.active) return;
  let j = P.i; const st = P.wo.steps[j];
  if (st.kind !== 'work') { while (j > 0 && P.wo.steps[j].kind !== 'work') j--; }
  P.paused = false; $('pauseBtn').textContent = '❚❚'; musicOn(); go(j);
});
$('addBtn').addEventListener('click', () => { if (!P.active) return; const st = P.wo.steps[P.i]; if (!st) return; if (st.kind === 'work') return swapNow(); P.endsAt += 15000; P.left += 15; st.seconds += 15; say([T('plus15', 'Plus patnáct sekund.')]); render(false); });
// ukončení až na druhé klepnutí, ať trénink neskončí omylem
let endArm = 0;
$('endBtn').addEventListener('click', () => {
  if (!P.active) return;
  if (Date.now() - endArm < 3000) { endArm = 0; $('endBtn').innerHTML = END_HTML; return finish(true); }
  endArm = Date.now(); $('endBtn').innerHTML = 'Opravdu<br><small>ukončit?</small>';
  setTimeout(() => { if (endArm && Date.now() - endArm >= 2900) { endArm = 0; $('endBtn').innerHTML = END_HTML; } }, 3000);
});
const END_HTML = $('endBtn').innerHTML;
$('safetyOk').addEventListener('click', () => { store.set('safetyOk', true); $('safety').classList.add('hidden'); begin(); });

// ---------- první spuštění ----------
// Ukáže se jen tomu, kdo ještě necvičil a úvodní nastavení nepotvrdil.
const SU_CONTRA = [['su_shoulder', 'shoulder_overhead'], ['su_lumbar', 'lumbar_flexion'], ['su_impact', 'impact']];
const addDays = (iso, n) => new Date(utc(iso).getTime() + n * 864e5).toISOString().slice(0, 10);
function suSync() {
  $('su_race').disabled = $('su_norace').checked; $('su_race').style.opacity = $('su_norace').checked ? .45 : 1;
  $('su_dbBox').classList.toggle('hidden', !$('su_eq_db_light').checked);
  $('su_err').textContent = '';
}
function maybeSetup() {
  if (settings.setup || logs.length || program() !== 'core') return;
  // úplně nový uživatel začíná s prázdným formulářem, jinak se předvyplní uložené volby
  const s = firstRun() ? { raceDate: '', level: 'beginner', sessionsPerWeek: 3, equipment: [], contraTags: [] } : settings;
  $('su_race').min = addDays(today(), 1); $('su_race').value = s.raceDate; $('su_norace').checked = !!s.noRace;
  $('su_level').value = s.level; dayChips($('su_days'), daysOf(s));
  $('su_equip').innerHTML = Object.entries(EQUIP).map(([k, v]) => `<label style="font-weight:400;margin:6px 0"><input type="checkbox" id="su_eq_${k}" data-k="${k}" style="width:auto" ${s.equipment.includes(k) ? 'checked' : ''}> ${v}</label>`).join('');
  $('su_dbMax').innerHTML = dbMaxOpts();
  for (const [id, t] of SU_CONTRA) $(id).checked = s.contraTags.includes(t);
  suSync(); $('setup').classList.remove('hidden'); $('setupForm').scrollTop = 0;
}
$('setupForm').addEventListener('change', suSync);
$('setupForm').addEventListener('submit', e => {
  e.preventDefault();
  const noRace = $('su_norace').checked, race = noRace ? addDays(today(), 168) : $('su_race').value;
  if (!race || race <= today()) {
    $('su_err').textContent = race ? 'Datum závodu musí být v budoucnu.' : 'Zadej datum závodu, nebo zaškrtni, že termín zatím nemáš.';
    $('su_race').focus(); return;
  }
  const days = chipDays($('su_days'));
  if (!dayOk(days)) { $('su_dayErr').textContent = DAY_ERR; $('su_days').scrollIntoView({ block: 'center' }); return; }
  Object.assign(settings, {
    setup: true, noRace, raceDate: race, planStart: today(), moves: [],
    level: $('su_level').value, sessionsPerWeek: days.length, days, daysLog: [], dbMax: +$('su_dbMax').value || 4,
    equipment: [...$('su_equip').querySelectorAll('input:checked')].map(i => i.dataset.k),
    contraTags: SU_CONTRA.filter(([id]) => $(id).checked).map(([, t]) => t),
  });
  store.set('settings', settings); store.persist(); dur = null; workoutCache = null; rebuildPlan(); renderHome();
  $('setup').classList.add('hidden'); scrollTo(0, 0);
});
// Obnova ze zálohy: když ji uživatel nedokončí, úvodní obrazovka se příště ukáže znovu.
$('su_backup').addEventListener('click', () => {
  openBackup();
});

// ---------- offline (jen na GitHub Pages; náhled v Claude service worker neumožňuje) ----------
if (CAN_EMBED && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(() => $('offBox').classList.remove('hidden')).catch(() => {});
  const coreUrls = () => [...lib.flatMap(e => ['videos/' + e.id + '.mp4', poster(e.id)]), ...voicePacks(p => p.startsWith(settings.voiceWho === 'f' ? 'cf' : 'cm') || p === (settings.voiceWho === 'f' ? 'gf' : 'gm'))];
  const download = async (urls, btn, msg) => {
    let n = 0, bad = 0; const all = urls.length; btn.disabled = true;
    const work = async () => { while (urls.length) { const u = urls.pop(); try { if (!(await fetch(u)).ok) bad++; } catch { bad++; } msg.textContent = `Stahuji… ${++n} z ${all} souborů`; } };
    await Promise.all([work(), work(), work(), work()]);
    btn.disabled = false; msg.textContent = bad ? `Uloženo, ${bad} souborů se nepodařilo stáhnout. Zkus to znovu.` : 'Hotovo, aplikace funguje i bez internetu.';
  };
  $('offBtn').addEventListener('click', () => download(program() === 'gym' ? window.App.gymUrls() : coreUrls(), $('offBtn'), $('offMsg')));
}

// ---------- programy: Core a paže / Síla pro ženy ----------
// Každý program má vlastní plán, historii i váhy; hlas, zvuk a data jsou společné. Odkaz s #sila otevře rovnou druhý program.
const program = () => store.get('program', null) || (settings.setup || logs.length ? 'core' : null);
function showProgram(p) {
  document.body.classList.toggle('gym', p === 'gym');
  document.querySelectorAll('.progsw button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.prog === p)));
  document.querySelector('meta[name=theme-color]').content = p === 'gym' ? '#1a1730' : '#07222f';
}
function setProgram(p) {
  store.set('program', p); showProgram(p); $('setup').classList.add('hidden'); openTab(tab);
}
function begin() {
  if (/^#(sila|gym)$/.test(location.hash) && program() !== 'gym') return setProgram('gym');
  const p = program();
  if (!p) { $('choose').classList.remove('hidden'); return; }
  setProgram(p);
}
document.querySelectorAll('[data-prog]').forEach(b => b.addEventListener('click', () => { $('choose').classList.add('hidden'); setProgram(b.dataset.prog); }));
window.App = {
  $, esc, store, utc, fmtD, mmss, addDays, today, DAYN, DOW, SP, T: T0, say, beep, buzz, loadClip, preloadClips, voicePacks, stopSpeech, showSub, getCtx, lockScreen, useClips, isSpeaking, dayChips, chipDays, csvCell, spark, isDate, num, isObj, oneOf, arr, backupText, backupNote, openBackup, canSave, saveFile, toast, hush, mountSound, toMenu, ytSearch: ytLink, openTab, showTabs,
  unlockScreen: () => { audioRelease(); try { wakeLock?.release(); } catch {} wakeLock = null; },
  audio: () => settings, saveAudio: o => { Object.assign(settings, o); saveSettings(); fillSound(); },
  setupMode: on => document.body.classList.toggle('firstrun', on),
};

// ---------- start ----------
showProgram(program() || 'core'); fillSound(); storeInfo();
fetch('youtube.json').then(r => r.json()).then(o => { for (const [k, u] of Object.entries(o.videos || {})) { const v = parseYt(u); if (v) ytDefault[k] = v; } }).catch(() => {});
fetch('exercises.json').then(r => r.json()).then(async data => {
  lib = data.exercises; byId = new Map(lib.map(e => [e.id, e]));
  rebuildPlan(); renderHome();
  // Nové zařízení v aplikaci Claude: nejdřív se podívej, jestli už data v účtu nejsou.
  const link = store.connect(); if (window.claude?.use && !program()) { $('loading').classList.remove('hidden'); await Promise.race([link, new Promise(r => setTimeout(r, 8000))]); $('loading').classList.add('hidden'); }
  if (!store.get('safetyOk', false)) $('safety').classList.remove('hidden'); else begin();
}).catch(err => { $('nextTitle').textContent = 'Knihovnu cviků se nepodařilo načíst'; console.error(err); });
}
