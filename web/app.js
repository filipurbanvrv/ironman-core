{
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DURS = [15, 20, 25, 30, 45, 60];
const PART = { warmup: 'Zahřátí', activation: 'Aktivace', main: 'Hlavní blok', test: 'Testy', cooldown: 'Zklidnění' };
const PHASE = { base: 'Base', build: 'Build', peak: 'Peak', taper: 'Ladění', recovery: 'Regenerace' };
const PHASE_C = { base: '#3fb6ff', build: '#ff7a45', peak: '#ff5a3c', taper: '#ffc145', recovery: '#6fd39a' };
const EQUIP = { band: 'Odporová guma', db_light: 'Jednoručky 1 kg', wrist_weight: 'Závaží 0,5 kg', ball: 'Švýcarský míč', trx: 'TRX', bar: 'Hrazda' };
const DOW = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];

// ---------- úložiště (jen tento prohlížeč) ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem('imc_' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('imc_' + k, JSON.stringify(v)); } catch {} },
};
const localISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const utc = iso => new Date(iso + 'T00:00:00Z');
const fmtD = iso => { const d = utc(iso); return `${DOW[d.getUTCDay()]} ${d.getUTCDate()}. ${d.getUTCMonth() + 1}.`; };
const mmss = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const hash = s => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

let settings = Object.assign({
  raceDate: '2027-06-13', level: 'advanced', sessionsPerWeek: 3,
  equipment: ['band', 'db_light', 'wrist_weight'], contraTags: [],
  voice: true, beep: true, explain: true, video: true, music: true, musicVol: 0.6, planStart: localISO(), progression: 0,
}, store.get('settings', {}));
if (!store.get('settings', null)) store.set('settings', settings);   // pevný začátek plánu
let logs = store.get('logs', []);           // {date, durationMin, rpe, pain, note, sec}
let lib = [], byId = new Map(), plan = [], dur = null;

const profile = () => ({ raceDate: settings.raceDate, level: settings.level, equipment: settings.equipment, sessionsPerWeek: +settings.sessionsPerWeek, contraTags: settings.contraTags });
const rebuildPlan = () => { plan = Engine.buildPlan(profile(), utc(settings.planStart)); };
const today = () => localISO();
const doneDates = () => new Set(logs.map(l => l.date));

function currentWeek() {
  const t = today();
  return plan.find(w => { const end = new Date(utc(w.start).getTime() + 6 * 864e5).toISOString().slice(0, 10); return t >= w.start && t <= end; }) || plan[0];
}
function nextSession() {
  const t = today(), done = doneDates();
  for (const w of plan) for (const s of w.sessions) if (s.date >= t && !(s.date === t && done.has(t))) return { s, w };
  return null;
}

