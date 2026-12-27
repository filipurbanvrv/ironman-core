// Zátěž s jednoručkami: výchozí váha a dvojitá progrese (nejdřív opakování, pak váha).
import type { DumbbellSpec, Exercise, GeneratorInput, LoadRating, LoadState } from './types';

export const KG_STEP = 0.5;
export const DEFAULT_MAX_KG = 4;

export const usesDumbbell = (ex: Exercise, equipment: string[]) => !!ex.dumbbell && equipment.includes('db_light');

export function loadText(spec: DumbbellSpec, kg: number): string {
  if (kg <= 0) return 'bez činky';
  const n = String(kg).replace('.', ',');
  return spec.hands === 2 ? `2 činky po ${n} kg` : `1 činka ${n} kg`;
}

// Váha a opakování pro dnešní trénink: uložený stav, jinak výchozí podle úrovně.
export function currentLoad(ex: Exercise, input: GeneratorInput): LoadState {
  const spec = ex.dumbbell!, saved = input.loads?.[ex.id];
  const kg = Math.min(saved?.kg ?? spec.start[input.level], input.maxKg ?? DEFAULT_MAX_KG);
  return { kg, reps: spec.reps && (saved?.reps ?? spec.reps[0]) };
}

// Nový stav po tréninku.
// • akorát: +1 opakování, lehké: +2; nad horní hranicí rozsahu +0,5 kg a zpět na spodní hranici
// • cvik na čas: +0,5 kg až po dvou hodnoceních „lehké“ za sebou
// • těžké nebo bolest: −0,5 kg (na nejnižší váze méně opakování)
// • hold (odlehčení, ladění, RPE 9+): nepřidává se, jen případně ubere
// • bez hodnocení zůstává vše stejné
export function adjustLoad(
  spec: DumbbellSpec, cur: LoadState, rating: LoadRating | undefined,
  opts: { pain?: boolean; hold?: boolean; maxKg?: number } = {},
): LoadState {
  const kg = cur.kg, reps = spec.reps ? cur.reps ?? spec.reps[0] : undefined;
  if (opts.pain || rating === 'hard') {
    if (kg > spec.min) return { kg: Math.max(spec.min, kg - KG_STEP), reps };
    return { kg, reps: spec.reps && Math.max(spec.reps[0] - 2, reps! - 2) };
  }
  if (!rating || opts.hold) return { ...cur, kg, reps };
  const canAdd = kg + KG_STEP <= Math.min(spec.max, opts.maxKg ?? DEFAULT_MAX_KG);
  if (!spec.reps) {
    const easy = rating === 'easy' ? (cur.easy ?? 0) + 1 : 0;
    return easy >= 2 && canAdd ? { kg: kg + KG_STEP } : { kg, easy: Math.min(easy, 2) };
  }
  const next = reps! + (rating === 'easy' ? 2 : 1);
  if (next <= spec.reps[1]) return { kg, reps: next };
  return canAdd ? { kg: kg + KG_STEP, reps: spec.reps[0] } : { kg, reps: spec.reps[1] };
}
