// node --test tests/skip.cjs (Node 22.21+). Run the production queries against SQLite.
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { readFileSync } = require('node:fs');
const ts = require('typescript');
const workout = require('../src/workout.ts');

function downgrade20(db) {
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type='trigger' AND name LIKE 'invalidate_%'").all())
    db.exec('DROP TRIGGER ' + name);
  db.exec('DROP TABLE plan_baseline; PRAGMA user_version=20');
}

function storage(db, { prototypeData = null, stopAt, beforeCommit, afterCommit, beforeCheck } = {}) {
  const adapter = {
    isInTransactionAsync: () => { beforeCheck?.(); return db.isTransaction; },
    execAsync: sql => db.exec(sql),
    runAsync(sql, ...args) {
      const { changes, lastInsertRowid } = db.prepare(sql).run(...args);
      return { changes, lastInsertRowId: lastInsertRowid };
    },
    getFirstAsync: (sql, ...args) => db.prepare(sql).get(...args) ?? null,
    getAllAsync: (sql, ...args) => db.prepare(sql).all(...args),
    async withTransactionAsync(task) {
      if (stopAt && db.prepare('PRAGMA user_version').get().user_version === stopAt)
        throw new Error('fixture ready');
      db.exec('BEGIN');
      try { await task(); beforeCommit?.(); db.exec('COMMIT'); }
      catch (error) { db.exec('ROLLBACK'); throw error; }
      afterCommit?.();
    },
    closeAsync: () => {},
  };
  const modules = {
    './workout': workout,
    'expo-sqlite': { openDatabaseAsync: () => adapter },
    '@react-native-async-storage/async-storage': { getItem: () => prototypeData },
  };
  for (const name of ['planEditor', 'planChanges', 'persisted']) {
    const source = readFileSync(require.resolve('../src/' + name + '.ts'), 'utf8');
    const code = ts.transpile(source, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS });
    new Function('require', 'exports', code)(key => modules[key], modules['./' + name] = {});
  }
  const source = readFileSync(require.resolve('../src/storage.ts'), 'utf8');
  const code = ts.transpile(source, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS });
  const api = {};
  new Function('require', 'exports', code)(name => modules[name], api);
  return api;
}

const otherDraft = JSON.stringify({ draft: { name: 'B', objective: 'Outro', blocks: [] }, objectiveId: 2 });
for (const [version, scope, content, keep, edited] of [
  [12, 'new:2', '{', true],
  [11, 'new:2', '{"draft":', true],
  [12, 'new:2', '[]', true],
  [12, 'new:2', '{"objectiveId":2}', true],
  [12, 'plan:1', otherDraft, true],
  [12, 'new:1', otherDraft, true],
  [12, 'new:2', otherDraft.replace('"objectiveId":2', '"objectiveId":1'), true],
  [12, 'new:2', otherDraft.replace('[]', '[null]'), true],
  [12, 'new:2', otherDraft, false],
  [11, 'new:2', otherDraft, true, true],
]) test(`B01 v${version} ${scope} ${content} ${edited ? 'editado' : ''}`, async t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const prototypeData = JSON.stringify({
    startedAt: 1000, sets: [{ id: 's', exercise: 0, number: 1, done: true, kg: '40', reps: '7' }],
    rest: { source: 's', pausedMs: 30000 },
  });
  await assert.rejects(storage(db, { prototypeData, stopAt: version }).loadWorkout(), /fixture ready/);
  db.prepare('INSERT INTO plan_draft VALUES (?, ?)').run(scope, content);
  if (edited) db.exec("UPDATE plan SET name = 'Editado'");
  const rows = sql => db.prepare(sql).all();
  const snapshot = () => [
    rows('SELECT id, name, nameKey FROM objective'),
    rows('SELECT id, name, objectiveId FROM plan'),
    rows('SELECT planId, position, id, name, detail, rest FROM plan_exercise ORDER BY position'),
    rows('SELECT * FROM plan_set ORDER BY 1,2,3'),
  ];
  const before = snapshot();
  assert.deepEqual(before.map(group => group.length), [1, 1, 3, 9]);
  const draft = () => rows('SELECT scope, hex(content) FROM plan_draft');
  const bytes = draft();
  for (let attempt = 0; attempt < 2; attempt++) {
    const { session } = await storage(db).loadWorkout();
    assert.equal(db.prepare('PRAGMA user_version').get().user_version, 21);
    assert.equal(session.rest.pausedMs, 30000);
    assert.equal(session.sets.length, 9);
    assert.deepEqual(snapshot(), keep ? before : [[], [], [], []]);
    assert.deepEqual(draft(), bytes);
    assert.deepEqual(rows('PRAGMA foreign_key_check'), []);
  }
});

async function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const api = storage(db);
  await api.loadWorkout();
  db.exec(`
    INSERT INTO exercise_library(id,name,nameKey,origin) VALUES (1,'A','a','local'), (2,'B','b','local');
    INSERT INTO plan(id,name,division,objective) VALUES (1,'Teste','','');
    INSERT INTO plan_exercise(planId,position,id,name,detail,rest,libraryId)
      VALUES (1,0,'a','A','',60,1),(1,1,'b','B','',60,2);
    INSERT INTO plan_set VALUES (1,0,1,1000,10),(1,0,2,1000,10),(1,1,1,2000,10);
  `);
  return { db, api };
}

test('migração, retomada, isolamento e histórico parcial', async t => {
  let { db, api } = await fixture(t);
  const first = await api.startWorkout(1);
  const input = { kg: '5', reps: '8' };
  await api.saveSet(first.id, first.sets[2].id, input, true);
  assert.equal((await api.setExerciseSkipped(first.id, 1, true)).exercises[1].skipped, 0);
  await api.finishWorkout(first.id, 'partial');
  const { id, sets } = await api.startWorkout(1);
  await api.saveSet(id, sets[0].id, input, true);
  await api.saveSet(id, sets[1].id, { kg: '99,5', reps: '7' }, false);
  const before = (await api.loadWorkout()).session;
  assert.ok(before.rest);
  downgrade20(db);
  db.exec('ALTER TABLE plan_exercise DROP COLUMN guidance; ALTER TABLE session_exercise DROP COLUMN guidance; ALTER TABLE session_exercise DROP COLUMN note; ALTER TABLE session_exercise DROP COLUMN displayOrder; ALTER TABLE session_exercise DROP COLUMN skipped; PRAGMA user_version=16');
  api = storage(db);
  assert.deepEqual((await api.loadWorkout()).session, before);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 21);
  const partial = await api.setExerciseSkipped(id, 0, true);
  assert.equal(workout.nextSessionSet(partial).exercise, 1);
  await api.setExerciseSkipped(id, 1, true);
  api = storage(db);
  const restored = (await api.loadWorkout()).session;
  assert.equal(workout.nextSessionSet(restored), undefined);
  assert.deepEqual(restored.rest, before.rest);
  assert.deepEqual(restored.sets, before.sets);
  const resumed = await api.setExerciseSkipped(id, 0, false);
  assert.equal(workout.nextSessionSet(resumed).grams, 99500);
  await api.setExerciseSkipped(id, 0, true);
  const report = await api.finishWorkout(id, 'partial');
  assert.equal(report.done, 1);
  assert.equal(report.volume, 40000);
  assert.deepEqual((await api.loadHistoryEntry(id)).exercises.map(e => e.skipped), [1, 1]);
  const next = await api.startWorkout(1);
  assert.deepEqual(next.exercises.map(e => e.skipped), [0, 0]);
  assert.equal((await api.loadPrevious(next.id)).get(2).grams, 5000);
  await api.setExerciseSkipped(next.id, 0, true);
  await api.setExerciseSkipped(next.id, 1, true);
  assert.equal((await api.finishWorkout(next.id, 'partial')).registered, 0);
  assert.equal((await api.loadStatistics()).reports.length, 2);
  assert.equal((await api.listHistory()).length, 3);
});