// ---------- domů ----------
function renderHome() {
  const days = Math.ceil((utc(settings.raceDate) - utc(today())) / 864e5);
  $('daysLeft').textContent = Math.max(0, days);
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
      $('nextTitle').textContent = 'Dnes' + (n.s.type === 'test' ? ' · test + trénink' : ' · trénink');
      $('nextSub').textContent = `${PHASE[n.s.phase]}${n.s.deload ? ', odlehčovací týden' : ''} · doporučeno ${n.s.durationMin} min. Délku si můžeš změnit.`;
    } else {
      $('nextTitle').textContent = 'Dnes volný trénink';
      $('nextSub').textContent = `Další plánovaný: ${fmtD(n.s.date)}${n.s.type === 'test' ? ' (vstupní test)' : ''}, ${n.s.durationMin} min. Klidně si zacvič i dnes.`;
    }
    if (dur == null) dur = n.s.durationMin;
  } else {
    $('nextTitle').textContent = 'Volný trénink';
    $('nextSub').textContent = 'Plán je u konce, můžeš cvičit volně.';
    if (dur == null) dur = 20;
  }
  $('durChips').innerHTML = DURS.map(d => `<button aria-pressed="${d === dur}" data-d="${d}">${d}′</button>`).join('');
  $('easyLegs').checked = easyToday();
  const wo = makeWorkout();
  const mainEx = [...new Set(wo.steps.filter(s => (s.part === 'main' || s.part === 'test') && s.exerciseId).map(s => byId.get(s.exerciseId).name.cs))];
  const eqTxt = settings.equipment.length ? settings.equipment.map(k => EQUIP[k]).join(', ') : 'jen podložka';
  $('previewLine').textContent = wo.format + ': ' + mainEx.slice(0, 4).join(', ') + (mainEx.length > 4 ? '…' : '') + ` · Sestaveno pro vybavení: ${eqTxt}.`;

  // týdenní pruh
  const done = doneDates(), t = today();
  const wk = currentWeek();
  const mon = wk ? utc(wk.start) : utc(t);
  const sDates = new Set((wk?.sessions || []).map(s => s.date));
  $('weekStrip').innerHTML = Array.from({ length: 7 }, (_, i) => {
    const iso = new Date(mon.getTime() + i * 864e5).toISOString().slice(0, 10);
    const cls = [sDates.has(iso) ? 's' : '', done.has(iso) ? 'done' : '', iso === t ? 'today' : ''].join(' ');
    return `<div class="${cls}">${DOW[utc(iso).getUTCDay()]}<br><b>${utc(iso).getUTCDate()}</b>${done.has(iso) ? '<br>✓' : ''}</div>`;
  }).join('');

  // statistiky
  const total = logs.reduce((a, l) => a + (l.sec || l.durationMin * 60), 0);
  let streak = 0; // počet po sobě jdoucích plánovaných tréninků, které jsou hotové
  const past = plan.flatMap(w => w.sessions).filter(s => s.date <= t).reverse();
  for (const s of past) { if (done.has(s.date)) streak++; else if (s.date < t) break; }
  $('stats').innerHTML = `<div><b>${logs.length}</b><span class="mute">tréninků</span></div><div><b>${Math.round(total / 60)}</b><span class="mute">minut</span></div><div><b>${streak}</b><span class="mute">v řadě</span></div>`;
}

// „Den po náročném kole/běhu“ platí jen pro dnešek
const easyToday = () => settings.easyDate === today();
$('easyLegs').addEventListener('change', e => { settings.easyDate = e.target.checked ? today() : null; store.set('settings', settings); renderHome(); });
let workoutCache = null;
function makeWorkout() {
  const n = nextSession();
  const w = n?.w || currentWeek();
  const s = n?.s;
  const key = [dur, s?.date, easyToday(), settings.progression, JSON.stringify(settings.equipment), JSON.stringify(settings.contraTags), settings.level, logs.length].join('|');
  if (workoutCache?.key === key) return workoutCache.wo;
  const last = logs.at(-1);
  const wo = Engine.generateWorkout(lib, {
    durationMin: dur, phase: s?.phase || w?.phase || 'base', deload: !!s?.deload, level: settings.level,
    equipment: settings.equipment, contraTags: settings.contraTags, progression: settings.progression,
    weekLoad: w?.weekLoad || 1, seed: hash((s?.date || today()) + dur + logs.length),
    avoidIds: last?.mainIds || [], test: s?.type === 'test' && s.date === today() && !easyToday(), afterHardLegs: easyToday(),
  });
  workoutCache = { key, wo };
  return wo;
}

// ---------- zvuk a hlas ----------
let actx = null;
const getCtx = () => { try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); actx.resume?.(); } catch {} return actx; };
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
const T = (key, text) => [key, text];
const sideTok = side => side ? [T('side_' + side, side === 'L' ? 'Levá strana.' : 'Pravá strana.')] : [];
const nameTok = ex => T('n_' + ex.id, ex.name.cs + '.');
const infoTok = ex => T('i_' + ex.id, `${ex.swimTransfer} Technika: ${ex.technique.join('. ')}.`);
const TEST_KEYS = ['plank', 'pushup', 'side_plank:L', 'side_plank:P', 'hollow_hold'];
function useClips() {
  const m = settings.voiceMode || 'auto';
  if (m === 'clips') return true;
  if (m === 'device') return !('speechSynthesis' in window);
  return !csVoice;                                         // automaticky: hlas zařízení jen když má češtinu
}
function loadClip(key) {
  if (VOICE.buf.has(key)) return Promise.resolve(VOICE.buf.get(key));
  if (VOICE.loading.has(key)) return VOICE.loading.get(key);
  const pr = fetch('voice/' + key + '.mp3?v=2').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
    .then(ab => new Promise((res, rej) => getCtx().decodeAudioData(ab, res, rej)))
    .then(b => { VOICE.buf.set(key, b); return b; }).catch(() => null);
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
function showSub(t) { const el = document.getElementById('subtitle'); if (el) { el.textContent = t || ''; el.classList.toggle('hidden', !t); } }
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
let wakeLock = null;
async function lockScreen() { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (P.active && document.visibilityState === 'visible') lockScreen(); });

