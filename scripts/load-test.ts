// Ověří progresi činek, jejich zařazování do tréninku a rotaci cviků.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { adjustLoad, buildPlan, generateWorkout, loadText } from '../src/engine/index';
import type { Exercise, LoadState } from '../src/engine/types';
const lib: Exercise[] = JSON.parse(readFileSync('src/data/exercises.json', 'utf8')).exercises;
const byId = new Map(lib.map(e => [e.id, e]));

const fly = byId.get('reverse_fly')!.dumbbell!, er = byId.get('sidelying_er')!.dumbbell!, twist = byId.get('russian_twist')!.dumbbell!;
assert.deepEqual(adjustLoad(fly, { kg: 1, reps: 10 }, 'ok'), { kg: 1, reps: 11 });
assert.deepEqual(adjustLoad(fly, { kg: 1, reps: 15 }, 'ok'), { kg: 1.5, reps: 10 });
assert.deepEqual(adjustLoad(fly, { kg: 1, reps: 15 }, 'ok', { maxKg: 1 }), { kg: 1, reps: 15 });
assert.deepEqual(adjustLoad(fly, { kg: 3, reps: 15 }, 'easy'), { kg: 3, reps: 15 });
assert.deepEqual(adjustLoad(fly, { kg: 1, reps: 12 }, 'hard'), { kg: 0.5, reps: 12 });
assert.deepEqual(adjustLoad(fly, { kg: 0.5, reps: 8 }, 'hard'), { kg: 0.5, reps: 8 });
assert.deepEqual(adjustLoad(fly, { kg: 1.5, reps: 12 }, 'easy', { pain: true }), { kg: 1, reps: 12 });
assert.deepEqual(adjustLoad(fly, { kg: 1, reps: 15 }, 'easy', { hold: true }), { kg: 1, reps: 15 });
assert.deepEqual(adjustLoad(fly, { kg: 1, reps: 12 }, undefined), { kg: 1, reps: 12 });
assert.equal(adjustLoad(er, adjustLoad(er, { kg: 1 }, 'easy'), 'easy').kg, 1.5);
assert.equal(adjustLoad(er, adjustLoad(er, adjustLoad(er, { kg: 1 }, 'easy'), 'ok'), 'easy').kg, 1);
assert.equal(loadText(twist, 0), 'bez činky');
assert.equal(loadText(fly, 1.5), '2 činky po 1,5 kg');

// celý plán do závodu, různé náhodné starty; rotace podle posledních 4 tréninků
const count: Record<string, number> = {};
let n = 0, withDb = 0;
for (let run = 0; run < 20; run++) {
  let recent: string[][] = []; const loads: Record<string, LoadState> = {};
  for (const w of buildPlan({ raceDate: '2027-06-13', level: 'advanced', equipment: [], sessionsPerWeek: 3, contraTags: [] }, new Date('2026-12-28T00:00:00Z'))) for (const s of w.sessions) {
    if (s.phase === 'recovery') continue;
    const wo = generateWorkout(lib, { durationMin: s.durationMin, phase: s.phase, deload: s.deload, level: 'advanced', equipment: ['band', 'db_light', 'wrist_weight'], contraTags: [], progression: 0, weekLoad: w.weekLoad, seed: run * 1000 + n * 7919, recentIds: recent, loads });
    assert.equal(wo.totalSec, s.durationMin * 60);
    const main = wo.steps.filter(x => x.part === 'main' && x.exerciseId), ids = [...new Set(main.map(x => x.exerciseId!))];
    n++; if (main.some(x => x.kg !== undefined)) withDb++;
    ids.forEach(id => { count[id] = (count[id] || 0) + 1; });
    for (const x of wo.steps.filter(x => x.kg !== undefined)) {
      assert.ok(x.kg! >= 0 && x.kg! <= 4 && x.kg! % 0.5 === 0);
      loads[x.exerciseId!] ??= { kg: x.kg!, reps: x.reps };
    }
    for (const id of ids.filter(id => loads[id])) loads[id] = adjustLoad(byId.get(id)!.dumbbell!, loads[id], 'ok', { hold: s.deload || s.phase === 'taper' });
    recent = [ids, ...recent].slice(0, 4);
  }
  if (!run) console.log('váhy na konci plánu při „akorát“:', JSON.stringify(loads));
}
console.log(`s činkami v hlavním bloku: ${(withDb / n * 100).toFixed(0)} % z ${n} tréninků`);
const top = Object.entries(count).sort((a, b) => b[1] - a[1]);
console.log(top.map(([id, c]) => `${id} ${(c / n * 100).toFixed(0)} %`).join(', '));
assert.ok(withDb / n > 0.9);
assert.ok(top[0][1] / n < 0.75, 'jeden cvik se opakuje příliš často');
console.log('OK');