test('ocorrências repetidas, substituição, falha de escrita e retomada', async t => {
  const { db, api } = await fixture(t);
  const { id } = await api.startWorkout(1);
  const { session } = await api.addExercise(id, 1, { count: '1', kg: '0', reps: '8', rest: '30' });
  const extra = session.exercises.at(-1);
  await api.replaceExercise(id, extra.position, 2);
  db.exec("CREATE TRIGGER fail AFTER UPDATE OF skipped ON session_exercise BEGIN SELECT RAISE(ABORT,'falha'); END");
  await assert.rejects(api.setExerciseSkipped(id, extra.position, true), /falha/);
  assert.equal((await api.loadWorkout()).session.exercises.at(-1).skipped, 0);
  db.exec('DROP TRIGGER fail');
  const skipped = await api.setExerciseSkipped(id, extra.position, true);
  assert.deepEqual(skipped.exercises.map(e => e.skipped), [0, 0, 1]);
  const resumed = await api.setExerciseSkipped(id, extra.position, false);
  assert.equal(resumed.exercises.at(-1).originalLibraryId, 1);
  assert.equal(resumed.exercises.at(-1).libraryId, 2);
  assert.equal(resumed.exercises.at(-1).skipped, 0);
});

test('circuito mantém estações e voltas', async t => {
  const { db, api } = await fixture(t);
  db.exec('DELETE FROM plan_set WHERE number=2; INSERT INTO plan_circuit(planId,position,size,rounds,rest) VALUES(1,0,2,2,30)');
  const session = await api.startWorkout(1);
  assert.equal(session.sets.length, 4);
  assert.deepEqual(await api.setExerciseSkipped(session.id, 1, true), session);
});

for (const method of ['drop set', 'rest-pause', 'super slow']) {
  test(method + ' preserva a etapa pendente', async t => {
    const { db, api } = await fixture(t);
    if (method !== 'super slow') db.exec('DELETE FROM plan_set WHERE number=2');
    if (method === 'rest-pause') db.exec('UPDATE plan_exercise SET restPauseSeconds=20, restPauseBlocks=1 WHERE position=0');
    if (method === 'drop set') db.exec('INSERT INTO plan_drop VALUES (1,0,1,500,8)');
    if (method === 'super slow') db.prepare("UPDATE plan_exercise SET tempo=? WHERE position=0").run(slowJSON);
    const { id, sets } = await api.startWorkout(1);
    const { session } = await api.saveSet(id, sets[0].id, { kg: '1', reps: '8' }, true);
    const moved = await api.reorderExercises(id, ['b', 'a']);
    assert.deepEqual(moved.rest, session.rest);
    assert.deepEqual(moved.sets.filter(s => s.exercise === 0), session.sets.filter(s => s.exercise === 0));
    assert.deepEqual(await api.reorderExercises(id, ['a', 'b']), session);
    const skipped = await api.setExerciseSkipped(id, 0, true);
    assert.equal(workout.nextSessionSet(skipped).exercise, 1);
    assert.deepEqual(skipped.rest, session.rest);
    const resumed = await api.setExerciseSkipped(id, 0, false);
    assert.deepEqual(resumed, session);
    assert.equal(workout.nextSessionSet(resumed).number, method === 'super slow' ? 2 : 1);
  });
}

test('ordem da sessão sobrevive à migração, retomada e histórico sem mudar a ficha', async t => {
  const { db, api } = await fixture(t);
  const { id, sets } = await api.startWorkout(1);
  await api.saveSet(id, sets[0].id, { kg: '5', reps: '9' }, true);
  await api.saveSet(id, sets[1].id, { kg: '0', reps: '7' }, false);
  const before = await api.setExerciseSkipped(id, 0, true);
  downgrade20(db);
  db.exec('ALTER TABLE plan_exercise DROP COLUMN guidance; ALTER TABLE session_exercise DROP COLUMN guidance; ALTER TABLE session_exercise DROP COLUMN note; ALTER TABLE session_exercise DROP COLUMN displayOrder; PRAGMA user_version=17');
  const fresh = storage(db);
  assert.deepEqual((await fresh.loadWorkout()).session, before);
  for (const ids of [['a'], ['a','a'], ['b','x']]) await assert.rejects(fresh.reorderExercises(id, ids));
  db.exec("CREATE TRIGGER fail BEFORE UPDATE OF displayOrder ON session_exercise WHEN OLD.id='b' BEGIN SELECT RAISE(ABORT,'falha'); END");
  await assert.rejects(fresh.reorderExercises(id, ['b','a']), /falha/);
  assert.deepEqual((await fresh.loadWorkout()).session, before);
  db.exec('DROP TRIGGER fail');
  const moved = await fresh.reorderExercises(id, ['b','a']);
  assert.deepEqual(moved, { ...before, exercises: before.exercises.slice().reverse(),
    sets: [before.sets[2], ...before.sets.slice(0,2)] });
  assert.deepEqual((await storage(db).loadWorkout()).session, moved);
  assert.equal(workout.nextSessionSet(await fresh.setExerciseSkipped(id, 0, false)).exercise, 1);
  await fresh.finishWorkout(id, 'partial');
  await assert.rejects(fresh.reorderExercises(id, ['a','b']));
  assert.deepEqual((await fresh.loadHistoryEntry(id)).exercises.map(e => e.id), ['b','a']);
  assert.deepEqual((await fresh.startWorkout(1)).exercises.map(e => e.id), ['a','b']);
});

test('circuito indivisível, extras repetidos e substituição', async t => {
  const { db, api } = await fixture(t);
  db.exec('DELETE FROM plan_set WHERE number=2; INSERT INTO plan_circuit VALUES(1,0,2,2,30)');
  const { id } = await api.startWorkout(1);
  const add = async () => (await api.addExercise(id, 1, { count: '1', kg: '0', reps: '8', rest: '30' })).session.exercises.at(-1);
  const extra = await add();
  await api.replaceExercise(id, extra.position, 2);
  await assert.rejects(api.reorderExercises(id, ['a',extra.id,'b']));
  await assert.rejects(api.reorderExercises(id, ['b','a',extra.id]));
  const moved = await api.reorderExercises(id, [extra.id,'a','b']);
  assert.deepEqual(moved.sets.map(s => s.exercise), [2,0,1,0,1]);
  assert.equal(moved.exercises[0].originalLibraryId, 1);
  const last = await add();
  assert.equal(last.position, 3);
  assert.deepEqual((await api.removeExtra(id, extra.id)).exercises.map(e => e.id), ['a','b',last.id]);
});

