import { WorkoutRuleError, CadenceError, decode, isBaseline, isPrototype, isSavedDraft, type PrototypeSession, type SavedPlanDraft } from './persisted';
export { WorkoutRuleError, CadenceError } from './persisted';
import { comparePlan, previewPlan, type Selection } from './planChanges';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { canSkipExercise, canRemoveExtra, validateExtra, type ExtraInput } from './workout';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { canEditSets, canReplaceExercise, loadTargets, circuitFor, DEFAULT_REST_SECONDS, exerciseNameKey, isSetComplete, isSetPending, MUSCLE_GROUPS, objectiveKey, parseSet, plannedSet, remainingMs, restAfterCircuitSet, validatePlan, type Circuit, type DropStep, type Exercise, type HistoryEntry, type LibraryExercise, type MuscleGroup, type Objective, type Plan, type PlanActivity, type PlanDraft, type Rest,
  TEMPO_PHASES, isTempo, type Session, type SetInput, type SetValues, type Tempo, type TrainingSet, type WorkoutPeriod } from './workout';

const schema = `
  CREATE TABLE plan (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, division TEXT NOT NULL, objective TEXT NOT NULL
  );
  CREATE TABLE plan_exercise (
    planId INTEGER NOT NULL REFERENCES plan(id), position INTEGER NOT NULL,
    id TEXT NOT NULL, name TEXT NOT NULL, detail TEXT NOT NULL,
    rest INTEGER NOT NULL CHECK(rest >= 0), PRIMARY KEY(planId, position)
  );
  CREATE TABLE plan_set (
    planId INTEGER NOT NULL, exercise INTEGER NOT NULL, number INTEGER NOT NULL CHECK(number > 0),
    grams INTEGER CHECK(grams >= 0), reps INTEGER NOT NULL CHECK(reps > 0),
    PRIMARY KEY(planId, exercise, number),
    FOREIGN KEY(planId, exercise) REFERENCES plan_exercise(planId, position)
  );
  CREATE TABLE session (
    id INTEGER PRIMARY KEY AUTOINCREMENT, planId INTEGER NOT NULL,
    name TEXT NOT NULL, division TEXT NOT NULL, objective TEXT NOT NULL,
    startedAt INTEGER NOT NULL, endedAt INTEGER CHECK(endedAt >= startedAt)
  );
  CREATE UNIQUE INDEX one_active_session ON session ((1)) WHERE endedAt IS NULL;
  CREATE INDEX history_by_date ON session (endedAt DESC, id DESC);
  CREATE TABLE session_exercise (
    sessionId INTEGER NOT NULL REFERENCES session(id) ON DELETE CASCADE, position INTEGER NOT NULL,
    id TEXT NOT NULL, name TEXT NOT NULL, detail TEXT NOT NULL, rest INTEGER NOT NULL CHECK(rest >= 0),
    PRIMARY KEY(sessionId, position)
  );
  CREATE INDEX session_exercise_by_id ON session_exercise(id, sessionId);
  CREATE TABLE session_set (
    id INTEGER PRIMARY KEY AUTOINCREMENT, sessionId INTEGER NOT NULL, exercise INTEGER NOT NULL,
    number INTEGER NOT NULL CHECK(number > 0), targetGrams INTEGER CHECK(targetGrams >= 0),
    targetReps INTEGER CHECK(targetReps > 0), grams INTEGER CHECK(grams >= 0),
    reps INTEGER NOT NULL CHECK(reps > 0), completedAt INTEGER,
    UNIQUE(sessionId, exercise, number), UNIQUE(sessionId, id),
    FOREIGN KEY(sessionId, exercise) REFERENCES session_exercise(sessionId, position) ON DELETE CASCADE
  );
  CREATE TABLE rest (
    sessionId INTEGER PRIMARY KEY, source INTEGER NOT NULL, endsAt INTEGER, pausedMs INTEGER,
    CHECK ((endsAt IS NOT NULL AND pausedMs IS NULL)
      OR (endsAt IS NULL AND pausedMs IS NOT NULL AND pausedMs > 0)),
    FOREIGN KEY(sessionId, source) REFERENCES session_set(sessionId, id) ON DELETE CASCADE
  );
`;

const legacyExercises = `VALUES
    (1, 0, 'supino-reto', 'Supino reto', 'Peitoral · Barra', 90),
    (1, 1, 'remada-curvada', 'Remada curvada', 'Costas · Barra', 90),
    (1, 2, 'desenvolvimento', 'Desenvolvimento', 'Ombros · Halteres', 60)`;
const legacySets = `VALUES
    (1, 0, 1, 60000, 10), (1, 0, 2, 60000, 10), (1, 0, 3, 60000, 10),
    (1, 1, 1, 45000, 10), (1, 1, 2, 45000, 10), (1, 1, 3, 45000, 10),
    (1, 2, 1, 16000, 12), (1, 2, 2, 16000, 12), (1, 2, 3, 16000, 12)`;

let legacyWarning: string | undefined;
let connection: Promise<SQLiteDatabase> | undefined;
let queue = Promise.resolve();

async function open() {
  const db = await openDatabaseAsync('anilho.db');
  try {
    await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    if (version?.user_version === 0) {
      const legacy = await AsyncStorage.getItem('anilho.session.v1');
      await db.withTransactionAsync(async () => {
        await db.execAsync(schema);
        if (legacy !== null) {
          const parsed = decode(legacy);
          if (parsed && isPrototype(parsed.value)) await importPrototype(db, parsed.value);
          else legacyWarning = parsed
            ? 'O treino anterior tem dados incompatíveis. O original foi preservado sem importação.'
            : 'Não foi possível ler o treino anterior. O original foi preservado sem importação.';
        }
        await db.execAsync('PRAGMA user_version = 1');
      });
    }
    if ((version?.user_version ?? 0) > 21) throw new Error('Versão do banco incompatível');
    if ((version?.user_version ?? 0) < 2) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          CREATE TABLE objective (id INTEGER PRIMARY KEY, name TEXT NOT NULL, nameKey TEXT NOT NULL UNIQUE);
          ALTER TABLE plan ADD COLUMN objectiveId INTEGER REFERENCES objective(id);
        `);
        const plans = await db.getAllAsync<{ id: number; objective: string }>('SELECT id, objective FROM plan ORDER BY id');
        for (const plan of plans) {
          const id = await findOrCreateObjective(db, plan.objective);
          await db.runAsync('UPDATE plan SET objectiveId = ? WHERE id = ?', id, plan.id);
        }
        await db.execAsync('PRAGMA user_version = 2');
      });
    }
    if ((version?.user_version ?? 0) < 3) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          ALTER TABLE plan ADD COLUMN objectivePosition INTEGER;
          UPDATE plan SET objectivePosition = id WHERE objectiveId IS NOT NULL;
          CREATE UNIQUE INDEX plan_objective_position ON plan (objectiveId, objectivePosition);
          PRAGMA user_version = 3;
        `);
      });
    }
    if ((version?.user_version ?? 0) < 4) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          CREATE TABLE plan_drop (
            planId INTEGER NOT NULL, exercise INTEGER NOT NULL, step INTEGER NOT NULL CHECK(step > 0),
            grams INTEGER CHECK(grams >= 0), reps INTEGER NOT NULL CHECK(reps > 0),
            PRIMARY KEY(planId, exercise, step),
            FOREIGN KEY(planId, exercise) REFERENCES plan_exercise(planId, position) ON DELETE CASCADE
          );
          CREATE TABLE session_drop (
            setId INTEGER NOT NULL REFERENCES session_set(id) ON DELETE CASCADE,
            step INTEGER NOT NULL CHECK(step > 0),
            targetGrams INTEGER CHECK(targetGrams >= 0), targetReps INTEGER NOT NULL CHECK(targetReps > 0),
            grams INTEGER CHECK(grams >= 0), reps INTEGER NOT NULL CHECK(reps > 0), completedAt INTEGER,
            PRIMARY KEY(setId, step)
          );
          PRAGMA user_version = 4;
        `);
      });
    }
    if ((version?.user_version ?? 0) < 5) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          ALTER TABLE plan_exercise ADD COLUMN restPauseSeconds INTEGER CHECK(restPauseSeconds > 0);
          ALTER TABLE plan_exercise ADD COLUMN restPauseBlocks INTEGER CHECK(restPauseBlocks BETWEEN 1 AND 100);
          ALTER TABLE session_set ADD COLUMN restPauseSeconds INTEGER CHECK(restPauseSeconds > 0);
          PRAGMA user_version = 5;
        `);
      });
    }
    if ((version?.user_version ?? 0) < 6) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          ALTER TABLE plan_exercise ADD COLUMN tempo TEXT;
          ALTER TABLE session_set ADD COLUMN tempo TEXT;
          PRAGMA user_version = 6;
        `);
      });
    }
    if ((version?.user_version ?? 0) < 7) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          CREATE TABLE plan_circuit (
            planId INTEGER NOT NULL REFERENCES plan(id) ON DELETE CASCADE,
            position INTEGER NOT NULL, size INTEGER NOT NULL CHECK(size >= 2),
            rounds INTEGER NOT NULL CHECK(rounds BETWEEN 1 AND 100),
            rest INTEGER NOT NULL CHECK(rest >= 0),
            PRIMARY KEY(planId, position)
          );
          CREATE TABLE session_circuit (
            sessionId INTEGER NOT NULL REFERENCES session(id) ON DELETE CASCADE,
            position INTEGER NOT NULL, size INTEGER NOT NULL CHECK(size >= 2),
            rounds INTEGER NOT NULL CHECK(rounds BETWEEN 1 AND 100),
            rest INTEGER NOT NULL CHECK(rest >= 0),
            PRIMARY KEY(sessionId, position)
          );
          PRAGMA user_version = 7;
        `);
      });
    }
    if ((version?.user_version ?? 0) < 8) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          CREATE TABLE exercise_library (
            id INTEGER PRIMARY KEY, name TEXT NOT NULL, nameKey TEXT NOT NULL UNIQUE,
            origin TEXT NOT NULL CHECK(origin IN ('catalog', 'local'))
          );
          ALTER TABLE plan_exercise ADD COLUMN libraryId INTEGER REFERENCES exercise_library(id);
          ALTER TABLE session_exercise ADD COLUMN libraryId INTEGER REFERENCES exercise_library(id);
          CREATE INDEX session_exercise_by_library ON session_exercise(libraryId, sessionId);
        `);
        const exercises = await db.getAllAsync<{ planId: number; position: number; name: string }>(
          'SELECT planId, position, name FROM plan_exercise ORDER BY planId, position');
        for (const exercise of exercises) {
          const item = await findOrCreateExercise(db, exercise.name);
          await db.runAsync('UPDATE plan_exercise SET libraryId = ? WHERE planId = ? AND position = ?',
            item.id, exercise.planId, exercise.position);
        }
        await db.execAsync('PRAGMA user_version = 8');
      });
    }
    if ((version?.user_version ?? 0) < 9) {
      await db.withTransactionAsync(async () => {
        const names = await db.getAllAsync<{ name: string }>(`
          SELECT DISTINCT name FROM session_exercise WHERE libraryId IS NULL ORDER BY name
        `);
        for (const { name } of names) {
          const item = await findOrCreateExercise(db, name);
          await db.runAsync('UPDATE session_exercise SET libraryId = ? WHERE libraryId IS NULL AND name = ?',
            item.id, name);
        }
        await db.execAsync('PRAGMA user_version = 9');
      });
    }
    if ((version?.user_version ?? 0) < 10) {
      await db.withTransactionAsync(async () => {
        const groups = Object.keys(MUSCLE_GROUPS).map((group) => `'${group}'`).join(', ');
        await db.execAsync(`
          ALTER TABLE exercise_library ADD COLUMN muscleGroup TEXT CHECK(muscleGroup IN (${groups}));
          DELETE FROM exercise_library WHERE origin = 'catalog'
            AND NOT EXISTS (SELECT 1 FROM plan_exercise WHERE libraryId = exercise_library.id)
            AND NOT EXISTS (SELECT 1 FROM session_exercise WHERE libraryId = exercise_library.id);
          PRAGMA user_version = 10;
        `);
      });
    }
    if ((version?.user_version ?? 0) < 11) {
      await db.withTransactionAsync(() => db.execAsync(`
        CREATE TABLE plan_draft (scope TEXT PRIMARY KEY NOT NULL, content TEXT NOT NULL);
        PRAGMA user_version = 11;
      `));
    }
    if ((version?.user_version ?? 0) < 12) {
      await db.withTransactionAsync(() => db.execAsync(`
        ALTER TABLE session_set ADD COLUMN stoppedAt INTEGER;
        PRAGMA user_version = 12;
      `));
    }
    if ((version?.user_version ?? 0) < 13) {
      await db.withTransactionAsync(async () => {
        // Only remove the original template. Sessions keep their own snapshots.
        const original = await db.getFirstAsync(`
          SELECT 1 FROM plan p JOIN objective o ON o.id = p.objectiveId
          WHERE p.id = 1 AND p.name = 'Treino A' AND p.division = 'Membros superiores'
            AND p.objective = 'Hipertrofia' AND o.id = 1 AND o.name = 'Hipertrofia'
            -- Decide before deleting any rows. Unknown drafts may still refer to the template.
            AND NOT EXISTS (
              SELECT 1 FROM plan_draft
              WHERE CASE
                WHEN scope IN ('plan:1', 'new:1') THEN 1
                WHEN json_valid(content) = 1 THEN CASE
                  WHEN json_type(content, '$.draft.name') = 'text'
                    AND json_type(content, '$.draft.objective') = 'text'
                    AND json_type(content, '$.draft.blocks') = 'array'
                    AND json_type(content, '$.objectiveId') = 'integer'
                    AND json_extract(content, '$.objectiveId') > 1 THEN 0
                  ELSE 1 END
                ELSE 1 END
            )
            AND NOT EXISTS (SELECT 1 FROM plan_circuit WHERE planId = 1)
            AND NOT EXISTS (SELECT 1 FROM plan_drop WHERE planId = 1)
            AND (SELECT COUNT(*) FROM plan_exercise WHERE planId = 1) = 3
            AND NOT EXISTS (${legacyExercises} EXCEPT
              SELECT planId, position, id, name, detail, rest FROM plan_exercise
              WHERE planId = 1 AND restPauseSeconds IS NULL AND tempo IS NULL)
            AND (SELECT COUNT(*) FROM plan_set WHERE planId = 1) = 9
            AND NOT EXISTS (${legacySets} EXCEPT SELECT * FROM plan_set WHERE planId = 1)
        `);
        if (original && await draftsCompatible(db)) await db.execAsync(`
          DELETE FROM plan_set WHERE planId = 1;
          DELETE FROM plan_exercise WHERE planId = 1;
          DELETE FROM plan WHERE id = 1;
          DELETE FROM objective WHERE id = 1
            AND NOT EXISTS (SELECT 1 FROM plan WHERE objectiveId = 1);
        `);
        await db.execAsync('PRAGMA user_version = 13');
      });
    }
    if ((version?.user_version ?? 0) < 14) {
      await db.withTransactionAsync(() => db.execAsync(`
        ALTER TABLE objective ADD COLUMN autoSequence INTEGER NOT NULL DEFAULT 0 CHECK(autoSequence IN (0, 1));
        -- Preserve the rotation already used by existing objectives.
        UPDATE objective SET autoSequence = 1;
        -- Legacy sessions only captured the objective name, so its identity stays unknown.
        ALTER TABLE session ADD COLUMN objectiveId INTEGER;
        CREATE INDEX session_sequence ON session(objectiveId, endedAt DESC, id DESC);
        PRAGMA user_version = 14;
      `));
    }
    if ((version?.user_version ?? 0) < 15) {
      await db.withTransactionAsync(() => db.execAsync(`
        ALTER TABLE plan ADD COLUMN archivedAt INTEGER;
        PRAGMA user_version = 15;
      `));
    }
    if ((version?.user_version ?? 0) < 16) {
      await db.withTransactionAsync(() => db.execAsync(`
        ALTER TABLE session_exercise ADD COLUMN originalLibraryId INTEGER REFERENCES exercise_library(id);
        ALTER TABLE session_exercise ADD COLUMN originalName TEXT;
        PRAGMA user_version = 16;
      `));
    }
    if ((version?.user_version ?? 0) < 17) {
      await db.withTransactionAsync(() => db.execAsync(`
        ALTER TABLE session_exercise ADD COLUMN skipped INTEGER NOT NULL DEFAULT 0 CHECK(skipped IN (0, 1));
        PRAGMA user_version = 17;
      `));
    }
    if ((version?.user_version ?? 0) < 18) {
      await db.withTransactionAsync(() => db.execAsync(`
        ALTER TABLE session_exercise ADD COLUMN displayOrder INTEGER;
        PRAGMA user_version = 18;
      `));
    }
    if ((version?.user_version ?? 0) < 19) {
      await db.withTransactionAsync(() => db.execAsync(`
        ALTER TABLE session_exercise ADD COLUMN note TEXT;
        PRAGMA user_version = 19;
      `));
    }
    if ((version?.user_version ?? 0) < 20) {
      await db.withTransactionAsync(() => db.execAsync(`
        ALTER TABLE plan_exercise ADD COLUMN guidance TEXT;
        ALTER TABLE session_exercise ADD COLUMN guidance TEXT;
        PRAGMA user_version = 20;
      `));
    }
    if ((version?.user_version ?? 0) < 21) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          CREATE TABLE plan_baseline (
            sessionId INTEGER PRIMARY KEY REFERENCES session(id) ON DELETE CASCADE,
            planId INTEGER NOT NULL, snapshot TEXT NOT NULL, stale INTEGER NOT NULL DEFAULT 0
          );
          CREATE INDEX baseline_plan ON plan_baseline(planId) WHERE stale = 0;
        `);
        // A change followed by a revert must still invalidate an earlier review.
        for (const table of ['plan', 'plan_exercise', 'plan_set', 'plan_drop', 'plan_circuit']) {
          const key = table === 'plan' ? 'id' : 'planId';
          for (const event of ['UPDATE', 'DELETE', 'INSERT']) {
            const refs = event === 'UPDATE' ? ['OLD', 'NEW'] : [event === 'INSERT' ? 'NEW' : 'OLD'];
            await db.execAsync(`CREATE TRIGGER invalidate_${table}_${event} AFTER ${event} ON ${table}
              BEGIN UPDATE plan_baseline SET stale = 1 WHERE stale = 0 AND planId IN
                (${refs.map(ref => ref + '.' + key).join(',')}); END;`);
          }
        }
        await db.execAsync('PRAGMA user_version = 21');
      });
    }
    return db;
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
}

