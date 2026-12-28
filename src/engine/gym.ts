// Program Posilovna / Doma: rozpis bloku, sestavení tréninku podle zón, přesuny a doporučené závaží.
export type Loc = 'gym' | 'home';
export type LoadKind = 'stack' | 'plates' | 'bar' | 'db1' | 'db2' | 'dbs' | 'kb' | 'assist' | 'loop' | 'band' | 'wheel' | 'bw' | 'time' | 'cardio';
export interface GymExercise {
  id: string; name: { cs: string; en: string }; pat: string; st: string; loc: string; load: LoadKind; start: number[]; diff: number;
  contra: string[]; muscles: string[]; why: string; setup: string; technique: string[]; mistake: string;
  perSide?: boolean; alt?: boolean; pulley?: 'low' | 'mid' | 'high'; area?: string[];
}
export type Level = 0 | 1 | 2;
export type Goal = 'shape' | 'strength' | 'fit';
export type Focus = 'balanced' | 'glutes' | 'back' | 'arms' | 'core';
export interface GymState { kg: number; reps: number }            // co nastavit příště
export interface GymInput {
  loc: Loc; durationMin: number; level: Level; goal: Goal; focus: Focus; perWeek: number; done: number;   // done = počet hotových tréninků
  bodyKg: number; contra: string[]; missing: string[];             // missing = stanice, které v posilovně nejsou
  homeKit: string[]; homeDb: number[]; walk: 'small' | 'medium' | 'large'; crowded: boolean; easy: boolean; supersets: boolean;
  loads: Record<string, GymState>; gapDays: number; day?: number;   // day = ručně vybraný den rozpisu
}
export type GymStep =
  | { kind: 'move'; part: string; ex: string; seconds: number; zone: string; from: string | null; same: boolean }
  | { kind: 'timed'; part: string; ex: string; seconds: number; note?: string }
  | { kind: 'set'; part: string; ex: string; seconds: number; set: number; sets: number; reps?: number; hold?: number; kg: number; ramp?: boolean; pair?: string }
  | { kind: 'rest'; part: string; ex: string; seconds: number; swap?: boolean };
export interface GymWorkout { name: string; key: string; week: number; block: number; deload: boolean; steps: GymStep[]; items: GymItem[]; totalSec: number; moveSec: number; route: string[]; firstTime: string[] }
export interface GymItem { ex: string; pat: string; sets: number; reps?: number; hold?: number; kg: number; rest: number; lo: number; hi: number; pairWith?: string; from?: number; isNew: boolean }

// ---------- mapa posilovny ----------
// zóna: [název, „kam jdeš“]; stanice: [zóna, název, čas na přípravu v sekundách]
export const ZONES: Record<string, [string, string]> = {
  cardio: ['Kardio', 'Jdi do kardio zóny'], rack: ['Stojany a osy', 'Jdi ke stojanům s osou'], machines: ['Stroje', 'Jdi ke strojům'],
  cables: ['Kladky', 'Jdi ke kladkám'], free: ['Volné činky', 'Jdi k činkám a lavičkám'], mat: ['Podložka', 'Jdi na podložku'], home: ['Doma', 'Připrav si místo'],
};
export const STATIONS: Record<string, [string, string, number]> = {
  treadmill: ['cardio', 'Běžecký pás', 15], bike: ['cardio', 'Rotoped', 20], elliptical: ['cardio', 'Eliptický trenažér', 10], rower: ['cardio', 'Veslařský trenažér', 20], stairs: ['cardio', 'Schody', 10],
  rack: ['rack', 'Stojan s osou', 50], smith: ['rack', 'Smithův stroj', 40], bench: ['rack', 'Bench press', 45], hipbench: ['rack', 'Osa a lavička na hip thrust', 60],
  leg_press: ['machines', 'Leg press', 35], leg_ext: ['machines', 'Předkopávání', 20], leg_curl: ['machines', 'Zakopávání', 20], hip_mach: ['machines', 'Roznožování a snožování', 15],
  calf: ['machines', 'Stroj na lýtka', 20], chest_press: ['machines', 'Tlak na hrudník', 20], shoulder_press: ['machines', 'Tlak nad hlavu', 20], pec_deck: ['machines', 'Pec deck', 20],
  assist: ['machines', 'Shyby s dopomocí', 20], ab_machine: ['machines', 'Stroj na břicho', 15], hyper: ['machines', 'Lavice na hyperextenze', 15],
  lat: ['cables', 'Stahování kladky', 20], row: ['cables', 'Veslování na kladce', 15], cable: ['cables', 'Nastavitelná kladka', 25],
  db: ['free', 'Jednoručky', 15], dbbench: ['free', 'Lavička a jednoručky', 25], kb: ['free', 'Kettlebelly', 15], box: ['free', 'Bedna na výstupy', 20],
  loop: ['mat', 'Krátká guma', 10], band: ['mat', 'Dlouhá guma', 15], mat: ['mat', 'Podložka', 10], trx: ['mat', 'Závěsný systém', 15], floor: ['mat', 'Volné místo', 5],
};
const WALK = { small: 20, medium: 40, large: 65 };
export const zoneOf = (ex: GymExercise, loc: Loc) => (loc === 'home' ? 'home' : STATIONS[ex.st][0]);

