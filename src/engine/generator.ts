// Generátor tréninku: (délka, fáze, úroveň, vybavení, omezení) → seznam kroků.
// Čistá funkce bez UI, deterministická díky seedu.
import type { Exercise, GeneratorInput, Workout, Step, Category, SessionPart, PlanPhase } from './types';
import { currentLoad, loadText, usesDumbbell } from './loads';

// Rozdělení času podle zadání (minuty): zahřátí / aktivace / hlavní / zklidnění.
const SPLIT: Record<number, [number, number, number, number]> = {
  15: [3, 2, 8, 2],
  20: [4, 2, 11, 3],
  25: [5, 2, 14, 4],
  30: [6, 3, 16, 5],
  45: [8, 4, 26, 7],
  60: [10, 5, 36, 9],
};

// Kolik různých cviků má hlavní blok (delší trénink = více cviků i kol).
const MAIN_COUNT: Record<number, number> = { 15: 4, 20: 4, 25: 5, 30: 6, 45: 8, 60: 10 };

// Kolik cviků hlavního bloku má mít přednostně činky (pokud je uživatel má).
const dumbbellQuota = (min: number) => (min >= 45 ? 3 : min >= 30 ? 2 : 1);
// Postih za opakování cviku z posledních tréninků (nejnovější první).
const RECENT_PENALTY = [1.6, 1.0, 0.6, 0.3];

const LEVEL_BASE = { beginner: 2, advanced: 3, expert: 4 } as const;
const PHASE_OFFSET: Record<PlanPhase, number> = { base: 0, build: 0.5, peak: 0.5, taper: -0.5, recovery: -1 };

// Cviky s přímým přenosem do plavání: ve fázi Build/Peak dostanou přednost.
const SWIM_SPECIFIC = new Set([
  'band_freestyle_pull', 'band_straight_arm_pulldown', 'band_lat_pulldown', 'prone_flutter',
  'long_lever_plank', 'band_dead_bug', 'band_woodchop', 'prone_swimmer_arms', 'hollow_hold', 'db_dead_bug',
]);

// Složení hlavního bloku: ~60 % plavání (tah, tlak, „plavecký“ core), ~30 % stabilita trupu pro kolo a běh,
// nejvýš 1 cvik s nohama (hýždě/pánev jako stabilizace) a jen ve fázích Base a Build. Nohy se jinak neposilují –
// kolo a běh je zatěžují dost; kompenzace probíhá protažením kyčlí v závěru.
type Slot = Category | 'arms:pull' | 'arms:push' | 'swimcore' | 'core_back' | 'glute';
const SWIM_CORE = new Set(['long_lever_plank', 'band_dead_bug', 'hollow_hold', 'hollow_rock', 'prone_flutter', 'prone_swimmer_arms', 'dead_bug', 'body_saw', 'ab_rollout_ball', 'superman', 'db_dead_bug']);
const isLeg = (ex: Exercise) => ex.contraTags.includes('leg_load');
const SLOT_FILTER: Partial<Record<string, (ex: Exercise) => boolean>> = {
  swimcore: ex => SWIM_CORE.has(ex.id) && !isLeg(ex),
  core_back: ex => ex.category === 'core_posterior' && !isLeg(ex) && !SWIM_CORE.has(ex.id),
  glute: ex => isLeg(ex),
};
const SWIM_CYCLE: Slot[] = ['arms:pull', 'swimcore', 'arms:push', 'arms:pull', 'swimcore', 'arms:pull', 'arms:push'];
const STAB_CYCLE: Slot[] = ['core_rotation', 'core_antiext', 'core_back', 'core_rotation', 'core_antiext'];
export function mainSlots(n: number, legs: boolean): Slot[] {
  const S = Math.round(n * 0.6), G = legs && n >= 5 ? 1 : 0, C = n - S - G;
  const sw = SWIM_CYCLE.slice(0, S), st = STAB_CYCLE.slice(0, C), out: Slot[] = [];
  while (sw.length || st.length) {                     // střídání, aby za sebou nešly stejné partie
    if (sw.length) out.push(sw.shift()!);
    if (st.length) out.push(st.shift()!);
    if (G && out.length >= Math.floor(n / 2) && !out.includes('glute')) out.push('glute');
  }
  if (G && !out.includes('glute')) out.push('glute');
  return out;
}