// The receipt lives only on this connection. It commits or rolls back with
// the command. Never inspect it while an uncommitted transaction is visible.
let receipt = 0;
let checkPending: (() => Promise<void>) | undefined;

export class UnconfirmedWrite<T> extends Error {
  constructor(readonly verify: () => Promise<T>) { super(); }
}

function checkRead(signal?: AbortSignal) {
  if (signal?.aborted) throw new Error('Leitura cancelada');
}

// All reads and writes share this queue, including reads during a transaction.
function access<T>(task: (db: SQLiteDatabase) => Promise<T>, write = false, signal?: AbortSignal): Promise<T> {
  const operation = queue.then(async () => {
    if (!write) checkRead(signal);
    const db = await (connection ??= open().catch((error) => {
      connection = undefined;
      throw error;
    }));
    await checkPending?.();
    if (!write) {
      checkRead(signal);
      return task(db);
    }
    let result!: T;
    if (!receipt) await db.execAsync('CREATE TEMP TABLE IF NOT EXISTS write_receipt (id INTEGER PRIMARY KEY, token INTEGER); DELETE FROM temp.write_receipt');
    const token = ++receipt;
    let completed = false;
    try {
      await db.withTransactionAsync(async () => {
        result = await task(db);
        await db.runAsync('INSERT OR REPLACE INTO temp.write_receipt VALUES (1, ?)', token);
        completed = true;
      });
    } catch (error) {
      let committed = false;
      checkPending = async () => {
        try {
          if (await db.isInTransactionAsync()) await db.execAsync('ROLLBACK');
          if (completed) {
            const row = await db.getFirstAsync<{ token: number }>('SELECT token FROM temp.write_receipt WHERE id=1');
            committed = row?.token === token;
          }
          checkPending = undefined;
        } catch {
          throw new Error('Verificação indisponível');
        }
      };
      const resolve = () => {
        if (!committed) throw error;
        return result;
      };
      try {
        await checkPending();
      } catch {
        const verify = (): Promise<T> => access(async () => resolve()).catch(reason => {
          if (checkPending) throw new UnconfirmedWrite<T>(verify);
          throw reason;
        });
        throw new UnconfirmedWrite<T>(verify);
      }
      return resolve();
    }
    return result;
  });
  queue = operation.then(() => {}, () => {});
  return operation;
}

async function findOrCreateExercise(db: SQLiteDatabase, input: string) {
  const name = input.trim();
  const key = exerciseNameKey(name);
  if (!key) throw new Error('Informe o nome do exercício.');
  await db.runAsync(`INSERT INTO exercise_library (name, nameKey, origin) VALUES (?, ?, 'local')
    ON CONFLICT(nameKey) DO NOTHING`, name, key);
  return (await db.getFirstAsync<{ id: number }>('SELECT id FROM exercise_library WHERE nameKey = ?', key))!;
}

export function listLibraryExercises() {
  return access((db) => db.getAllAsync<LibraryExercise>('SELECT id, name, muscleGroup FROM exercise_library ORDER BY nameKey'));
}

export function listRecentLibraryExerciseIds() {
  return access(async (db) => {
    const rows = await db.getAllAsync<{ id: number }>(`
      SELECT e.libraryId AS id
      FROM session_exercise e
      JOIN session s ON s.id = e.sessionId
      WHERE e.libraryId IS NOT NULL
      GROUP BY e.libraryId
      ORDER BY MAX(s.startedAt) DESC, MIN(e.position), e.libraryId
      LIMIT 6`);
    return rows.map(({ id }) => id);
  });
}

export function createLibraryExercise(input: string, muscleGroup: MuscleGroup) {
  return access(async (db): Promise<LibraryExercise> => {
    const name = input.trim();
    const key = exerciseNameKey(name);
    if (!key) throw new Error('Informe o nome do exercício.');
    const { lastInsertRowId } = await db.runAsync(
      "INSERT INTO exercise_library (name, nameKey, origin, muscleGroup) VALUES (?, ?, 'local', ?)", name, key, muscleGroup,
    );
    return { id: lastInsertRowId, name, muscleGroup };
  }, true);
}

export function classifyLibraryExercise(id: number, muscleGroup: MuscleGroup) {
  return access(async (db) => {
    await db.runAsync('UPDATE exercise_library SET muscleGroup = ? WHERE id = ?', muscleGroup, id);
    const item = await db.getFirstAsync<LibraryExercise>('SELECT id, name, muscleGroup FROM exercise_library WHERE id = ?', id);
    if (!item) throw new WorkoutRuleError('Exercício indisponível na biblioteca.');
    return item;
  }, true);
}

