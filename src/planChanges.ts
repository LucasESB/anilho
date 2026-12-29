import { circuitFor, formatKg, formatSet, validatePlan, type Plan, type Session, type PlanDraft, type PlanBlockDraft, type SetInput } from './workout';
import { exerciseSettings } from './planEditor';

export type Baseline = { plan: Plan; setIds: Record<string, number[]> };
export type Selection = { keys: string[]; goals: Record<number, SetInput> };
type Change = { key: string; label: string; goals?: { id: number; input: SetInput }[] };

export function comparePlan(base: Baseline, session: Session) {
  const { plan, setIds } = base;
  const changes: Change[] = [];
  const blocks = new Map<string, PlanBlockDraft>();
  const original = new Map(plan.exercises.map(e => [e.id, e]));
  const current = new Map(session.exercises.map(e => [e.id, e]));
  if (!setIds || plan.id !== session.planId || original.size !== plan.exercises.length ||
      current.size !== session.exercises.length || plan.exercises.some(e => !current.has(e.id))) return null;

  // A surviving planned row must still belong to its original occurrence.
  // Only rows created by addSet have no targetReps on an original exercise.
  const captured = new Set<number>();
  for (const e of plan.exercises) {
    const ids = setIds[e.id];
    const item = current.get(e.id)!;
    const circuit = circuitFor(plan.circuits, e.position);
    if (item.position !== e.position || !item.libraryId || !Array.isArray(ids) ||
        !Array.isArray(e.sets) || !e.sets.length || !Array.isArray(e.drops) ||
        (circuit && e.sets.length !== 1) ||
        ids.length !== (circuit?.rounds ?? e.sets.length)) return null;
    for (const id of ids) {
      if (!Number.isSafeInteger(id) || id <= 0 || captured.has(id)) return null;
      captured.add(id);
    }
    const rows = session.sets.filter(s => s.exercise === item.position);
    if (!rows.length) return null;
    let lastIndex = -1;
    for (const row of rows) {
      const index = ids.indexOf(row.id);
      if (index < 0) {
        if (row.targetReps !== null) return null;
        continue;
      }
      const target = e.sets[circuit ? 0 : index];
      if (index <= lastIndex || row.targetReps !== target.reps ||
          (item.originalName === null && row.targetGrams !== target.grams)) return null;
      lastIndex = index;
    }
    if (circuit || e.drops.length || e.restPause || e.tempo) {
      if (item.libraryId !== e.libraryId || rows.length !== ids.length ||
          rows.some((s,i) => s.id !== ids[i])) return null;
    }
  }

  for (const e of plan.exercises) {
    const circuit = circuitFor(plan.circuits, e.position);
    if (circuit && circuit.position !== e.position) continue;
    const item = current.get(e.id)!;
    const label = (e.position + 1) + '. ' + e.name;
    if (circuit) {
      const stations = plan.exercises.slice(e.position, e.position + circuit.size);
      const start = session.exercises.indexOf(item);
      if (stations.some((s, i) => session.exercises[start + i]?.id !== s.id)) return null;
      blocks.set(e.id, { kind: 'circuit', rounds: String(circuit.rounds), rest: String(circuit.rest),
        exercises: stations.map(s => ({ id: s.id, libraryId: s.libraryId, name: s.name, guidance: s.guidance ?? '',
          kg: formatKg(s.sets[0].grams), reps: String(s.sets[0].reps) })) });
      continue;
    }
    blocks.set(e.id, { kind: 'exercise', exercise: { id: e.id, libraryId: e.libraryId, name: e.name,
      guidance: e.guidance ?? '', ...exerciseSettings(e) } });
    if (item.libraryId !== e.libraryId) changes.push({ key: 'replace:' + e.id,
      label: label + ' → ' + item.name + ' · sem carga nem orientação anteriores' });
    const ids = setIds[e.id];
    const rows = session.sets.filter(s => s.exercise === item.position);
    const remaining = rows.filter(s => s.targetReps !== null);
    const reps = remaining.at(-1)?.targetReps ?? 10;
    ids.forEach((id, i) => {
      if (!rows.some(s => s.id === id)) changes.push({ key: 'remove:' + id,
        label: label + ' · remover série ' + (i + 1) + ' (' + formatSet(e.sets[i]) + ')' });
    });
    for (const row of rows.filter(s => !ids.includes(s.id))) {
      changes.push({ key: 'add:' + row.id, label: 'Posição original ' + (e.position + 1) +
        ' · adicionar série ' + row.number + ' do treino ao final',
        goals: [{ id: row.id, input: { kg: '', reps: String(reps) } }] });
    }
  }
  const extras = session.exercises.filter(e => !original.has(e.id)).sort((a,b) => a.position - b.position);
  for (const e of extras) {
    if (!e.id.startsWith('extra-') || !e.libraryId) return null;
    const rows = session.sets.filter(s => s.exercise === e.position);
    const reps = rows.find(s => s.targetReps !== null)?.targetReps ?? 10;
    changes.push({ key: e.id, label: 'Incluir ' + e.name + ' (extra ' + (extras.indexOf(e) + 1) + ') · ' + rows.length + ' série(s) · descanso de ' + e.rest + ' s',
      goals: rows.map(s => ({ id: s.id, input: { kg: formatKg(s.targetGrams), reps: String(s.targetReps ?? reps) } })) });
  }
  const initial = [...blocks.keys(), ...extras.map(e => e.id)];
  const final = session.exercises.map(e => e.id).filter(id => initial.includes(id));
  if (final.some((id,i) => initial[i] !== id)) changes.push({ key: 'order', label: 'Usar a ordem do treino' });
  return { base, session, changes, blocks, initial, final, extras };
}

export type Comparison = NonNullable<ReturnType<typeof comparePlan>>;

export function previewPlan(diff: Comparison, selection: Selection) {
  const { changes, base, session, blocks, initial, final } = diff;
  const selected = new Set(changes.filter(c => selection.keys.includes(c.key)).map(c => c.key));
  const goals = new Map<number, SetInput>();
  for (const change of changes) {
    if (!selected.has(change.key)) continue;
    for (const goal of change.goals ?? []) goals.set(goal.id, selection.goals[goal.id] ?? goal.input);
  }
  const included = (id: string) => blocks.has(id) || selected.has(id);
  const before = initial.filter(included);
  const after = final.filter(included);
  const reordered = after.some((id,i) => before[i] !== id);
  const order = selected.has('order') ? after : before;
  const draft: PlanDraft = { name: base.plan.name, objective: base.plan.objective, blocks: [] };
  for (const id of order) {
    const block = blocks.get(id);
    if (block?.kind === 'circuit') {
      draft.blocks.push(block);
      continue;
    }
    const item = session.exercises.find(e => e.id === id)!;
    const old = block?.exercise;
    const replace = old && selected.has('replace:' + id) && old.libraryId !== item.libraryId;
    const sets = old ? old.sets.flatMap((s,i) => selected.has('remove:' + base.setIds[id][i])
      ? [] : [replace ? { ...s, kg: '' } : s]) : [];
    for (const row of session.sets) {
      const goal = goals.get(row.id);
      if (goal && row.exercise === item.position) sets.push(goal);
    }
    const exercise = old && !replace ? old : { libraryId: item.libraryId!, name: item.name,
      rest: String(item.rest), drops: [] };
    draft.blocks.push({ kind: 'exercise', exercise: { ...exercise, sets, count: String(sets.length) } });
  }
  const effective = changes.some(c => selected.has(c.key) && (c.key !== 'order' || reordered));
  return { draft, order, reordered, effective, error: validatePlan(draft) };
}
