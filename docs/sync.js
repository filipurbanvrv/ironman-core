// Úložiště dat. Vždy ukládá do prohlížeče (localStorage, klíče imc_*). V aplikaci Claude navíc do soukromé databáze artefaktu
// (data/users/<id>), takže nastavení a tréninky přežijí aktualizaci i výměnu zařízení. Na webu zůstávají jen v prohlížeči.
// Pravidla slučování: nastavení a váhy = platí novější verze; tréninky = sjednocení (nic se neztratí), mažou se jen obnovou zálohy.
(function () {
'use strict';
const KEYS = ['program', 'safetyOk', 'settings', 'loads', 'yt', 'core_active', 'gym_settings', 'gym_loads', 'gym_active'], LOGS = { logs: 'core', gym_logs: 'gym' };
const mem = new Map();                                     // když prohlížeč ukládání nedovolí, data drží aspoň do zavření
const get = (k, d) => { try { const v = localStorage.getItem('imc_' + k); if (v) return JSON.parse(v); } catch {} return mem.has(k) ? structuredClone(mem.get(k)) : d; };
const write = (k, v) => { try { localStorage.setItem('imc_' + k, JSON.stringify(v)); mem.delete(k); return true; } catch { mem.set(k, structuredClone(v)); return false; } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const meta = () => ({ ok: false, at: {}, del: {}, ...get('sync', {}) });      // ok = zařízení už se s účtem spojilo; at = čas poslední změny; del = tréninky ke smazání v účtu
const setMeta = f => { const m = meta(); f(m); write('sync', m); };

// Stálé označení tréninku: čas uložení, u starších záznamů datum a délka
function ids(list) {
  const seen = {};
  return list.map(l => { let id = String(l.savedAt || `${l.date}_${l.sec || 0}_${l.rpe || 0}`).replace(/[^\w.:+~@-]/g, '_').slice(0, 100); seen[id] = (seen[id] || 0) + 1; return seen[id] > 1 ? id + '_' + seen[id] : id; });
}
const order = list => list.map((l, i) => [l, i]).sort((a, b) => (a[0].date < b[0].date ? -1 : a[0].date > b[0].date ? 1 : String(a[0].savedAt || '') < String(b[0].savedAt || '') ? -1 : String(a[0].savedAt || '') > String(b[0].savedAt || '') ? 1 : a[1] - b[1])).map(x => x[0]);

let db = null, root = '', state = 'local', last = 0, pulling = null, onState = () => {}, onChange = () => {}, busy = () => false;
const setState = s => { state = s; if (s === 'saved') last = Date.now(); onState(s, last); };

// ---------- fronta zápisů do účtu: jeden po druhém, opakované změny se slijí ----------
const queue = new Map(); let running = false, timer = 0, retry = 0;
function enqueue(path, make) { queue.set(path, make); if (db) { clearTimeout(timer); timer = setTimeout(flush, 400); } }
const wait = ms => new Promise(r => setTimeout(r, ms));
async function flush() {
  if (running || !db || !queue.size) return; running = true; setState('saving');
  let bad = false;
  while (queue.size) {
    const [path, make] = queue.entries().next().value; queue.delete(path);
    const put = () => db.doc(path).set(JSON.parse(JSON.stringify(make())));
    try { await put(); } catch (e) {
      if (e?.code === 'revoked' || e?.code === 'not_granted') { db = null; bad = true; break; }
      await wait(1500 + Math.random() * 1500);
      try { await put(); } catch { bad = true; if (!queue.has(path)) queue.set(path, make); break; }
    }
    const id = path.split('/').pop(); if (make.del) setMeta(m => { delete m.del[id]; });
  }
  running = false; setState(bad ? 'error' : 'saved');
  clearTimeout(retry); if (bad && db) retry = setTimeout(flush, 30000);
}
const pushKey = k => enqueue(`${root}/${k}`, () => ({ v: get(k, null), at: meta().at[k] || 1 }));
const logPath = (k, id) => `${root}/lists/${LOGS[k]}/${id}`;
const pushLog = (k, id, l) => enqueue(logPath(k, id), () => ({ v: l }));
const pushDel = (k, id) => { const f = () => ({ del: true }); f.del = true; enqueue(logPath(k, id), f); };

// ---------- zápis z aplikace ----------
function set(k, v, replace = false) {
  if (k in LOGS) return setLogs(k, v, replace);
  if (same(get(k, undefined), v)) return true;
  const ok = write(k, v);
  if (KEYS.includes(k)) { setMeta(m => { m.at[k] = m.ok || replace ? Date.now() : 1; }); if (db) pushKey(k); }
  return ok;
}
function setLogs(k, list, replace) {
  const old = get(k, []), oi = ids(old), ni = ids(list), have = new Set(ni);
  // běžné uložení nikdy nesmaže trénink, který mezitím přidala jiná karta nebo zařízení
  const lost = old.filter((_, i) => !have.has(oi[i]));
  const all = !replace && lost.length ? order([...list, ...lost]) : list, ok = write(k, all);
  if (replace) setMeta(m => { oi.forEach(id => { if (!have.has(id)) m.del[id] = k; }); ni.forEach(id => { delete m.del[id]; }); });
  if (db) { const was = new Set(oi); list.forEach((l, i) => { if (replace || !was.has(ni[i])) pushLog(k, ni[i], l); }); if (replace) oi.forEach(id => { if (!have.has(id)) pushDel(k, id); }); }
  return ok;
}

// ---------- načtení z účtu a sloučení ----------
async function pull() {
  if (!db) return; if (pulling) return pulling;
  return (pulling = (async () => {
    const read = () => Promise.all([db.collection(root).get(), ...Object.values(LOGS).map(n => db.collection(`${root}/lists/${n}`).limit(1000).get())]);
    let r = await read();
    for (let i = 0; i < 3 && r.some(s => s.metadata?.fromCache); i++) { await wait(1500); r = await read(); }
    const sure = !r.some(s => s.metadata?.fromCache);         // jen potvrzená odpověď smí rozhodnout, že v účtu něco chybí
    while (busy()) await wait(3000);                          // během tréninku data pod rukama neměň
    let changed = false; const m = meta(), now = Date.now(), cloud = new Map(r[0].docs.map(d => [d.id, d.data()]));
    for (const k of KEYS) {
      const c = cloud.get(k), mine = get(k, undefined), at = mine === undefined ? 0 : m.at[k] || 1;
      if (c && 'v' in c && (c.at || 1) > at) { m.at[k] = c.at || 1; if (!same(mine, c.v)) { write(k, structuredClone(c.v)); changed = true; } }
      else if (sure && mine !== undefined && (!c || at > (c.at || 1))) { m.at[k] = at > 1 ? at : now; pushKey(k); }
    }
    Object.keys(LOGS).forEach((k, n) => {
      const mine = get(k, []), mi = ids(mine), has = new Set(mi), dead = new Set(), add = [], inCloud = new Set();
      for (const d of r[n + 1].docs) { const c = d.data(); inCloud.add(d.id); if (m.del[d.id]) { if (!c.del) pushDel(k, d.id); else delete m.del[d.id]; } else if (c.del) dead.add(d.id); else if (c.v && !has.has(d.id)) add.push(structuredClone(c.v)); }
      const keep = mine.filter((_, i) => !dead.has(mi[i]));
      if (add.length || keep.length !== mine.length) { write(k, order([...keep, ...add])); changed = true; }
      if (sure) mine.forEach((l, i) => { if (!inCloud.has(mi[i])) pushLog(k, mi[i], l); });
    });
    if (sure) m.ok = true; write('sync', m); last = now; setState('saved'); flush();
    if (changed) onChange();
  })().catch(() => { setState('error'); clearTimeout(retry); if (db) retry = setTimeout(pull, 30000); }).finally(() => { pulling = null; }));
}
async function connect() {
  if (!self.claude?.use) return;
  setState('connecting');
  try {
    const [d, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = d && user && await user.id();
    if (!id) return setState('local');
    root = 'data/users/' + id; db = d; await pull();
  } catch { setState('local'); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && db && Date.now() - last > 60000 && !busy()) pull(); });
addEventListener('pagehide', () => { clearTimeout(timer); flush(); });
self.Store = {
  get, set, ids, connect, pull,
  get state() { return state; }, get last() { return last; }, get cloud() { return !!db; },
  hooks: h => { onState = h.state || onState; onChange = h.change || onChange; busy = h.busy || busy; },
  // požádej prohlížeč, ať data při nedostatku místa nemaže
  persist: () => { try { navigator.storage?.persist?.().catch(() => {}); } catch {} },
};
})();