// ---------- rozpis ----------
export const WEEKS = 6;                                            // 5 týdnů přidávání + 1 lehčí
type Day = [string, string, string[]];                             // klíč, název, vzory podle důležitosti
const SPLIT: Record<number, Day[]> = {
  2: [['A', 'Celé tělo 1', ['squat', 'hpull', 'thrust', 'vpush', 'core', 'abd', 'tri', 'calf']],
      ['B', 'Celé tělo 2', ['hinge', 'vpull', 'lunge', 'hpush', 'rot', 'ham', 'rear', 'bi']]],
  3: [['A', 'Nohy a hýždě', ['thrust', 'squat', 'ham', 'abd', 'core', 'quad', 'calf', 'add']],
      ['B', 'Horní polovina', ['vpull', 'hpush', 'hpull', 'vpush', 'rot', 'side', 'tri', 'bi']],
      ['C', 'Celé tělo', ['hinge', 'hpull', 'lunge', 'hpush', 'kick', 'core', 'rear', 'calf']]],
  4: [['A', 'Nohy: stehna', ['squat', 'ham', 'lunge', 'abd', 'core', 'quad', 'calf', 'add']],
      ['B', 'Horní: záda a prsa', ['hpull', 'hpush', 'vpull', 'side', 'rot', 'tri', 'chest', 'rear']],
      ['C', 'Nohy: hýždě', ['thrust', 'hinge', 'kick', 'lunge', 'core', 'abd', 'add', 'calf']],
      ['D', 'Horní: ramena a paže', ['vpush', 'vpull', 'rear', 'hpull', 'rot', 'bi', 'tri', 'side']]],
};
SPLIT[5] = [...SPLIT[4], ['E', 'Kondice a střed těla', ['hinge', 'core', 'lunge', 'hpull', 'rot', 'thrust', 'hpush']]];
const FOCUS: Record<Focus, string[]> = { balanced: [], glutes: ['kick', 'thrust', 'abd'], back: ['rear', 'hpull', 'vpull'], arms: ['side', 'tri', 'bi'], core: ['core', 'rot'] };
export const MAIN = ['squat', 'hinge', 'thrust', 'lunge', 'hpush', 'vpush', 'hpull', 'vpull'];
const LOWER = ['squat', 'hinge', 'thrust', 'lunge', 'ham', 'quad', 'abd', 'add', 'kick', 'calf'];
export const splitOf = (perWeek: number) => SPLIT[perWeek] || SPLIT[3];
export const dayOf = (perWeek: number, done: number): Day => { const s = SPLIT[perWeek] || SPLIT[3]; return s[done % s.length]; };
export const blockOf = (perWeek: number, done: number) => { const w = Math.floor(done / perWeek); return { week: w % WEEKS + 1, block: Math.floor(w / WEEKS) + 1, deload: w % WEEKS === WEEKS - 1 }; };