test('observações por ocorrência, retomada, substituição e última execução', async t => {
  const { db, api } = await fixture(t);
  const { id, sets } = await api.startWorkout(1);
  const input = { kg: '5', reps: '8' };
  await api.saveSet(id, sets[0].id, input, true);
  const before = (await api.loadWorkout()).session;
  const save = value => api.saveExerciseNote(id, 'a', 1, value);
  await assert.rejects(save('x'.repeat(501)));
  assert.equal((await save('x'.repeat(500))).exercises[0].note.length, 500);
  assert.equal((await save('   ')).exercises[0].note, null);
  const saved = await save('  Banco 3  ');
  assert.deepEqual(saved.rest, before.rest);
  assert.deepEqual(saved.sets, before.sets);
  await api.saveExerciseNote(id, 'b', 2, 'Outra');
  await assert.rejects(api.replaceExercise(id, 1, 1));
  const replaced = await api.replaceExercise(id, 1, 1, 'Outra');
  assert.equal(replaced.session.exercises[1].note, null);
  await assert.rejects(api.saveExerciseNote(id, 'b', 2, 'Antiga'));
  await api.saveExerciseNote(id, 'b', 1, 'Pulado');
  await api.setExerciseSkipped(id, 1, true);
  await api.reorderExercises(id, ['b', 'a']);
  const fresh = storage(db);
  assert.deepEqual((await fresh.loadWorkout()).session.exercises.map(e => e.note), ['Pulado', 'Banco 3']);
  assert.equal((await fresh.finishWorkout(id, 'partial')).volume, 40000);
  await assert.rejects(save('alteração'));
  assert.equal((await fresh.loadHistoryEntry(id)).exercises[1].note, 'Banco 3');
  const history = await fresh.listExerciseHistory(1);
  assert.deepEqual(history.notes.map(n => n.note), ['Pulado', 'Banco 3']);
  assert.equal(history.entries[0].sets.length, 1);
  const next = await fresh.startWorkout(1);
  assert.equal(next.exercises[0].note, null);
  assert.equal((await fresh.loadPrevious(next.id)).get(1).note, 'Banco 3');
  await fresh.saveSet(next.id, next.sets[0].id, input, true);
  await fresh.finishWorkout(next.id, 'partial');
  assert.equal((await fresh.loadPrevious((await fresh.startWorkout(1)).id)).get(1).note, null);
});

test('observações de circuito e extra sem criar marcas tradicionais', async t => {
  const { db, api } = await fixture(t);
  db.exec('DELETE FROM plan_set WHERE number=2; INSERT INTO plan_circuit VALUES(1,0,2,2,30)');
  const { id, sets } = await api.startWorkout(1);
  const { session } = await api.addExercise(id, 1, { count: '1', kg: '0', reps: '8', rest: '30' });
  const extra = session.exercises.at(-1);
  await api.saveExerciseNote(id, extra.id, 1, 'Extra');
  await api.saveExerciseNote(id, 'a', 1, 'Estação');
  for (const set of sets) await api.saveSet(id, set.id, { kg: '2', reps: '8' }, true);
  await api.finishWorkout(id, 'partial');
  const history = await api.listExerciseHistory(1);
  assert.deepEqual(history.entries, []);
  assert.equal(history.record, undefined);
  assert.deepEqual(history.notes.map(n => n.note), ['Estação', 'Extra']);
  const next = await api.startWorkout(1);
  const previous = (await api.loadPrevious(next.id)).get(1);
  assert.equal(previous.note, 'Estação');
  assert.equal(previous.reps, null);
});

test('19 → 20 preserva histórico, sessão com descanso, notas e rascunho', async t => {
  const { db, api } = await fixture(t);
  const draft = { name: 'Nova', objective: '', blocks: [] };
  await api.savePlanDraft('new', { draft });
  async function train() {
    const { id, sets } = await api.startWorkout(1);
    await api.saveExerciseNote(id, 'a', 1, 'Banco ' + id);
    await api.saveSet(id, sets[0].id, { kg: '4', reps: '8' }, true);
    return id;
  }
  const past = await train();
  await api.finishWorkout(past, 'partial');
  await train();
  const before = await api.loadWorkout();
  assert.ok(before.session.rest);
  const history = await api.loadHistoryEntry(past);
  downgrade20(db);
  db.exec('ALTER TABLE plan_exercise DROP COLUMN guidance; ALTER TABLE session_exercise DROP COLUMN guidance; PRAGMA user_version=19');
  const fresh = storage(db);
  assert.deepEqual(await fresh.loadWorkout(), before);
  assert.deepEqual(await fresh.loadHistoryEntry(past), history);
  assert.deepEqual(await fresh.loadPlanDraft('new'), draft);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 21);
});

test('orientações independentes por ocorrência, estação, cópia e sessão', async t => {
  const { db, api } = await fixture(t);
  const station = guidance => ({ name: 'A', libraryId: 1, guidance, kg: '', reps: '8' });
  const single = guidance => ({ kind: 'exercise', exercise: {
    ...station(guidance), sets: [{ kg: '', reps: '8' }], count: '1', rest: '60', drops: [],
  } });
  const draft = { name: 'Teste', objective: '', blocks: [
    single('  Banco 2  '), single('  '), { kind: 'circuit', rounds: '2', rest: '30',
      exercises: [station('Direita'), station('Esquerda')] },
  ] };
  const texts = plan => plan.exercises.map(e => e.guidance);
  const expected = ['Banco 2', null, 'Direita', 'Esquerda'];
  await api.savePlanDraft('plan:1', { draft });
  assert.deepEqual(await storage(db).loadPlanDraft('plan:1'), draft);
  await api.savePlan(1, draft);
  const { copy } = await api.duplicatePlan(1);
  assert.deepEqual(texts(copy), expected);
  await api.archivePlan(1);
  await api.restorePlan(1);
  const { id, exercises, sets } = await api.startWorkout(1);
  assert.deepEqual(texts({ exercises }), expected);
  draft.blocks[0] = single('x'.repeat(501));
  await assert.rejects(api.savePlan(1, draft), /500/);
  draft.blocks[0] = single('x'.repeat(500));
  await api.savePlan(1, draft);
  assert.deepEqual(texts((await api.loadWorkout()).plans.find(p => p.id === copy.id)), expected);
  assert.equal((await api.replaceExercise(id, 0, 2)).session.exercises[0].guidance, null);
  assert.equal((await storage(db).replaceExercise(id, 0, 1)).session.exercises[0].guidance, 'Banco 2');
  await api.saveExerciseNote(id, exercises[0].id, 1, 'Sessão');
  await api.setExerciseSkipped(id, 0, true);
  await api.setExerciseSkipped(id, 0, false);
  await api.saveSet(id, sets[0].id, { kg: '', reps: '8' }, true);
  const { session } = await api.addExercise(id, 1, { count: '1', kg: '', reps: '8', rest: '30' });
  assert.equal(session.exercises.at(-1).guidance, null);
  await api.reorderExercises(id, [session.exercises.at(-1).id, ...exercises.map(e => e.id)]);
  await api.finishWorkout(id, 'partial');
  const history = await api.loadHistoryEntry(id);
  assert.deepEqual(texts(history), [null, ...expected]);
  assert.equal(history.exercises[1].note, 'Sessão');
  const next = await api.startWorkout(1);
  assert.equal(next.exercises[0].guidance.length, 500);
  assert.equal((await api.loadPrevious(next.id)).get(1).note, 'Sessão');
});

test('métodos especiais preservam orientações ao reordenar e editar a cópia', async t => {
  const { api } = await fixture(t);
  const methods = [
    { drops: [{ kg: '2', reps: '5' }] },
    { restPause: { seconds: '10', blocks: '2' } },
    { tempo: { descent: '4', bottomPause: '0', ascent: '3', topPause: '0' } },
  ];
  const draft = { name: 'Métodos', objective: '', blocks: methods.map((method, i) => ({
    kind: 'exercise', exercise: { libraryId: 1, name: 'A', guidance: String(i), count: '1',
      sets: [{ kg: '4', reps: '8' }], rest: '30', drops: [], ...method },
  })) };
  await api.savePlan(1, draft);
  const { copy } = await api.duplicatePlan(1);
  draft.name = copy.name;
  draft.blocks.reverse();
  draft.blocks[0].exercise.guidance = ' ';
  await api.savePlan(copy.id, draft);
  const { plans } = await api.loadWorkout();
  assert.deepEqual(plans.find(p => p.id === copy.id).exercises.map(e => e.guidance), [null, '1', '0']);
  assert.deepEqual((await api.startWorkout(1)).exercises.map(e => e.guidance), ['0', '1', '2']);
});

