const { mkdtempSync, rmSync, statSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { storage } = require('../../../tests/sqlite.cjs');
const { DraftWrites } = require('../../../src/draftWrites.ts');
const { exerciseNameKey, findExercises, indexExerciseCatalog } = require('../../../src/workout.ts');
const { reorderWindow } = require('../../../src/reorderWindow.ts');
const { environment, timing } = require('./metrics.cjs');

const directory = mkdtempSync(join(tmpdir(), 'anilho-a09-a12-'));
const path = join(directory, 'synthetic.db');
const db = new DatabaseSync(path);
const series = { kg: '10', reps: '8' };

async function main() {
  console.log(JSON.stringify({ benchmark: '09-12', ...environment(db) }));
  const api = storage(db);
  await api.loadWorkout();
  const insert = db.prepare("INSERT INTO exercise_library(name,nameKey,origin) VALUES (?,?,'local')");
  const draft = { name: 'Sintética', objective: '', blocks: Array.from({ length: 10 }, (_, i) => {
    const name = 'Exercício sintético ' + i;
    const id = Number(insert.run(name, name.toLowerCase()).lastInsertRowid);
    return { key: i, kind: 'exercise', exercise: {
      libraryId: id, name, rest: '60', count: '20', drops: [],
      sets: Array.from({ length: 20 }, () => series),
    } };
  }) };
  await api.savePlan(undefined, draft);

  for (const coalesced of [false, true]) {
    const samples = [];
    const warmup = [];
    let writes;
    for (let sample = 0; sample < 8; sample++) {
      const scope = 'new:bench-' + sample;
      const queue = new DraftWrites();
      writes = 0;
      const start = performance.now();
      await Promise.all(Array.from({ length: 40 }, (_, i) => {
        const write = () => {
          writes++;
          return api.savePlanDraft(scope, { draft: { ...draft, name: 'Edição ' + i } });
        };
        return coalesced ? queue.submit(write) : write();
      }));
      (sample ? samples : warmup).push(performance.now() - start);
      if ((await api.loadPlanDraft(scope)).name !== 'Edição 39') throw new Error('Rascunho final incorreto');
      await api.discardPlanDraft(scope);
    }
    console.log(JSON.stringify({ operation: '40 edições concorrentes', coalesced, writes,
      ...timing(samples, warmup) }));
  }

  for (let i = 0; i < 100; i++) {
    const session = await api.startWorkout(1);
    await api.saveSet(session.id, session.sets[0].id, series, true);
    await api.finishWorkout(session.id, 'partial');
  }
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  console.log(JSON.stringify({ operation: '100 treinos sem mudanças na ficha',
    ...db.prepare('SELECT count(*) AS snapshots, coalesce(sum(length(cast(snapshot AS blob))), 0) AS snapshotBytes FROM plan_baseline').get(),
    bytes: statSync(path).size,
    history: db.prepare('SELECT count(*) AS total FROM session WHERE endedAt IS NOT NULL').get().total }));

  const exercises = Array.from({ length: 5000 }, (_, id) => ({
    id, name: `Exercício sintético ${id}`, muscleGroup: id % 2 ? 'chest' : 'back',
  }));
  const terms = ['e', 'ex', 'exercicio', 'sintetico', 'sintetico 2', 'sintetico 22'].map(exerciseNameKey);
  for (const indexed of [false, true]) {
    const samples = [];
    const warmup = [];
    let matches;
    for (let i = 0; i < 8; i++) {
      const start = performance.now();
      const catalog = indexed ? indexExerciseCatalog(exercises) : undefined;
      matches = terms.map(term => (catalog ? findExercises(catalog, term) :
        exercises.filter(item => exerciseNameKey(item.name).includes(term))).length);
      (i ? samples : warmup).push(performance.now() - start);
    }
    console.log(JSON.stringify({ operation: 'seis buscas em 5000 exercícios', indexed, matches,
      ...timing(samples, warmup) }));
  }
  const { start, end } = reorderWindow(5000, 96, 240000, 640);
  console.log(JSON.stringify({ operation: 'janela de reordenação', total: 5000, visibleWithOverscan: end - start,
    maximumWithPinnedDrag: end - start + 1, viewport: 640, rowHeight: 96 }));
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => {
  db.close();
  rmSync(directory, { recursive: true, force: true });
});