// ---------- závaží ----------
const DBS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30];
const KBS = [4, 6, 8, 10, 12, 16, 20, 24, 28, 32];
const range = (a: number, b: number, s: number) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => a + i * s);
const isDb = (k: LoadKind) => k === 'db1' || k === 'db2' || k === 'dbs';
export const hasKg = (k: LoadKind) => isDb(k) || ['stack', 'plates', 'bar', 'kb', 'assist'].includes(k);
export const hasLevel = (k: LoadKind) => k === 'loop' || k === 'band';
/** Váhy, které jdou nastavit (u gum stupně 1–3). */
export function scale(ex: GymExercise, loc: Loc, homeDb: number[]): number[] {
  const k = ex.load;
  if (hasLevel(k)) return [1, 2, 3];
  if (isDb(k)) return loc === 'home' ? [...homeDb].sort((a, b) => a - b) : DBS;
  if (k === 'kb') return KBS;
  if (k === 'bar') return range(20, 140, 2.5);
  if (k === 'plates') return range(20, 260, 10);
  if (k === 'stack') return ex.st === 'cable' ? range(2.5, 80, 2.5) : range(5, 150, 5);
  if (k === 'assist') return range(5, 80, 5);
  return [];
}
const nearest = (s: number[], v: number) => s.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), s[0]);
// dolů na nejbližší váhu, která není těžší než odhad (u dopomoci nahoru, víc pomáhá)
const under = (s: number[], v: number, up = false) => (up ? s.find(x => x >= v - 1e-9) ?? s.at(-1)! : s.filter(x => x <= v + 1e-9).at(-1) ?? s[0]);
export const loadKey = (id: string, loc: Loc) => (loc === 'home' ? id + '@home' : id);
/** Orientační první závaží: podíl tělesné hmotnosti podle úrovně, zaokrouhlený k lehčí variantě. */
export function startKg(ex: GymExercise, i: Pick<GymInput, 'loc' | 'level' | 'bodyKg' | 'homeDb'>): number {
  const s = scale(ex, i.loc, i.homeDb); if (!s.length) return 0;
  if (hasLevel(ex.load)) return ex.start[i.level];
  return under(s, ex.start[i.level] * Math.min(95, Math.max(45, i.bodyKg)) * 1.1, ex.load === 'assist');
}
export function stepKg(ex: GymExercise, loc: Loc, homeDb: number[], kg: number, harder: number): number {
  const s = scale(ex, loc, homeDb); if (!s.length) return 0;
  const d = ex.load === 'assist' ? -harder : harder, i = s.indexOf(nearest(s, kg));
  return s[Math.max(0, Math.min(s.length - 1, i + d))];
}
const num = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
const BAND = ['bez gumy', 'lehká guma', 'střední guma', 'silná guma'];
/** Popis nastavení, třeba „40 kg = osa 20 kg + 10 kg na každou stranu“. */
export function loadLabel(ex: GymExercise, kg: number): { main: string; detail: string } {
  switch (ex.load) {
    case 'bar': return { main: `${num(kg)} kg`, detail: kg <= 20 ? 'prázdná osa 20 kg' : `osa 20 kg + ${num((kg - 20) / 2)} kg na každou stranu` };
    case 'plates': return { main: `${num(kg)} kg`, detail: `na cihlách ${num(kg)} kg, u kotoučů ${num(kg / 2)} kg na každou stranu` };
    case 'stack': return { main: `${num(kg)} kg`, detail: 'kolík do závaží, pusť cihly potichu' };
    case 'assist': return { main: `${num(kg)} kg dopomoc`, detail: 'víc kg = lehčí shyb' };
    case 'db2': return { main: `2× ${num(kg)} kg`, detail: 'do každé ruky jedna činka' };
    case 'db1': return { main: `1× ${num(kg)} kg`, detail: 'jedna činka oběma rukama' };
    case 'dbs': return { main: `1× ${num(kg)} kg`, detail: 'jedna činka, strany střídej' };
    case 'kb': return { main: `${num(kg)} kg`, detail: 'jeden kettlebell' };
    case 'loop': case 'band': return { main: BAND[kg] || BAND[1], detail: '' };
    case 'wheel': return { main: 'kolečko', detail: '' };
    case 'time': case 'cardio': return { main: '', detail: '' };
    default: return { main: 'vlastní váha', detail: '' };
  }
}
export type Feel = 'easy' | 'ok' | 'hard';
/** Dvojí postup: nejdřív opakování, pak váha. sets = skutečně odcvičené série. */
export function progress(ex: GymExercise, item: Pick<GymItem, 'lo' | 'hi' | 'isNew' | 'reps'>, sets: { kg: number; reps: number; feel?: Feel }[], loc: Loc, homeDb: number[], opt: { hold?: GymState | null } = {}): GymState {
  if (opt.hold) return opt.hold;                                   // lehčí trénink naučené váhy nemění
  const last = sets.at(-1)!, min = Math.min(...sets.map(s => s.reps)), feel = sets.some(s => s.feel === 'hard') ? 'hard' : sets.at(-1)!.feel || 'ok';
  const kg = last.kg, clamp = (r: number) => Math.max(item.lo, Math.min(item.hi, r));
  if (feel === 'hard' && min < item.lo) return { kg: stepKg(ex, loc, homeDb, kg, -1), reps: item.lo };
  if (feel === 'hard') return { kg, reps: clamp(min) };
  if (min >= item.hi || (feel === 'easy' && min >= (item.reps ?? item.lo))) {
    const up = stepKg(ex, loc, homeDb, kg, 1);
    if (up !== kg) return { kg: up, reps: item.lo };
  }
  return { kg, reps: clamp(min + (feel === 'easy' ? 2 : 1)) };
}