test('resumo ignora desfazer, volta ao original e dados de execução', async t => {
  const {api} = await fixture(t);
  const {id, sets} = await api.startWorkout(1);
  await (await api.removeSet(id, sets[0].id)).restore();
  await api.replaceExercise(id, 0, 2);
  await api.replaceExercise(id, 0, 1);
  await api.reorderExercises(id, ['b','a']);
  await api.reorderExercises(id, ['a','b']);
  await api.saveExerciseNote(id, 'a', 1, 'teste');
  await api.saveSet(id, sets[0].id, {kg:'52', reps:'3'}, true);
  await api.setExerciseSkipped(id, 1, true);
  await api.finishWorkout(id, 'partial');
  assert.equal(await api.reviewPlan(id), null);
});

test('seleção parcial preserva metas por ID, orientação, histórico e ordem sem extra', async t => {
  const {api, db} = await fixture(t);
  db.exec("UPDATE plan_set SET reps=12 WHERE number=2; UPDATE plan_exercise SET guidance='Foco' WHERE id='a'");
  const {id, sets} = await api.startWorkout(1);
  await api.replaceExercise(id, 0, 2);
  await api.removeSet(id, sets[0].id);
  await api.saveSet(id, sets[1].id, {kg:'77', reps:'5'}, true);
  await api.addSet(id, 0, sets[1].id);
  const {session} = await api.addExercise(id, 2, {count:'1',kg:'0',reps:'9',rest:'40'});
  const extra = session.exercises.at(-1);
  await api.reorderExercises(id, [extra.id,'b','a']);
  await api.finishWorkout(id,'partial');
  const history = await api.loadHistoryEntry(id);
  const {diff} = await api.reviewPlan(id);
  assert.equal(diff.changes.length, 5);
  const keys = diff.changes.map(c => c.key).filter(k => k !== extra.id && k !== 'replace:a');
  const result = await api.updateFromWorkout(id, {keys, goals:{}});
  const [b,a] = result.plans[0].exercises;
  assert.deepEqual([b.id,a.id,a.libraryId,a.guidance], ['b','a',1,'Foco']);
  assert.deepEqual(a.sets.map(s => [s.grams,s.reps]), [[1000,12],[null,12]]);
  assert.deepEqual(await api.loadHistoryEntry(id), history);
  assert.equal(await api.reviewPlan(id), null);
});

test('rollback, nova tentativa, toque duplo e metas revisadas para inclusão e troca', async t => {
  const {api, db} = await fixture(t);
  db.exec("UPDATE plan_exercise SET guidance='Foco'");
  const {id} = await api.startWorkout(1);
  await api.replaceExercise(id, 0, 2);
  const {session} = await api.addExercise(id, 2, {count:'1',kg:'0',reps:'9',rest:'40'});
  const extra = session.exercises.at(-1);
  const added = await api.addSet(id, extra.position, session.sets.at(-1).id);
  await api.setExerciseSkipped(id, 1, true);
  await api.finishWorkout(id,'partial');
  const {diff} = await api.reviewPlan(id);
  assert.equal(diff.changes.length,2);
  const keys = diff.changes.map(c => c.key);
  const goal = {kg:'3,5',reps:'0'};
  const selection = {keys, goals:{[added.sets.at(-1).id]:goal}};
  await assert.rejects(api.updateFromWorkout(id, selection));
  goal.reps='11';
  const before = (await api.loadWorkout()).plans;
  db.exec("CREATE TRIGGER fail BEFORE INSERT ON plan_set WHEN NEW.exercise=2 BEGIN SELECT RAISE(ABORT,'falha'); END");
  await assert.rejects(api.updateFromWorkout(id, selection), /falha/);
  assert.deepEqual((await api.loadWorkout()).plans,before);
  db.exec('DROP TRIGGER fail');
  const [result, again] = await Promise.all([api.updateFromWorkout(id,selection),api.updateFromWorkout(id,selection)]);
  assert.equal(again,null);
  const [a,b,c] = result.plans[0].exercises;
  assert.equal(a.guidance,null);
  assert.equal(a.libraryId,2);
  assert.equal(a.sets[0].grams,null);
  assert.equal(b.guidance,'Foco');
  assert.match(c.id,/^local-/);
  assert.deepEqual(c.sets.map(s => [s.grams,s.reps]), [[0,9],[3500,11]]);
});

test('concorrência entre comparação e gravação, inclusive edição revertida', async t => {
  const {api,db} = await fixture(t);
  const {id} = await api.startWorkout(1);
  await api.reorderExercises(id,['b','a']);
  await api.setExerciseSkipped(id,0,true);
  await api.finishWorkout(id,'partial');
  assert.equal((await api.reviewPlan(id)).conflict,false);
  db.exec('UPDATE plan_set SET reps=9; UPDATE plan_set SET reps=10');
  assert.equal(await api.updateFromWorkout(id,{keys:['order'],goals:{}}),null);
  assert.equal((await api.reviewPlan(id)).conflict,true);
  assert.equal((await api.loadWorkout()).plans[0].exercises[0].id,'a');
});

test('v20 sem referência não oferece atualização após migrar', async t => {
  const {api,db} = await fixture(t);
  const {id} = await api.startWorkout(1);
  await api.reorderExercises(id,['b','a']);
  await api.setExerciseSkipped(id,0,true);
  downgrade20(db);
  const fresh = storage(db);
  await fresh.finishWorkout(id,'partial');
  assert.equal(await fresh.reviewPlan(id),null);
  assert.equal((await fresh.loadHistoryEntry(id)).exercises[0].id,'b');
});

test('reordenação mantém circuito, métodos e ocorrências repetidas no próximo treino', async t => {
  const {api} = await fixture(t);
  const station = {name:'A', libraryId:1, kg:'4', reps:'8', guidance:'Controle'};
  const blocks = [
    {kind:'circuit', rounds:'3', rest:'40', exercises:[station, {...station, guidance:'Outra'}]},
    ...[{drops:[{kg:'2',reps:'5'}]}, {restPause:{seconds:'10',blocks:'2'}},
      {tempo:{descent:'4',bottomPause:'0',ascent:'3',topPause:'0'}}].map(method => ({
        kind:'exercise', exercise:{...station, sets:[station], count:'1', rest:'30', drops:[], ...method}
      })),
  ];
  const original = (await api.savePlan(1,{name:'Teste',objective:'',blocks})).plans[0];
  const {id, exercises} = await api.startWorkout(1);
  const order = [4,3,2,0,1].map(i => exercises[i].id);
  await api.reorderExercises(id,order);
  await api.setExerciseSkipped(id,2,true);
  await api.finishWorkout(id,'partial');
  const updated = (await api.updateFromWorkout(id,{keys:['order'],goals:{}})).plans[0];
  assert.deepEqual(updated.exercises.map(e => e.id),order);
  assert.deepEqual(updated.circuits,[{position:3,size:2,rounds:3,rest:40}]);
  assert.deepEqual(updated.exercises[0].tempo,original.exercises[4].tempo);
  assert.deepEqual(updated.exercises[1].restPause,original.exercises[3].restPause);
  assert.equal(updated.exercises[2].drops[0].grams,2000);
  assert.equal(updated.exercises[4].guidance,'Outra');
  assert.equal((await api.startWorkout(1)).sets.length,9);
});

for (const action of ['archivePlan','deletePlan']) test('bloqueia atualização após ' + action, async t => {
  const {api} = await fixture(t);
  const {id} = await api.startWorkout(1);
  await api.reorderExercises(id,['b','a']);
  await api.setExerciseSkipped(id,0,true);
  await api.finishWorkout(id,'partial');
  await api[action](1);
  assert.equal((await api.reviewPlan(id)).conflict,true);
  assert.equal(await api.updateFromWorkout(id,{keys:['order'],goals:{}}),null);
  assert.equal((await api.loadHistoryEntry(id)).exercises[0].id,'b');
});

