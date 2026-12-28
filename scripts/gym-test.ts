// Kontrola programu Posilovna / Doma: délka, dostupnost, zátěže, přesuny, výměna a postup.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Gym } from '../src/engine/index';
import type { GymExercise, GymInput, GymState } from '../src/engine/gym';
const all: GymExercise[] = JSON.parse(readFileSync('src/data/gym.json', 'utf8')).exercises, lib = new Map(all.map(e => [e.id, e]));
const base: GymInput = { loc: 'gym', durationMin: 60, level: 1, goal: 'shape', focus: 'balanced', perWeek: 3, done: 0, bodyKg: 65, contra: [], missing: [], homeKit: ['loop', 'band', 'wheel'], homeDb: [1, 2, 3], walk: 'medium', crowded: false, easy: false, supersets: false, loads: {}, gapDays: 0 };
let n = 0, off: string[] = [], zonesN = 0, zonesC = 0, zn = 0; const use = new Map<string, number>();
for (const loc of ['gym', 'home'] as const) for (const durationMin of [20, 30, 45, 60, 75]) for (const level of [0, 1, 2] as const) for (const goal of ['shape', 'strength', 'fit'] as const)
for (const perWeek of [2, 3, 4, 5]) for (let done = 0; done < perWeek; done++) for (const [focus, contra, supersets, crowded] of [['balanced', [], false, false], ['glutes', [], true, true], ['back', ['knee'], false, false], ['core', ['lumbar', 'pf'], true, false], ['arms', ['shoulder'], false, true]] as const) {
  const i: GymInput = { ...base, loc, durationMin, level, goal, perWeek, done: done + (n % 7) * perWeek * 3, focus, contra: [...contra], supersets, crowded };
  const w = Gym.buildGym(all, i); n++;
  const min = w.totalSec / 60;
  if (min > durationMin + 4 || min < durationMin * .8) off.push(`${loc} ${durationMin}' ${goal} ${perWeek}x${w.key} ${focus} → ${min.toFixed(0)}`);
  assert.ok(w.items.length >= 2, `${loc} ${durationMin}`); assert.equal(new Set(w.items.map(x => x.ex)).size, w.items.length);
  for (const s of w.steps) { const e = lib.get(s.ex)!; assert.ok(Gym.available(e, i), `${e.id} ${contra}`); assert.ok(s.seconds > 0 && Number.isFinite(s.seconds)); }
  for (const x of w.items) { const e = lib.get(x.ex)!; use.set(loc + ':' + x.ex, (use.get(loc + ':' + x.ex) || 0) + 1); if (Gym.hasKg(e.load)) assert.ok(x.kg > 0 && Gym.scale(e, loc, i.homeDb).includes(x.kg), x.ex + x.kg); assert.ok(x.hold || (x.reps! >= x.lo && x.reps! <= x.hi)); }
  // zóny na sebe navazují: do žádné se nevrací (kromě kardia na konec)
  if (loc === 'gym') { const m = w.steps.filter(s => s.kind === 'move' && s.part === 'main').map(s => (s as { zone: string }).zone), u = m.filter((z, k) => z !== m[k - 1]); assert.equal(new Set(u).size, u.length, u.join()); }
  if (loc === 'gym' && durationMin === 60) { const z = new Set(w.items.map(x => Gym.zoneOf(lib.get(x.ex)!, 'gym'))).size; if (crowded) zonesC += z; else zonesN += z; zn++; }
  const mv = w.steps.filter(s => s.kind === 'move' && s.part === 'main').length; assert.equal(mv, w.items.length - w.items.filter(x => x.pairWith).length);
  // náhrady, výměna a odložení
  if (n % 5 === 0) for (const x of w.items) {
    const alt = Gym.gymAlternatives(all, i, x.ex, w.items.map(y => y.ex));
    if (loc === 'gym' && !contra.length) assert.ok(alt.length >= 1 || ['calf'].includes(x.pat), 'bez náhrady ' + x.ex);
    if (alt[0]) { const r = Gym.regym(all, i, w, x.ex, { swap: alt[0].ex.id }, 1)!; assert.ok(!r.wo.items.some(y => y.ex === x.ex)); assert.equal(r.wo.steps[r.index].kind, 'move'); assert.deepEqual(r.wo.steps.slice(0, r.index), w.steps.slice(0, r.index)); assert.equal(r.wo.steps.filter(s => s.part === 'cool').length, w.steps.filter(s => s.part === 'cool').length); }
    const l = Gym.regym(all, i, w, x.ex, { later: true }); if (l) { assert.equal(l.wo.items.length, w.items.length); assert.equal(l.wo.steps.filter(s => s.kind === 'set' && !s.ramp).length, w.steps.filter(s => s.kind === 'set' && !s.ramp).length, x.ex); }
  }
}
// postup za 12 týdnů při „akorát“ a po pravidelných trénincích
for (const loc of ['gym', 'home'] as const) {
  const loads: Record<string, GymState> = {}, first: Record<string, number> = {};
  for (let done = 0; done < 36; done++) {
    const i = { ...base, loc, done, loads }, w = Gym.buildGym(all, i);
    for (const x of w.items) { const k = Gym.loadKey(x.ex, loc); first[k] ??= x.kg; loads[k] = Gym.progress(lib.get(x.ex)!, x, Array.from({ length: x.sets }, () => ({ kg: x.kg, reps: x.reps || 0, feel: 'ok' as const })), loc, i.homeDb, { hold: w.deload ? loads[k] : null }); }
  }
  console.log(loc, 'po 12 týdnech:', Object.entries(loads).map(([k, v]) => `${k.replace('@home', '')} ${first[k]}→${v.kg}×${v.reps}`).join(', '));
}
const lp = lib.get('leg_press')!, ap = lib.get('assisted_pullup')!, it = { lo: 8, hi: 12, isNew: false, reps: 12 };
assert.equal(Gym.progress(lp, it, [{ kg: 60, reps: 12, feel: 'ok' }], 'gym', []).kg, 70);
assert.equal(Gym.progress(lp, it, [{ kg: 60, reps: 6, feel: 'hard' }], 'gym', []).kg, 50);
assert.equal(Gym.progress(ap, it, [{ kg: 30, reps: 12, feel: 'ok' }], 'gym', []).kg, 25);        // méně dopomoci = těžší
console.log('odhad 65 kg:', all.filter(e => e.loc.includes('g') && Gym.hasKg(e.load)).map(e => `${e.id} ${[0, 1, 2].map(l => Gym.startKg(e, { ...base, level: l as 0 })).join('/')}`).join(', '));
const ex = Gym.buildGym(all, base); console.log(ex.name, Math.round(ex.totalSec / 60) + "'", 'přesuny', Math.round(ex.moveSec / 60) + "'", ex.route.join(' → '), '|', ex.items.map(x => `${x.ex} ${x.sets}×${x.reps ?? x.hold + 's'} ${x.kg}`).join(', '));
const h = Gym.buildGym(all, { ...base, loc: 'home', durationMin: 30, supersets: true }); console.log(h.name, Math.round(h.totalSec / 60) + "'", h.items.map(x => `${x.ex} ${x.sets}×${x.reps ?? x.hold + 's'} ${x.kg}${x.pairWith ? ' +' : ''}`).join(', '));
console.log('tréninků', n, '| mimo délku', off.length, off.slice(0, 12), '| zóny běžně', (zonesN / (zn * .6)).toFixed(2), 'plno', (zonesC / (zn * .4)).toFixed(2));
console.log('nepoužité:', all.filter(e => !['warm', 'stretch', 'cardio'].includes(e.pat)).flatMap(e => [e.loc.includes('g') && !use.has('gym:' + e.id) ? 'g:' + e.id : '', e.loc.includes('h') && !use.has('home:' + e.id) ? 'h:' + e.id : '']).filter(Boolean).join(' ') || 'žádné');