// ---------- média cviku: vlastní video (videos/<id>.mp4), jinak animace ----------
function showMedia(box, id) {
  const ex = byId.get(id);
  box.innerHTML = '<svg class="fig" aria-label="Animace cviku"></svg>';
  let stop = Figures.animate(box.firstChild, id, ex.category);
  if (settings.video) {
    const v = document.createElement('video');
    Object.assign(v, { muted: true, loop: true, playsInline: true, autoplay: true, preload: 'auto' });
    v.setAttribute('aria-label', 'Video cviku ' + ex.name.cs);
    v.addEventListener('loadeddata', () => { if (!box.isConnected) return; stop(); stop = () => v.pause(); box.innerHTML = ''; box.appendChild(v); v.play().catch(() => {}); }, { once: true });
    v.addEventListener('error', () => {}, { once: true });
    v.src = 'videos/' + id + '.mp4';
  }
  return () => stop();
}
const ytLink = ex => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(ex.name.en + ' exercise proper form');

// ---------- hudba ----------
const isSpeaking = () => Date.now() < SP.busyUntil;
function musicOn() { if (!settings.music || !P.active || P.paused) return; Music.setVolume(settings.musicVol ?? .6); Music.start(getCtx(), isSpeaking); }
function updateMusicBtn() { const b = $('musicBtn'); b.setAttribute('aria-pressed', String(!!settings.music)); b.textContent = settings.music ? '♪ hudba' : '♪ vyp.'; b.style.opacity = settings.music ? 1 : .55; }
$('musicBtn').addEventListener('click', () => {
  settings.music = !settings.music; store.set('settings', settings); updateMusicBtn();
  if (settings.music) musicOn(); else Music.stop();
});

// ---------- YouTube ukázky (odkazy uložené v tomto prohlížeči) ----------
let ytMap = store.get('yt', {});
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
  const v = ytMap[id]; if (!v) return;
  $('ytBody').innerHTML = `<h3 style="font-size:22px;margin:0 0 10px">${esc(byId.get(id).name.cs)}</h3>${ytBlock(v, true)}<button class="go" id="ytClose" style="margin-top:12px">Zavřít</button>`;
  $('ytSheet').classList.remove('hidden');
  $('ytClose').addEventListener('click', () => { $('ytBody').innerHTML = ''; $('ytSheet').classList.add('hidden'); });
}
$('ytChip').addEventListener('click', () => { if (P.figId) openYt(P.figId); });

// ---------- přehrávač ----------
const P = { active: false, wo: null, i: 0, endsAt: 0, left: 0, paused: false, timer: null, spoken: {}, halfSaid: false, startedAt: 0, elapsedWork: 0 };