// Náhrady slotů hlavního bloku (při chybějícím vybavení nebo vyčerpání cviků).
const FALLBACK: Record<string, Slot[]> = {
  'arms:pull': ['swimcore', 'arms:push', 'core_rotation'],
  'arms:push': ['arms:pull', 'core_antiext'],
  swimcore: ['core_antiext', 'arms:pull'],
  core_antiext: ['core_rotation', 'swimcore'],
  core_rotation: ['core_antiext', 'core_back'],
  core_back: ['core_rotation', 'core_antiext'],
  glute: ['core_back', 'core_rotation'],
  core_posterior: ['core_back', 'core_antiext'],
};

// Dávkování hlavního bloku podle fáze.
interface Dosing { work: number; rest: number; roundRest: number; useReps: boolean; tempo: number; format: string; }
function dosing(phase: PlanPhase, level: GeneratorInput['level'], deload: boolean): Dosing {
  const lvl = level === 'beginner' ? -5 : level === 'expert' ? 5 : 0;
  let d: Dosing;
  switch (phase) {
    case 'base':     d = { work: 40 + lvl, rest: 20, roundRest: 45, useReps: false, tempo: 3,   format: 'Okruh: práce na čas, krátké pauzy (silová vytrvalost, izometrie)' }; break;
    case 'build':    d = { work: 40 + lvl, rest: 30, roundRest: 60, useReps: true,  tempo: 4,   format: 'Supersety: tah + core, pomalé excentriky (3–4 s dolů)' }; break;
    case 'peak':     d = { work: 30 + lvl, rest: 15, roundRest: 45, useReps: false, tempo: 2.5, format: 'Intervaly 30/15: simulace záběru, vyšší tempo' }; break;
    case 'taper':    d = { work: 30,       rest: 30, roundRest: 60, useReps: false, tempo: 3,   format: 'Udržovací okruh: nízký objem, kvalita pohybu' }; break;
    case 'recovery': d = { work: 30,       rest: 30, roundRest: 60, useReps: false, tempo: 3,   format: 'Regenerace: lehká stabilita a mobilita' }; break;
  }
  if (deload) { d.rest = Math.round(d.rest * 1.5); d.format += ' – odlehčovací týden'; }
  return d;
}

// --- pomocné funkce ---------------------------------------------------------
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function isAvailable(ex: Exercise, equipment: string[], contra: string[]): boolean {
  const have = new Set(['mat', ...equipment]);
  const equipOk = ex.equipment.some(alt => alt.every(e => have.has(e)));
  const safe = !ex.contraTags.some(t => contra.includes(t));
  return equipOk && safe;
}

function loadFor(ex: Exercise, equipment: string[], target: number): string | undefined {
  if (!ex.optionalLoad || target < ex.difficulty + 1) return undefined;
  const pick = ex.optionalLoad.find(l => equipment.includes(l));
  if (pick === 'wrist_weight') return '0,5 kg na zápěstí';
  return undefined;
}

function repSeconds(ex: Exercise, reps: number, tempo?: number): number {
  return Math.round(reps * (tempo ?? ex.secPerRep ?? 3));
}

function name(ex: Exercise) { return ex.name.cs; }

// --- výběr cviků ------------------------------------------------------------
interface Picker {
  pick(slot: Slot, opts?: { maxDiff?: number; preferSwim?: boolean; preferDumbbell?: boolean }): Exercise | undefined;
  take(ids: string[]): Exercise | undefined;   // první dostupný z výčtu (a označí jako použitý)
}

