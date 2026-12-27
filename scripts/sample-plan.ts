// Vygeneruje přehled celého plánu a detail prvních 4 týdnů (JSON + Markdown).
import { readFileSync, writeFileSync } from 'node:fs';
import { buildPlan } from '../src/engine/planner';
import { generateWorkout } from '../src/engine/generator';
import type { Exercise, Profile } from '../src/engine/types';

const lib: Exercise[] = JSON.parse(readFileSync('src/data/exercises.json', 'utf8')).exercises;
const byId = new Map(lib.map(e => [e.id, e]));

const profile: Profile = {
  raceDate: '2027-06-13',
  level: 'advanced',
  equipment: ['mat', 'band', 'db_light', 'wrist_weight'],
  sessionsPerWeek: 3,
  contraTags: [],
};
const today = new Date('2026-12-19T00:00:00Z');
const plan = buildPlan(profile, today);

const seedOf = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
const PH: Record<string, string> = { base: 'Base', build: 'Build', peak: 'Peak', taper: 'Taper', recovery: 'Regenerace' };
const DOW = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];
const fmtDate = (s: string) => { const d = new Date(s + 'T00:00:00Z'); return `${DOW[d.getUTCDay()]} ${d.getUTCDate()}. ${d.getUTCMonth() + 1}.`; };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

let recent: string[][] = [];
const detailed = plan.slice(0, 4).map(w => ({
  ...w,
  sessions: w.sessions.map(s => {
    const wo = generateWorkout(lib, {
      durationMin: s.durationMin, phase: s.phase, deload: s.deload, level: profile.level,
      equipment: profile.equipment, contraTags: profile.contraTags, progression: 0,
      weekLoad: w.weekLoad, seed: seedOf(s.date), recentIds: recent, test: s.type === 'test',
    });
    recent = [[...new Set(wo.steps.filter(x => x.part === 'main' && x.exerciseId).map(x => x.exerciseId!))], ...recent].slice(0, 4);
    return { ...s, workout: wo };
  }),
}));

writeFileSync('out/plan-prehled.json', JSON.stringify({ profile, generated: today.toISOString().slice(0, 10), weeks: plan }, null, 2));
writeFileSync('out/plan-4-tydny.json', JSON.stringify({ profile, weeks: detailed }, null, 2));

// ---- Markdown ----
const md: string[] = [];
md.push('# Ironman core & paže – ukázkový plán', '');
md.push(`Závod: **13. 6. 2027** · úroveň: pokročilý · 3× týdně (Po/St/Pá) · vybavení: podložka, guma, jednoručky 0,5–4 kg, závaží 0,5 kg`, '');
md.push('## Celý plán (přehled)', '', '| Týden | Od | Fáze | Odlehčení | Délka tréninku | Pozn. |', '|---|---|---|---|---|---|');
for (const w of plan) {
  const note = [w.sessions.some(s => s.type === 'test') ? 'test' : '', w.raceWeek ? '**závod**' : ''].filter(Boolean).join(', ');
  md.push(`| ${w.index} | ${fmtDate(w.start)} | ${PH[w.phase]} | ${w.deload ? 'ano' : ''} | ${w.sessions[0]?.durationMin ?? '–'} min × ${w.sessions.length} | ${note} |`);
}
md.push('');
md.push('## První 4 týdny (detail)', '');
for (const w of detailed) {
  md.push(`### Týden ${w.index} – ${PH[w.phase]}${w.deload ? ' (odlehčovací)' : ''}, objem ×${w.weekLoad}`, '');
  for (const s of w.sessions) {
    const wo = s.workout;
    md.push(`#### ${fmtDate(s.date)} · ${s.type === 'test' ? 'TEST + ' : ''}${s.durationMin} min (${mmss(wo.totalSec)})`, '');
    md.push(`*${wo.format}*`, '');
    const parts: [string, string][] = [['warmup', 'Zahřátí'], ['activation', 'Aktivace'], ['main', 'Hlavní blok'], ['test', 'Testy'], ['cooldown', 'Zklidnění']];
    for (const [p, label] of parts) {
      const steps = wo.steps.filter(x => x.part === p && x.kind === 'work');
      if (!steps.length) continue;
      md.push(`**${label}** (${mmss(wo.parts[p as keyof typeof wo.parts])})`);
      if (p === 'main') {
        const r1 = steps.filter(x => x.round === 1 && x.side !== 'P');
        const rounds = steps[0].rounds;
        const rest = wo.steps.find(x => x.part === 'main' && x.kind === 'rest' && x.label === 'Pauza')?.seconds;
        md.push(`${rounds} kola, pauza ${rest ?? '–'} s mezi cviky:`);
        for (const x of r1) {
          const ex = byId.get(x.exerciseId!)!;
          const dose = x.reps ? `${x.reps}×` : `${x.seconds} s`;
          md.push(`- ${ex.name.cs} – ${dose}${ex.perSide ? ' / strana' : ''}${x.load ? ` (${x.load})` : ''}`);
        }
      } else {
        const seen = new Set<string>();
        for (const x of steps) {
          const key = p === 'test' ? x.label : x.exerciseId!; if (seen.has(key)) continue; seen.add(key);
          const ex = byId.get(x.exerciseId!)!;
          md.push(`- ${p === 'test' ? x.label.replace('TEST: ', '') : ex.name.cs + ` – ${x.seconds} s${ex.perSide ? ' / strana' : ''}`}`);
        }
      }
      md.push('');
    }
  }
}
writeFileSync('out/plan-4-tydny.md', md.join('\n'));
console.log('weeks', plan.length, 'detailed sessions', detailed.flatMap(w => w.sessions).map(s => `${s.date} ${s.durationMin} -> ${s.workout.totalSec}s`).join('\n'));
