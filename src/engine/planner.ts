// Plánovač: periodizace od dneška do závodu (Base → Build → Peak → Taper → Recovery).
import type { Profile, PlanWeek, PlanPhase, PlannedSession } from './types';

const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
function mondayOf(d: Date) { const wd = (d.getUTCDay() + 6) % 7; return addDays(d, -wd); }
function parse(s: string) { return new Date(s + 'T00:00:00Z'); }

// Výchozí dny tréninku (0 = Po). Silový trénink ideálně v den lehkého nebo žádného plavání.
export const DEFAULT_DAYS: Record<2 | 3 | 4, number[]> = { 2: [1, 4], 3: [0, 2, 4], 4: [0, 1, 3, 5] };

// Doporučená délka podle fáze (uživatel ji před tréninkem stejně volí sám).
const PHASE_MIN: Record<PlanPhase, number> = { base: 25, build: 30, peak: 25, taper: 20, recovery: 15 };
const DELOAD_MIN: Record<number, number> = { 60: 45, 45: 30, 30: 20, 25: 20, 20: 15, 15: 15 };

export function phaseLayout(totalWeeks: number) {
  // totalWeeks = týdny od začátku do týdne závodu včetně
  const taper = Math.max(0, Math.min(totalWeeks, totalWeeks >= 16 ? 3 : 2));
  const peak = Math.min(6, Math.max(2, Math.round(totalWeeks * 0.2)), Math.max(0, totalWeeks - taper));
  const rest = Math.max(0, totalWeeks - taper - peak);
  const build = Math.round(rest * 0.5);
  const base = rest - build;
  return { base, build, peak, taper };
}

export function buildPlan(profile: Profile, today: Date = new Date()): PlanWeek[] {
  const start = mondayOf(addDays(today, (today.getUTCDay() + 6) % 7 >= 5 ? 7 : 0)); // o víkendu začni příští pondělí
  const race = parse(profile.raceDate);
  const raceMonday = mondayOf(race);
  const totalWeeks = Math.round((raceMonday.getTime() - start.getTime()) / (7 * DAY)) + 1;
  const L = phaseLayout(totalWeeks);
  const days = profile.trainingDays ?? DEFAULT_DAYS[profile.sessionsPerWeek];

  const phases: PlanPhase[] = [
    ...Array(L.base).fill('base'), ...Array(L.build).fill('build'),
    ...Array(L.peak).fill('peak'), ...Array(L.taper).fill('taper'),
    'recovery', 'recovery',
  ];

  const weeks: PlanWeek[] = [];
  let mesoWeek = 0;                    // pozice v mezocyklu 3+1
  let lastTestWeek = -99;
  phases.forEach((phase, i) => {
    const monday = addDays(start, i * 7);
    const raceWeek = i === totalWeeks - 1;
    const trainable = phase !== 'taper' && phase !== 'recovery';
    const deload = trainable && mesoWeek === 3;
    const weekLoad = trainable && !deload ? 1 + 0.08 * mesoWeek : 1;
    mesoWeek = trainable ? (mesoWeek + 1) % 4 : 0;

    const testThisWeek = i === 0 || (deload && i - lastTestWeek >= 3);
    if (testThisWeek) lastTestWeek = i;

    let duration = PHASE_MIN[phase];
    if (deload) duration = DELOAD_MIN[duration];

    const sessions: PlannedSession[] = days
      .map(d => addDays(monday, d))
      .filter(d => !raceWeek || d.getTime() < addDays(race, -2).getTime()) // poslední 2 dny před závodem volno
      .filter(d => d.getTime() >= parse(iso(today)).getTime())           // nic do minulosti
      .slice(0, phase === 'recovery' ? 2 : days.length)
      .map((d, k, arr) => ({
        date: iso(d), weekIndex: i + 1, phase, deload,
        durationMin: raceWeek ? 15 : duration,
        // vstupní test na 1. tréninku, další testy na posledním tréninku odlehčovacího týdne
        type: testThisWeek && ((i === 0 && k === 0) || (i !== 0 && k === arr.length - 1)) ? 'test' as const : 'training' as const,
        status: 'planned' as const,
      }));

    weeks.push({ index: i + 1, start: iso(monday), phase, deload, weekLoad: +weekLoad.toFixed(2), raceWeek, sessions });
  });
  return weeks;
}

// Přeskočený/přesunutý trénink: posune ho na nejbližší volný den téhož týdne,
// jinak ho označí jako vynechaný (plán se nepřepočítává celý – progrese běží dál).
export function rescheduleSession(week: PlanWeek, date: string): PlanWeek {
  const taken = new Set(week.sessions.map(s => s.date));
  const s = week.sessions.find(x => x.date === date);
  if (!s) return week;
  const monday = parse(week.start);
  for (let d = 0; d < 7; d++) {
    const cand = iso(addDays(monday, d));
    const prevDay = iso(addDays(parse(cand), -1));
    const nextDay = iso(addDays(parse(cand), 1));
    if (cand > date && !taken.has(cand) && !taken.has(prevDay) && !taken.has(nextDay)) {
      return { ...week, sessions: week.sessions.map(x => x === s ? { ...x, date: cand, status: 'moved' } : x) };
    }
  }
  return { ...week, sessions: week.sessions.map(x => x === s ? { ...x, status: 'skipped' } : x) };
}