async function capture(db: SQLiteDatabase, planId: number, startedAt: number, legacy = false) {
  const plan = legacy ? undefined : (await readPlans(db, planId))[0];
  const title = legacy ? 'p.objective' : "COALESCE(o.name, '')";
  const objective = legacy ? '' : 'LEFT JOIN objective o ON o.id = p.objectiveId';
  const created = await db.runAsync(`INSERT INTO session (planId, name, division, objective, startedAt)
    SELECT p.id, p.name, p.division, ${title}, ? FROM plan p ${objective} WHERE p.id = ?${legacy ? '' : ' AND p.archivedAt IS NULL'}`, startedAt, planId);
  if (!created.changes) throw new WorkoutRuleError('Ficha indisponível');
  const id = created.lastInsertRowId;
  if (!legacy) await db.runAsync(
    'UPDATE session SET objectiveId = (SELECT objectiveId FROM plan WHERE id = ?) WHERE id = ?', planId, id);
  const snapshotColumns = legacy ? '' : ', libraryId, guidance';
  await db.runAsync(`INSERT INTO session_exercise (sessionId, position, id, name, detail, rest${snapshotColumns})
    SELECT ?, position, id, name, detail, rest${snapshotColumns} FROM plan_exercise WHERE planId = ?`, id, planId);
  const sets = await db.runAsync(`INSERT INTO session_set
    (sessionId, exercise, number, targetGrams, targetReps, grams, reps)
    SELECT ?, exercise, number, grams, reps, grams, reps FROM plan_set WHERE planId = ?`, id, planId);
  if (!sets.changes) throw new WorkoutRuleError('Ficha sem séries');
  if (!legacy) {
    await db.runAsync(`INSERT INTO session_circuit (sessionId, position, size, rounds, rest)
      SELECT ?, position, size, rounds, rest FROM plan_circuit WHERE planId = ?`, id, planId);
    await db.runAsync(`WITH RECURSIVE circuit_sets(exercise, number, rounds, grams, reps) AS (
      SELECT s.exercise, 2, c.rounds, s.grams, s.reps
      FROM plan_circuit c JOIN plan_set s ON s.planId = c.planId
        AND s.exercise >= c.position AND s.exercise < c.position + c.size
      WHERE c.planId = ? AND c.rounds > 1
      UNION ALL SELECT exercise, number + 1, rounds, grams, reps FROM circuit_sets WHERE number < rounds
    ) INSERT INTO session_set (sessionId, exercise, number, targetGrams, targetReps, grams, reps)
      SELECT ?, exercise, number, grams, reps, grams, reps FROM circuit_sets`, planId, id);
    await db.runAsync(`INSERT INTO session_drop (setId, step, targetGrams, targetReps, grams, reps)
      SELECT s.id, d.step, d.grams, d.reps, d.grams, d.reps
      FROM session_set s JOIN plan_drop d ON d.planId = ? AND d.exercise = s.exercise
      WHERE s.sessionId = ? AND s.number = (
        SELECT MAX(number) FROM session_set WHERE sessionId = s.sessionId AND exercise = s.exercise
      )`, planId, id);
    await db.runAsync(`UPDATE session_set AS s SET (restPauseSeconds, tempo) = (
      SELECT restPauseSeconds, tempo FROM plan_exercise WHERE planId = ? AND position = s.exercise
    ) WHERE s.sessionId = ? AND s.number = (
      SELECT MAX(number) FROM session_set WHERE sessionId = s.sessionId AND exercise = s.exercise
    )`, planId, id);
    // Rest-pause uses the same ordered stages and completion tracking as drop sets.
    await db.runAsync(`WITH RECURSIVE blocks(setId, step, total, reps) AS (
      SELECT s.id, 1, e.restPauseBlocks, s.reps
      FROM session_set s JOIN plan_exercise e ON e.planId = ? AND e.position = s.exercise
      WHERE s.sessionId = ? AND s.restPauseSeconds IS NOT NULL
      UNION ALL SELECT setId, step + 1, total, reps FROM blocks WHERE step < total
    ) INSERT INTO session_drop (setId, step, targetReps, reps)
      SELECT setId, step, reps, reps FROM blocks`, planId, id);
    if (!plan) throw new WorkoutRuleError('Ficha indisponível');
    const rows = await db.getAllAsync<{ id: number; exercise: number }>(
      'SELECT id, exercise FROM session_set WHERE sessionId = ? ORDER BY number', id);
    const setsByExercise = groupBy(rows, row => row.exercise);
    const setIds = Object.fromEntries(plan.exercises.map(e =>
      [e.id, (setsByExercise.get(e.position) ?? []).map(row => row.id)]));
    await db.runAsync('INSERT INTO plan_baseline(sessionId, planId, snapshot) VALUES (?, ?, ?)',
      id, planId, JSON.stringify({ plan, setIds }));
  }
  return id;
}

async function importPrototype(db: SQLiteDatabase, old: PrototypeSession) {
  // Reconstruct the template only to capture a session from the prototype.
  await db.execAsync(`
    INSERT INTO plan VALUES (1, 'Treino A', 'Membros superiores', 'Hipertrofia');
    INSERT INTO plan_exercise ${legacyExercises};
    INSERT INTO plan_set ${legacySets};
  `);
  const id = await capture(db, 1, old.startedAt, true);
  const sets = await readSets(db, id, true);
  for (const set of sets) {
    const match = old.sets.find((row) => row.exercise === set.exercise && row.number === set.number);
    if (!match) continue;
    const values = parseSet(match);
    const done = match.done;
    // The prototype did not record a completion timestamp.
    await db.runAsync('UPDATE session_set SET grams = ?, reps = ?, completedAt = ? WHERE id = ?',
      values.grams, values.reps, done ? old.startedAt : null, set.id);
    if (done && old.rest && old.rest.source === match.id) {
      const rest = old.rest;
      await writeRest(db, id, 'endsAt' in rest
        ? { source: set.id, endsAt: rest.endsAt }
        : { source: set.id, pausedMs: rest.pausedMs });
    }
  }
}

function readTempo(raw: unknown, compatible: boolean, location: string): Tempo | null {
  if (raw === null) return null;
  const value = decode(raw)?.value;
  if (!compatible || !isTempo(value)) throw new CadenceError(location);
  return value;
}

async function readSets(db: SQLiteDatabase, id: number, legacy = false) {
  const rows = await db.getAllAsync<Omit<TrainingSet, 'drops' | 'tempo'> & { tempo: string | null }>(`
    SELECT id, exercise, number, targetGrams, targetReps, grams, reps, completedAt,
    ${legacy ? 'NULL AS restPauseSeconds, NULL AS tempo, NULL AS stoppedAt' : 'restPauseSeconds, tempo, stoppedAt'}
    FROM session_set WHERE sessionId = ? ORDER BY exercise, number`, id);
  return rows;
}

async function readSession(db: SQLiteDatabase, id?: number): Promise<Session | null> {
  type Header = Omit<Session, 'sets' | 'exercises' | 'circuits' | 'rest'>;
  const row = await db.getFirstAsync<Header & { source: number | null; endsAt: number | null; pausedMs: number | null }>(`
    SELECT s.id, s.planId, s.name, s.division, s.objective, s.startedAt, r.source, r.endsAt, r.pausedMs
    FROM session s LEFT JOIN rest r ON r.sessionId = s.id
    WHERE ${id === undefined ? 's.endedAt IS NULL' : 's.id = ?'}`, ...(id === undefined ? [] : [id]));
  if (!row) return null;
  const { source, endsAt, pausedMs, ...header } = row;
  const circuits = await db.getAllAsync<Circuit>(`SELECT position, size, rounds, rest
    FROM session_circuit WHERE sessionId = ? ORDER BY position`, header.id);
  const baseSets = await readSets(db, header.id);
  const drops = await db.getAllAsync<DropStep & { setId: number }>(`SELECT d.setId, d.step, d.grams, d.reps, d.completedAt
    FROM session_drop d JOIN session_set s ON s.id = d.setId WHERE s.sessionId = ? ORDER BY d.step`, header.id);
  // New extras have NULL order and follow all explicitly ordered occurrences.
  const exercises = await db.getAllAsync<Session['exercises'][number]>(`
    SELECT id, libraryId, originalLibraryId, originalName, note, CASE WHEN originalName IS NULL OR originalLibraryId IS libraryId THEN guidance END AS guidance, skipped, position, name, detail, rest
    FROM session_exercise WHERE sessionId = ? ORDER BY displayOrder IS NULL, displayOrder, position`, header.id);
  const dropsBySet = groupBy(drops, step => step.setId);
  const tempoSets = baseSets.some(set => set.tempo !== null) ? groupBy(baseSets, set => set.exercise) : undefined;
  const exercisesByPosition = tempoSets && new Map(exercises.map(exercise => [exercise.position, exercise]));
  const sets = baseSets.map((set, index) => {
    const steps = dropsBySet.get(set.id) ?? [];
    if (set.tempo === null) return { ...set, drops: steps, tempo: null };
    const exercise = exercisesByPosition!.get(set.exercise)!;
    const compatible = baseSets[index + 1]?.exercise !== set.exercise
      && !tempoSets!.get(set.exercise)!.some(row =>
        row.targetReps === null || row.restPauseSeconds !== null || row.stoppedAt !== null || dropsBySet.has(row.id))
      && !circuitFor(circuits, set.exercise) && !exercise.id.startsWith('extra-') && exercise.originalName === null;
    const location = `“${header.name}” (treino #${header.id}), ${exercise.name}, série ${set.number} (#${set.id})`;
    return { ...set, drops: steps, tempo: readTempo(set.tempo, compatible, location) };
  });
  const rank = new Map(exercises.map((item, index) => [item.position, index]));
  for (const circuit of circuits) {
    for (let i = 1; i < circuit.size; i++) rank.set(circuit.position + i, rank.get(circuit.position)!);
  }
  sets.sort((a, b) => rank.get(a.exercise)! - rank.get(b.exercise)!
    || a.number - b.number || a.exercise - b.exercise);
  const restSet = source === null ? undefined : sets.find(set => set.id === source);
  const short = !!restSet?.restPauseSeconds && isSetPending(restSet);
  const rest = source === null ? null : endsAt !== null
    ? { source, endsAt, short } : { source, pausedMs: pausedMs!, short };
  return { ...header, sets, exercises, circuits, rest };
}

async function writeRest(db: SQLiteDatabase, id: number, rest: Rest | null) {
  if (!rest) {
    await db.runAsync('DELETE FROM rest WHERE sessionId = ?', id);
    return;
  }
  await db.runAsync(`INSERT INTO rest VALUES (?, ?, ?, ?)
    ON CONFLICT(sessionId) DO UPDATE SET source = excluded.source, endsAt = excluded.endsAt, pausedMs = excluded.pausedMs`,
  id, rest.source, 'endsAt' in rest ? rest.endsAt : null, 'pausedMs' in rest ? rest.pausedMs : null);
}

function groupBy<T, K>(items: readonly T[], key: (item: T) => K) {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const value = key(item);
    const group = groups.get(value);
    if (group) group.push(item);
    else groups.set(value, [item]);
  }
  return groups;
}

async function readPlans(db: SQLiteDatabase, id?: number, blocked?: string[], scope?: 'active' | 'archived'): Promise<Plan[]> {
  const args = id === undefined ? [] : [id];
  const archiveFilter = scope === 'active' ? 'archivedAt IS NULL' : 'archivedAt IS NOT NULL';
  const filter = id !== undefined ? 'WHERE planId = ?'
    : scope ? `WHERE planId IN (SELECT id FROM plan WHERE ${archiveFilter})` : '';
  const headers = await db.getAllAsync<Omit<Plan, 'exercises' | 'circuits'>>(`SELECT p.id, p.name, p.division, p.archivedAt,
    o.id AS objectiveId, COALESCE(o.name, '') AS objective FROM plan p
    LEFT JOIN objective o ON o.id = p.objectiveId ${id !== undefined ? 'WHERE p.id = ?' : scope ? `WHERE p.${archiveFilter}` : ''}
    ORDER BY p.objectivePosition, p.id`, ...args);
  const exercises = await db.getAllAsync<Exercise & {
    planId: number; libraryId: number; restPauseSeconds: number | null; restPauseBlocks: number | null; tempo: string | null;
  }>(`SELECT planId, id, libraryId, position, name, detail, rest, restPauseSeconds, restPauseBlocks, tempo, guidance
    FROM plan_exercise ${filter} ORDER BY planId, position`, ...args);
  const sets = await db.getAllAsync<SetValues & { planId: number; exercise: number; number: number }>(
    `SELECT planId, exercise, number, grams, reps FROM plan_set ${filter} ORDER BY planId, exercise, number`, ...args);
  const drops = await db.getAllAsync<SetValues & { planId: number; exercise: number }>(
    `SELECT planId, exercise, grams, reps FROM plan_drop ${filter} ORDER BY planId, exercise, step`, ...args);
  const circuits = await db.getAllAsync<Circuit & { planId: number }>(
    `SELECT planId, position, size, rounds, rest FROM plan_circuit ${filter} ORDER BY planId, position`, ...args);
  const planCircuits = groupBy(circuits, row => row.planId);
  const planExercises = groupBy(exercises, row => row.planId);
  const exerciseSets = groupBy(sets, row => row.planId + ':' + row.exercise);
  const exerciseDrops = groupBy(drops, row => row.planId + ':' + row.exercise);
  const plans: Plan[] = [];
  for (const header of headers) {
    const blocks = (planCircuits.get(header.id) ?? []).map(({ planId, ...c }) => c);
    try {
      const items = (planExercises.get(header.id) ?? []).map(({ restPauseSeconds, restPauseBlocks, tempo, ...exercise }) => {
        const key = header.id + ':' + exercise.position;
        const targets = exerciseSets.get(key) ?? [];
        const steps = exerciseDrops.get(key) ?? [];
        const compatible = targets.length > 0 && !steps.length && restPauseSeconds === null
          && restPauseBlocks === null && !circuitFor(blocks, exercise.position);
        const kind = header.archivedAt === null ? 'ficha' : 'ficha arquivada';
        const location = `“${header.name}” (${kind} #${header.id}), exercício ${exercise.position + 1} · ${exercise.name}`;
        return {
          ...exercise, sets: targets, drops: steps,
          restPause: restPauseSeconds !== null && restPauseBlocks !== null
            ? { seconds: restPauseSeconds, blocks: restPauseBlocks } : null,
          tempo: readTempo(tempo, compatible, location),
        };
      });
      plans.push({ ...header, circuits: blocks, exercises: items });
    } catch (error) {
      if (!blocked || !(error instanceof CadenceError)) throw error;
      blocked.push(error.message);
    }
  }
  return plans;
}