function makePicker(lib: Exercise[], input: GeneratorInput, target: number, rnd: () => number): Picker {
  const used = new Set<string>();
  const recent = (id: string) => (input.recentIds ?? []).slice(0, RECENT_PENALTY.length)
    .reduce((s, ids, i) => s + (ids.includes(id) ? RECENT_PENALTY[i] : 0), 0);
  // Činky dělají z lehkého cviku těžší: obtížnost pokrývá rozsah až +1,5 stupně.
  const span = (ex: Exercise) => (usesDumbbell(ex, input.equipment) ? 1.5 : 0);
  const distance = (ex: Exercise) => Math.max(0, ex.difficulty - target, target - ex.difficulty - span(ex));
  const pool = lib.filter(ex => isAvailable(ex, input.equipment, input.contraTags));
  return {
    pick(slot, opts = {}) {
      const [cat, pattern] = slot.split(':') as [Category, string | undefined];
      const maxDiff = opts.maxDiff ?? target + 0.5;
      const special: ((ex: Exercise) => boolean) | undefined = SLOT_FILTER[slot];
      const minDiff = special !== undefined || cat === 'arms' || cat.startsWith('core') ? target - 2 : 0;
      let cands = pool.filter(ex => !used.has(ex.id) && (special ? special(ex)
        : ex.category === cat && (!pattern || ex.pattern === pattern) && (cat === 'warmup' || cat === 'stretch' || !isLeg(ex))));
      const inRange = cands.filter(ex => ex.difficulty <= maxDiff && ex.difficulty + span(ex) >= minDiff);
      if (inRange.length) cands = inRange;
      else cands = cands.filter(ex => ex.difficulty <= maxDiff + 1);
      if (!cands.length) return undefined;
      const scored = cands.map(ex => ({
        ex,
        score: -distance(ex) * 0.7
          + rnd() * 1.2
          - recent(ex.id)
          // ruský twist a podobné zůstávají jen doplňkové kvůli bedrům
          + (opts.preferDumbbell && usesDumbbell(ex, input.equipment) && !ex.contraTags.includes('lumbar_flexion') ? 0.6 : 0)
          + (opts.preferSwim && SWIM_SPECIFIC.has(ex.id) ? 0.9 : 0),
      }));
      scored.sort((a, b) => b.score - a.score);
      const chosen = scored[0].ex;
      used.add(chosen.id);
      return chosen;
    },
    take(ids) {
      const order = [...ids].sort(() => rnd() - 0.5);
      const ex = order.map(id => pool.find(e => e.id === id)).find(e => e && !used.has(e.id));
      if (ex) used.add(ex.id);
      return ex;
    },
  };
}

// --- časované části (zahřátí, aktivace, zklidnění) --------------------------
function timedPart(
  part: SessionPart, budgetSec: number, slots: Slot[], picker: Picker,
  itemSec: number, transition: number, maxDiff: number,
  first?: Exercise | (Exercise | undefined)[], last?: Exercise, input?: GeneratorInput,
): Step[] {
  const lastSec = last ? 45 : 0;
  const budget = budgetSec - lastSec;
  // 1) vyber cviky, dokud se vejdou
  const chosen: { ex: Exercise; per: number }[] = [];
  let used = 0;
  const firsts = (Array.isArray(first) ? first : [first]).filter((e): e is Exercise => !!e);
  const queue: (Exercise | Slot)[] = [...firsts, ...slots];
  for (const q of queue) {
    if (used >= budget - 20) break;
    const ex = typeof q === 'string' ? picker.pick(q, { maxDiff }) : q;
    if (!ex) continue;
    const per = ex.perSide ? Math.max(20, Math.round(itemSec * 0.7)) : itemSec;
    const cost = (ex.perSide ? per * 2 : per) + transition;
    if (used + cost > budget + 25 && chosen.length) continue; // zkus kratší cvik
    chosen.push({ ex, per });
    used += cost;
  }
  // 2) vytvoř kroky a dorovnej čas úpravou délek práce; když to nejde, ubere poslední cvik
  const minSec = part === 'cooldown' ? 20 : 15;
  const build = () => {
    const steps: Step[] = [];
    for (const { ex, per } of chosen) {
      const kg = input && usesDumbbell(ex, input.equipment) ? currentLoad(ex, input).kg : undefined;
      const load = kg === undefined ? {} : { kg, load: loadText(ex.dumbbell!, kg) };
      for (const side of (ex.perSide ? ['L', 'P'] : [undefined]) as (undefined | 'L' | 'P')[]) {
        steps.push({ kind: 'work', part, exerciseId: ex.id, mode: 'time', seconds: per, side, ...load, label: name(ex) + (side ? ` (${side})` : '') });
      }
      steps.push({ kind: 'transition', part, seconds: transition, label: 'Přechod' });
    }
    let diff = budget - steps.reduce((s, x) => s + x.seconds, 0);
    const works = steps.filter(x => x.kind === 'work');
    for (let guard = 0; diff !== 0 && guard < 200; guard++) {
      let moved = false;
      for (const w of works) {
        if (diff === 0) break;
        const step = Math.sign(diff) * Math.min(5, Math.abs(diff));
        if (w.seconds + step < minSec) continue;
        w.seconds += step; diff -= step; moved = true;
      }
      if (!moved) break;
    }
    return { steps, diff };
  };
  let { steps, diff } = build();
  while (diff < 0 && chosen.length > 1) { chosen.pop(); ({ steps, diff } = build()); }
  if (last) steps.push({ kind: 'work', part, exerciseId: last.id, mode: 'time', seconds: lastSec + Math.max(0, diff), label: name(last) + ' + klidný dech' });
  return steps;
}

