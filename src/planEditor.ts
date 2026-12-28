import { circuitFor, formatKg, plannedSet, type ExerciseDraft, type Plan, type PlanActivity } from './workout';

export function moveItem<T>(items: T[], from: number, to: number) {
  if (from === to || !items[from] || !items[to]) return items;
  const ordered = [...items];
  ordered.splice(to, 0, ...ordered.splice(from, 1));
  return ordered;
}

export function resizeSets(exercise: ExerciseDraft, count: string) {
  const size = Number(count);
  // Preserve hidden series while the user types a multi-digit count.
  const sets = /^\d{1,3}$/.test(count) && size >= 1 && size <= 100
    ? Array.from({ length: Math.max(size, exercise.sets.length) },
      (_, index) => exercise.sets[index] ?? plannedSet(exercise, 0))
    : exercise.sets;
  return { count, sets };
}

export function exerciseSummary(exercise: ExerciseDraft) {
  const count = Number(exercise.count);
  if (!(count >= 1 && count <= 100 && Number.isInteger(count))) return 'Configure as séries';
  const first = plannedSet(exercise, 0);
  const sets = Array.from({ length: count }, (_, index) => plannedSet(exercise, index));
  const reps = sets.some(set => set.reps !== first.reps) ? 'repetições variadas' : (first.reps || '–') + ' rep.';
  const load = sets.some(set => set.kg !== first.kg) ? 'cargas variadas' : first.kg && first.kg + ' kg';
  const method = exercise.drops.length ? 'Drop set' : exercise.restPause ? 'Rest-pause' : exercise.tempo ? 'Super slow' : '';
  return [count + ' × ' + reps, load, exercise.rest && exercise.rest + ' s', method].filter(Boolean).join(' · ');
}

export function exerciseSettings(exercise: Plan['exercises'][number]) {
  return {
    count: String(exercise.sets.length), rest: String(exercise.rest),
    sets: exercise.sets.map(set => ({ kg: formatKg(set.grams), reps: String(set.reps) })),
    drops: exercise.drops.map(step => ({ kg: formatKg(step.grams), reps: String(step.reps) })),
    restPause: exercise.restPause && { seconds: String(exercise.restPause.seconds), blocks: String(exercise.restPause.blocks) },
    tempo: exercise.tempo && {
      descent: String(exercise.tempo.descent), bottomPause: String(exercise.tempo.bottomPause),
      ascent: String(exercise.tempo.ascent), topPause: String(exercise.tempo.topPause),
    },
  };
}

// A suggestion copies settings only. Exercise IDs belong to the original plan.
export function previousSettings(plans: Plan[], activity: PlanActivity[]) {
  const result = new Map<number, { source: string; settings: ReturnType<typeof exerciseSettings> }>();
  const byId = new Map(plans.map(plan => [plan.id, plan]));
  for (const { planId } of activity) {
    const plan = byId.get(planId);
    if (!plan) continue;
    for (const exercise of plan.exercises) {
      if (result.has(exercise.libraryId) || circuitFor(plan.circuits, exercise.position)) continue;
      result.set(exercise.libraryId, {
        source: [plan.name, plan.objective].filter(Boolean).join(' · '),
        settings: exerciseSettings(exercise),
      });
    }
  }
  return result;
}