async function finishedReorder(t) {
  const { api, db } = await fixture(t);
  const { id } = await api.startWorkout(1);
  await api.reorderExercises(id, ['b', 'a']);
  await api.setExerciseSkipped(id, 0, true);
  await api.finishWorkout(id, 'partial');
  return { api, db, id };
}

test('rascunho da própria ficha criado após abrir o resumo impede sobrescrita', async t => {
  const { api, id } = await finishedReorder(t);
  const draft = { name: 'Em edição', objective: '', blocks: [] };
  await api.savePlanDraft('plan:2', { draft });
  assert.equal((await api.reviewPlan(id)).conflict, false);
  await api.savePlanDraft('plan:1', { draft });
  assert.equal(await api.updateFromWorkout(id, { keys: ['order'], goals: {} }), null);
  assert.equal((await api.reviewPlan(id)).conflict, true);
  assert.deepEqual(await api.loadPlanDraft('plan:1'), draft);
  assert.equal((await api.loadWorkout()).plans[0].exercises[0].id, 'a');
});

test('referência com IDs de séries trocados não cria remoções fictícias', async t => {
  const { api, db, id } = await finishedReorder(t);
  const base = JSON.parse(db.prepare('SELECT snapshot FROM plan_baseline').get().snapshot);
  [base.setIds.a[0], base.setIds.b[0]] = [base.setIds.b[0], base.setIds.a[0]];
  db.prepare('UPDATE plan_baseline SET snapshot=?').run(JSON.stringify(base));
  assert.equal(await api.reviewPlan(id), null);
  assert.equal(await api.updateFromWorkout(id, {keys:['order'], goals:{}}), null);
});

test('avulsa usa a última meta ainda presente, inclusive após remover a última planejada', async t => {
  const { api, db } = await fixture(t);
  db.exec('UPDATE plan_set SET reps=4 WHERE number=2');
  const { id, sets } = await api.startWorkout(1);
  await api.removeSet(id, sets[1].id);
  await api.saveSet(id, sets[0].id, { kg:'50', reps:'6' }, true);
  await api.addSet(id, 0, sets[0].id);
  await api.finishWorkout(id, 'partial');
  const { diff } = await api.reviewPlan(id);
  const add = diff.changes.find(c => c.key.startsWith('add:'));
  assert.deepEqual(add.goals[0].input, { kg:'', reps:'10' });
});

test('seleção que deixaria uma ocorrência vazia é rejeitada sem consumir a revisão', async t => {
  const { api } = await fixture(t);
  const { id, sets } = await api.startWorkout(1);
  await api.addSet(id, 1, sets[2].id);
  await api.removeSet(id, sets[2].id);
  await api.setExerciseSkipped(id, 0, true);
  await api.finishWorkout(id, 'partial');
  await assert.rejects(api.updateFromWorkout(id, { keys:['remove:' + sets[2].id], goals:{} }));
  const {diff} = await api.reviewPlan(id);
  assert.equal(diff.changes.length, 2);
  assert.equal((await api.loadWorkout()).plans[0].exercises[1].sets[0].grams, 2000);
});

test('metas de outra ficha na referência não podem sobrescrever os dados atuais', async t => {
  const { api, db, id } = await finishedReorder(t);
  db.exec("UPDATE plan_baseline SET snapshot=json_set(snapshot, '$.plan.exercises[0].sets[0].grams', 99000)");
  assert.equal(await api.updateFromWorkout(id, {keys:['order'], goals:{}}), null);
  assert.equal((await api.loadWorkout()).plans[0].exercises[0].sets[0].grams, 1000);
});

test('reabertura rejeita referência incompleta e inversão de IDs dentro da mesma ocorrência', async t => {
  const { db, id } = await finishedReorder(t);
  const snapshot = db.prepare('SELECT snapshot FROM plan_baseline').get().snapshot;
  const write = db.prepare('UPDATE plan_baseline SET snapshot=?');
  const fresh = storage(db);
  const base = JSON.parse(snapshot);
  base.setIds.a.reverse();
  for (const value of [JSON.stringify(base), '{}', '{', '{"plan":null}']) {
    write.run(value);
    assert.equal(await fresh.reviewPlan(id), null);
    assert.equal(await fresh.updateFromWorkout(id, { keys: ['order'], goals: {} }), null);
  }
  assert.equal((await fresh.loadHistoryEntry(id)).exercises[0].id, 'b');
  assert.equal((await fresh.loadWorkout()).plans[0].exercises[0].id, 'a');
  write.run(snapshot);
  assert.equal((await fresh.reviewPlan(id)).conflict, false);
});

test('extras repetidos continuam identificáveis após desmarcar um e reabrir o banco', async t => {
  const { api, db } = await fixture(t);
  const { id } = await api.startWorkout(1);
  const add = async kg => (await api.addExercise(id, 1, {count:'1', kg, reps:'9', rest:'10'})).session.exercises.at(-1);
  const first = await add('1');
  const second = await add('2');
  await api.reorderExercises(id, [second.id, 'a', first.id, 'b']);
  await api.setExerciseSkipped(id, 0, true);
  await api.finishWorkout(id, 'partial');
  const fresh = storage(db);
  const {diff} = await fresh.reviewPlan(id);
  assert.notEqual(diff.changes[0].label, diff.changes[1].label);
  const result = await fresh.updateFromWorkout(id,{keys:[second.id,'order'], goals:{}});
  const rows = result.plans[0].exercises;
  assert.deepEqual(rows.slice(1).map(e => e.id), ['a','b']);
  assert.equal(rows[0].sets[0].grams, 2000);
});

const slow = { descent: 4, bottomPause: 0, ascent: 3, topPause: 0 };
const slowJSON = JSON.stringify(slow);
const replacement = { name: 'Outra', objective: '', blocks: [{ kind: 'exercise', exercise: {
  libraryId: 1, name: 'A', count: '1', rest: '60', sets: [{ kg: '', reps: '8' }], drops: [],
} }] };
function snapshotB02(db) {
  return ['plan','plan_exercise','plan_set','plan_draft','plan_baseline','session','session_exercise','session_set','rest']
    .map(table => db.prepare('SELECT * FROM ' + table + ' ORDER BY rowid').all());
}

for (const archived of [false, true]) test('B02 ficha ' + (archived ? 'arquivada' : 'ativa'), async t => {
  const { api, db } = await fixture(t);
  await api.duplicatePlan(1);
  await api.duplicatePlan(1);
  await api.archivePlan(3);
  if (archived) await api.archivePlan(1);
  db.exec("UPDATE plan_exercise SET tempo='{' WHERE planId=1 AND position=0");
  const before = snapshotB02(db);
  for (const app of [api, storage(db)]) {
    const data = await app.loadWorkout();
    assert.deepEqual(data.plans.map(p => p.id), [2,3]);
    assert.match(data.blockedPlans[0], /Teste.*A/);
    await assert.rejects(app.duplicatePlan(1), /cadência/);
    await assert.rejects(app.deletePlan(1), /cadência/);
    if (!archived) {
      await assert.rejects(app.savePlan(1, replacement), /cadência/);
      await assert.rejects(app.startWorkout(1), /cadência/);
    }
    assert.deepEqual(snapshotB02(db), before);
  }
  const valid = await api.startWorkout(2);
  assert.deepEqual((await storage(db).loadWorkout()).session, valid);
});