function startWorkout() {
  P.wo = makeWorkout(); P.i = -1; P.active = true; P.paused = false; P.halfSaid = false; P.startedAt = Date.now(); P.seen = new Set();
  $('player').classList.remove('hidden');
  const parts = ['warmup', 'activation', 'main', 'test', 'cooldown'].filter(p => P.wo.parts[p] > 0);
  $('pbar').innerHTML = parts.map(p => `<span style="flex:${P.wo.parts[p]};color:var(--${p})" data-p="${p}"><i></i></span>`).join('');
  lockScreen(); beep(660, 80); updateMusicBtn(); musicOn(); Music.setPart('warmup');
  say([T('zaciname', 'Začínáme.')]);
  // přednačti nahrávky pro tento trénink
  if (useClips()) { const ids = [...new Set(P.wo.steps.filter(x => x.exerciseId).map(x => x.exerciseId))]; preloadClips(['zaciname', 'pauza', 'dalsi_cvik', 'dalsi', 'druha_strana', 'deset', 'polovina', 'hotovo', 'side_L', 'side_P', ...ids.flatMap(id => ['n_' + id, 'i_' + id])]); }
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
    if (settings.explain && !P.seen.has(ex.id) && st.mode !== 'max') say([...head, infoTok(ex)]);
    else say(head);
    P.seen.add(ex.id);
  } else if (nxt && settings.explain && !P.seen.has(nxt.exerciseId) && st.seconds >= 12 && nxt.mode !== 'max') {
    const nex = byId.get(nxt.exerciseId);
    say([...(st.kind === 'rest' ? [T('pauza', 'Pauza.')] : []), T('dalsi_cvik', 'Další cvik:'), nameTok(nex), infoTok(nex)]);
    P.seen.add(nex.id);
  } else if (nxt) {
    const nex = byId.get(nxt.exerciseId);
    say(st.kind === 'rest' ? [T('pauza', 'Pauza.'), T('dalsi_cvik', 'Další cvik:'), nameTok(nex)] : (nxt.side === 'P' && P.wo.steps[P.i - 1]?.exerciseId === nxt.exerciseId ? [T('druha_strana', 'Druhá strana.')] : [T('dalsi', 'Další:'), nameTok(nex)]));
  }
  const total = P.wo.totalSec, done = P.wo.steps.slice(0, P.i).reduce((a, s) => a + s.seconds, 0);
  if (!P.halfSaid && done >= total / 2) { P.halfSaid = true; setTimeout(() => say([T('polovina', 'Polovina tréninku.')], true), 1500); }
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
    if (P.left <= 0) return go(P.i + 1);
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
  if (figId !== P.figId) { P.stopFig?.(); P.figId = figId; P.stopFig = figId ? showMedia($('media'), figId) : null; }
  $('media').style.opacity = st.kind === 'work' ? 1 : 0.55;
  $('ytChip').classList.toggle('hidden', !(figId && ytMap[figId]));
  $('partLabel').textContent = PART[st.part]; $('partLabel').style.color = `var(--${st.part})`;
  const ex = st.exerciseId ? byId.get(st.exerciseId) : null;
  const work = st.kind === 'work';
  $('exName').textContent = work ? (st.mode === 'max' ? st.label.replace('TEST: ', '') : ex.name.cs) : (st.kind === 'rest' ? 'Pauza' : 'Přechod');
  const meta = [];
  if (work && st.side) meta.push(st.side === 'L' ? 'levá strana' : 'pravá strana');
  if (work && st.rounds) meta.push(`kolo ${st.round}/${st.rounds}`);
  if (work && st.load) meta.push(st.load);
  $('exMeta').textContent = meta.join(' · ');
  $('exTips').innerHTML = work && ex ? ex.technique.map(t => `<li>• ${esc(t)}</li>`).join('') : '';
  $('doneBtn').classList.toggle('hidden', !(work && (st.mode === 'reps' || st.mode === 'max')));
  const nxt = upcomingWork(P.i + 1);
  $('nextUp').classList.toggle('hidden', work || !nxt);
  if (!work && nxt) { const n = byId.get(nxt.exerciseId); $('nextUp').textContent = `Další: ${nxt.mode === 'max' ? nxt.label.replace('TEST: ', '') : n.name.cs}${nxt.side ? ' (' + nxt.side + ')' : ''}${nxt.reps ? ' – ' + nxt.reps + '×' : nxt.mode === 'time' ? ' – ' + nxt.seconds + ' s' : ''}`; }
  $('addBtn').disabled = work; $('addBtn').style.opacity = work ? .4 : 1;
}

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
  setTimeout(() => {}, 0);
  try { wakeLock?.release(); } catch {} wakeLock = null;
  $('player').classList.add('hidden');
  const sec = Math.round((Date.now() - P.startedAt) / 1000);
  P.result = { sec, mainIds: [...new Set(P.wo.steps.filter(s => s.part === 'main' && s.exerciseId).map(s => s.exerciseId))], durationMin: P.wo.durationMin, completed: P.i + 1, early: !!early };
  if (!early) { say([T('hotovo', 'Hotovo. Skvělá práce!')]); beep(1318, 300); }
  $('rateSum').textContent = `${mmss(sec)} min · ${P.i + 1} z ${P.wo.steps.length} kroků${early ? ' (ukončeno dříve)' : ''}`;
  rate.rpe = 7; rate.pain = 0; $('note').value = '';
  renderRate(); $('rate').classList.remove('hidden');
}