// --- hlavní blok -------------------------------------------------------------
interface MainItem { ex: Exercise; seconds: number; reps?: number; mode: 'time' | 'reps'; load?: string; kg?: number; }

function mainItem(ex: Exercise, d: Dosing, input: GeneratorInput, target: number): MainItem {
  const prog = 1 + 0.1 * input.progression;
  // S činkami vždy na opakování, aby šla progrese opakování → váha ve všech fázích.
  if (usesDumbbell(ex, input.equipment)) {
    const cur = currentLoad(ex, input);
    const reps = Math.max(5, Math.round(cur.reps! * (input.deload ? 0.8 : 1)));
    const tempo = d.useReps ? Math.max(d.tempo, ex.secPerRep ?? 3) : ex.secPerRep;
    return { ex, mode: 'reps', reps, seconds: repSeconds(ex, reps, tempo), kg: cur.kg, load: loadText(ex.dumbbell!, cur.kg) };
  }
  const load = loadFor(ex, input.equipment, target);
  if (d.useReps && ex.mode === 'reps' && ex.dose.reps) {
    const reps = Math.max(5, Math.round(ex.dose.reps * input.weekLoad * prog));
    return { ex, mode: 'reps', reps, seconds: repSeconds(ex, reps, Math.max(d.tempo, ex.secPerRep ?? 3)), load };
  }
  const base = ex.perSide ? Math.round(d.work * 0.75) : d.work;
  const seconds = Math.round((base * input.weekLoad * prog) / 5) * 5;
  return { ex, mode: 'time', seconds: Math.max(20, seconds), load };
}