for (const ended of [false,true]) test('B02 sessão ' + (ended ? 'finalizada' : 'ativa'), async t => {
  const { api, db } = await fixture(t);
  db.exec("UPDATE plan_exercise SET guidance='Guia'");
  const finish = async () => {
    const s = await api.startWorkout(1);
    await api.saveSet(s.id,s.sets[0].id,{kg:'5',reps:'7'},true);
    await api.finishWorkout(s.id,'partial');
    return s.id;
  };
  const good = await finish();
  const s = await api.startWorkout(1);
  await api.saveExerciseNote(s.id,'a',1,'Nota');
  await api.saveSet(s.id,s.sets[0].id,{kg:'6',reps:'9'},true);
  if (ended) await api.finishWorkout(s.id,'partial');
  db.prepare("UPDATE session_set SET tempo='{' WHERE id=?").run(s.sets[1].id);
  const before = snapshotB02(db);
  for (const app of [api,storage(db)]) {
    const data = await app.loadWorkout();
    assert.equal(data.session,null);
    if (ended) {
      await assert.rejects(app.loadHistoryEntry(s.id), /cadência.*A.*série 2/);
      await assert.rejects(app.updateFromWorkout(s.id,{}), /cadência/);
    } else {
      assert.match(data.blockedSession,/Teste.*A.*série 2/);
      await assert.rejects(app.startWorkout(1), /cadência/);
      await assert.rejects(app.finishWorkout(s.id,'partial'), /cadência/);
    }
    assert.equal((await app.listHistory()).length,ended ? 2 : 1);
    assert.equal((await app.loadHistoryEntry(good)).id,good);
    assert.deepEqual(snapshotB02(db),before);
  }
});

test('B02 fases, limites e várias fichas simultâneas', async t => {
  const { api, db } = await fixture(t);
  const bad = ['', 'null','[]','{}','[4,0,4,0]','false','4', ...[
    {ascent:undefined},{topPause:null},{bottomPause:-1},{descent:0},{ascent:1.5},
    {topPause:1000000000},{descent:'4'},{ascent:true},
  ].map(change => JSON.stringify({...slow,...change})), slowJSON.replace('4','1e999')];
  for (let i=0;i<bad.length;i++) await api.duplicatePlan(1);
  bad.forEach((value,i) => db.prepare('UPDATE plan_exercise SET tempo=? WHERE planId=? AND position=0').run(value,i+2));
  db.prepare('UPDATE plan_exercise SET tempo=? WHERE planId=1 AND position=0').run(slowJSON);
  const before = snapshotB02(db);
  const data = await api.loadWorkout();
  assert.equal(data.blockedPlans.length,bad.length);
  assert.equal(data.plans.length,1);
  assert.deepEqual(data.plans[0].exercises[0].tempo,slow);
  assert.equal(data.plans[0].exercises[1].tempo,null);
  assert.deepEqual(snapshotB02(db),before);
  const s = await api.startWorkout(1);
  assert.deepEqual(s.sets.map(row=>row.tempo),[null,slow,null]);
  db.prepare('UPDATE session_set SET tempo=? WHERE id=?').run(slowJSON,s.sets[0].id);
  assert.ok((await api.loadWorkout()).blockedSession);
});

test('B02 bloqueia cadência combinada com outro método na ficha e na sessão', async t => {
  const { api, db } = await fixture(t);
  const s = await api.startWorkout(1);
  db.prepare('UPDATE plan_exercise SET tempo=? WHERE position=0').run(slowJSON);
  db.prepare('UPDATE session_set SET tempo=? WHERE id=?').run(slowJSON,s.sets[1].id);
  for (const sql of [
    'INSERT INTO plan_drop VALUES (1,0,1,500,8); INSERT INTO session_drop VALUES (2,1,500,8,500,8,NULL)',
    'UPDATE plan_exercise SET restPauseSeconds=15, restPauseBlocks=1 WHERE position=0; UPDATE session_set SET restPauseSeconds=15 WHERE id=2',
    'INSERT INTO plan_circuit VALUES (1,0,2,2,30); INSERT INTO session_circuit VALUES (1,0,2,2,30)',
  ]) {
    db.exec('SAVEPOINT scenario; ' + sql);
    const before = snapshotB02(db);
    const data = await api.loadWorkout();
    assert.equal(data.blockedPlans.length,1);
    assert.ok(data.blockedSession);
    assert.equal(data.blockedPlanId,1);
    assert.deepEqual(snapshotB02(db),before);
    db.exec('ROLLBACK TO scenario; RELEASE scenario');
  }
});

test('B02 preserva rascunho incompleto e recusa objeto incompatível', async t => {
  const { api, db } = await fixture(t);
  const draft = structuredClone(replacement);
  draft.blocks[0].exercise.tempo = { descent: '', bottomPause: '0', ascent: '2', topPause: '0' };
  await api.savePlanDraft('plan:1',{draft});
  assert.deepEqual(await api.loadPlanDraft('plan:1'),draft);
  await assert.rejects(api.savePlan(1,draft),/segundos/);
  draft.blocks[0].exercise.tempo = [];
  db.prepare('UPDATE plan_draft SET content=?').run(JSON.stringify({draft}));
  const before = snapshotB02(db);
  await assert.rejects(api.loadPlanDraft('plan:1'),/cadência/);
  await assert.rejects(api.assignPlan(1,null),/cadência/);
  await assert.rejects(api.savePlan(1,draft),/cadência/);
  assert.deepEqual(snapshotB02(db),before);
});

test('B02 revisão não propaga cadência inválida da referência ou da ficha atual', async t => {
  const { api, db } = await fixture(t);
  const s = await api.startWorkout(1);
  await api.removeSet(s.id,s.sets[0].id);
  await api.saveSet(s.id,s.sets[1].id,{kg:'2',reps:'5'},true);
  await api.finishWorkout(s.id,'partial');
  const { diff } = await api.reviewPlan(s.id);
  const selection = {keys:diff.changes.map(c=>c.key),goals:{}};
  const original = db.prepare('SELECT snapshot FROM plan_baseline').get().snapshot;
  db.exec("UPDATE plan_baseline SET snapshot=json_set(snapshot,'$.plan.exercises[0].tempo',json('[]'))");
  const before = snapshotB02(db);
  await assert.rejects(api.updateFromWorkout(s.id,selection),/cadência/);
  assert.deepEqual(snapshotB02(db),before);
  db.prepare('UPDATE plan_baseline SET snapshot=?').run(original);
  db.exec("UPDATE plan_exercise SET tempo='null' WHERE position=0");
  const stale = snapshotB02(db);
  assert.equal(await api.updateFromWorkout(s.id,selection),null);
  assert.deepEqual(snapshotB02(db),stale);
});

const { Operations } = require('../src/operations.ts');

function controller(refresh = () => {}) {
  const ops = new Operations();
  const failures = [];
  const run = (kind, task, accept = () => {}) =>
    ops.run(kind, task, accept, () => {}, failure => failures.push(failure), refresh);
  return { ops, failures, run };
}

test('A02 leitura permanente permite cancelar e abrir outra ficha sem alterar o rascunho', async t => {
  const { db, api } = await fixture(t);
  db.exec("INSERT INTO plan_draft VALUES ('plan:1','{')");
  const { failures, run, ops } = controller();
  let calls = 0;
  await run('read', () => { calls++; return api.loadPlanDraft('plan:1'); });
  failures[0].retry();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(failures.length, 2);
  failures[1].cancel();
  failures[1].retry();
  assert.equal(ops.busy, false);
  assert.equal(calls, 2);
  let loaded;
  await run('read', () => api.loadPlanDraft('plan:2'), value => { loaded = [value]; });
  assert.ok(loaded);
  assert.equal(db.prepare('SELECT content FROM plan_draft').get().content, '{');
});