// ---------- sestavení tréninku ----------
export function available(ex: GymExercise, i: Pick<GymInput, 'loc' | 'contra' | 'missing' | 'homeKit' | 'homeDb'>): boolean {
  if (!ex.loc.includes(i.loc === 'home' ? 'h' : 'g') || ex.contra.some(c => i.contra.includes(c))) return false;
  if (i.loc === 'gym') return !i.missing.includes(ex.st) && !(ex.load === 'wheel' && i.missing.includes('wheel'));
  if (isDb(ex.load)) return i.homeDb.length > 0;
  if (ex.load === 'loop' || ex.load === 'band' || ex.load === 'wheel') return i.homeKit.includes(ex.load);
  return true;
}
const mix = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

function dose(ex: GymExercise, i: GymInput, wk: { deload: boolean }): { sets: number; lo: number; hi: number; rest: number; hold?: number } {
  const main = MAIN.includes(ex.pat), home = i.loc === 'home';
  let [lo, hi, rest] = main ? { shape: [8, 12, 90], strength: [5, 8, 135], fit: [12, 15, 60] }[i.goal] : { shape: [12, 15, 60], strength: [8, 12, 75], fit: [12, 18, 40] }[i.goal];
  if (i.level === 0 && i.goal === 'strength' && main) { lo = 8; hi = 10; rest = 105; }        // technika před těžkou váhou
  if (ex.load === 'kb' && ex.id === 'kb_swing') { lo = 12; hi = 20; }
  if (ex.pat === 'core' || ex.pat === 'rot') { lo = 8; hi = 12; rest = 45; }
  if (ex.load === 'wheel') { lo = 5; hi = 10; }
  if (home || hasLevel(ex.load)) { lo = Math.max(lo, 10); hi = Math.max(hi, ex.pat === 'core' || ex.pat === 'rot' ? 12 : 20); rest = Math.min(rest, 60); }
  if (ex.load === 'bw' && !['core', 'rot'].includes(ex.pat)) { lo = Math.min(lo, 6); hi = 15; }
  let sets = main ? (i.durationMin >= 45 ? 3 : 2) : (i.durationMin >= 60 ? 3 : 2);
  if (main && i.level === 2 && i.durationMin >= 60) sets++;
  if (i.focus !== 'balanced' && FOCUS[i.focus].includes(ex.pat) && i.durationMin >= 45) sets++;
  sets = Math.min(4, sets);
  if (wk.deload || i.easy) sets = Math.max(2, sets - 1);
  return { sets, lo, hi, rest, hold: ex.load === 'time' ? [20, 30, 40][i.level] : undefined };
}
const setSec = (reps: number | undefined, hold: number | undefined, ex: GymExercise) => (hold ?? (reps || 10) * (ex.alt ? 4 : 3.2)) * (ex.perSide ? 2 : 1) + (ex.perSide ? 4 : 0);

function makeItem(ex: GymExercise, i: GymInput, wk: { deload: boolean }): GymItem {
  const d = dose(ex, i, wk), st = i.loads[loadKey(ex.id, i.loc)], s = scale(ex, i.loc, i.homeDb);
  let kg = st && s.length ? nearest(s, st.kg) : startKg(ex, i);
  if (s.length && !hasLevel(ex.load)) {
    const f = (wk.deload || i.easy ? .9 : 1) * (i.gapDays >= 28 ? .8 : i.gapDays >= 14 ? .9 : 1);
    // u malých činek by jeden krok dolů ubral třetinu, tam stačí méně sérií
    if (f < 1 && st) { const low = ex.load === 'assist' ? under(s, kg / f, true) : under(s, kg * f); if (Math.abs(low - kg) <= kg * .25) kg = low; }
  }
  const reps = d.hold ? undefined : Math.max(d.lo, Math.min(d.hi, st?.reps ?? d.lo));
  return { ex: ex.id, pat: ex.pat, sets: d.sets, reps, hold: d.hold ? d.hold + Math.min(20, ((st?.reps || 0) > 0 ? st!.reps - d.lo : 0) * 5) : undefined, kg, rest: d.rest, lo: d.lo, hi: d.hi, isNew: !st && hasKg(ex.load) };
}