/** Vrací kroky a zbylý čas (sekundy), který dostane protažení. Pauzy se nikdy nenatahují přes plán. */
function mainBlock(budgetSec: number, items: MainItem[], d: Dosing): { steps: Step[]; left: number } {
  const unit = (it: MainItem) => (it.ex.perSide ? it.seconds * 2 + 5 : it.seconds);
  const roundDur = items.reduce((s, it) => s + unit(it) + d.rest, 0) - d.rest;
  let rounds = Math.max(1, Math.floor((budgetSec + d.roundRest) / (roundDur + d.roundRest)));
  // Zbývá-li hodně času, přidá se částečné kolo z prvních cviků.
  let used = rounds * roundDur + (rounds - 1) * d.roundRest;
  const partial: MainItem[] = [];
  let left = budgetSec - used - d.roundRest + d.rest;
  for (const it of items) if (left >= unit(it) + d.rest) { partial.push(it); left -= unit(it) + d.rest; }

  const steps: Step[] = [];
  const totalRounds = rounds + (partial.length ? 1 : 0);
  const emit = (list: MainItem[], r: number) => {
    list.forEach((it, i) => {
      const sides: (undefined | 'L' | 'P')[] = it.ex.perSide ? ['L', 'P'] : [undefined];
      sides.forEach((side, si) => {
        steps.push({
          kind: 'work', part: 'main', exerciseId: it.ex.id, mode: it.mode, seconds: it.seconds,
          reps: it.reps, side, round: r, rounds: totalRounds, load: it.load, kg: it.kg,
          label: name(it.ex) + (side ? ` (${side})` : '') + (it.reps ? ` – ${it.reps}×` : ''),
        });
        if (si === 0 && sides.length === 2) steps.push({ kind: 'transition', part: 'main', seconds: 5, label: 'Druhá strana' });
      });
      if (i < list.length - 1) steps.push({ kind: 'rest', part: 'main', seconds: d.rest, label: 'Pauza' });
    });
  };
  for (let r = 1; r <= rounds; r++) {
    emit(items, r);
    if (r < totalRounds) steps.push({ kind: 'rest', part: 'main', seconds: d.roundRest, label: 'Pauza mezi koly' });
  }
  if (partial.length) emit(partial, totalRounds);

  // Dorovnání: chybějící čas zkrátí pauzy, přebývající prodlouží cviky na čas (nejvýš o 10 s), zbytek jde do protažení.
  let diff = budgetSec - steps.reduce((s, st) => s + st.seconds, 0);
  const rests = steps.filter(s => s.kind === 'rest');
  for (let moved = true; diff < 0 && moved;) {
    moved = false;
    for (const x of rests) if (diff < 0 && x.seconds > 10) { x.seconds--; diff++; moved = true; }
  }
  // cvik se prodlouží ve všech kolech a na obou stranách stejně
  for (let k = 0; k < 2; k++) for (const it of items) {
    const same = steps.filter(s => s.kind === 'work' && s.mode === 'time' && s.exerciseId === it.ex.id);
    if (same.length && diff >= same.length * 5) { same.forEach(s => { s.seconds += 5; }); diff -= same.length * 5; }
  }
  return { steps, left: Math.max(0, diff) };
}

// --- testovací blok (každé 4 týdny) -----------------------------------------
const TESTS: { id: string; side?: 'L' | 'P'; cap: number; label: string }[] = [
  { id: 'plank', cap: 180, label: 'TEST: plank – max. výdrž' },
  { id: 'pushup', cap: 60, label: 'TEST: kliky – max. opakování (60 s)' },
  { id: 'side_plank', side: 'L', cap: 120, label: 'TEST: boční plank L – max. výdrž' },
  { id: 'side_plank', side: 'P', cap: 120, label: 'TEST: boční plank P – max. výdrž' },
  { id: 'hollow_hold', cap: 120, label: 'TEST: hollow hold – max. výdrž' },
];