test('A02 falha transitória, nova tentativa e resposta obsoleta', async () => {
  const { failures, run, ops } = controller();
  const results = [];
  let attempts = 0;
  await run('read', async () => {
    if (!attempts++) throw Error();
    return 1;
  }, value => results.push(value));
  failures[0].retry();
  await new Promise(resolve => setImmediate(resolve));
  let release;
  const pending = run('read', () => new Promise(resolve => { release = resolve; }), v => results.push(v));
  assert.equal(ops.cancelRead(), true);
  await run('read', async () => 3, v => results.push(v));
  release(2);
  await pending;
  failures[0].retry();
  assert.deepEqual(results, [1, 3]);
  assert.equal(attempts, 2);
});

test('A02 dois toques, duplicação confirmada, falha de interface e de recarga', async t => {
  const { api } = await fixture(t);
  let copies = 0, reloads = 0, library, recovery;
  const { failures, run, ops } = controller(() => {
    recovery = run('refresh', async () => {
      if (!reloads++) throw Error();
      return api.loadWorkout();
    }, data => { library = data; });
  });
  const copy = () => run('write', () => { copies++; return api.duplicatePlan(1); }, () => { throw Error(); });
  const first = copy();
  assert.equal(ops.cancelRead(), false);
  await copy();
  await first;
  await recovery;
  assert.equal(failures[0].kind, 'refresh');
  failures[0].retry();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(copies, 1);
  assert.deepEqual(library.plans.map(p => p.id).sort(), [1, 2]);
});

test('A02 confirmação perdida, verificação indisponível e leitura do recibo na fila', async t => {
  const { db } = await fixture(t);
  let offline = true, commits = 0;
  const api = storage(db, {
    afterCommit() { commits++; throw Error('lost reply'); },
    beforeCheck() { if (offline) throw Error('busy'); },
  });
  let failure;
  await assert.rejects(api.duplicatePlan(1), e => { failure = e; return e instanceof api.UnconfirmedWrite; });
  await assert.rejects(failure.verify(), api.UnconfirmedWrite);
  await assert.rejects(api.duplicatePlan(1));
  offline = false;
  const { copy } = await failure.verify();
  assert.equal(copy.id, 2);
  assert.equal((await api.loadWorkout()).plans.length, 2);
  assert.equal(commits, 1);
  assert.equal((await api.startWorkout(1)).id, 1);
  assert.equal((await api.startWorkout(2)).id, 1);
  assert.equal(db.prepare('SELECT count(*) n FROM session').get().n, 1);
});

test('A02 rollback preserva entrada, prazo e fila, sem repetição automática', async t => {
  const { db, api } = await fixture(t);
  const { id, sets } = await api.startWorkout(1);
  const input = { kg: '12,5', reps: '7' };
  const { run, failures } = controller();
  db.exec("CREATE TRIGGER fail BEFORE INSERT ON rest BEGIN SELECT RAISE(ABORT,'fail'); END");
  const save = () => api.saveSet(id, sets[0].id, input, true);
  let form = input;
  await run('write', save, () => { form = null; });
  assert.equal(failures[0].retry, undefined);
  assert.deepEqual(form, { kg: '12,5', reps: '7' });
  assert.equal((await api.loadWorkout()).session.sets[0].completedAt, null);
  db.exec('DROP TRIGGER fail');
  const { session } = await save();
  assert.equal(session.sets[0].grams, 12500);
  assert.equal(session.sets[0].reps, 7);
  await assert.rejects(api.archivePlan(1), api.WorkoutRuleError);
  assert.deepEqual((await api.loadWorkout()).session.rest, session.rest);
});

test('A02 série e finalização com falha após commit recuperam uma única execução', async t => {
  const { db, api } = await fixture(t);
  const { id, sets } = await api.startWorkout(1);
  let writes = 0, reload;
  const uncertain = storage(db, { afterCommit() { writes++; throw Error('lost reply'); } });
  const { run, failures } = controller(() => { reload = api.loadWorkout(); });
  const broken = () => { throw Error('interface'); };
  await run('write', () => uncertain.saveSet(id, sets[0].id, { kg: '0', reps: '9' }, true), broken);
  const { session } = await reload;
  assert.equal(session.sets[0].grams, 0);
  assert.equal(session.sets[0].reps, 9);
  assert.equal(session.rest.source, sets[0].id);
  assert.deepEqual((await api.loadWorkout()).session.rest, session.rest);
  await run('write', () => uncertain.finishWorkout(id, 'partial'), broken);
  assert.equal((await reload).session, null);
  assert.deepEqual((await api.listHistory()).map(e => [e.id, e.registered]), [[id, 1]]);
  assert.equal(writes, 2);
  assert.deepEqual(failures, []);
});

test('A02 rejeição no commit distingue rollback da confirmação anterior', async t => {
  const { db } = await fixture(t);
  let reject = false;
  const api = storage(db, { beforeCommit() { if (reject) throw Error('rollback'); } });
  const { id, sets } = await api.startWorkout(1);
  reject = true;
  await assert.rejects(api.addSet(id, 0, sets[1].id), /rollback/);
  assert.deepEqual((await api.loadWorkout()).session.sets, sets);
  reject = false;
  assert.equal((await api.addSet(id, 0, sets[1].id)).sets.length, 4);
});

test('A02 falha de confirmação em ficha, edição de sessão e revisão não repete comandos', async t => {
  const { db } = await fixture(t);
  const api = storage(db, { afterCommit() { throw Error('lost reply'); } });
  const draft = { name: 'Nova', objective: '', blocks: [{ kind: 'exercise', exercise: {
    name: 'A', libraryId: 1, guidance: 'Banco', count: '1', sets: [{kg:'', reps:'8'}], rest: '60', drops: [],
  } }] };
  await api.savePlanDraft('new:unassigned', { draft });
  await api.savePlan(undefined, draft, 'new:unassigned');
  assert.equal((await api.loadWorkout()).plans.length, 2);
  await api.archivePlan(2);
  await api.restorePlan(2);
  const { id, sets } = await api.startWorkout(1);
  const added = await api.addSet(id, 0, sets[1].id);
  assert.equal(added.sets.length, 4);
  const removed = await api.removeSet(id, sets[0].id);
  assert.equal(removed.session.sets.length, 3);
  await api.replaceExercise(id, 0, 2);
  const noted = await api.saveExerciseNote(id, 'a', 2, 'Banco 2');
  assert.equal(noted.exercises[0].note, 'Banco 2');
  const {session} = await api.addExercise(id, 1, {count:'1',kg:'0',reps:'9',rest:'40'});
  assert.equal(session.exercises.length, 3);
  await api.saveSet(id, sets[1].id, {kg:'22',reps:'10'}, true);
  await api.finishWorkout(id, 'partial');
  const {diff} = await api.reviewPlan(id);
  const selection = { keys: diff.changes.map(c => c.key), goals: {} };
  const result = await api.updateFromWorkout(id, selection);
  assert.equal(result.plans.find(p => p.id === 1).exercises.length, 3);
  assert.equal(await api.reviewPlan(id), null);
  assert.equal((await api.listHistory()).length, 1);
});

test('A02 iniciar e cancelar a leitura posterior mantém a sessão disponível', async t => {
  const { api } = await fixture(t);
  const { run, failures } = controller();
  let active;
  await run('write', () => api.startWorkout(1), session => { active = session; });
  await run('read', async () => { throw Error(); });
  failures[0].cancel();
  assert.equal((await api.loadWorkout()).session.id, active.id);
  const previous = await api.loadPrevious(active.id);
  assert.ok(previous instanceof Map);
});

