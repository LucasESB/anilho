export type WorkoutTitle = { name: string; division: string; objective: string };
export type Objective = { id: number; name: string; autoSequence: 0 | 1; lastPlanId: number | null };
export const MUSCLE_GROUPS = {
  chest: 'Peitoral',
  back: 'Costas',
  shoulders: 'Ombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  forearms: 'Antebraços',
  core: 'Abdômen e core',
  glutes: 'Glúteos',
  quadriceps: 'Quadríceps',
  hamstrings: 'Posterior de coxa',
  calves: 'Panturrilhas',
  adductors: 'Adutores',
  abductors: 'Abdutores',
  fullBody: 'Corpo inteiro',
  other: 'Outro',
} as const;
export type MuscleGroup = keyof typeof MUSCLE_GROUPS;
export type LibraryExercise = { id: number; name: string; muscleGroup: MuscleGroup | null };

export function exerciseNameKey(name: string) {
  const normalized = name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR').normalize('NFD');
  return normalized.replace(/\p{M}/gu, '') || normalized;
}
export const TEMPO_PHASES = [
  ['descent', 'Descida'],
  ['bottomPause', 'Pausa embaixo'],
  ['ascent', 'Subida'],
  ['topPause', 'Pausa em cima'],
] as const;
export type Tempo<T = number> = Record<(typeof TEMPO_PHASES)[number][0], T>;

function validSeconds(phase: keyof Tempo, seconds: unknown) {
  const minimum = phase === 'bottomPause' || phase === 'topPause' ? 0 : 1;
  return typeof seconds === 'number' && Number.isInteger(seconds) && seconds >= minimum && seconds <= 999999999;
}

export function isTempo(value: unknown): value is Tempo {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return TEMPO_PHASES.every(([phase]) => validSeconds(phase, Reflect.get(value, phase)));
}

// Drafts keep unfinished text until the user confirms the plan.
export function isTempoDraft(value: unknown): value is Tempo<string> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && TEMPO_PHASES.every(([phase]) => typeof Reflect.get(value, phase) === 'string');
}

export function formatTempo(tempo: Tempo) {
  return TEMPO_PHASES.map(([phase, label]) => `${label} ${tempo[phase]} s`).join(' · ');
}

export type Exercise = {
  guidance: string | null;
  id: string;
  libraryId: number | null;
  position: number;
  name: string;
  detail: string;
  rest: number;
};
export type Plan = WorkoutTitle & {
  archivedAt: number | null;
  id: number;
  objectiveId: number | null;
  circuits: Circuit[];
  exercises: (Exercise & { libraryId: number; sets: (SetValues & { number: number })[]; drops: SetValues[];
    restPause: { seconds: number; blocks: number } | null; tempo: Tempo | null })[];
};

export type PlanActivity = { planId: number; lastAt: number; duration: number; completed: number };

// readPlans já entrega as fichas na ordem persistida de cada objetivo.
export function suggestPlan(plans: Plan[], activity: PlanActivity[], objective?: Objective): Plan | undefined {
  const available = plans.filter(plan => plan.archivedAt == null && seriesCount(plan) > 0);
  if (!available.length) return undefined;
  if (objective?.autoSequence) {
    const index = available.findIndex(plan => plan.id === objective.lastPlanId);
    return available[(index + 1) % available.length];
  }
  const recent = activity.find(item => available.some(plan => plan.id === item.planId));
  return available.find(plan => plan.id === recent?.planId) ?? available[0];
}

export function seriesCount(plan: Plan) {
  return plan.exercises.reduce((total, exercise) =>
    total + (circuitFor(plan.circuits, exercise.position)?.rounds ?? exercise.sets.length), 0);
}

export const DEFAULT_REST_SECONDS = 90;

export type Circuit = { position: number; size: number; rounds: number; rest: number };

export function circuitFor(circuits: Circuit[], position: number) {
  return circuits.find((block) => position >= block.position && position < block.position + block.size);
}

type ExerciseSelection = { guidance?: string; id?: string; libraryId: number; name: string };

export type ExerciseDraft = ExerciseSelection & {
  count: string; sets: SetInput[]; rest: string; drops: SetInput[];
  restPause?: { seconds: string; blocks: string } | null; tempo?: Tempo<string> | null;
};

export type CircuitExerciseDraft = ExerciseSelection & SetInput;