/** Pořadí podle zón: nejdřív zóna s nejdůležitějším cvikem, podložka nakonec; v zóně zůstane pořadí důležitosti. */
function route(list: { ex: GymExercise; rank: number }[], loc: Loc) {
  const z = new Map<string, number>();
  for (const x of list) { const k = zoneOf(x.ex, loc); z.set(k, Math.min(z.get(k) ?? 99, x.rank)); }
  const late = (x: { ex: GymExercise }) => (['core', 'rot'].includes(x.ex.pat) ? 1 : 0);
  const zr = (k: string) => (k === 'mat' ? 50 : 0) + z.get(k)!;
  return [...list].sort((a, b) => zr(zoneOf(a.ex, loc)) - zr(zoneOf(b.ex, loc)) || (loc === 'home' ? late(a) - late(b) || homeOrder(a.ex) - homeOrder(b.ex) : late(a) - late(b)) || a.rank - b.rank);
}
// doma: nejdřív cviky ve stoje, pak na podložce, ať se pomůcky nestřídají
const homeOrder = (ex: GymExercise) => (ex.st === 'mat' ? 1 : 0);
const canPair = (a: GymExercise, b: GymExercise, loc: Loc) => {
  if (a.pat === b.pat || (LOWER.includes(a.pat) && LOWER.includes(b.pat)) || (/pull|rear|bi/.test(a.pat) && /pull|rear|bi/.test(b.pat)) || (/push|tri|side|chest/.test(a.pat) && /push|tri|side|chest/.test(b.pat))) return false;
  if (loc === 'home') return (a.st === 'mat') === (b.st === 'mat');
  if (a.st === 'cable' && b.st === 'cable') return a.pulley === b.pulley;
  const own = ['db', 'dbbench', 'kb', 'mat', 'loop'];                 // jen místa, kde neblokuješ dva stroje
  return own.includes(a.st) && own.includes(b.st) && zoneOf(a, loc) === zoneOf(b, loc);
};

export function moveSeconds(prev: GymExercise | null, ex: GymExercise, i: Pick<GymInput, 'loc' | 'walk'>) {
  if (i.loc === 'home') return prev?.st === ex.st && prev.load === ex.load ? 10 : 20;
  if (prev && prev.st === ex.st) return ex.st === 'cable' && prev.pulley === ex.pulley ? 15 : 25;
  const w = WALK[i.walk], same = !!prev && zoneOf(prev, i.loc) === zoneOf(ex, i.loc);
  return Math.round((prev ? (same ? w * .5 : w) : w) + STATIONS[ex.st][2]);
}

function stepsFor(items: GymItem[], lib: Map<string, GymExercise>, i: GymInput, prev: GymExercise | null): GymStep[] {
  const out: GymStep[] = []; let ramped = false;
  for (let n = 0; n < items.length; n++) {
    const a = items[n], ea = lib.get(a.ex)!, b = a.pairWith ? items[n + 1] : undefined, eb = b && lib.get(b.ex)!;
    out.push({ kind: 'move', part: 'main', ex: a.ex, seconds: moveSeconds(prev, ea, i) + (eb ? 10 : 0), zone: zoneOf(ea, i.loc), from: prev && zoneOf(prev, i.loc), same: !!prev && zoneOf(prev, i.loc) === zoneOf(ea, i.loc) });
    const mk = (it: GymItem, e: GymExercise, s: number): GymStep => ({ kind: 'set', part: 'main', ex: it.ex, seconds: Math.round(setSec(it.reps, it.hold, e)), set: s, sets: it.sets, reps: it.reps, hold: it.hold, kg: it.kg, pair: b ? (it === a ? b.ex : a.ex) : undefined });
    // rozcvičovací série u prvního těžkého cviku a u každé osy nad prázdnou tyč
    const half = scale(ea, i.loc, i.homeDb); const heavy = MAIN.includes(a.pat) && ['bar', 'plates', 'stack', 'kb'].includes(ea.load) && i.durationMin >= 45;
    if (heavy && (!ramped || ea.load === 'bar') && half.length && a.kg > half[1]) {
      out.push({ kind: 'set', part: 'main', ex: a.ex, seconds: 26, set: 0, sets: a.sets, reps: 8, kg: under(half, a.kg * .55), ramp: true }, { kind: 'rest', part: 'main', ex: a.ex, seconds: 40 });
    }
    if (heavy) ramped = true;
    const rounds = Math.max(a.sets, b?.sets || 0);
    for (let s = 1; s <= rounds; s++) {
      if (s <= a.sets) out.push(mk(a, ea, s));
      if (b && s <= b.sets) { if (s <= a.sets) out.push({ kind: 'rest', part: 'main', ex: b.ex, seconds: 15, swap: true }); out.push(mk(b, eb!, s)); }
      if (s < rounds) out.push({ kind: 'rest', part: 'main', ex: a.ex, seconds: Math.max(a.rest, b?.rest || 0) - (b ? 15 : 0) });
    }
    prev = eb || ea; if (b) n++;
  }
  return out;
}
const sum = (s: GymStep[]) => s.reduce((a, x) => a + x.seconds, 0);