test('A03 rascunho inválido fica isolado e protegido inclusive após reabrir', async t => {
  const { db, api } = await fixture(t);
  await api.savePlanDraft('new', { draft: replacement });
  const fresh = storage(db);
  const e = replacement.blocks[0].exercise;
  const saved = blocks => JSON.stringify({draft:{name:'',objective:'',blocks}});
  const single = patch => saved([{kind:'exercise',exercise:{...e,...patch}}]);
  for (const raw of ['{}','{','','null','[]','{"draft":{"name":"","objective":""}}',
    single({count:'2'}), single({sets:[]}), single({guidance:'x'.repeat(501)}),
    single({drops:[{kg:'',reps:'1'}],restPause:{seconds:'1',blocks:'1'}}),
    saved([{kind:'circuit',rest:'',rounds:'',exercises:[null]}]),
    saved([{kind:'circuit',rest:'',rounds:''}]), saved([null]), single({sets:[null]}),
    single({sets:[{kg:0,reps:'1'}]}), single({drops:[{}]}), single({libraryId:1.2}),
    single({restPause:{seconds:''}}), single({guidance:5}), single({id:''}),
    JSON.stringify({draft:replacement,objectiveId:-1})]) {
    db.prepare("INSERT OR REPLACE INTO plan_draft VALUES ('plan:1',?)").run(raw);
    const before = snapshotB02(db);
    for (const command of [()=>fresh.loadPlanDraft('plan:1'),()=>fresh.assignPlan(1,null),
      ()=>fresh.savePlanDraft('plan:1',{draft:replacement}),()=>fresh.savePlan(1,replacement,'plan:1'),
      ()=>fresh.deletePlan(1),()=>fresh.discardPlanDraft('plan:1')])
      await assert.rejects(command(), /rascunho/i);
    assert.deepEqual(snapshotB02(db),before);
    assert.deepEqual(await fresh.loadPlanDraft('new'),replacement);
  }
});

test('A03 referência com elemento incompatível não permite aplicação',async t=>{
  const {db,api,id}=await finishedReorder(t);
  const raw=db.prepare('SELECT snapshot FROM plan_baseline').get().snapshot;
  for(const patch of [b=>b.plan.exercises[0]=null,b=>b.plan.circuits=[null],
    b=>b.plan.circuits=[{position:0,size:3,rounds:2,rest:0}],
    b=>b.plan.exercises[1].position=0,b=>b.plan.exercises[1].id='a',
    b=>b.plan.exercises[0].sets=[null],b=>b.plan.exercises[0].drops=[{}],
    b=>b.plan.exercises[0].restPause={seconds:1},b=>b.plan.exercises[0].rest=-1,
    b=>b.plan.exercises[0].sets[0].grams=0.1,b=>b.setIds=[]]) {
    const b=JSON.parse(raw);
    patch(b);
    db.prepare('UPDATE plan_baseline SET snapshot=?').run(JSON.stringify(b));
    const before=snapshotB02(db);
    assert.equal(await api.reviewPlan(id),null);
    assert.equal(await api.updateFromWorkout(id,{keys:['order'],goals:{}}),null);
    assert.deepEqual(snapshotB02(db),before);
  }
  assert.equal((await api.loadHistoryEntry(id)).exercises[0].id,'b');
});

const legacyRow={id:'x',exercise:0,number:1,kg:'0',reps:'7',done:true};
test('A03 legado incompatível não importa parcialmente',async t=>{
  for(const raw of ['{','','null','[]','{}',...[null,legacyRow,...[{kg:'-1'},{reps:'0'},{done:1},{exercise:4},{id:''}]
    .map(p=>({...legacyRow,id:'y',number:2,...p}))].map(row=>JSON.stringify({startedAt:10,sets:[legacyRow,row]})),
    JSON.stringify({startedAt:-1,sets:[legacyRow]}),
    JSON.stringify({startedAt:10,sets:[legacyRow,{...legacyRow,id:'y'}]}),
    JSON.stringify({startedAt:10,sets:[legacyRow],rest:{source:'x',pausedMs:5,endsAt:50}}),
    JSON.stringify({startedAt:10,sets:[legacyRow],rest:{source:'z',pausedMs:5}})]) {
    const db=new DatabaseSync(':memory:');
    t.after(()=>db.close());
    const data=await storage(db,{prototypeData:raw}).loadWorkout();
    assert.equal(data.session,null);
    assert.match(data.legacyWarning,/anterior/);
    assert.equal(db.prepare('SELECT count(*) n FROM session').get().n,0);
  }
});

test('A03 rascunho parcial, métodos e circuito sobrevivem à serialização e à mudança de objetivo',async t=>{
  const {db,api}=await fixture(t);
  const single = patch => ({kind:'exercise',exercise:{...replacement.blocks[0].exercise,...patch}});
  const draft={name:'',objective:'',blocks:[
    single({count:'',rest:'',sets:[{kg:'0,',reps:''}],guidance:'Banco\n2',restPause:{seconds:'',blocks:''}}),
    single({drops:[{kg:'',reps:''}]}),
    single({tempo:{descent:'',bottomPause:'',ascent:'',topPause:''}}),
    {kind:'circuit',rounds:'',rest:'',exercises:[]},
  ]};
  await api.savePlanDraft('new:unassigned',{draft});
  await api.savePlanDraft('plan:1',{draft});
  const fresh=storage(db);
  assert.deepEqual(await fresh.loadPlanDraft('new:unassigned'),draft);
  db.exec("INSERT INTO objective(id,name,nameKey) VALUES(1,'Teste','teste')");
  await fresh.assignPlan(1,1);
  assert.deepEqual(await fresh.loadPlanDraft('plan:1'),{...draft,objective:'Teste'});
  assert.equal(await fresh.loadPlanDraft('plan:2'),undefined);
});

test('A03 legado esparso, pausa, carga zero e ausente sobrevivem à reabertura',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const prototypeData=JSON.stringify({startedAt:10,sets:[legacyRow,
    {...legacyRow,id:'y',number:2,kg:'',done:false}],rest:{source:'x',pausedMs:1234}});
  const data=await storage(db,{prototypeData}).loadWorkout();
  assert.equal(data.legacyWarning,undefined);
  const {session}=await storage(db,{prototypeData}).loadWorkout();
  assert.equal(session.id,data.session.id);
  assert.equal(session.sets[0].grams,0);
  assert.equal(session.sets[1].grams,null);
  assert.equal(session.sets[1].completedAt,null);
  assert.equal(session.rest.pausedMs,1234);
  assert.equal(db.prepare('SELECT count(*) n FROM session').get().n,1);
});

test('A03 revisão distingue ausência, falha de leitura e referência válida',async t=>{
  const {db,api,id}=await finishedReorder(t);
  assert.equal((await api.reviewPlan(id,true)).conflict,false);
  for(const raw of ['','{','null','[]','{}']){
    db.prepare('UPDATE plan_baseline SET snapshot=?').run(raw);
    await assert.rejects(api.reviewPlan(id,true),/referência/);
    assert.equal(await api.updateFromWorkout(id,{keys:['order'],goals:{}}),null);
  }
  db.exec('DELETE FROM plan_baseline');
  assert.equal(await api.reviewPlan(id,true),null);
});

test('A03 falha ao importar reverte o lote e permite retomar da fonte intacta',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const prototypeData=JSON.stringify({startedAt:100,sets:[legacyRow,
    {...legacyRow,id:'z',number:3,kg:'2,5'}],rest:{source:'z',endsAt:Date.now()+60000}});
  let fail=true;
  const api=storage(db,{prototypeData,beforeCommit(){
    if(fail) throw Error('interrupção');
  }});
  await assert.rejects(api.loadWorkout(),/interrupção/);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version,0);
  assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='session'").get().n,0);
  fail=false;
  const {session}=await api.loadWorkout();
  assert.equal(session.sets[2].grams,2500);
  assert.equal(session.rest.source,session.sets[2].id);
  assert.equal(session.rest.endsAt,JSON.parse(prototypeData).rest.endsAt);
});