export function plannedSet(exercise: ExerciseDraft, index: number): SetInput {
  return exercise.sets[index] ?? { kg: '', reps: '10' };
}

export type PlanBlockDraft =
  | { kind: 'exercise'; exercise: ExerciseDraft }
  | { kind: 'circuit'; rounds: string; rest: string; exercises: CircuitExerciseDraft[] };

export type PlanDraft = {
  name: string;
  objective: string;
  blocks: PlanBlockDraft[];
};

export function objectiveKey(objective: string) {
  return objective.trim().normalize('NFC').toLocaleLowerCase('pt-BR');
}

export function validatePlan(draft: PlanDraft) {
  return planValidationIssue(draft)?.message ?? null;
}

export function planValidationIssue(draft: PlanDraft): { field: string; message: string } | null {
  if (!draft.name.trim()) return { field: 'name', message: 'Informe o nome da ficha.' };
  if (!draft.blocks.length) return { field: 'add', message: 'Adicione pelo menos um exercício ou circuito.' };
  let circuitNumber = 0;
  for (const [index, block] of draft.blocks.entries()) {
    if (block.kind === 'circuit') {
      const label = `Circuito ${++circuitNumber}`;
      if (block.exercises.length < 2) return { field: `${index}.add`, message: `${label}: adicione pelo menos dois exercícios.` };
      if (!/^\d+$/.test(block.rounds.trim()) || Number(block.rounds) < 1 || Number(block.rounds) > 100) {
        return { field: `${index}.rounds`, message: `${label}: informe de 1 a 100 voltas.` };
      }
      if (block.rest.trim() && !/^\d{1,9}$/.test(block.rest.trim())) {
        return { field: `${index}.rest`, message: `${label}: informe o descanso em segundos inteiros.` };
      }
      for (const [position, exercise] of block.exercises.entries()) {
        const item = `${label}, exercício ${position + 1}`;
        if (exercise.reps.trim().length > 9) return {
          field: `${index}.circuit.${position}.reps`, message: `${item}: informe de 1 a 999.999.999 repetições.`,
        };
        const error = validateSet(exercise.kg, exercise.reps);
        if (error) return {
          field: `${index}.circuit.${position}.${validateSet('', exercise.reps) ? 'reps' : 'kg'}`,
          message: `${item}: ${error}`,
        };
      }
      continue;
    }
    const { exercise } = block;
    const label = `Exercício ${index + 1}`;
    if (!/^\d{1,3}$/.test(exercise.count) || Number(exercise.count) < 1 || Number(exercise.count) > 100) {
      return { field: `${index}.count`, message: `${label}: informe de 1 a 100 séries.` };
    }
    for (let set = 0; set < Number(exercise.count); set++) {
      const { kg, reps } = plannedSet(exercise, set);
      if (reps.trim().length > 9) return {
        field: `${index}.set.${set}.reps`, message: `${label}: informe de 1 a 999.999.999 repetições.`,
      };
      const error = validateSet(kg, reps);
      if (error) return {
        field: `${index}.set.${set}.${validateSet('', reps) ? 'reps' : 'kg'}`,
        message: `${label}, série ${set + 1}: ${error}`,
      };
    }
    if (!/^\d{1,9}$/.test(exercise.rest.trim())) {
      return { field: `${index}.rest`, message: `${label}: informe o descanso em segundos inteiros. Use 0 para pular o descanso.` };
    }
    if (Number(!!exercise.drops.length) + Number(!!exercise.restPause) + Number(!!exercise.tempo) > 1) {
      return { field: `${index}.method`, message: `${label}: escolha um método para a última série.` };
    }
    if (exercise.tempo != null && !isTempoDraft(exercise.tempo)) {
      return { field: `${index}.method`, message: 'Confira as quatro fases da cadência.' };
    }
    if (exercise.tempo) {
      for (const [phase, name] of TEMPO_PHASES) {
        const seconds = exercise.tempo[phase].trim();
        const pause = phase === 'bottomPause' || phase === 'topPause';
        if (!/^\d{1,9}$/.test(seconds) || !validSeconds(phase, Number(seconds))) {
          return { field: `${index}.tempo.${phase}`,
            message: `${label}: informe ${name.toLowerCase()} em segundos inteiros${pause ? ', com 0 para pular a pausa' : ' acima de zero'}.` };
        }
      }
    }
    if (exercise.restPause) {
      const { seconds, blocks } = exercise.restPause;
      if (!/^\d{1,9}$/.test(seconds.trim()) || Number(seconds) < 1) {
        return { field: `${index}.pause`, message: `${label}: informe uma pausa curta em segundos inteiros acima de zero.` };
      }
      if (!/^\d+$/.test(blocks.trim()) || Number(blocks) < 1 || Number(blocks) > 100) {
        return { field: `${index}.blocks`, message: `${label}: informe de 1 a 100 blocos adicionais.` };
      }
    }
    for (const [step, input] of exercise.drops.entries()) {
      const error = validateSet(input.kg, input.reps);
      if (error) return {
        field: `${index}.drop.${step}.${validateSet('', input.reps) ? 'reps' : 'kg'}`,
        message: `${label}, redução ${step + 1}: ${error}`,
      };
    }
  }
  return null;
}