export function buildGym(all: GymExercise[], i: GymInput): GymWorkout {
  const lib = new Map(all.map(e => [e.id, e])), [key, name, pats] = dayOf(i.perWeek, i.day ?? i.done), wk = blockOf(i.perWeek, i.done);
  const seed = `${wk.block}|${key}|${i.loc}`, ok = all.filter(e => available(e, i));
  const slots = [...pats];
  const add = FOCUS[i.focus].find(p => !slots.slice(0, 4).includes(p) && ok.some(e => e.pat === p));
  if (add) { const at = slots.indexOf(add); if (at >= 0) slots.splice(at, 1); slots.splice(2, 0, add); }
  // kandidáti: cviky zůstávají stejné celý blok, v dalším bloku se prostřídají
  const goodKg = (e: GymExercise) => !(i.loc === 'gym' && i.level < 2 && e.load === 'bar' && startKg(e, i) > e.start[i.level] * i.bodyKg * 1.25);   // prázdná osa by byla moc těžká
  const cands = (p: string) => ok.filter(e => e.pat === p && e.diff <= i.level + 2 && goodKg(e))
    .map(e => ({ e, c: mix(seed + e.id) * 1.1 + Math.abs(e.diff - (i.level + 1)) * .45 + (i.loc === 'gym' && ['loop', 'band'].includes(e.load) && p !== 'abd' ? .8 : 0) }))
    .sort((a, b) => a.c - b.c).slice(0, i.crowded ? 5 : 3);

  const warm = warmup(ok, i, key, slots, seed), cool = cooldown(ok, i, slots);
  const finisher = i.loc === 'gym' && (i.goal === 'fit' || key === 'E' || i.durationMin >= 75) && i.durationMin >= 45 ? (i.durationMin >= 60 ? 480 : 360) : 0;
  const budget = i.durationMin * 60 - sum(warm) - sum(cool) - finisher;
  const lastWarm = lib.get((i.loc === 'home' ? warm.at(-1)! : warm[0]).ex)!;
  const assemble = (list: { ex: GymExercise; rank: number }[]) => {
    const items = route(list, i.loc).map(x => makeItem(x.ex, i, wk));
    if (i.supersets) for (let n = 0; n + 1 < items.length; n++) if (canPair(lib.get(items[n].ex)!, lib.get(items[n + 1].ex)!, i.loc)) { items[n].pairWith = items[n + 1].ex; n++; }
    return { items, steps: stepsFor(items, lib, i, lastWarm) };
  };
  // Hledá sestavu, která sedí k cíli a zároveň šetří přechody mezi zónami.
  const zoneCost = i.loc === 'home' ? 0 : (i.crowded ? 2.4 : .55) * (i.walk === 'large' ? 1.4 : i.walk === 'small' ? .7 : 1);
  const search = (ps: string[]) => {
    let best: { ex: GymExercise; rank: number }[] = [], bc = Infinity;
    const cs = ps.map(cands), rec = (n: number, cur: { ex: GymExercise; rank: number }[], c: number) => {
      if (c >= bc) return;
      if (n === cs.length) {
        const zones = new Set(cur.map(x => zoneOf(x.ex, i.loc)).filter(z => z !== 'mat'));
        const bars = cur.filter(x => x.ex.load === 'bar').length;
        const t = c + zones.size * zoneCost + Math.max(0, bars - 2) + (i.crowded ? bars * .4 : 0);
        if (t < bc) { bc = t; best = cur; }
        return;
      }
      for (const x of cs[n]) if (!cur.some(y => y.ex.id === x.e.id)) rec(n + 1, [...cur, { ex: x.e, rank: n }], c + x.c);
      if (!cs[n].length) rec(n + 1, cur, c);
    };
    rec(0, [], 0); return best;
  };
  for (const p of [...(slots.some(p => LOWER.includes(p)) ? ['ham', 'abd', 'calf', 'kick'] : []), 'core', 'rot', 'rear', 'hpull', 'bi', 'tri', 'ham', 'abd']) if (!slots.includes(p)) slots.push(p);
  const usable = slots.filter(p => cands(p).length);
  let n = Math.min(3, usable.length), pick = assemble(search(usable.slice(0, n)));
  while (n < usable.length && n < (i.durationMin >= 75 ? 9 : 8)) { const next = assemble(search(usable.slice(0, n + 1))); if (sum(next.steps) > budget + 60) break; pick = next; n++; }
  // zbylý čas: přidej sérii hlavním cvikům, chybějící čas: uber
  let guard = 12;
  const total = () => sum(pick.steps);
  while (total() > budget + 90 && guard--) { const it = [...pick.items].reverse().find(x => x.sets > 2) || (pick.items.length > 2 ? null : undefined); if (it) it.sets--; else if (it === null) { const l = pick.items.pop()!; pick.items.forEach(x => { if (x.pairWith === l.ex) delete x.pairWith; }); } else break; pick.steps = stepsFor(pick.items, lib, i, lastWarm); }
  if (!wk.deload && !i.easy) for (const it of pick.items) { if (total() > budget - 150) break; if (it.sets >= 4) continue; it.sets++; const s = stepsFor(pick.items, lib, i, lastWarm); if (sum(s) > budget + 60) it.sets--; else pick.steps = s; }

  const steps: GymStep[] = [...warm, ...pick.steps];
  if (finisher) {
    const last = lib.get(pick.items.at(-1)!.ex)!, c = pickCardio(ok, seed + 'fin', lastCardio(warm));
    if (c) steps.push({ kind: 'move', part: 'finish', ex: c.id, seconds: moveSeconds(last, c, i), zone: zoneOf(c, i.loc), from: zoneOf(last, i.loc), same: false }, { kind: 'timed', part: 'finish', ex: c.id, seconds: finisher, note: '30 s svižně, 60 s volně, opakuj. Svižně = mluvíš jen po slovech.' });
  }
  // na protažení se přesuň, jen když už na podložce nejsi
  const end = lib.get(steps.at(-1)!.ex)!;
  if (i.loc === 'gym' && cool.length && zoneOf(end, 'gym') !== 'mat') steps.push({ kind: 'move', part: 'cool', ex: cool[0].ex, seconds: moveSeconds(end, lib.get(cool[0].ex)!, i), zone: 'mat', from: zoneOf(end, 'gym'), same: false });
  steps.push(...cool);
  const routeZ: string[] = [];
  for (const s of steps) { if (lib.get(s.ex)!.st === 'floor') continue; const z = zoneOf(lib.get(s.ex)!, i.loc); if (routeZ.at(-1) !== z) routeZ.push(z); }
  return { name, key, ...wk, steps, items: pick.items, totalSec: sum(steps), moveSec: sum(steps.filter(s => s.kind === 'move')), route: routeZ, firstTime: pick.items.filter(x => x.isNew).map(x => x.ex) };
}
const lastCardio = (w: GymStep[]) => w[0]?.ex;
const pickCardio = (ok: GymExercise[], seed: string, not?: string) => ok.filter(e => e.pat === 'cardio' && e.diff === 1 && e.id !== not).sort((a, b) => mix(seed + a.id) - mix(seed + b.id))[0] || ok.find(e => e.pat === 'cardio' && e.id !== not) || ok.find(e => e.pat === 'cardio');
function warmup(ok: GymExercise[], i: GymInput, key: string, slots: string[], seed: string): GymStep[] {
  const legs = slots.slice(0, 3).filter(p => LOWER.includes(p)).length >= 2, area = legs ? 'legs' : 'upper';
  const c = pickCardio(ok, seed + 'w'), sec = i.loc === 'home' ? 90 : i.durationMin <= 30 ? 180 : i.durationMin <= 45 ? 240 : 300, out: GymStep[] = [];
  if (c && i.loc === 'gym') out.push({ kind: 'move', part: 'warm', ex: c.id, seconds: 30, zone: 'cardio', from: null, same: false });
  if (c) out.push({ kind: 'timed', part: 'warm', ex: c.id, seconds: sec, note: i.loc === 'home' ? undefined : 'Volné tempo, na konci přidej.' });
  const mob = ok.filter(e => e.pat === 'warm' && (i.loc === 'home' || e.st === 'floor'))   // v posilovně se rozhýbeš rovnou u prvního stroje
    .sort((a, b) => Number(b.area!.includes(area)) - Number(a.area!.includes(area)) || mix(seed + a.id) - mix(seed + b.id)).slice(0, i.durationMin <= 30 ? 2 : 3).sort((a, b) => homeOrder(a) - homeOrder(b));
  for (const e of mob) out.push({ kind: 'timed', part: 'warm', ex: e.id, seconds: 40 });
  return out;
}
function cooldown(ok: GymExercise[], i: GymInput, slots: string[]): GymStep[] {
  const low = slots.slice(0, 5).filter(p => LOWER.includes(p)).length, a = low >= 3 ? 'legs' : 'upper', n = i.durationMin <= 30 ? 2 : i.durationMin <= 45 ? 3 : 4;
  const s = ok.filter(e => e.pat === 'stretch'), first = s.filter(e => e.area!.includes(a) && e.id !== 'breathing_9090'), rest = s.filter(e => !first.includes(e) && e.id !== 'breathing_9090');
  const list = [...first, ...rest].slice(0, n - 1).sort((x, y) => homeOrder(x) - homeOrder(y));
  return [...list, ...s.filter(e => e.id === 'breathing_9090')].map(e => ({ kind: 'timed', part: 'cool', ex: e.id, seconds: 40 }));
}

