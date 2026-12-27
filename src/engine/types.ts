// Datové typy sdílené generátorem, plánovačem a přehrávačem.

export type Level = 'beginner' | 'advanced' | 'expert';
export type PlanPhase = 'base' | 'build' | 'peak' | 'taper' | 'recovery';
export type Category =
  | 'warmup' | 'activation' | 'core_antiext' | 'core_rotation'
  | 'core_posterior' | 'arms' | 'stretch';
export type SessionPart = 'warmup' | 'activation' | 'main' | 'cooldown' | 'test';

export interface DumbbellSpec {
  start: Record<Level, number>;  // výchozí váha jedné činky (kg)
  min: number;                   // 0 = jde i bez činky
  max: number;                   // nad tuto váhu appka sama nepřidává
  hands: 1 | 2;                  // kolik činek najednou
  reps?: [number, number];       // rozsah opakování; chybí = cvik na čas
}

// Uložený stav zátěže jednoho cviku.
export interface LoadState { kg: number; reps?: number; easy?: number }
export type LoadRating = 'easy' | 'ok' | 'hard';

export interface Exercise {
  id: string;
  name: { cs: string; en: string };
  category: Category;
  pattern?: 'pull' | 'push';
  muscles: string[];
  swimTransfer: string;
  difficulty: number;            // 1–5
  equipment: string[][];         // alternativy; [[]] = bez vybavení
  optionalLoad?: string[];
  dumbbell?: DumbbellSpec;       // cvik jde dělat s jednoručkami s volitelnou váhou
  mode: 'time' | 'reps';
  dose: { seconds?: number; reps?: number; sets: number };
  secPerRep?: number;
  perSide: boolean;
  technique: string[];
  mistakes: string[];
  easier: { id: string | null; note: string };
  harder: { id: string | null; note: string };
  contraTags: string[];
}

export interface Profile {
  raceDate: string;              // ISO yyyy-mm-dd
  level: Level;
  equipment: string[];
  sessionsPerWeek: 2 | 3 | 4;
  trainingDays?: number[];       // 0 = pondělí … 6 = neděle
  contraTags: string[];          // z volného textu omezení
}

export interface GeneratorInput {
  durationMin: number;           // 15 | 20 | 25 | 30 | 45 | 60
  phase: PlanPhase;
  deload: boolean;
  level: Level;
  equipment: string[];
  contraTags: string[];
  progression: number;           // −2 … +3, adaptace podle RPE
  weekLoad: number;              // 1.0 … ~1.16, růst objemu v mezocyklu
  seed: number;
  recentIds?: string[][];        // cviky hlavního bloku posledních tréninků, nejnovější první (rotace)
  loads?: Record<string, LoadState>; // naučené váhy činek podle id cviku
  maxKg?: number;                // nejtěžší činka, kterou uživatel má (výchozí 4)
  test?: boolean;                // testovací trénink
  afterHardLegs?: boolean;       // den po náročném kole/běhu: bez zátěže nohou, víc protažení
}

export interface Step {
  kind: 'work' | 'rest' | 'transition';
  part: SessionPart;
  exerciseId?: string;
  mode?: 'time' | 'reps' | 'max';
  seconds: number;               // plánovaná délka (u opakování odhad)
  reps?: number;
  side?: 'L' | 'P';
  round?: number;
  rounds?: number;
  load?: string;                 // doporučená zátěž (např. "0,5 kg na zápěstí")
  kg?: number;                   // váha jedné činky; vyplněno jen u cviků s jednoručkami
  label: string;
}

export interface Workout {
  durationMin: number;
  phase: PlanPhase;
  deload: boolean;
  format: string;                // popis hlavního bloku
  parts: Record<SessionPart, number>; // sekundy podle částí
  steps: Step[];
  totalSec: number;
}

export interface PlannedSession {
  date: string;
  weekIndex: number;
  phase: PlanPhase;
  deload: boolean;
  durationMin: number;
  type: 'training' | 'test';
  status: 'planned' | 'done' | 'skipped' | 'moved';
}

export interface PlanWeek {
  index: number;                 // 1-based
  start: string;
  phase: PlanPhase;
  deload: boolean;
  weekLoad: number;
  raceWeek: boolean;
  sessions: PlannedSession[];
}

export interface SessionLog {
  date: string;
  durationMin: number;
  completedSteps: number;
  rpe: number;                   // 1–10
  pain: boolean;
  note?: string;
}