export type SetInput = { kg: string; reps: string };
export type SetValues = { grams: number | null; reps: number };

export type DropStep = SetValues & {
  step: number;
  completedAt: number | null;
};

export type TrainingSet = {
  id: number;
  exercise: number;
  number: number;
  targetGrams: number | null;
  targetReps: number | null;
  completedAt: number | null;
  drops: DropStep[];
  stoppedAt: number | null;
  restPauseSeconds: number | null;
  tempo: Tempo | null;
} & SetValues;

export function isSetComplete(set: TrainingSet) {
  return set.completedAt !== null && set.drops.every((step) => step.completedAt !== null);
}

export function isSetPending(set: TrainingSet) {
  return set.stoppedAt === null && !isSetComplete(set);
}

export function nextTrainingSet(sets: TrainingSet[], rest?: Rest | null) {
  const pausedSet = rest?.short ? sets.find((set) => set.id === rest.source && isSetPending(set)) : undefined;
  return pausedSet ?? sets.find((set) => set.completedAt !== null && isSetPending(set))
    ?? sets.find(isSetPending);
}

export function restAfterCircuitSet(circuit: Circuit, sets: TrainingSet[], current: TrainingSet) {
  const endsRound = sets.every((set) => set.number !== current.number || set.id === current.id || isSetComplete(set));
  const hasNextRound = sets.some((set) => set.number > current.number && isSetPending(set));
  return endsRound && hasNextRound ? circuit.rest : 0;
}

// Only untouched repetitions of the same prescription can inherit a load.
export function loadTargets(sets: TrainingSet[], source: TrainingSet) {
  const regular = (set: TrainingSet) => set.completedAt === null && set.stoppedAt === null
    && set.targetReps !== null && !set.drops.length && !set.tempo && set.restPauseSeconds === null;
  if (!regular(source)) return [];
  return sets.filter(set => regular(set) && set.exercise === source.exercise && set.number > source.number
    && set.targetGrams === source.targetGrams && set.targetReps === source.targetReps
    && set.grams === set.targetGrams && set.reps === set.targetReps);
}

export function nextPlannedChange(sets: TrainingSet[], current: TrainingSet) {
  if (current.targetReps === null) return undefined;
  const next = sets.find((set) => set.exercise === current.exercise && set.number > current.number
    && set.targetReps !== null && isSetPending(set));
  if (next?.targetReps == null || (next.targetGrams === current.targetGrams && next.targetReps === current.targetReps)) {
    return undefined;
  }
  return { number: next.number, grams: next.targetGrams, reps: next.targetReps };
}

export type Rest = {
  source: number;
  short?: boolean;
} & ({ endsAt: number } | { pausedMs: number });

export type Session = WorkoutTitle & {
  id: number;
  planId: number;
  startedAt: number;
  exercises: (Exercise & { originalLibraryId: number | null; originalName: string | null; note: string | null; skipped: 0 | 1 })[];
  circuits: Circuit[];
  sets: TrainingSet[];
  rest: Rest | null;
};

export function canSkipExercise(session: Session, position: number) {
  return session.exercises.some(item => item.position === position && !item.skipped)
    && !circuitFor(session.circuits, position)
    && session.sets.some(set => set.exercise === position && isSetPending(set));
}

