// Ověří, že pro každou kombinaci vybavení vznikne plnohodnotný a vyvážený trénink.
import { readFileSync } from 'node:fs';
import { generateWorkout, isAvailable } from '../src/engine/generator';
import type { Exercise } from '../src/engine/types';
const lib: Exercise[] = JSON.parse(readFileSync('src/data/exercises.json', 'utf8')).exercises;
const byId = new Map(lib.map(e => [e.id, e]));
const SETS: Record<string, string[]> = { 'jen podložka': [], 'guma': ['band'], 'činky 1 kg': ['db_light'], 'závaží 0,5 kg': ['wrist_weight'], 'guma+činky+závaží': ['band', 'db_light', 'wrist_weight'], 'vše': ['band', 'db_light', 'wrist_weight', 'ball', 'trx', 'bar'] };
const MAIN_COUNT: Record<number, number> = { 15: 4, 20: 4, 25: 5, 30: 6, 45: 8, 60: 10 };
let bad = 0;
for (const [name, eq] of Object.entries(SETS)) {
  const row: string[] = [];
  for (const contra of [[], ['shoulder_overhead']]) for (const d of [15, 20, 25, 30, 45, 60]) for (const phase of ['base', 'build', 'peak', 'taper', 'recovery'] as const) for (const level of ['beginner', 'advanced', 'expert'] as const) for (const seed of [1, 2, 3]) {
    const w = generateWorkout(lib, { durationMin: d, phase, deload: false, level, equipment: eq, contraTags: contra, progression: 0, weekLoad: 1, seed });
    const main = [...new Set(w.steps.filter(s => s.part === 'main' && s.exerciseId).map(s => s.exerciseId!))].map(id => byId.get(id)!);
    const all = [...new Set(w.steps.filter(s => s.exerciseId).map(s => s.exerciseId!))].map(id => byId.get(id)!);
    const pulls = main.filter(e => e.pattern === 'pull').length, pushes = main.filter(e => e.pattern === 'push').length;
    const core = main.filter(e => e.category.startsWith('core')).length;
    const unavailable = all.filter(e => !isAvailable(e, eq, contra));
    const problems = [];
    if (w.totalSec !== d * 60) problems.push('čas ' + w.totalSec);
    if (main.length !== MAIN_COUNT[d]) problems.push(`cviků ${main.length}/${MAIN_COUNT[d]}`);
    if (phase !== 'recovery' && pulls < 1) problems.push('chybí tah');
    if (d >= 25 && phase !== 'recovery' && pushes < 1) problems.push('chybí tlak');
    if (core < 2) problems.push('málo core');
    if (unavailable.length) problems.push('nedostupné: ' + unavailable.map(e => e.id).join(','));
    if (problems.length) { bad++; if (bad < 25) console.log(name, contra.join(), d, phase, level, seed, problems.join('; ')); }
  }
  const sample = generateWorkout(lib, { durationMin: 30, phase: 'build', deload: false, level: 'advanced', equipment: eq, contraTags: [], progression: 0, weekLoad: 1, seed: 5 });
  console.log(`[${name}] 30 min Build:`, [...new Set(sample.steps.filter(s => s.part === 'main' && s.exerciseId).map(s => byId.get(s.exerciseId!)!.name.cs))].join(' | '));
}
console.log('problémů:', bad);