// --- veřejné API -------------------------------------------------------------
export function generateWorkout(lib: Exercise[], input: GeneratorInput): Workout {
  // Den po náročném kole/běhu: žádná zátěž nohou ani doskoky, o stupeň lehčí, víc protažení kyčlí.
  const easyLegs = !!input.afterHardLegs;
  input = withDayLimits(input);
  const split = SPLIT[input.durationMin] ?? scaleSplit(input.durationMin);
  const [wSec, aSec, mSec, cSec] = split.map(m => m * 60);
  const rnd = mulberry32(input.seed);
  const target = targetOf(input);
  const picker = makePicker(lib, input, target, rnd);
  const d = dosing(input.phase, input.level, input.deload);

  // Zahřátí: nejdřív obecné (tep), pak dynamická mobilita.
  const general = picker.take(['jumping_jacks', 'swim_arm_swings', 'arm_circles']);
  const warm = timedPart('warmup', wSec, Array(8).fill('warmup'), picker, 35, 5, 2, general);
  const act = timedPart('activation', aSec, Array(4).fill('activation'), picker, 40, 10, Math.max(2, Math.ceil(target - 1)), undefined, undefined, input);

  let main: Step[], spare = 0;
  let format = d.format;
  if (input.test) {
    format = 'Test: max. výkony (každé 4 týdny)';
    main = [];
    const byId = new Map(lib.map(e => [e.id, e]));
    for (const t of TESTS) {
      const ex = byId.get(t.id)!;
      main.push({ kind: 'work', part: 'test', exerciseId: ex.id, mode: 'max', seconds: Math.min(t.cap, 60), side: t.side, label: t.label });
      main.push({ kind: 'rest', part: 'test', seconds: 75, label: 'Pauza' });
    }
    main.pop();
    // rozpočet testu nahrazuje hlavní blok (délka je jen odhad, výdrž je „do selhání techniky“)
  } else {
    const count = MAIN_COUNT[input.durationMin] ?? Math.max(4, Math.round(input.durationMin / 6));
    const preferSwim = input.phase === 'build' || input.phase === 'peak';
    const chosen: Exercise[] = [];
    const legsAllowed = !easyLegs && (input.phase === 'base' || input.phase === 'build');
    const slots = mainSlots(count, legsAllowed);
    // Když slot nejde obsadit (chybí vybavení nebo už byly použity všechny vhodné cviky),
    // použije se náhrada s podobnou funkcí, aby trénink zůstal vyvážený a plnohodnotný.
    for (let i = 0; chosen.length < count && i < slots.length * 3; i++) {
      const slot = slots[i % slots.length];
      const preferDumbbell = chosen.filter(e => usesDumbbell(e, input.equipment)).length < dumbbellQuota(input.durationMin);
      let ex = picker.pick(slot, { preferSwim, preferDumbbell });
      for (const alt of FALLBACK[slot] ?? []) { if (ex) break; ex = picker.pick(alt, { preferSwim, preferDumbbell }); }
      if (ex) chosen.push(ex);
    }
    const items = chosen.map(ex => mainItem(ex, d, input, target));
    ({ steps: main, left: spare } = mainBlock(mSec, items, d));
  }

  // Zklidnění: protažení, vždy zakončené dětskou pozicí (dech).
  // kompenzace pro kolo a běh: protažení flexorů kyčle vždy, po náročném dni i hýždě a bedra
  const hip = picker.take(['hip_flexor_stretch']);
  const extra = easyLegs ? [picker.take(['figure4']), picker.take(['sphinx', 'cat_cow'])] : [];
  const finalStretch = picker.take(['childs_pose']);
  const cool = timedPart('cooldown', cSec + spare, Array(6).fill('stretch'), picker, 30, 5, 5, [hip, ...extra], finalStretch);
  if (easyLegs) format += ' · den po kole/běhu: bez zátěže nohou';

  const steps = [...warm, ...act, ...main, ...cool];
  return { durationMin: input.durationMin, phase: input.phase, deload: input.deload, format, steps, ...sums(steps) };
}

function sums(steps: Step[]): Pick<Workout, 'parts' | 'totalSec'> {
  const parts = { warmup: 0, activation: 0, main: 0, cooldown: 0, test: 0 } as Record<SessionPart, number>;
  steps.forEach(s => { parts[s.part] += s.seconds; });
  return { parts, totalSec: steps.reduce((s, st) => s + st.seconds, 0) };
}

// Den po náročném kole/běhu: bez zátěže nohou a doskoků, o stupeň lehčí.
const withDayLimits = (input: GeneratorInput): GeneratorInput => (!input.afterHardLegs ? input : {
  ...input, contraTags: [...new Set([...input.contraTags, 'leg_load', 'impact'])], progression: Math.min(input.progression, 0) - 1,
});
const targetOf = (input: GeneratorInput) => LEVEL_BASE[input.level] + PHASE_OFFSET[input.phase]
  + 0.5 * input.progression - (input.deload ? 0.5 : 0);