// ---------- hodnocení ----------
const rate = { rpe: 7, pain: 0 };
function renderRate() {
  $('rpeBtns').innerHTML = Array.from({ length: 10 }, (_, i) => `<button data-r="${i + 1}" aria-pressed="${rate.rpe === i + 1}">${i + 1}</button>`).join('');
  for (const b of $('painBtns').children) b.setAttribute('aria-pressed', String(+b.dataset.v === rate.pain));
}
$('rpeBtns').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { rate.rpe = +b.dataset.r; renderRate(); } });
$('painBtns').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { rate.pain = +b.dataset.v; renderRate(); } });
$('saveRate').addEventListener('click', () => {
  const prev = logs.at(-1);
  const entry = { date: today(), savedAt: new Date().toISOString(), rpe: rate.rpe, pain: !!rate.pain, note: $('note').value.trim(), ...P.result };
  logs.push(entry); store.set('logs', logs);
  settings.progression = Engine.adjustProgression(settings.progression, entry, prev);
  store.set('settings', settings);
  $('rate').classList.add('hidden'); dur = null; renderHome();
});

// ---------- plán a náhled ----------
function renderPlan() {
  const cw = currentWeek(), done = doneDates();
  const legend = Object.entries(PHASE).map(([k, v]) => `<span><i style="background:${PHASE_C[k]}"></i>${v}</span>`).join('');
  $('planBody').innerHTML = `<div class="legend">${legend}</div>` + plan.map(w => {
    const d = w.sessions.filter(s => done.has(s.date)).length;
    const pct = w.sessions.length ? d / w.sessions.length * 100 : 0;
    return `<div class="wk${w === cw ? ' cur' : ''}"><span class="n">${w.index}</span><div><div>${fmtD(w.start)} · ${PHASE[w.phase]}${w.deload ? ' · odlehčení' : ''}${w.raceWeek ? ' · <b>ZÁVOD</b>' : ''}${w.sessions.some(s => s.type === 'test') ? ' · test' : ''}</div><div class="bar" style="background:linear-gradient(90deg,${PHASE_C[w.phase]} ${pct}%,rgba(255,255,255,.12) ${pct}%)"></div></div><span class="mute">${d}/${w.sessions.length} · ${w.sessions[0]?.durationMin ?? '–'}′</span></div>`;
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
      return `<li data-ex="${esc(s.exerciseId)}"><b>${esc(s.mode === 'max' ? s.label.replace('TEST: ', '') : ex.name.cs)}</b> – ${dose}${ex.perSide && s.mode !== 'max' ? ' / strana' : ''}${s.load ? ' · ' + esc(s.load) : ''}<br><span class="mute" style="font-size:14px">${esc(ex.swimTransfer)}</span></li>`;
    }).join('') + '</ul>';
  }).join('');
}

