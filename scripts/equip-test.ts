// Ověří, že pro každou kombinaci vybavení vznikne plnohodnotný a vyvážený trénink.
import { readFileSync } from 'node:fs';
import { generateWorkout, isAvailable } from '../src/engine/generator';
import type { Exercise } from '../src/engine/types';
const lib: Exercise[] = JSON.parse(readFileSync('src/data/exercises.json', 'utf8')).exercises;
const byId = new Map(lib.map(e => [e.id, e]));
const SETS: Record<string, string[]> = { 'jen podložka': [], 'guma': ['band'], 'činky': ['db_light'], 'závaží 0,5 kg': ['wrist_weight'], 'guma+činky+závaží': ['band', 'db_light', 'wrist_weight'], 'vše': ['band', 'db_light', 'wrist_weight', 'ball', 'trx', 'bar'] };
const MAIN_COUNT: Record<number, number> = { 15: 4, 20: 4, 25: 5, 30: 6, 45: 8, 60: 10 };
let bad = 0;
const stats = { n: 0, legs: 0, swim: 0, withLegs: 0 };
for (const [name, eq] of Object.entries(SETS)) {
  const row: string[] = [];
  for (const contra of [[], ['shoulder_overhead'], ['shoulder_overhead', 'shoulder_load'], ['lumbar_flexion', 'lumbar_load', 'impact'], ['elbow_load']]) for (const d of [15, 20, 25, 30, 45, 60]) for (const phase of ['base', 'build', 'peak', 'taper', 'recovery'] as const) for (const level of ['beginner', 'advanced', 'expert'] as const) for (const seed of [1, 2, 3]) for (const easy of [false, true]) {
    const w = generateWorkout(lib, { durationMin: d, phase, deload: false, level, equipment: eq, contraTags: contra, progression: 0, weekLoad: 1, seed, afterHardLegs: easy });
    const main = [...new Set(w.steps.filter(s => s.part === 'main' && s.exerciseId).map(s => s.exerciseId!))].map(id => byId.get(id)!);
    const all = [...new Set(w.steps.filter(s => s.exerciseId).map(s => s.exerciseId!))].map(id => byId.get(id)!);
    const pulls = main.filter(e => e.pattern === 'pull').length, pushes = main.filter(e => e.pattern === 'push').length;
    const core = main.filter(e => e.category.startsWith('core')).length;
    const unavailable = all.filter(e => !isAvailable(e, eq, contra));
    const legs = main.filter(e => e.contraTags.includes('leg_load')).length;
    const swim = main.filter(e => e.category === 'arms' || ['long_lever_plank', 'band_dead_bug', 'hollow_hold', 'hollow_rock', 'prone_flutter', 'prone_swimmer_arms', 'dead_bug', 'body_saw', 'ab_rollout_ball', 'superman', 'db_dead_bug'].includes(e.id)).length;
    const impact = all.filter(e => e.contraTags.includes('impact')).length;
    const hipStretch = all.some(e => e.id === 'hip_flexor_stretch');
    stats.n++; stats.legs += legs; stats.swim += swim / main.length; if (legs) stats.withLegs++;
    const problems = [];
    if (w.totalSec !== d * 60) problems.push('čas ' + w.totalSec);
    if (main.length !== MAIN_COUNT[d]) problems.push(`cviků ${main.length}/${MAIN_COUNT[d]}`);
    if (phase !== 'recovery' && pulls < 1) problems.push('chybí tah');
    if (d >= 25 && phase !== 'recovery' && pushes < 1 && !contra.includes('elbow_load')) problems.push('chybí tlak');
    if (core < 2) problems.push('málo core');
    if (unavailable.length) problems.push('nedostupné: ' + unavailable.map(e => e.id).join(','));
    if (legs > 1) problems.push('víc cviků s nohama: ' + legs);
    if (legs && (easy || !['base', 'build'].includes(phase))) problems.push('nohy ve fázi ' + phase + (easy ? ' po kole/běhu' : ''));
    if (easy && impact) problems.push('doskoky po kole/běhu');
    if (!hipStretch) problems.push('chybí protažení flexorů kyčle');
    if (swim / main.length < 0.5) problems.push(`plavání jen ${swim}/${main.length}`);
    if (problems.length) { bad++; if (bad < 25) console.log(name, contra.join(), d, phase, level, seed, problems.join('; ')); }
  }
  const sample = generateWorkout(lib, { durationMin: 30, phase: 'build', deload: false, level: 'advanced', equipment: eq, contraTags: [], progression: 0, weekLoad: 1, seed: 5 });
  console.log(`[${name}] 30 min Build:`, [...new Set(sample.steps.filter(s => s.part === 'main' && s.exerciseId).map(s => byId.get(s.exerciseId!)!.name.cs))].join(' | '));
}
console.log('problémů:', bad, '| průměrný podíl plavání:', (stats.swim / stats.n * 100).toFixed(0) + ' %', '| tréninků s cvikem na nohy:', (stats.withLegs / stats.n * 100).toFixed(0) + ' %');