const hasEffort = 'EXISTS (SELECT 1 FROM session_set effort WHERE effort.sessionId = s.id AND effort.completedAt IS NOT NULL)';

function readObjectives(db: SQLiteDatabase) {
  return db.getAllAsync<Objective>(`
    SELECT o.id, o.name, o.autoSequence, (
      SELECT s.planId FROM session s JOIN plan p ON p.id = s.planId AND p.archivedAt IS NULL
      WHERE p.objectiveId = o.id AND s.objectiveId = o.id AND s.endedAt IS NOT NULL AND ${hasEffort}
      ORDER BY s.endedAt DESC, s.id DESC LIMIT 1
    ) AS lastPlanId FROM objective o ORDER BY o.id`);
}

export function setAutoSequence(id: number, enabled: boolean) {
  return access(async db => {
    await db.runAsync('UPDATE objective SET autoSequence = ? WHERE id = ?', Number(enabled), id);
    return readObjectives(db);
  }, true);
}

async function findOrCreateObjective(db: SQLiteDatabase, input: string) {
  const name = input.trim();
  if (!name) return null;
  const key = objectiveKey(name);
  await db.runAsync('INSERT INTO objective (name, nameKey) VALUES (?, ?) ON CONFLICT(nameKey) DO NOTHING', name, key);
  const objective = await db.getFirstAsync<{ id: number }>('SELECT id FROM objective WHERE nameKey = ?', key);
  return objective!.id;
}

async function readLibrary(db: SQLiteDatabase, scope?: 'active') {
  const blockedPlans: string[] = [];
  return { plans: await readPlans(db, undefined, blockedPlans, scope), blockedPlans, objectives: await readObjectives(db), last: await lastWorkoutRef(db) };
}

function lastWorkoutRef(db: SQLiteDatabase) {
  return db.getFirstAsync<{ planId: number; objectiveId: number | null }>(
    `SELECT s.planId, s.objectiveId FROM session s JOIN plan p ON p.id = s.planId WHERE p.archivedAt IS NULL AND s.endedAt IS NOT NULL AND ${hasEffort} ORDER BY s.endedAt DESC, s.id DESC LIMIT 1`
  );
}

function readPlanActivity(db: SQLiteDatabase) {
  return db.getAllAsync<PlanActivity>(`
      WITH workouts AS (
        SELECT s.id, s.planId, s.endedAt,
          CASE WHEN MIN(CASE WHEN ${fullyCompletedSet} THEN 1 ELSE 0 END) = 1
            AND s.endedAt > s.startedAt THEN s.endedAt - s.startedAt END AS elapsed
        FROM session s JOIN session_set ss ON ss.sessionId = s.id JOIN plan p ON p.id = s.planId
        WHERE s.endedAt IS NOT NULL GROUP BY s.id HAVING COUNT(ss.completedAt) > 0
      )
      SELECT planId, MAX(endedAt) AS lastAt, COALESCE(SUM(elapsed), 0) AS duration, COUNT(elapsed) AS completed
      FROM workouts GROUP BY planId ORDER BY lastAt DESC, MAX(id) DESC
    `);
}

export function loadPlanActivity() {
  return access(readPlanActivity);
}

export function loadArchivedPlans() {
  return access(async db => {
    const blockedPlans: string[] = [];
    return { plans: await readPlans(db, undefined, blockedPlans, 'archived'), blockedPlans };
  });
}

async function readWorkout(db: SQLiteDatabase, startup: boolean) {
  let session: Session | null = null;
  let blockedSession: string | undefined;
  let blockedPlanId: number | undefined;
  try {
    session = await readSession(db);
  } catch (error) {
    if (!(error instanceof CadenceError)) throw error;
    blockedSession = error.message;
    blockedPlanId = (await db.getFirstAsync<{ planId: number }>('SELECT planId FROM session WHERE endedAt IS NULL'))?.planId;
  }
  const library = await readLibrary(db, startup ? 'active' : undefined);
  const activity = startup
    ? await db.getAllAsync<PlanActivity>(`
        SELECT s.planId, MAX(s.endedAt) AS lastAt, 0 AS duration, 0 AS completed
        FROM session s JOIN plan p ON p.id = s.planId AND p.archivedAt IS NULL
        WHERE s.endedAt IS NOT NULL AND ${hasEffort}
        GROUP BY s.planId ORDER BY lastAt DESC, MAX(s.id) DESC`)
    : await readPlanActivity(db);
  return { ...library, session, blockedSession, blockedPlanId, activity, legacyWarning };
}

export function loadWorkout() {
  return access(db => readWorkout(db, false));
}

export function loadWorkoutStart() {
  return access(async db => {
    const workout = await readWorkout(db, true);
    if (workout.plans.length || workout.blockedPlans.length || workout.objectives.length ||
      workout.session || workout.blockedSession) {
      return { ...workout, hasSavedWorkoutData: true };
    }
    const saved = await db.getFirstAsync<{ present: number }>(`
      SELECT EXISTS(SELECT 1 FROM plan)
        OR EXISTS(SELECT 1 FROM session)
        OR EXISTS(SELECT 1 FROM plan_draft) AS present
    `);
    return { ...workout, hasSavedWorkoutData: saved?.present === 1 };
  });
}

// B01 checks the envelope in SQL. An unknown nested format must also keep the template.
async function draftsCompatible(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<{ content: unknown }>('SELECT content FROM plan_draft');
  try {
    return rows.every(row => isSavedDraft(decode(row.content)?.value));
  } catch (error) {
    if (error instanceof CadenceError || error instanceof WorkoutRuleError) return false;
    throw error;
  }
}

function checkedDraft(value: unknown) {
  if (!isSavedDraft(value)) throw new WorkoutRuleError('O rascunho da ficha tem dados incompatíveis. O original foi preservado.');
  return value;
}

async function readDraft(db: SQLiteDatabase, scope: string) {
  const row = await db.getFirstAsync<{ content: unknown }>('SELECT content FROM plan_draft WHERE scope = ?', scope);
  if (!row) return;
  const parsed = decode(row.content);
  if (!parsed) throw new WorkoutRuleError('Não foi possível ler o rascunho da ficha. O original foi preservado.');
  return checkedDraft(parsed.value);
}

export function loadPlanDraft(scope: string) {
  return access(async (db) => {
    const saved = await readDraft(db, scope);
    if (!saved) return undefined;
    const { draft, objectiveId } = saved;
    if (objectiveId === undefined) return draft;
    const objective = await db.getFirstAsync<{ name: string }>('SELECT name FROM objective WHERE id = ?', objectiveId);
    return { ...draft, objective: objective?.name ?? draft.objective };
  });
}

export function savePlanDraft(scope: string, content: SavedPlanDraft) {
  return access(async (db) => {
    await readDraft(db, scope);
    checkedDraft(content);
    await db.runAsync(`INSERT INTO plan_draft (scope, content) VALUES (?, ?)
      ON CONFLICT(scope) DO UPDATE SET content = excluded.content`, scope, JSON.stringify(content));
  }, true);
}

export function discardPlanDraft(scope: string) {
  return access(async (db) => {
    await readDraft(db, scope);
    await db.runAsync('DELETE FROM plan_draft WHERE scope = ?', scope);
  }, true);
}

export function movePlanInObjective(objectiveId: number, planId: number, direction: -1 | 1) {
  return access(async (db) => {
    const members = await db.getAllAsync<{ id: number; objectivePosition: number }>(
      'SELECT id, objectivePosition FROM plan WHERE objectiveId = ? AND archivedAt IS NULL ORDER BY objectivePosition', objectiveId);
    const { plans } = await readLibrary(db);
    const available = new Set(plans.map(plan => plan.id));
    const ordered = members.filter(plan => available.has(plan.id));
    const index = ordered.findIndex((plan) => plan.id === planId);
    if (index < 0) throw new WorkoutRuleError('Ficha indisponível neste objetivo.');
    const neighbor = ordered[index + direction];
    if (neighbor) {
      await db.runAsync('UPDATE plan SET objectivePosition = NULL WHERE id = ?', planId);
      await db.runAsync('UPDATE plan SET objectivePosition = ? WHERE id = ?', ordered[index].objectivePosition, neighbor.id);
      await db.runAsync('UPDATE plan SET objectivePosition = ? WHERE id = ?', neighbor.objectivePosition, planId);
    }
    return readLibrary(db);
  }, true);
}

export function assignPlan(planId: number, objectiveId: number | null) {
  return access(async (db) => {
    await readPlans(db, planId);
    const position = await nextObjectivePosition(db, objectiveId);
    await db.runAsync('UPDATE plan SET objectiveId = ?, objectivePosition = ? WHERE id = ?',
      objectiveId, position, planId);
    // Keep pending exercise edits when the user changes the folder outside the editor.
    const scope = `plan:${planId}`;
    const saved = await readDraft(db, scope);
    if (saved) {
      saved.objectiveId = objectiveId ?? undefined;
      saved.draft.objective = (await readObjectives(db)).find(item => item.id === objectiveId)?.name ?? '';
      await db.runAsync('UPDATE plan_draft SET content = ? WHERE scope = ?', JSON.stringify(saved), scope);
    }
    return readLibrary(db);
  }, true);
}

async function availableName(db: SQLiteDatabase, objectiveId: number | null, name: string, copy = false) {
  const rows = await db.getAllAsync<{ name: string }>(
    'SELECT name FROM plan WHERE objectiveId IS ? AND archivedAt IS NULL', objectiveId);
  const used = new Set(rows.map(row => objectiveKey(row.name)));
  if (!copy && !used.has(objectiveKey(name))) return name;
  const suffix = copy ? 'cópia' : 'restaurada';
  let candidate = name + ' (' + suffix + ')';
  for (let n = 2; used.has(objectiveKey(candidate)); n++) candidate = name + ' (' + suffix + ' ' + n + ')';
  return candidate;
}

export function archivePlan(id: number) {
  return access(async db => {
    await readPlans(db, id);
    const result = await db.runAsync(`UPDATE plan SET archivedAt = ? WHERE id = ? AND archivedAt IS NULL
      AND NOT EXISTS (SELECT 1 FROM session WHERE planId = plan.id AND endedAt IS NULL)`, Date.now(), id);
    if (!result.changes) throw new WorkoutRuleError('Ficha indisponível ou em treino');
    return readLibrary(db);
  }, true);
}

export function restorePlan(id: number) {
  return access(async db => {
    await readPlans(db, id);
    const plan = await db.getFirstAsync<{ name: string; objectiveId: number | null }>(
      `SELECT p.name, o.id AS objectiveId FROM plan p LEFT JOIN objective o ON o.id = p.objectiveId
       WHERE p.id = ? AND p.archivedAt IS NOT NULL`, id);
    if (!plan) throw new WorkoutRuleError('Ficha indisponível');
    const name = await availableName(db, plan.objectiveId, plan.name);
    await db.runAsync(`UPDATE plan SET archivedAt = NULL, name = ?, objectiveId = ?,
      objectivePosition = CASE WHEN ? IS NULL THEN NULL ELSE objectivePosition END WHERE id = ?`,
      name, plan.objectiveId, plan.objectiveId, id);
    return readLibrary(db);
  }, true);
}

