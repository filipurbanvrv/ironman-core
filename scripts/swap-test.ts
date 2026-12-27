// Ověří výměnu cviku: nový cvik je dostupný, strany a kola sedí, zbytek tréninku se nemění.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { alternatives, generateWorkout, isAvailable, swapExercise } from '../src/engine/index';
import type { Exercise, GeneratorInput } from '../src/engine/types';
const lib: Exercise[] = JSON.parse(readFileSync('src/data/exercises.json', 'utf8')).exercises;
const byId = new Map(lib.map(e => [e.id, e]));
let n = 0; const none: Record<string, number> = {};
for (const equipment of [[], ['band'], ['band', 'db_light', 'wrist_weight']]) for (const contraTags of [[], ['shoulder_overhead', 'shoulder_load']])
for (const phase of ['base', 'build', 'peak', 'taper'] as const) for (const durationMin of [15, 30, 60]) for (const seed of [1, 2, 3]) {
  const input: GeneratorInput = { durationMin, phase, deload: false, level: 'advanced', equipment, contraTags, progression: 0, weekLoad: 1, seed, afterHardLegs: seed === 3 };
  const wo = generateWorkout(lib, input), used = wo.steps.map(s => s.exerciseId!).filter(Boolean);
  wo.steps.forEach((s, at) => {
    if (s.kind !== 'work') return;
    const alt = alternatives(lib, input, s.exerciseId!, used)[0];
    if (!alt) { none[s.exerciseId!] = (none[s.exerciseId!] || 0) + 1; return; }
    const { wo: w2, index } = swapExercise(lib, input, wo, at, alt.id); n++;
    assert.ok(isAvailable(alt, equipment, contraTags)); assert.ok(index <= at);
    assert.deepEqual(w2.steps.slice(0, index), wo.steps.slice(0, index));
    assert.equal(w2.steps[index].exerciseId, alt.id); assert.notEqual(w2.steps[index].side, 'P');
    assert.ok(!w2.steps.slice(index).some(x => x.exerciseId === s.exerciseId && x.part === s.part));
    const mine = w2.steps.filter(x => x.exerciseId === alt.id);
    assert.equal(mine.filter(x => x.side === 'L').length, mine.filter(x => x.side === 'P').length);
    assert.equal(mine.some(x => x.side), byId.get(alt.id)!.perSide);
    if (s.part === 'main') assert.equal(new Set(mine.map(x => x.round)).size, mine.length / (alt.perSide ? 2 : 1));
    else assert.ok(Math.abs(w2.totalSec - wo.totalSec) <= 20, `${s.exerciseId}->${alt.id} ${wo.totalSec} ${w2.totalSec}`);
    assert.equal(w2.totalSec, w2.steps.reduce((a, x) => a + x.seconds, 0));
    assert.ok(w2.steps.every(x => x.seconds > 0));
  });
}
console.log('výměn:', n, '| bez náhrady:', JSON.stringify(none));