// --- výměna cviku během tréninku ---------------------------------------------
// Podobné cviky (stejná část těla a směr pohybu), od nejbližšího; když žádný není, jiný cvik na core.
export function alternatives(lib: Exercise[], rawInput: GeneratorInput, id: string, exclude: string[]): Exercise[] {
  const input = withDayLimits(rawInput), old = lib.find(e => e.id === id)!, target = targetOf(input), skip = new Set([...exclude, id]);
  const maxDiff = Math.max(old.difficulty, target) + 0.5;
  const pool = lib.filter(e => !skip.has(e.id) && isAvailable(e, input.equipment, input.contraTags) && e.difficulty <= maxDiff && (!isLeg(e) || isLeg(old)));
  const same = pool.filter(e => e.category === old.category && e.pattern === old.pattern);
  const list = same.length ? same : old.category.startsWith('core') ? pool.filter(e => e.category.startsWith('core')) : [];
  const score = (e: Exercise) => e.muscles.filter(m => old.muscles.includes(m)).length * 0.5 - Math.abs(e.difficulty - old.difficulty) + (isLeg(e) === isLeg(old) ? 1 : 0);
  return list.sort((a, b) => score(b) - score(a) || (a.id < b.id ? -1 : 1));
}

// Vymění cvik od daného kroku do konce části (i v dalších kolech). Vrací nový trénink a krok, kterým cvik začíná.
export function swapExercise(lib: Exercise[], rawInput: GeneratorInput, wo: Workout, at: number, newId: string): { wo: Workout; index: number } {
  const input = withDayLimits(rawInput), oldId = wo.steps[at].exerciseId!, part = wo.steps[at].part, ex = lib.find(e => e.id === newId)!;
  // druhá strana patří k první: výměna začne od levé
  let start = at;
  while (start > 0 && wo.steps[start].side === 'P') {
    const j = wo.steps[start - 1].kind === 'transition' ? start - 2 : start - 1;
    if (j < 0 || wo.steps[j].exerciseId !== oldId) break;
    start = j;
  }
  const item = part === 'main' ? mainItem(ex, dosing(input.phase, input.level, input.deload), input, targetOf(input)) : undefined;
  const kg = item ? item.kg : usesDumbbell(ex, input.equipment) ? currentLoad(ex, input).kg : undefined;
  const load = item ? item.load : kg === undefined ? undefined : loadText(ex.dumbbell!, kg);
  const steps = wo.steps.slice(0, start);
  for (let i = start; i < wo.steps.length; i++) {
    const s = wo.steps[i];
    if (s.kind !== 'work' || s.part !== part || s.exerciseId !== oldId) { steps.push(s); continue; }
    let total = s.seconds;                                   // čas celé dvojice stran
    if (s.side === 'L') {
      const j = wo.steps[i + 1]?.kind === 'transition' ? i + 2 : i + 1;
      if (wo.steps[j]?.exerciseId === oldId && wo.steps[j].side === 'P') { for (let k = i + 1; k <= j; k++) total += wo.steps[k].seconds; i = j; }
    }
    const sides: (undefined | 'L' | 'P')[] = ex.perSide ? ['L', 'P'] : [undefined];
    sides.forEach((side, k) => {
      if (k && item) steps.push({ kind: 'transition', part, seconds: 5, label: 'Druhá strana' });
      steps.push({
        kind: 'work', part, exerciseId: ex.id, mode: item?.mode ?? 'time', seconds: item?.seconds ?? Math.max(15, Math.round(total / sides.length)),
        reps: item?.reps, side, round: s.round, rounds: s.rounds, load, kg,
        label: name(ex) + (side ? ` (${side})` : '') + (item?.reps ? ` – ${item.reps}×` : ''),
      });
    });
  }
  return { wo: { ...wo, steps, ...sums(steps) }, index: start };
}

function scaleSplit(min: number): [number, number, number, number] {
  const w = Math.max(3, Math.round(min * 0.18));
  const a = Math.max(2, Math.round(min * 0.09));
  const c = Math.max(2, Math.round(min * 0.15));
  return [w, a, min - w - a - c, c];
}

// Adaptace podle hodnocení po tréninku (cílové RPE 6–7).
export function adjustProgression(current: number, last: { rpe: number; pain: boolean }, prev?: { rpe: number }): number {
  let p = current;
  if (last.pain || last.rpe >= 9) p -= 1;
  else if (last.rpe <= 5 && prev && prev.rpe <= 5) p += 1;
  return Math.max(-2, Math.min(3, p));
}