export function deletePlan(id: number) {
  return access(async (db) => {
    await readPlans(db, id);
    await readDraft(db, `plan:${id}`);
    await db.runAsync('DELETE FROM plan_draft WHERE scope = ?', `plan:${id}`);
    await db.runAsync('DELETE FROM plan_set WHERE planId = ?', id);
    await db.runAsync('DELETE FROM plan_exercise WHERE planId = ?', id);
    await db.runAsync('DELETE FROM plan WHERE id = ?', id);
    return readLibrary(db);
  }, true);
}

async function nextPlanId(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ id: number }>(`
    SELECT MAX(COALESCE((SELECT MAX(id) FROM plan), 0),
      COALESCE((SELECT MAX(planId) FROM session), 0)) + 1 AS id`);
  return row!.id;
}

async function nextObjectivePosition(db: SQLiteDatabase, objectiveId: number | null) {
  if (objectiveId === null) return null;
  const row = await db.getFirstAsync<{ position: number }>(
    'SELECT COALESCE(MAX(objectivePosition), 0) + 1 AS position FROM plan WHERE objectiveId = ?', objectiveId);
  return row!.position;
}

export function saveObjective(id: number | undefined, input: string) {
  return access(async (db) => {
    const name = input.trim();
    if (!name) throw new Error('Informe o nome do objetivo.');
    const key = objectiveKey(name);
    if (id === undefined) {
      await db.runAsync('INSERT INTO objective (name, nameKey) VALUES (?, ?)', name, key);
    } else {
      const result = await db.runAsync('UPDATE objective SET name = ?, nameKey = ? WHERE id = ?', name, key, id);
      if (!result.changes) throw new WorkoutRuleError('Objetivo indisponível');
    }
    return readLibrary(db);
  }, true);
}

export function savePlan(id: number | undefined, draft: PlanDraft, draftScope?: string) {
  return access(async (db) => {
    checkedDraft({ draft });
    if (id !== undefined && draftScope !== undefined && draftScope !== `plan:${id}`) {
      throw new WorkoutRuleError('O rascunho não pertence a esta ficha.');
    }
    if (id !== undefined) await readDraft(db, `plan:${id}`);
    else if (draftScope !== undefined) await readDraft(db, draftScope);
    const error = validatePlan(draft);
    if (error) throw new WorkoutRuleError(error);

    const name = draft.name.trim();
    const objectiveId = await findOrCreateObjective(db, draft.objective);
    let planId: number;
    let original: Plan | undefined;
    if (id === undefined) {
      const position = await nextObjectivePosition(db, objectiveId);
      planId = await nextPlanId(db);
      await db.runAsync(`INSERT INTO plan (id, name, division, objective, objectiveId, objectivePosition)
        VALUES (?, ?, '', '', ?, ?)`, planId, name, objectiveId, position);
    } else {
      planId = id;
      [original] = await readPlans(db, id);
      if (!original || original.archivedAt !== null) throw new WorkoutRuleError('Ficha indisponível');
      await db.runAsync('UPDATE plan SET name = ? WHERE id = ?', name, planId);
      if (original.objectiveId !== objectiveId) {
        const position = await nextObjectivePosition(db, objectiveId);
        await db.runAsync('UPDATE plan SET objectiveId = ?, objectivePosition = ? WHERE id = ?', objectiveId, position, planId);
      }
    }
    await writePlanBlocks(db, planId, draft, original);
    if (draftScope !== undefined) await db.runAsync('DELETE FROM plan_draft WHERE scope = ?', draftScope);
    return readLibrary(db);
  }, true);
}

async function writePlanBlocks(db: SQLiteDatabase, planId: number, draft: PlanDraft, original?: Plan) {
  if (original) {
    await db.runAsync('DELETE FROM plan_set WHERE planId = ?', planId);
    await db.runAsync('DELETE FROM plan_exercise WHERE planId = ?', planId);
    await db.runAsync('DELETE FROM plan_circuit WHERE planId = ?', planId);
  }

  const exercises = [];
  for (const block of draft.blocks) {
    if (block.kind === 'exercise') {
      exercises.push(block.exercise);
    } else {
      const rest = block.rest.trim() ? Number(block.rest) : DEFAULT_REST_SECONDS;
      await db.runAsync('INSERT INTO plan_circuit (planId, position, size, rounds, rest) VALUES (?, ?, ?, ?, ?)',
        planId, exercises.length, block.exercises.length, Number(block.rounds), rest);
      for (const exercise of block.exercises) {
        exercises.push({ ...exercise, count: '1', rest: '0', drops: [], restPause: null, tempo: null,
          sets: [exercise] });
      }
    }
  }
  const targets: (number | null)[][] = [];
  const drops: (number | null)[][] = [];
  for (const [position, exercise] of exercises.entries()) {
    const existing = original?.exercises.find(item => item.id === exercise.id && item.libraryId === exercise.libraryId);
    const guidance = exercise.guidance?.trim() || null;
    if (guidance && guidance.length > 500) throw new WorkoutRuleError('Limite de 500 caracteres na orientação da ficha');
    const tempo = exercise.tempo;
    const inserted = await db.runAsync(`INSERT INTO plan_exercise (planId, position, id, name, detail, rest, restPauseSeconds, restPauseBlocks, tempo, libraryId, guidance)
      SELECT ?, ?, COALESCE(?, 'local-' || lower(hex(randomblob(16)))), COALESCE(?, l.name), ?, ?, ?, ?, ?, l.id, ?
      FROM exercise_library l WHERE l.id = ?`,
    planId, position, existing?.id ?? null, existing?.name ?? null, existing?.detail ?? '', Number(exercise.rest),
    exercise.restPause ? Number(exercise.restPause.seconds) : null,
    exercise.restPause ? Number(exercise.restPause.blocks) : null,
    tempo ? JSON.stringify(Object.fromEntries(TEMPO_PHASES.map(([phase]) => [phase, Number(tempo[phase])]))) : null,
    guidance, exercise.libraryId);
    if (!inserted.changes) throw new WorkoutRuleError('Exercício indisponível na biblioteca.');
    for (let number = 1; number <= Number(exercise.count); number++) {
      const { grams, reps } = parseSet(plannedSet(exercise, number - 1));
      targets.push([planId, position, number, grams, reps]);
    }
    for (const [index, step] of exercise.drops.entries()) {
      const { grams, reps } = parseSet(step);
      drops.push([planId, position, index + 1, grams, reps]);
    }
  }
  await insertPlanRows(db, 'plan_set', 'number', targets);
  await insertPlanRows(db, 'plan_drop', 'step', drops);
}

async function insertPlanRows(db: SQLiteDatabase, table: 'plan_set' | 'plan_drop', ordinal: 'number' | 'step',
  rows: (number | null)[][]) {
  // Five bind parameters per row, including on SQLite builds with a 999-variable limit.
  for (let start = 0; start < rows.length; start += 100) {
    const batch = rows.slice(start, start + 100);
    await db.runAsync(`INSERT INTO ${table} (planId, exercise, ${ordinal}, grams, reps)
      VALUES ${batch.map(() => '(?, ?, ?, ?, ?)').join(', ')}`, ...batch.flat());
  }
}