// ---------- knihovna a detail cviku ----------
const CATS = { warmup: 'Zahřátí a mobilita', activation: 'Aktivace lopatek a ramen', core_antiext: 'Core – anti-extenze', core_rotation: 'Core – anti-rotace a rotace', core_posterior: 'Core – zadní řetězec', arms: 'Paže a záběr', stretch: 'Protažení' };
function renderLib() {
  $('libBody').innerHTML = `<p class="mute">${lib.length} cviků. Klepni na cvik pro animaci a techniku. Šedé cviky potřebují vybavení, které nemáš.</p>` + Object.entries(CATS).map(([c, n]) =>
    `<h3 class="lib-cat">${n}</h3><div class="lib-grid">` + lib.filter(e => e.category === c).map(e => {
      const ok = Engine.isAvailable(e, settings.equipment, settings.contraTags);
      return `<button data-ex="${esc(e.id)}" style="${ok ? '' : 'opacity:.45'}"><svg data-fig="${esc(e.id)}"></svg><span>${esc(e.name.cs)}</span><small>${esc(e.name.en)} · ${'●'.repeat(e.difficulty)}</small></button>`;
    }).join('') + '</div>').join('');
  $('libBody').querySelectorAll('svg[data-fig]').forEach(sv => { const e = byId.get(sv.dataset.fig); sv.style.color = 'var(--ink)'; Figures.still(sv, e.id, e.category, 1); });
}
let stopExd = null;
function openExercise(id) {
  const e = byId.get(id); if (!e) return;
  const v = x => x.id && byId.get(x.id) ? `<b>${esc(byId.get(x.id).name.cs)}</b><br>` : '';
  $('exdBody').innerHTML = `<div class="media" id="exdMedia" style="height:min(42vh,320px)"></div>
    <h2 style="font-size:30px">${esc(e.name.cs)}</h2><p class="mute" style="margin:2px 0 0">${esc(e.name.en)} · obtížnost ${e.difficulty}/5 · ${esc(e.muscles.join(', '))}</p>
    <p style="margin:10px 0 0"><b>Přenos do plavání:</b> ${esc(e.swimTransfer)}</p>
    <h3>Technika</h3><ul>${e.technique.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <h3>Častá chyba</h3><ul>${e.mistakes.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <div class="var"><div><span class="mute">Jednodušší</span><br>${v(e.easier)}${esc(e.easier.note)}</div><div><span class="mute">Těžší</span><br>${v(e.harder)}${esc(e.harder.note)}</div></div>
    <h3>Ukázka z YouTube</h3>
    <div id="exdYt">${ytMap[e.id] ? ytBlock(ytMap[e.id], false) : '<p class="mute" style="font-size:15px;margin:0">Zatím bez videa. Najdi ukázku, zkopíruj odkaz a vlož ho sem. Uloží se v tomto telefonu.</p>'}</div>
    <p style="margin:10px 0 6px"><a href="${ytLink(e)}" target="_blank" rel="noopener" style="color:var(--activation);font-weight:600">🔎 Najít video na YouTube</a></p>
    <div style="display:flex;gap:8px"><input id="ytInput" type="url" inputmode="url" placeholder="Vlož odkaz, např. https://youtu.be/…" value="${esc(ytMap[e.id]?.url || '')}"><button type="button" id="ytSave" style="background:var(--card);padding:0 14px">Uložit</button></div>
    <p class="mute" id="ytMsg" style="font-size:14px;margin:6px 0 0"></p>
    <button class="go" id="exdClose" style="margin-top:16px">Zavřít</button>`;
  stopExd?.(); stopExd = showMedia($('exdMedia'), e.id);
  $('exd').classList.remove('hidden');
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
$('toLib').addEventListener('click', () => { renderLib(); $('lib').classList.remove('hidden'); });

// ---------- nastavení ----------
function fillSettings() {
  $('raceDate').value = settings.raceDate; $('level').value = settings.level; $('spw').value = String(settings.sessionsPerWeek);
  $('equipBox').innerHTML = Object.entries(EQUIP).map(([k, v]) => `<label style="font-weight:400;margin:6px 0"><input type="checkbox" id="eq_${k}" data-k="${k}" style="width:auto" ${settings.equipment.includes(k) ? 'checked' : ''}> ${v}</label>`).join('');
  $('c_shoulder').checked = settings.contraTags.includes('shoulder_overhead');
  $('c_lumbar').checked = settings.contraTags.includes('lumbar_flexion');
  $('c_impact').checked = settings.contraTags.includes('impact');
  $('musicOn').checked = settings.music !== false; $('musicVol').value = String(Math.round((settings.musicVol ?? .6) * 100));
  $('voiceMode').value = settings.voiceMode || 'auto';
  $('voiceOn').checked = settings.voice; $('beepOn').checked = settings.beep; $('explainOn').checked = settings.explain !== false; $('videoOn').checked = settings.video !== false;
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
$('voiceMode').addEventListener('change', () => { settings.voiceMode = $('voiceMode').value; });
$('voiceTest').addEventListener('click', () => {
  const was = settings.voice; settings.voice = true; pickVoice();
  getCtx(); say([T('voicetest', 'Test hlasu. Plank na předloktích. Lokty pod rameny, tělo v jedné linii. Klidné dýchání.')]);
  settings.voice = was || $('voiceOn').checked;
  let n = 0; try { n = speechSynthesis.getVoices().length; } catch {}
  $('voiceInfo').textContent = useClips() ? 'Čte se z nahrávek v aplikaci (funguje všude, i v aplikaci Claude).' : csVoice ? `Hlas: ${csVoice.name} (${csVoice.lang}).` : (n ? 'Český hlas v zařízení nenalezen – čte se výchozím hlasem. Android: Nastavení → Převod textu na řeč → nainstalovat češtinu.' : 'Seznam hlasů se zatím nenačetl, zkus to za chvíli znovu.');
});
$('setForm').addEventListener('submit', e => {
  e.preventDefault();
  settings.raceDate = $('raceDate').value || settings.raceDate;
  settings.level = $('level').value; settings.sessionsPerWeek = +$('spw').value;
  settings.equipment = [...$('equipBox').querySelectorAll('input:checked')].map(i => i.dataset.k);
  settings.contraTags = [['c_shoulder', 'shoulder_overhead'], ['c_lumbar', 'lumbar_flexion'], ['c_impact', 'impact']].filter(([id]) => $(id).checked).map(([, t]) => t);
  settings.music = $('musicOn').checked; settings.musicVol = (+$('musicVol').value || 60) / 100;
  settings.voiceMode = $('voiceMode').value;
  settings.voice = $('voiceOn').checked; settings.beep = $('beepOn').checked; settings.explain = $('explainOn').checked; settings.video = $('videoOn').checked;
  store.set('settings', settings); rebuildPlan(); dur = null; workoutCache = null;
  closePages(); renderHome();
  const n = $('previewLine'); n.style.color = 'var(--activation)'; setTimeout(() => { n.style.color = ''; }, 2500);
});

// ---------- navigace a ovládání ----------
const closePages = () => document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { closePages(); renderHome(); }));
$('toPlan').addEventListener('click', () => { renderPlan(); $('plan').classList.remove('hidden'); });
$('toPreview').addEventListener('click', () => { renderPreview(); $('preview').classList.remove('hidden'); });
$('toSettings').addEventListener('click', () => { fillSettings(); $('settings').classList.remove('hidden'); });
$('durChips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { dur = +b.dataset.d; renderHome(); } });
$('startBtn').addEventListener('click', () => { try { speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch {} startWorkout(); });
$('pauseBtn').addEventListener('click', togglePause);
$('skipBtn').addEventListener('click', () => { if (P.active) { P.paused = false; $('pauseBtn').textContent = '❚❚'; go(P.i + 1); } });
$('doneBtn').addEventListener('click', () => { if (P.active) go(P.i + 1); });
$('prevBtn').addEventListener('click', () => {
  if (!P.active) return;
  let j = P.i; const st = P.wo.steps[j];
  if (st.kind !== 'work') { while (j > 0 && P.wo.steps[j].kind !== 'work') j--; }
  P.paused = false; $('pauseBtn').textContent = '❚❚'; go(j);
});
$('addBtn').addEventListener('click', () => { if (!P.active) return; const st = P.wo.steps[P.i]; if (st.kind === 'work') return; P.endsAt += 15000; P.left += 15; st.seconds += 15; say([T('plus15', 'Plus patnáct sekund.')]); render(false); });
$('endBtn').addEventListener('click', () => { if (P.active) finish(true); });
$('safetyOk').addEventListener('click', () => { store.set('safetyOk', true); $('safety').classList.add('hidden'); });

// ---------- start ----------
fetch('exercises.json').then(r => r.json()).then(data => {
  lib = data.exercises; byId = new Map(lib.map(e => [e.id, e]));
  rebuildPlan(); renderHome();
  if (!store.get('safetyOk', false)) $('safety').classList.remove('hidden');
}).catch(err => { $('nextTitle').textContent = 'Knihovnu cviků se nepodařilo načíst'; console.error(err); });
}