export function nextSessionSet(session: Session, excludeId?: number) {
  const skipped = new Set(session.exercises.filter(item => item.skipped).map(item => item.position));
  return nextTrainingSet(session.sets.filter(set => set.id !== excludeId && !skipped.has(set.exercise)), session.rest);
}

export function sessionNavigation(session: Session) {
  const pending = nextSessionSet(session);
  return { pending, reviewSkipped: !pending && session.exercises.some(item => item.skipped) };
}

export function canEditSets(session: Session, position: number) {
  if (circuitFor(session.circuits, position)) return false;
  const sets = session.sets.filter(set => set.exercise === position);
  return sets.length > 0 && sets.every(set => !set.drops.length && !set.restPauseSeconds && !set.tempo);
}

export function canReplaceExercise(session: Session, position: number) {
  return canEditSets(session, position)
    && session.sets.every(set => set.exercise !== position || isSetPending(set));
}

export type ExtraInput = SetInput & { count: string; rest: string };

export function validateExtra(input: ExtraInput) {
  if (!/^\d{1,3}$/.test(input.count) || Number(input.count) < 1 || Number(input.count) > 100)
    return 'Informe de 1 a 100 séries.';
  if (!/^\d{1,9}$/.test(input.rest)) return 'Informe o descanso em segundos inteiros, a partir de zero.';
  if (input.reps.trim().length > 9) return 'Informe até 999.999.999 repetições.';
  return validateSet(input.kg, input.reps);
}

export function canRemoveExtra(session: Session, exercise: Exercise) {
  return exercise.id.startsWith('extra-') && canReplaceExercise(session, exercise.position);
}

export type HistoryEntry = WorkoutTitle & {
  id: number;
  planId: number;
  startedAt: number;
  endedAt: number;
  done: number;
  registered: number;
  total: number;
};

export type WorkoutPeriod = { start: number; end: number };

function loadInGrams(kg: string) {
  const [whole, fraction = ''] = kg.trim().split(/[,.]/);
  return Number(whole) * 1000 + Number(fraction.padEnd(3, '0'));
}

export function validateSet(kg: string, reps: string) {
  if (!/^[0-9]+$/.test(reps.trim()) || !Number.isSafeInteger(Number(reps)) || Number(reps) <= 0) {
    return 'Informe um número inteiro de repetições maior que zero.';
  }
  if (kg.trim() && (!/^\d+(?:[,.]\d{1,3})?$/.test(kg.trim()) ||
      !Number.isSafeInteger(loadInGrams(kg)))) {
    return 'Informe uma carga válida em kg, com até três casas decimais.';
  }
  return null;
}

export function parseSet({ kg, reps }: SetInput): SetValues {
  const error = validateSet(kg, reps);
  if (error) throw new Error(error);
  return {
    grams: kg.trim() ? loadInGrams(kg) : null,
    reps: Number(reps),
  };
}

export function formatKg(grams: number | null) {
  if (grams === null) return '';
  const remainder = grams % 1000;
  const whole = (grams - remainder) / 1000;
  const fraction = String(remainder).padStart(3, '0').replace(/0+$/, '');
  return fraction ? `${whole},${fraction}` : String(whole);
}

export function formatSet({ grams, reps }: SetValues) {
  return grams === null ? `${reps} rep.` : `${formatKg(grams)} kg × ${reps} rep.`;
}

export function remainingMs(rest: Rest, now: number) {
  return 'pausedMs' in rest ? rest.pausedMs : Math.max(0, rest.endsAt - now);
}

export function formatTime(seconds: number) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

export function indexExerciseCatalog(items: LibraryExercise[]) {
  return {
    names: items.map(item => ({ item, key: exerciseNameKey(item.name) })),
    byId: new Map(items.map(item => [item.id, item])),
    groups: new Set(items.map(item => item.muscleGroup)),
  };
}

export function findExercises(catalog: ReturnType<typeof indexExerciseCatalog>, key: string, exclude?: number | null) {
  const group = exclude == null ? undefined : catalog.byId.get(exclude)?.muscleGroup;
  const preferred: LibraryExercise[] = [];
  const other: LibraryExercise[] = [];
  for (const row of catalog.names) {
    if (row.item.id === exclude || !row.key.includes(key)) continue;
    (group && row.item.muscleGroup === group ? preferred : other).push(row.item);
  }
  return preferred.length ? [...preferred, ...other] : other;
}