// SQLite adapters may return object keys in a different order after a restart.
function planStructure({ exercises, circuits }: Plan) {
  return JSON.stringify({ exercises, circuits }, (_, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
      : value);
}

async function readReview(db: SQLiteDatabase, id: number, { reportInvalid = false, validateSession = false } = {}) {
  const row = await db.getFirstAsync<{ snapshot: string; stale: number; active: number | null; hasDraft: number }>(`
    SELECT b.snapshot, b.stale, p.id AS active,
      EXISTS (SELECT 1 FROM plan_draft WHERE scope = 'plan:' || b.planId) AS hasDraft
    FROM plan_baseline b
    JOIN session s ON s.id = b.sessionId AND s.planId = b.planId
    LEFT JOIN plan p ON p.id = b.planId AND p.archivedAt IS NULL
    WHERE b.sessionId = ? AND s.endedAt IS NOT NULL`, id);
  if (!row && !validateSession) return null;
  const session = await readSession(db, id);
  if (!row || !session) return null;
  const parsed = decode(row.snapshot);
  if (!parsed || !isBaseline(parsed.value, id)) {
    if (reportInvalid) throw new WorkoutRuleError(parsed
      ? 'A referência original da ficha tem dados incompatíveis. O treino está salvo.'
      : 'Não foi possível ler a referência da ficha. O treino está salvo.');
    return null;
  }
  const base = parsed.value;
  const diff = comparePlan(base, session);
  if (!diff && reportInvalid) throw new WorkoutRuleError('A referência não corresponde ao treino salvo.');
  if (!diff?.changes.length) return null;
  let conflict = !!row.stale || row.active === null || !!row.hasDraft;
  if (!conflict) {
    const [live] = await readPlans(db, session.planId);
    // The objective's display name may change independently of the plan.
    conflict = !live || live.name !== base.plan.name || live.objectiveId !== base.plan.objectiveId ||
      live.division !== base.plan.division || planStructure(live) !== planStructure(base.plan);
  }
  return { diff, conflict, hasDraft: !!row.hasDraft };
}

export function reviewPlan(id: number, reportInvalid = false) {
  return access(db => readReview(db, id, { reportInvalid }));
}

async function discardBaselineWithoutChanges(db: SQLiteDatabase, session: Session) {
  const row = await db.getFirstAsync<{ snapshot: string }>(
    'SELECT snapshot FROM plan_baseline WHERE sessionId = ? AND planId = ?', session.id, session.planId);
  if (!row) return;
  const parsed = decode(row.snapshot);
  if (!parsed || !isBaseline(parsed.value, session.id)) return;
  const diff = comparePlan(parsed.value, session);
  // The finalized session is immutable. Keep incompatible snapshots and any
  // proposal that could still show a conflict.
  if (diff?.changes.length === 0) {
    await db.runAsync('DELETE FROM plan_baseline WHERE sessionId = ?', session.id);
  }
}

export function updateFromWorkout(id: number, selection: Selection) {
  return access(async db => {
    const review = await readReview(db, id, { validateSession: true });
    if (!review || review.conflict) return null;
    const { draft, effective, error } = previewPlan(review.diff, selection);
    if (!effective || error) throw new WorkoutRuleError(error || 'Selecione uma alteração.');
    const plan = review.diff.base.plan;
    await writePlanBlocks(db, plan.id, draft, plan);
    await db.runAsync('DELETE FROM plan_baseline WHERE sessionId = ?', id);
    return readLibrary(db);
  }, true);
}

export function duplicatePlan(id: number) {
  return access(async (db) => {
    await readPlans(db, id);
    const original = await db.getFirstAsync<{ name: string; objectiveId: number | null }>(
      'SELECT p.name, o.id AS objectiveId FROM plan p LEFT JOIN objective o ON o.id = p.objectiveId WHERE p.id = ?', id);
    if (!original) throw new WorkoutRuleError('Ficha indisponível para duplicação');
    const position = await nextObjectivePosition(db, original.objectiveId);
    const name = await availableName(db, original.objectiveId, original.name, true);
    const copyId = await nextPlanId(db);
    await db.runAsync(`INSERT INTO plan (id, name, division, objective, objectiveId, objectivePosition)
      SELECT ?, ?, division, '', ?, ? FROM plan WHERE id = ?`, copyId, name, original.objectiveId, position, id);
    await db.runAsync(`INSERT INTO plan_exercise (planId, position, id, name, detail, rest, restPauseSeconds, restPauseBlocks, tempo, libraryId, guidance)
      SELECT ?, position, 'local-' || lower(hex(randomblob(16))), name, detail, rest, restPauseSeconds, restPauseBlocks, tempo, libraryId, guidance
      FROM plan_exercise WHERE planId = ?`, copyId, id);
    await db.runAsync(`INSERT INTO plan_set (planId, exercise, number, grams, reps)
      SELECT ?, exercise, number, grams, reps FROM plan_set WHERE planId = ?`, copyId, id);
    await db.runAsync(`INSERT INTO plan_drop (planId, exercise, step, grams, reps)
      SELECT ?, exercise, step, grams, reps FROM plan_drop WHERE planId = ?`, copyId, id);
    await db.runAsync(`INSERT INTO plan_circuit (planId, position, size, rounds, rest)
      SELECT ?, position, size, rounds, rest FROM plan_circuit WHERE planId = ?`, copyId, id);
    const library = await readLibrary(db);
    return { ...library, copy: library.plans.find((plan) => plan.id === copyId)! };
  }, true);
}

export function startWorkout(planId: number) {
  return access(async (db) => {
    const active = await readSession(db);
    if (active) return active;
    return (await readSession(db, await capture(db, planId, Date.now())))!;
  }, true);
}

function editActiveSession<T>(id: number, change: (db: SQLiteDatabase, session: Session) => Promise<T>) {
  return access(async (db) => {
    const active = await readSession(db);
    if (active?.id !== id) throw new WorkoutRuleError('Sessão indisponível');
    return change(db, active);
  }, true);
}

function changeSession(id: number, change: (db: SQLiteDatabase, session: Session) => Promise<void>) {
  return editActiveSession(id, async (db, active) => {
    await change(db, active);
    return (await readSession(db, id))!;
  });
}

export function lastTraditionalSet(libraryId: number) {
  return access(db => db.getFirstAsync<SetValues>(`SELECT ss.grams, ss.reps
    ${completedTraditionalSets}
    AND s.endedAt IS NOT NULL AND e.libraryId = ?
    ORDER BY s.endedAt DESC, s.id DESC, ss.completedAt DESC, ss.id DESC LIMIT 1`, libraryId));
}

export function addExercise(id: number, libraryId: number, input: ExtraInput) {
  return editActiveSession(id, async (db, active) => {
    const error = validateExtra(input);
    if (error) throw new WorkoutRuleError(error);
    const { grams, reps } = parseSet(input);
    const position = active.exercises.reduce((max, item) => Math.max(max, item.position), -1) + 1;
    const inserted = await db.runAsync(`INSERT INTO session_exercise
      (sessionId, position, id, libraryId, name, detail, rest)
      SELECT ?, ?, 'extra-' || lower(hex(randomblob(16))), id, name, '', ?
      FROM exercise_library WHERE id = ?`, id, position, Number(input.rest), libraryId);
    if (!inserted.changes) throw new WorkoutRuleError('Exercício indisponível');
    for (let number = 1; number <= Number(input.count); number++) {
      await db.runAsync(`INSERT INTO session_set
        (sessionId, exercise, number, targetGrams, targetReps, grams, reps)
        VALUES (?, ?, ?, ?, ?, ?, ?)`, id, position, number, grams, reps, grams, reps);
    }
    return { session: (await readSession(db, id))!, previous: await readPrevious(db, id) };
  });
}

export function reorderExercises(id: number, ids: string[]) {
  return changeSession(id, async (db, active) => {
    const order = new Map(ids.map((key, index) => [key, index]));
    const positions = new Map(active.exercises.map(item => [item.position, order.get(item.id)]));
    if (ids.length !== active.exercises.length || order.size !== ids.length ||
        new Set(positions.values()).size !== ids.length || [...positions.values()].includes(undefined)) {
      throw new WorkoutRuleError('Ordem de exercícios inválida');
    }
    for (const circuit of active.circuits) {
      for (let i = 1; i < circuit.size; i++) {
        if (positions.get(circuit.position + i) !== positions.get(circuit.position)! + i)
          throw new WorkoutRuleError('Mantenha as estações do circuito juntas e na ordem original');
      }
    }
    await db.runAsync(`UPDATE session_exercise AS e SET displayOrder = j.key
      FROM json_each(?) AS j WHERE e.sessionId = ? AND e.id = j.value`, JSON.stringify(ids), id);
  });
}

export function removeExtra(id: number, exerciseId: string) {
  return changeSession(id, async (db, active) => {
    const item = active.exercises.find(e => e.id === exerciseId);
    if (!item || !canRemoveExtra(active, item)) throw new WorkoutRuleError('Remoção indisponível');
    // Positions are stable keys for sets and circuits. Leave gaps after deletion.
    await db.runAsync('DELETE FROM session_exercise WHERE sessionId = ? AND position = ?', id, item.position);
  });
}

export function setExerciseSkipped(id: number, position: number, skipped: boolean) {
  return changeSession(id, async (db, active) => {
    const item = active.exercises.find(e => e.position === position);
    if (!item || (skipped ? !canSkipExercise(active, position) : !item.skipped)) return;
    await db.runAsync('UPDATE session_exercise SET skipped = ? WHERE sessionId = ? AND position = ?',
      Number(skipped), id, position);
  });
}

export function updateExtraRest(id: number, exerciseId: string, seconds: number) {
  return changeSession(id, async (db, active) => {
    const item = active.exercises.find(e => e.id === exerciseId);
    if (!item?.id.startsWith('extra-') || !Number.isInteger(seconds) || seconds < 0 || seconds > 999999999)
      throw new WorkoutRuleError('Descanso inválido');
    await db.runAsync('UPDATE session_exercise SET rest = ? WHERE sessionId = ? AND position = ?',
      seconds, id, item.position);
  });
}

export function saveExerciseNote(id: number, exerciseId: string, libraryId: number | null, value: string) {
  return changeSession(id, async (db) => {
    const note = value.trim();
    if (note.length > 500) throw new WorkoutRuleError('Limite de 500 caracteres');
    const result = await db.runAsync(`UPDATE session_exercise SET note = ?
      WHERE sessionId = ? AND id = ? AND libraryId IS ?`, note || null, id, exerciseId, libraryId);
    if (result.changes !== 1) throw new WorkoutRuleError('Exercício indisponível');
  });
}

export function replaceExercise(id: number, position: number, libraryId: number, confirmedNote: string | null = null) {
  return editActiveSession(id, async (db, active) => {
    const current = active.exercises.find(item => item.position === position);
    if (!current || current.note !== confirmedNote || !canReplaceExercise(active, position) || current.libraryId === libraryId)
      throw new WorkoutRuleError('Substituição indisponível');
    const item = await db.getFirstAsync<{ name: string }>('SELECT name FROM exercise_library WHERE id = ?', libraryId);
    if (!item) throw new WorkoutRuleError('Exercício indisponível');
    await db.runAsync(`UPDATE session_exercise SET
      originalLibraryId = CASE WHEN originalName IS NULL THEN libraryId ELSE originalLibraryId END,
      note = NULL, originalName = COALESCE(originalName, name), libraryId = ?, name = ?
      WHERE sessionId = ? AND position = ?`, libraryId, item.name, id, position);
    await db.runAsync(`UPDATE session_set SET targetGrams = NULL, grams = NULL, reps = COALESCE(targetReps, reps)
      WHERE sessionId = ? AND exercise = ?`, id, position);
    return { session: (await readSession(db, id))!, previous: await readPrevious(db, id, libraryId) };
  });
}

export function applyLoad(id: number, sourceId: number, grams: number, ids: number[]) {
  return changeSession(id, async (db, session) => {
    const source = session.sets.find(set => set.id === sourceId);
    if (!source || circuitFor(session.circuits, source.exercise) || !Number.isSafeInteger(grams) || grams < 0)
      throw new WorkoutRuleError('Carga indisponível');
    const targets = loadTargets(session.sets, source).filter(set => ids.includes(set.id));
    if (targets.length !== ids.length) throw new WorkoutRuleError('Séries alteradas');
    for (const set of [source, ...targets]) {
      await db.runAsync('UPDATE session_set SET grams = ? WHERE id = ?', grams, set.id);
    }
  });
}

export async function saveSet(id: number, setId: number, input: SetInput, complete: boolean, step = 0) {
  let personalRecord = false;
  async function apply(db: SQLiteDatabase, session: Session) {
    const target = session.sets.find((set) => set.id === setId);
    if (!target || !isSetPending(target) || session.exercises.some(e => e.position === target.exercise && e.skipped)) return;
    const circuit = circuitFor(session.circuits, target.exercise);
    const circuitSets = circuit && session.sets.filter((set) =>
      set.exercise >= circuit.position && set.exercise < circuit.position + circuit.size);
    if (complete && circuitSets && circuitSets.find((set) => !isSetComplete(set))?.id !== setId) return;
    const pendingStep = target.completedAt === null ? 0 : target.drops.find((drop) => drop.completedAt === null)?.step;
    if (step !== pendingStep) return;
    const now = Date.now();
    if (session.rest?.short && remainingMs(session.rest, now) > 0 && (complete || session.rest.source === setId)) return;
    const values = parseSet(input);
    const exercise = session.exercises.find((item) => item.position === target.exercise)!;
    const { grams, reps } = values;
    if (complete && grams !== null && exercise.libraryId !== null && !circuit
        && target.tempo === null && target.restPauseSeconds === null && target.drops.length === 0) {
      const mark = await db.getFirstAsync<{ record: number }>(`
        SELECT EXISTS (
          SELECT 1 ${completedTraditionalSets}
          AND e.libraryId = ? AND s.endedAt IS NOT NULL AND ss.grams IS NOT NULL
        ) AND NOT EXISTS (
          SELECT 1 ${completedTraditionalSets}
          AND e.libraryId = ? AND (s.endedAt IS NOT NULL OR s.id = ?)
          AND (ss.grams, ss.reps) >= (?, ?)
        ) AS record`, exercise.libraryId, exercise.libraryId, id, grams, reps);
      personalRecord = mark?.record === 1;
    }
    const completedAt = complete ? now : null;
    if (step === 0) {
      await db.runAsync('UPDATE session_set SET grams = ?, reps = ?, completedAt = ? WHERE id = ?',
        values.grams, values.reps, completedAt, setId);
    } else {
      await db.runAsync('UPDATE session_drop SET grams = ?, reps = ?, completedAt = ? WHERE setId = ? AND step = ?',
        values.grams, values.reps, completedAt, setId, step);
    }
    if (!complete) return;
    if (circuit && circuitSets) {
      const seconds = restAfterCircuitSet(circuit, circuitSets, target);
      await writeRest(db, id, seconds > 0 ? { source: setId, endsAt: now + seconds * 1000 } : null);
      return;
    }
    if (target.restPauseSeconds !== null && step < target.drops.length) {
      await db.runAsync('UPDATE session_drop SET grams = ?, reps = ? WHERE setId = ? AND step = ?',
        values.grams, values.reps, setId, step + 1);
      await writeRest(db, id, { source: setId, endsAt: now + target.restPauseSeconds * 1000 });
      return;
    }
    const seconds = exercise.rest;
    const pending = session.sets.some((set) => set.id !== setId && isSetPending(set));
    const startRest = step === target.drops.length && seconds > 0 && (target.restPauseSeconds !== null || pending);
    await writeRest(db, id, startRest ? { source: setId, endsAt: now + seconds * 1000 } : null);
  }
  return editActiveSession(id, async (db, session) => {
    await apply(db, session);
    return { session: (await readSession(db, id))!, personalRecord };
  });
}

export function stopMethodSet(id: number, setId: number) {
  return changeSession(id, async (db, session) => {
    const set = session.sets.find((row) => row.id === setId);
    if (!set || set.completedAt === null || !set.drops.length || !isSetPending(set)) return;
    if (session.rest?.short && session.rest.source !== setId && remainingMs(session.rest, Date.now()) > 0) return;
    const now = Date.now();
    await db.runAsync('UPDATE session_set SET stoppedAt = ? WHERE sessionId = ? AND id = ?', now, id, setId);
    const exercise = session.exercises.find((item) => item.position === set.exercise)!;
    const pending = session.sets.some((other) => other.id !== setId && isSetPending(other));
    await writeRest(db, id, pending && exercise.rest > 0 ? { source: setId, endsAt: now + exercise.rest * 1000 } : null);
  });
}

export function reopenSet(id: number, setId: number, expected?: { step: number; completedAt: number }) {
  return changeSession(id, async (db, session) => {
    const set = session.sets.find((row) => row.id === setId);
    if (!set || set.completedAt === null || (!expected && isSetPending(set))) return;
    const last = set.drops.findLast((step) => step.completedAt !== null);
    if (expected && (set.stoppedAt !== null || expected.step !== (last?.step ?? 0)
        || expected.completedAt !== (last?.completedAt ?? set.completedAt))) return;
    if (set.stoppedAt !== null) {
      await db.runAsync('UPDATE session_set SET stoppedAt = NULL WHERE sessionId = ? AND id = ?', id, setId);
    } else if (last) {
      await db.runAsync('UPDATE session_drop SET completedAt = NULL WHERE setId = ? AND step = ?', setId, last.step);
    } else {
      await db.runAsync('UPDATE session_set SET completedAt = NULL WHERE sessionId = ? AND id = ?', id, setId);
    }
    const source = session.sets.find((row) => row.id === session.rest?.source);
    const circuit = circuitFor(session.circuits, set.exercise);
    const sameRound = source && circuit && source.number === set.number
      && circuitFor(session.circuits, source.exercise) === circuit;
    if (source?.id === setId || sameRound) await writeRest(db, id, null);
  });
}

export function addSet(id: number, exercise: number, expectedLastId: number) {
  return changeSession(id, async (db, session) => {
    const rows = session.sets.filter(set => set.exercise === exercise);
    const last = rows.at(-1);
    if (!canEditSets(session, exercise) || last?.id !== expectedLastId) return;
    const completed = rows.filter(isSetComplete).sort((a, b) => b.completedAt! - a.completedAt!)[0];
    const planned = rows.filter(set => set.targetReps !== null).at(-1);
    const values = completed ?? (planned
      ? { grams: planned.targetGrams, reps: planned.targetReps! } : last);
    await db.runAsync(`INSERT INTO session_set (sessionId, exercise, number, grams, reps)
      VALUES (?, ?, ?, ?, ?)`, id, exercise, last.number + 1, values.grams, values.reps);
  });
}

async function shiftSets(db: SQLiteDatabase, sessionId: number, rows: TrainingSet[], delta: 1 | -1) {
  const first = rows[0];
  if (!first) return;
  if (rows.length === 1) {
    await db.runAsync('UPDATE session_set SET number = ? WHERE id = ?', first.number + delta, first.id);
    return;
  }
  const last = rows[rows.length - 1].number;
  // Temporarily move the suffix above the occupied range to preserve uniqueness.
  const offset = last - first.number + 2;
  const shift = `UPDATE session_set SET number = number + ?
    WHERE sessionId = ? AND exercise = ? AND number BETWEEN ? AND ?`;
  await db.runAsync(shift, offset, sessionId, first.exercise, first.number, last);
  await db.runAsync(shift, delta - offset, sessionId, first.exercise, first.number + offset, last + offset);
}

export function removeSet(id: number, setId: number) {
  return editActiveSession(id, async (db, active) => {
    const set = active.sets.find(item => item.id === setId);
    if (!set || !isSetPending(set) || !canEditSets(active, set.exercise))
      throw new WorkoutRuleError('Série indisponível');
    const rows = active.sets.filter(item => item.exercise === set.exercise);
    if (rows.length <= 1) throw new WorkoutRuleError('Mantenha pelo menos uma série');
    const exercise = active.exercises.find(item => item.position === set.exercise)!;
    await db.runAsync('DELETE FROM session_set WHERE id = ?', setId);
    await shiftSets(db, id, rows.filter(item => item.number > set.number), -1);

    // Keep the committed values in memory only for the brief undo action.
    const restore = () => changeSession(id, async (connection, current) => {
      const occurrence = current.exercises.find(item => item.position === set.exercise);
      const remaining = current.sets.filter(item => item.exercise === set.exercise);
      if (!occurrence || occurrence.libraryId !== exercise.libraryId || !canEditSets(current, set.exercise)
        || remaining.length !== rows.length - 1
        || rows.filter(item => item.id !== setId).some((item, index) => item.id !== remaining[index].id)) return;
      await shiftSets(connection, id, remaining.filter(item => item.number >= set.number), 1);
      await connection.runAsync(`INSERT INTO session_set
        (id, sessionId, exercise, number, targetGrams, targetReps, grams, reps)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, set.id, id, set.exercise, set.number,
        set.targetGrams, set.targetReps, set.grams, set.reps);
    });
    return { session: (await readSession(db, id))!, restore, number: set.number };
  });
}

export type RestAction = 'toggle' | 'shorten' | 'extend' | 'skip';
export function changeRest(id: number, source: number, action: RestAction) {
  return changeSession(id, async (db, session) => {
    const rest = session.rest;
    if (!rest || rest.source !== source) return;
    if (action === 'skip') return writeRest(db, id, null);
    if (rest.short) return;
    const now = Date.now();
    const paused = 'pausedMs' in rest;
    const ms = paused ? rest.pausedMs : Math.max(0, rest.endsAt - now);
    if (action === 'shorten') {
      const remaining = ms - 15000;
      await writeRest(db, id, remaining <= 0 ? null : paused
        ? { source, pausedMs: remaining } : { source, endsAt: now + remaining });
    } else if (action === 'extend') {
      await writeRest(db, id, paused ? { source, pausedMs: ms + 15000 } : { source, endsAt: now + ms + 15000 });
    } else if (ms > 0) {
      await writeRest(db, id, paused ? { source, endsAt: now + ms } : { source, pausedMs: ms });
    }
  });
}

type FinishMode = 'complete' | 'partial' | 'discard';
export function finishWorkout(id: number, mode: FinishMode) {
  return access(async (db) => {
    const session = await readSession(db);
    if (session?.id !== id) throw new WorkoutRuleError('Sessão indisponível');
    const registered = session.sets.filter((set) => set.completedAt !== null).length;
    const skipped = session.exercises.some(item => item.skipped);
    if (!registered && !skipped && mode === 'discard') {
      await db.runAsync('DELETE FROM session WHERE id = ?', id);
      return null;
    }
    if ((!registered && !skipped) || mode === 'discard' || (session.sets.some(isSetPending) && mode !== 'partial')) {
      throw new WorkoutRuleError('Finalização sem confirmação');
    }
    const endedAt = Math.max(Date.now(), session.startedAt);
    await db.runAsync('UPDATE session SET endedAt = ? WHERE id = ?', endedAt, id);
    await writeRest(db, id, null);
    await discardBaselineWithoutChanges(db, session);
    const report = (await readReports(db, session)).find(entry => entry.id === id);
    if (!report) throw new WorkoutRuleError('Resumo indisponível');
    return { ...report, objectives: await readObjectives(db), last: await lastWorkoutRef(db) };
  }, true);
}

const fullyCompletedSet = `ss.completedAt IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM session_drop d WHERE d.setId = ss.id AND d.completedAt IS NULL
)`;

type SessionMetrics = HistoryEntry & { exercises: number; volume: number | null; repetitions: number };
type Mark = LoadedSet & { endedAt: number; sessionId: number; libraryId: number; exerciseName: string };
export type WorkoutReport = SessionMetrics & {
  records: Mark[];
  previous?: SessionMetrics;
  increases: { name: string; grams: number }[];
};

export type WorkoutListReport = Pick<WorkoutReport, keyof SessionMetrics | 'records'>;
export type HistoryIndexEntry = Pick<SessionMetrics, 'id' | 'planId' | 'name' | 'objective' | 'endedAt' | 'registered'>;

function readSessionMetrics(db: SQLiteDatabase, sessionFilter: string, args: number[]) {
  return db.getAllAsync<SessionMetrics>(`
    WITH included AS (
      SELECT s.* FROM session s WHERE s.endedAt IS NOT NULL ${sessionFilter}
    ), efforts AS (
      SELECT ss.sessionId, ss.reps, ss.grams FROM session_set ss
      JOIN included i ON i.id = ss.sessionId WHERE ss.completedAt IS NOT NULL
      UNION ALL
      SELECT ss.sessionId, d.reps, d.grams FROM session_drop d JOIN session_set ss ON ss.id = d.setId
      JOIN included i ON i.id = ss.sessionId WHERE d.completedAt IS NOT NULL
    ), totals AS (
      SELECT sessionId, SUM(reps) AS repetitions, SUM(1.0 * grams * reps) AS volume
      FROM efforts GROUP BY sessionId
    )
    SELECT s.id, s.planId, s.name, s.division, s.objective, s.startedAt, s.endedAt,
      COUNT(CASE WHEN ${fullyCompletedSet} THEN 1 END) AS done,
      COUNT(ss.completedAt) AS registered, COUNT(ss.id) AS total,
      COUNT(DISTINCT CASE WHEN ss.completedAt IS NOT NULL THEN ss.exercise END) AS exercises,
      t.volume, COALESCE(t.repetitions, 0) AS repetitions
    FROM included s JOIN session_set ss ON ss.sessionId = s.id LEFT JOIN totals t ON t.sessionId = s.id
    GROUP BY s.id ORDER BY s.endedAt, s.id`, ...args);
}

// Session IDs follow workout order even if the device clock moves backward.
function readMarks(db: SQLiteDatabase, sessionFilter: string, args: number[], target?: number) {
  const recordCheck = target !== undefined ? `, CASE WHEN mark.sessionId = ? THEN EXISTS (
      SELECT 1 ${completedTraditionalSets}
      AND s.endedAt IS NOT NULL AND s.id < mark.sessionId
      AND e.libraryId = mark.libraryId AND ss.grams IS NOT NULL
    ) AND NOT EXISTS (
      SELECT 1 ${completedTraditionalSets}
      AND s.endedAt IS NOT NULL AND s.id < mark.sessionId
      AND e.libraryId = mark.libraryId AND (ss.grams, ss.reps) >= (mark.grams, mark.reps)
    ) ELSE 0 END AS isRecord` : '';
  return db.getAllAsync<Mark & { isRecord?: number }>(`
    SELECT sessionId, endedAt, libraryId, exerciseName, grams, reps ${recordCheck} FROM (
      SELECT s.id AS sessionId, s.endedAt, e.libraryId, e.name AS exerciseName, ss.grams, ss.reps,
        ROW_NUMBER() OVER (PARTITION BY s.id, e.libraryId ORDER BY ss.grams DESC, ss.reps DESC, ss.id) AS rank
      ${completedTraditionalSets} AND s.endedAt IS NOT NULL AND ss.grams IS NOT NULL AND e.libraryId IS NOT NULL
        ${sessionFilter}
    ) mark WHERE rank = 1 ORDER BY sessionId, libraryId`, ...(target === undefined ? args : [target, ...args]));
}

function recordMarks(marks: Awaited<ReturnType<typeof readMarks>>, scoped: boolean) {
  const records = new Map<number, Mark[]>();
  const best = new Map<number, Mark>();
  for (const mark of marks) {
    if (scoped) {
      if (!mark.isRecord) continue;
    } else {
      const prior = best.get(mark.libraryId);
      if (prior && compareSetMarks(mark, prior) <= 0) continue;
      best.set(mark.libraryId, mark);
      if (!prior) continue;
    }
    const { isRecord, ...record } = mark;
    const list = records.get(mark.sessionId) ?? [];
    list.push(record);
    records.set(mark.sessionId, list);
  }
  return records;
}

async function readReports(db: SQLiteDatabase, current?: Pick<Session, 'id' | 'planId'>): Promise<WorkoutReport[]> {
  const sessionFilter = current ? `AND s.id IN (SELECT id FROM session s WHERE planId = ? AND endedAt IS NOT NULL
    AND (s.id = ? OR ${hasEffort})
    AND (endedAt, id) <= (SELECT endedAt, id FROM session WHERE id = ?) ORDER BY endedAt DESC, id DESC LIMIT 2)` : '';
  const args = current ? [current.planId, current.id, current.id] : [];
  const sessions = await readSessionMetrics(db, sessionFilter, args);
  const marks = await readMarks(db, sessionFilter, args, current?.id);
  const newRecords = recordMarks(marks, !!current);
  const bySession = new Map<number, Mark[]>();
  for (const mark of marks) {
    const list = bySession.get(mark.sessionId) ?? [];
    list.push(mark);
    bySession.set(mark.sessionId, list);
  }
  const last = new Map<number, SessionMetrics>();
  return sessions.map(entry => {
    const previous = entry.registered ? last.get(entry.planId) : undefined;
    const records = newRecords.get(entry.id) ?? [];
    const increases: WorkoutReport['increases'] = [];
    for (const mark of bySession.get(entry.id) ?? []) {
      const recent = previous && bySession.get(previous.id)?.find(item => item.libraryId === mark.libraryId);
      if (recent && mark.grams > recent.grams) {
        increases.push({ name: mark.exerciseName, grams: mark.grams - recent.grams });
      }
    }
    if (entry.registered) last.set(entry.planId, entry);
    return { ...entry, previous, records, increases };
  }).reverse();
}

export function listHistory() {
  return access(readReports);
}

export function listHistoryIndex(signal?: AbortSignal) {
  return access(db => db.getAllAsync<HistoryIndexEntry>(`
    SELECT s.id, s.planId, s.name, s.objective, s.endedAt, ${hasEffort} AS registered
    FROM session s WHERE s.endedAt IS NOT NULL
      AND EXISTS (SELECT 1 FROM session_set ss WHERE ss.sessionId = s.id)
    ORDER BY s.endedAt DESC, s.id DESC`), false, signal);
}

async function readListReports(db: SQLiteDatabase, filter: string, args: number[], signal?: AbortSignal): Promise<WorkoutListReport[]> {
  const sessions = await readSessionMetrics(db, filter, args);
  checkRead(signal);
  const records = filter ? await readScopedRecords(db, filter, args) : recordMarks(await readMarks(db, '', []), false);
  return sessions.map(entry => ({ ...entry, records: records.get(entry.id) ?? [] })).reverse();
}

async function readScopedRecords(db: SQLiteDatabase, filter: string, args: number[]) {
  // Record order follows session IDs. Each gap contributes only its best mark.
  // Put that mark just before the next target so intervening workouts still count.
  const records = await db.getAllAsync<Mark>(`
    WITH ranked AS (
      SELECT s.id AS sessionId, s.endedAt, e.libraryId, e.name AS exerciseName, ss.grams, ss.reps,
        ROW_NUMBER() OVER (PARTITION BY s.id, e.libraryId ORDER BY ss.grams DESC, ss.reps DESC, ss.id) AS rank
      ${completedTraditionalSets}
        AND s.endedAt IS NOT NULL AND ss.grams IS NOT NULL AND e.libraryId IS NOT NULL ${filter}
    ), targets AS MATERIALIZED (
      SELECT sessionId, endedAt, libraryId, exerciseName, grams, reps,
        LAG(sessionId) OVER (PARTITION BY libraryId ORDER BY sessionId) AS previousId
      FROM ranked WHERE rank = 1
    ), gaps AS MATERIALIZED (
      SELECT target.sessionId, target.libraryId, (
        SELECT ss.id
        FROM session_exercise e
        CROSS JOIN session s ON s.id = e.sessionId
        CROSS JOIN session_set ss ON ss.sessionId = e.sessionId AND ss.exercise = e.position
        WHERE ${traditionalSetConditions} AND s.endedAt IS NOT NULL AND ss.grams IS NOT NULL
          AND e.libraryId = target.libraryId
          AND e.sessionId >= COALESCE(target.previousId + 1, -9223372036854775808)
          AND e.sessionId < target.sessionId
        ORDER BY ss.grams DESC, ss.reps DESC LIMIT 1
      ) AS setId FROM targets target
    ), marks AS (
      SELECT sessionId, endedAt, libraryId, exerciseName, grams, reps, 0 AS gap FROM targets
      UNION ALL
      SELECT g.sessionId, NULL, g.libraryId, NULL, ss.grams, ss.reps, 1
      FROM gaps g JOIN session_set ss ON ss.id = g.setId
    ), past AS (
      SELECT marks.*,
        MAX(grams) OVER (PARTITION BY libraryId ORDER BY sessionId, gap DESC ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS bestGrams,
        MAX(reps) OVER (PARTITION BY libraryId, grams ORDER BY sessionId, gap DESC ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS bestReps
      FROM marks
    )
    SELECT sessionId, endedAt, libraryId, exerciseName, grams, reps
    FROM past
    WHERE gap = 0 AND (grams > bestGrams OR (grams = bestGrams AND reps > bestReps))
    ORDER BY sessionId, libraryId`, ...args);
  const bySession = new Map<number, Mark[]>();
  for (const mark of records) {
    const list = bySession.get(mark.sessionId) ?? [];
    list.push({ ...mark });
    bySession.set(mark.sessionId, list);
  }
  return bySession;
}

export const historyPageSize = 30;

export function loadHistoryPage(ids: number[], signal?: AbortSignal) {
  return access(db => ids.length
    ? readListReports(db, `AND s.id IN (${ids.map(() => '?').join(', ')})`, ids, signal)
    : Promise.resolve([]), false, signal);
}

export function loadHistoryDetail(id: number, signal?: AbortSignal) {
  return access(async db => {
    const target = await db.getFirstAsync<Pick<Session, 'id' | 'planId'>>(
      'SELECT id, planId FROM session WHERE id = ? AND endedAt IS NOT NULL', id);
    if (!target) return null;
    const session = await readSession(db, id);
    checkRead(signal);
    const entry = (await readReports(db, target)).find(report => report.id === id);
    return session && entry ? { session, entry } : null;
  }, false, signal);
}

export function loadHistoryEntry(id: number) {
  return access(async (db) => {
    const entry = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM session WHERE id = ? AND endedAt IS NOT NULL', id);
    return entry ? readSession(db, id) : null;
  });
}

const traditionalSetConditions = `ss.completedAt IS NOT NULL
    AND ss.tempo IS NULL AND ss.restPauseSeconds IS NULL
    AND NOT EXISTS (SELECT 1 FROM session_drop d WHERE d.setId = ss.id)
    AND NOT EXISTS (
      SELECT 1 FROM session_circuit c WHERE c.sessionId = e.sessionId
        AND e.position >= c.position AND e.position < c.position + c.size
    )`;

const completedTraditionalSets = `
  FROM session_exercise e
  JOIN session s ON s.id = e.sessionId
  JOIN session_set ss ON ss.sessionId = e.sessionId AND ss.exercise = e.position
  WHERE ${traditionalSetConditions}`;

const statisticsPeriod = 's.endedAt >= ? AND s.endedAt < ?';
const allTime: WorkoutPeriod = { start: Number.MIN_SAFE_INTEGER, end: Number.MAX_SAFE_INTEGER };

export function loadStatistics({ start, end }: WorkoutPeriod = allTime, signal?: AbortSignal) {
  return access(async (db) => {
    const groups = await db.getAllAsync<{ muscleGroup: MuscleGroup | null; sets: number }>(`
      SELECT l.muscleGroup, COUNT(*) AS sets
      FROM session_set ss
      JOIN session s ON s.id = ss.sessionId
      JOIN session_exercise e ON e.sessionId = ss.sessionId AND e.position = ss.exercise
      LEFT JOIN exercise_library l ON l.id = e.libraryId
      WHERE ${statisticsPeriod} AND ${fullyCompletedSet}
      GROUP BY l.muscleGroup
      ORDER BY sets DESC, l.muscleGroup`, start, end);
    checkRead(signal);
    const exercises = await db.getAllAsync<LibraryExercise>(`
      SELECT l.id, l.name, l.muscleGroup FROM exercise_library l
      WHERE EXISTS (
        SELECT 1 ${completedTraditionalSets}
          AND ${statisticsPeriod} AND e.libraryId = l.id
      )
      ORDER BY l.nameKey`, start, end);
    checkRead(signal);
    const unrestricted = start === allTime.start && end === allTime.end;
    const reports = (await readListReports(db, unrestricted ? '' : `AND ${statisticsPeriod} AND ${hasEffort}`,
      unrestricted ? [] : [start, end], signal)).filter(entry => entry.registered);
    return { groups, exercises, reports };
  }, false, signal);
}

type LoadedSet = SetValues & { grams: number };

function compareSetMarks(a: LoadedSet, b: LoadedSet) {
  return (a.grams - b.grams) || (a.reps - b.reps);
}

export type ExerciseHistoryEntry = Pick<HistoryEntry, 'id' | 'name' | 'endedAt'> & {
  sets: (SetValues & { id: number; number: number })[];
};

export function listExerciseHistory(libraryId: number, { start, end }: WorkoutPeriod = allTime, includeNotes = true, signal?: AbortSignal) {
  return access(async (db) => {
    const rows = await db.getAllAsync<Omit<ExerciseHistoryEntry, 'sets'> & SetValues & {
      setId: number; number: number;
    }>(`
      SELECT s.id, s.name, s.endedAt, ss.id AS setId, ss.number, ss.grams, ss.reps
      ${completedTraditionalSets}
        AND ${statisticsPeriod} AND e.libraryId = ?
      ORDER BY s.endedAt DESC, s.id DESC, e.position, ss.number, ss.id`, start, end, libraryId);

    checkRead(signal);
    const entries = new Map<number, ExerciseHistoryEntry>();
    let record: { grams: number; reps: number; endedAt: number } | undefined;
    for (const { id, name, endedAt, setId, number, grams, reps } of rows) {
      let entry = entries.get(id);
      if (!entry) {
        entry = { id, name, endedAt, sets: [] };
        entries.set(id, entry);
      }
      entry.sets.push({ id: setId, number, grams, reps });
      if (grams !== null) {
        const mark = { grams, reps, endedAt };
        const comparison = record ? compareSetMarks(mark, record) : 1;
        if (!record || comparison > 0 || (comparison === 0 && endedAt > record.endedAt)) {
          record = mark;
        }
      }
    }
    const notes = !includeNotes ? [] : await db.getAllAsync<Pick<HistoryEntry, 'id' | 'name' | 'endedAt'> & {
      exerciseId: string; note: string;
    }>(`SELECT s.id, s.name, s.endedAt, e.id AS exerciseId, e.note
      FROM session_exercise e JOIN session s ON s.id = e.sessionId
      WHERE e.libraryId = ? AND e.note IS NOT NULL AND ${statisticsPeriod}
      ORDER BY s.endedAt DESC, s.id DESC, e.displayOrder IS NULL, e.displayOrder, e.position`, libraryId, start, end);
    return { entries: [...entries.values()], record, notes };
  }, false, signal);
}

export function loadPrevious(sessionId: number) {
  return access(db => readPrevious(db, sessionId));
}

async function readPrevious(db: SQLiteDatabase, sessionId: number, libraryId?: number) {
  const noteSets = `FROM session_exercise e
    JOIN session s ON s.id = e.sessionId
    JOIN session_set ss ON ss.sessionId = e.sessionId AND ss.exercise = e.position
    WHERE e.libraryId = workout.libraryId AND ${fullyCompletedSet}`;
  const traditionalSets = `${completedTraditionalSets} AND e.libraryId = workout.libraryId`;
  // Try the date index first for frequently used exercises. Fall back to the
  // library index for sparse history instead of scanning every dated session.
  const latestSession = (sets: string) => `COALESCE((
    SELECT candidate.id FROM recent_sessions candidate
    WHERE EXISTS (SELECT 1 ${sets} AND s.id = candidate.id)
    ORDER BY candidate.endedAt DESC, candidate.id DESC LIMIT 1
  ), (
    SELECT s.id ${sets} AND s.endedAt IS NOT NULL
    ORDER BY s.endedAt DESC, s.id DESC LIMIT 1
  ))`;
  const rows = await db.getAllAsync<{ libraryId: number; grams: number | null; reps: number | null; note: string | null }>(`
    WITH recent_sessions AS MATERIALIZED (
      SELECT id, endedAt FROM session WHERE endedAt IS NOT NULL
      ORDER BY endedAt DESC, id DESC LIMIT 32
    ), workout_exercises AS (
      ${libraryId === undefined
        ? 'SELECT DISTINCT libraryId FROM session_exercise WHERE sessionId = ? AND libraryId IS NOT NULL'
        : 'SELECT ? AS libraryId'}
    )
    SELECT workout.libraryId, previous.grams, previous.reps, (
      SELECT e.note ${noteSets} AND s.id = ${latestSession(noteSets)}
      -- A série com etapas só termina na última redução ou bloco adicional.
      ORDER BY COALESCE((SELECT d.completedAt FROM session_drop d
                  WHERE d.setId = ss.id ORDER BY d.step DESC LIMIT 1), ss.completedAt) DESC,
        ss.id DESC
      LIMIT 1
    ) AS note
    FROM workout_exercises workout
    LEFT JOIN session_set previous ON previous.id = (
      SELECT ss.id
      ${traditionalSets} AND s.id = ${latestSession(traditionalSets)}
      ORDER BY ss.completedAt DESC, ss.id DESC
      LIMIT 1
    )`, libraryId ?? sessionId);
  return new Map(rows.filter(row => row.reps !== null || row.note).map(({ libraryId, ...value }) => [libraryId, value]));
}
