import { circuitFor, isTempo, isTempoDraft, validateSet, type Circuit, type PlanDraft, type SetInput } from './workout';
import type { Baseline } from './planChanges';

export class WorkoutRuleError extends Error {}

export class CadenceError extends Error {
  constructor(location: string) {
    super('Não foi possível carregar a cadência de ' + location + '. Os dados originais foram preservados.');
  }
}

export function decode(raw: unknown): { value: unknown } | undefined {
  if (typeof raw !== 'string') return;
  try {
    const value: unknown = JSON.parse(raw);
    return { value };
  } catch {
    return;
  }
}

function record(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function text(v: unknown): v is string {
  return typeof v === 'string';
}

function named(v: unknown): v is string {
  return text(v) && !!v.trim();
}

function integer(v: unknown, min = 1, max = Number.MAX_SAFE_INTEGER): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
}

function input(v: unknown): boolean {
  return record(v) && text(v.kg) && text(v.reps);
}

function occurrence(id: unknown, seen: Set<string>) {
  if (!named(id) || id.startsWith('extra-') || seen.has(id)) return false;
  seen.add(id);
  return true;
}

export type SavedPlanDraft = { draft: PlanDraft; objectiveId?: number };

export function isSavedDraft(value: unknown): value is SavedPlanDraft {
  if (!record(value) || (value.objectiveId !== undefined && !integer(value.objectiveId))) return false;
  const draft = value.draft;
  if (!record(draft) || !text(draft.name) || !text(draft.objective) || !Array.isArray(draft.blocks)) return false;
  const seen = new Set<string>();
  for (const [index, block] of draft.blocks.entries()) {
    if (!record(block)) return false;
    const circuit = block.kind === 'circuit';
    if (circuit) {
      if (!text(block.rounds) || !text(block.rest) || block.exercise !== undefined) return false;
    } else if (block.kind !== 'exercise' || block.exercises !== undefined) return false;
    const items = circuit ? block.exercises : [block.exercise];
    if (!Array.isArray(items)) return false;
    for (const e of items) {
      if (!record(e) || !named(e.name) || !integer(e.libraryId) ||
          (e.id !== undefined && !occurrence(e.id, seen)) ||
          (e.guidance !== undefined && !text(e.guidance))) return false;
      if (e.guidance && e.guidance.length > 500) {
        throw new WorkoutRuleError('A orientação no rascunho da ficha ultrapassa o limite de 500 caracteres.');
      }
      if (e.tempo != null && (circuit || !isTempoDraft(e.tempo) || e.restPause != null ||
          (Array.isArray(e.drops) && e.drops.length))) {
        throw new CadenceError(`“${draft.name}”, bloco ${index + 1} · ${e.name} no rascunho`);
      }
      if (circuit) {
        if (e.restPause != null || e.drops !== undefined || e.sets !== undefined || !input(e)) return false;
        continue;
      }
      // Text may still be empty or invalid. The editor also retains hidden sets when resizing.
      if (!text(e.count) || !text(e.rest) || !Array.isArray(e.sets) || !e.sets.length ||
          !e.sets.every(input) || !Array.isArray(e.drops) || !e.drops.every(input)) return false;
      if (/^\d{1,3}$/.test(e.count) && Number(e.count) <= 100 && Number(e.count) > e.sets.length) return false;
      const pause = e.restPause;
      if (pause != null && (e.drops.length || !record(pause) || !text(pause.seconds) || !text(pause.blocks))) return false;
    }
  }
  return true;
}

function circuitsValid(rows: unknown, length: number): rows is Circuit[] {
  if (!Array.isArray(rows)) return false;
  let end = 0;
  for (const c of rows) {
    if (!record(c) || !integer(c.position, end) || !integer(c.size, 2) ||
        !integer(c.rounds, 1, 100) || !integer(c.rest, 0, 999999999)) return false;
    end = c.position + c.size;
    if (end > length) return false;
  }
  return true;
}

function target(v: unknown) {
  return record(v) && (v.grams === null || integer(v.grams, 0)) && integer(v.reps);
}

export function isBaseline(value: unknown, sessionId: number): value is Baseline {
  if (!record(value) || !record(value.setIds) || !record(value.plan)) return false;
  const p = value.plan;
  if (!integer(p.id) || !named(p.name) || !text(p.division) || !text(p.objective) ||
      p.archivedAt !== null || (p.objectiveId !== null && !integer(p.objectiveId)) ||
      !Array.isArray(p.exercises) || !p.exercises.length || !circuitsValid(p.circuits, p.exercises.length) ||
      Object.keys(value.setIds).length !== p.exercises.length) return false;
  const seen = new Set<string>();
  for (const [i, e] of p.exercises.entries()) {
    if (!record(e) || !named(e.id) || !occurrence(e.id, seen) || !integer(e.libraryId) ||
        !named(e.name) || !text(e.detail) || e.position !== i || !integer(e.rest, 0, 999999999) ||
        (e.guidance !== null && (!text(e.guidance) || e.guidance.length > 500)) ||
        !Array.isArray(e.sets) || !integer(e.sets.length, 1, 100) || !Array.isArray(e.drops) ||
        !e.drops.every(target)) return false;
    for (const [index, s] of e.sets.entries()) {
      if (!record(s) || s.number !== index + 1 || !target(s) || !integer(s.reps, 1, 999999999)) return false;
    }
    const circuit = circuitFor(p.circuits, i);
    const pause = e.restPause;
    if (e.tempo !== null && (!isTempo(e.tempo) || e.drops.length || pause !== null || circuit)) {
      throw new CadenceError(`“${p.name}”, exercício ${i + 1} · ${e.name} na referência do treino #${sessionId}`);
    }
    if (pause !== null && (!record(pause) || !integer(pause.seconds, 1, 999999999) ||
        !integer(pause.blocks, 1, 100) || e.drops.length)) return false;
    if (circuit && (e.sets.length !== 1 || e.drops.length || pause)) return false;
    const ids = value.setIds[e.id];
    if (!Array.isArray(ids) || ids.length !== (circuit?.rounds ?? e.sets.length) ||
        !ids.every((id: unknown) => integer(id))) return false;
  }
  return true;
}

export type PrototypeSession = {
  startedAt: number;
  sets: (SetInput & { id: string; exercise: number; number: number; done: boolean })[];
  rest?: ({ source: string } & ({ endsAt: number } | { pausedMs: number })) | null;
};

export function isPrototype(value: unknown): value is PrototypeSession {
  if (!record(value) || !integer(value.startedAt, 1, 8640000000000000) ||
      !Array.isArray(value.sets) || !value.sets.length) return false;
  const completed = new Map<string, boolean>();
  const positions = new Set<string>();
  // The v1 template has three exercises with three sets each. Sparse saves are valid.
  for (const row of value.sets) {
    if (!record(row) || !named(row.id) || completed.has(row.id) || typeof row.done !== 'boolean' ||
        !integer(row.exercise, 0, 2) || !integer(row.number, 1, 3) ||
        !text(row.kg) || !text(row.reps) || validateSet(row.kg, row.reps)) return false;
    const key = row.exercise + '/' + row.number;
    if (positions.has(key)) return false;
    positions.add(key);
    completed.set(row.id, row.done);
  }
  const rest = value.rest;
  if (rest == null) return true;
  if (!record(rest) || !named(rest.source) || !completed.get(rest.source)) return false;
  return (rest.pausedMs === undefined && integer(rest.endsAt, value.startedAt, 8640000000000000)) ||
    (rest.endsAt === undefined && integer(rest.pausedMs));
}