// ---------- obsazený stroj ----------
/** Náhrady: stejný vzor pohybu, přednost má stejná zóna; přidá čas přesunu a doporučenou váhu. */
export function gymAlternatives(all: GymExercise[], i: GymInput, id: string, used: string[]): { ex: GymExercise; near: boolean; kg: number }[] {
  const old = all.find(e => e.id === id)!, near: Record<string, string[]> = { quad: ['squat', 'lunge'], ham: ['hinge'], add: ['squat', 'lunge'], kick: ['thrust', 'abd'], abd: ['kick'], thrust: ['kick', 'hinge'], squat: ['lunge', 'quad'], lunge: ['squat'], hinge: ['ham', 'thrust'], chest: ['hpush'], hpush: ['chest'], vpush: ['side', 'hpush'], side: ['vpush', 'rear'], rear: ['hpull'], vpull: ['hpull'], hpull: ['vpull', 'rear'], tri: ['hpush'], bi: ['hpull'], core: ['rot'], rot: ['core'] };
  return all.filter(e => e.id !== id && !used.includes(e.id) && e.st !== old.st && e.diff <= i.level + 2 && available(e, i) && (e.pat === old.pat || (near[old.pat] || []).includes(e.pat)))
    .map(e => ({ ex: e, near: zoneOf(e, i.loc) === zoneOf(old, i.loc), kg: makeItem(e, i, blockOf(i.perWeek, i.done)).kg, s: (e.pat === old.pat ? 0 : 2) + (near[old.pat] || []).indexOf(e.pat) * .3 + (zoneOf(e, i.loc) === zoneOf(old, i.loc) ? 0 : .8) + Math.abs(e.diff - old.diff) * .3 }))
    .sort((a, b) => a.s - b.s || (a.ex.id < b.ex.id ? -1 : 1)).slice(0, 4).map(({ ex, near, kg }) => ({ ex, near, kg }));
}
/** Přestaví zbytek tréninku od cviku `id`: vyměněný cvik nebo odložení na později. doneSets = kolik sérií je hotovo. */
export function regym(all: GymExercise[], i: GymInput, wo: GymWorkout, id: string, act: { swap?: string; later?: boolean; now?: string }, doneSets = 0): { wo: GymWorkout; index: number } | null {
  const lib = new Map(all.map(e => [e.id, e])), at = wo.items.findIndex(x => x.ex === id); if (at < 0) return null;
  const items = wo.items.map(x => ({ ...x })), wk = blockOf(i.perWeek, i.done);
  // dvojice (supersérie) se při změně rozpojí
  const p = items.findIndex(x => x.pairWith === id); if (p >= 0) delete items[p].pairWith;
  delete items[at].pairWith;
  let from = Math.min(at, p >= 0 ? p : at);
  if (act.swap) { const it = makeItem(lib.get(act.swap)!, i, wk); it.sets = Math.max(1, items[at].sets - doneSets); items[at] = it; }
  else if (act.later) { if (at >= items.length - 1) return null; const [x] = items.splice(at, 1); if (doneSets) { x.from = (x.from || 0) + doneSets; x.sets = Math.max(1, x.sets - doneSets); } items.splice(at + 1, 0, x); if (items[at].pairWith === x.ex) delete items[at].pairWith; if (at + 2 < items.length && items[at].pairWith === items[at + 2]?.ex) delete items[at].pairWith; }
  else if (act.now) {                                             // přednost dostane jiný cvik ze zbytku (jeho stroj je volný)
    const q = items.findIndex(x => x.ex === act.now); if (q < 0 || q === at) return null;
    for (const x of items) if (x.pairWith === act.now) delete x.pairWith;
    const cur = items[at], [x] = items.splice(q, 1), pos = items.indexOf(cur); delete x.pairWith;   // q < at: dřív přeskočený cvik
    if (q < from) from--;
    if (doneSets) { cur.from = (cur.from || 0) + doneSets; cur.sets = Math.max(1, cur.sets - doneSets); }
    items.splice(Math.min(from, pos), 0, x);
  }
  // kroky před měněným cvikem zůstanou, zbytek se sestaví znovu
  const first = wo.steps.findLastIndex(s => s.kind === 'move' && s.part === 'main' && s.ex === (p >= 0 ? wo.items[p].ex : id));
  const tail = wo.steps.findIndex((s, k) => k > first && s.part !== 'main'), prevStep = wo.steps[first - 1];
  const head = wo.steps.slice(0, first), rest = tail < 0 ? [] : wo.steps.slice(tail);
  const steps = [...head, ...stepsFor(items.slice(from), lib, i, prevStep ? lib.get(prevStep.ex)! : null), ...rest];
  const routeZ: string[] = []; for (const s of steps) { if (lib.get(s.ex)!.st === 'floor') continue; const z = zoneOf(lib.get(s.ex)!, i.loc); if (routeZ.at(-1) !== z) routeZ.push(z); }
  return { wo: { ...wo, steps, items, totalSec: sum(steps), moveSec: sum(steps.filter(s => s.kind === 'move')), route: routeZ }, index: first };
}


