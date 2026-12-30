const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { mkdtempSync, rmSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { storage, comparisonModules, memoryDatabase } = require('./sqlite.cjs');
const { seedHistory, extendHistory, interleaveHistory, rankingInputs, recordWindowInputs, firstId } = require('./history-fixture.cjs');
const { loadSource } = require('./load-source.cjs');
const workout = require('../src/workout.ts');
const theme = require('../src/theme.ts');
const { calendarFrequency, dayStart, periodTotals, volumeText } = require('../src/progress.ts');
const { spokenDuration, watchRestDeadline } = require('../src/restClock.ts');
const { DraftWrites } = require('../src/draftWrites.ts');
const { reorderWindow } = require('../src/reorderWindow.ts');
const { Operations } = require('../src/operations.ts');
const { previewPlan } = comparisonModules()['./planChanges'];

function reviewScreen(review, selection) {
  const render = (type, props) => typeof type === 'function' ? type(props) : {type, ...props};
  let firstState = true;
  const modules = {
    'react/jsx-runtime':{jsx:render, jsxs:render},
    react:{useState(value) {
      const state = firstState ? review : value;
      firstState = false;
      return [state, () => {}];
    }, useEffect:() => {}},
    'react-native':{View:'View', StyleSheet:{create:styles => styles}},
    './ui':{Copy:'Copy', Heading:'Heading', Field:'Field', Touch:'Touch', Button:'Button'},
    './theme':{colors:{}, fonts:{}, radius:{}, size:{}},
    './workout':workout, './planChanges':{previewPlan}, './storage':{},
  };
  const exports = loadSource(require.resolve('../src/PlanReview.tsx'), name => modules[name]);
  return exports.PlanReview({selection, busy:false});
}

function renderedText(node) {
  if (Array.isArray(node)) return node.map(renderedText).join('');
  if (node && typeof node === 'object') return renderedText(node.children);
  return typeof node === 'string' || typeof node === 'number' ? String(node) : '';
}

function file(t) {
  // Keep rest deadlines independent of machine speed and pauses in the runner.
  t.mock.timers.enable({apis:['Date'], now:1700000000000});
  const dir = mkdtempSync(join(tmpdir(), 'anilho-test-'));
  const path = join(dir, 'fixture.db');
  let db = new DatabaseSync(path);
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const rows = sql => db.prepare(sql).all();
  return {
    get db() { return db; }, rows,
    open(options) {
      db.close();
      db = new DatabaseSync(path);
      return storage(db, options);
    },
    check(version = 21) {
      assert.equal(rows('pragma user_version')[0].user_version, version);
      assert.equal(rows('pragma integrity_check')[0].integrity_check, 'ok');
      assert.deepEqual(rows('pragma foreign_key_check'), []);
    },
  };
}

const prototypeData = JSON.stringify({
  startedAt: 1000, sets: [{ id:'s', exercise:0, number:1, done:true, kg:'40', reps:'7' }],
  rest: { source:'s', pausedMs:30000 },
});
for (const stopAt of [12,15]) test('M' + stopAt + ' migração interrompida em arquivo', async t => {
  const f = file(t);
  await assert.rejects(f.open({stopAt, prototypeData}).loadWorkout(), /fixture ready/);
  f.db.exec(`
    INSERT INTO plan(id,name,division,objective) VALUES(9,'Livre','','');
    INSERT INTO plan_exercise(planId,position,id,name,detail,rest,libraryId)
      SELECT 9,0,'livre',name,'',60,libraryId FROM session_exercise WHERE position=0;
    INSERT INTO plan_set VALUES(9,0,1,0,8);
    INSERT INTO session(id,planId,name,division,objective,startedAt,endedAt) VALUES(8,9,'Livre','','',1,500);
    INSERT INTO session_exercise(sessionId,position,id,name,detail,rest,libraryId)
      SELECT 8,0,id,name,'',rest,libraryId FROM plan_exercise WHERE planId=9;
    INSERT INTO session_set(sessionId,exercise,number,grams,reps,completedAt) VALUES(8,0,1,0,8,300);
    INSERT INTO plan_draft VALUES ('new:2','{'),('new:3','[]'),('new:4','{"draft":null}');
  `);
  if (stopAt === 15) f.db.exec("INSERT INTO plan(id,name,division,objective,archivedAt) VALUES(10,'Arquivo','','',123)");
  const snapshot = () => [
    'SELECT id,name,objectiveId FROM plan ORDER BY id',
    'SELECT scope,hex(content) FROM plan_draft ORDER BY scope',
    'SELECT * FROM plan_set ORDER BY 1,2,3',
    'SELECT id,sessionId,exercise,number,grams,reps,completedAt FROM session_set ORDER BY id',
    'SELECT * FROM rest',
  ].map(f.rows);
  const before = snapshot();
  assert.deepEqual(before[0].map(p=>p.id), stopAt===12 ? [1,9] : [9,10]);
  assert.equal(before[1].length,3);
  assert.equal(before[3].length,10);
  await assert.rejects(f.open({beforeCommit(){ throw Error('M rollback'); }}).loadWorkout(), /M rollback/);
  f.check(stopAt);
  assert.deepEqual(snapshot(),before);
  for (let n=0;n<2;n++) {
    const api = f.open();
    const state = await api.loadWorkout();
    f.check();
    assert.deepEqual(snapshot(),before);
    assert.equal(state.session.rest.pausedMs,30000);
    assert.equal(state.plans.find(p=>p.id===9).objectiveId,null);
    if (stopAt===15) assert.equal(state.plans.find(p=>p.id===10).archivedAt,123);
    assert.equal((await api.loadHistoryEntry(8)).sets[0].grams,0);
    for (const scope of ['new:2','new:3','new:4']) await assert.rejects(api.discardPlanDraft(scope),api.WorkoutRuleError);
  }
});

const input = (kg='4', reps='8') => ({kg,reps});
const single = (libraryId, method={}, count=1) => ({ kind:'exercise', exercise:{
  libraryId, name:'E'+libraryId, guidance:'Guia '+libraryId, count:String(count),
  sets:Array.from({length:count},()=>input()), rest:'60', drops:[], ...method,
}});
const plan = (name, blocks=[single(1),single(2)]) => ({name,objective:'Base',blocks});

const loadError = 'Informe uma carga válida em kg, com até três casas decimais.';
const repsError = 'Informe um número inteiro de repetições maior que zero.';

test('F05 cargas válidas preservam gramas e apresentação em kg', () => {
  const cases = [
    ['', null, ''], [' \t ', null, ''], ['0', 0, '0'], ['0.000', 0, '0'],
    ['10', 10000, '10'], ['00010', 10000, '10'],
    ['10,5', 10500, '10,5'], ['10.5', 10500, '10,5'],
    ['10,05', 10050, '10,05'], ['10.050', 10050, '10,05'],
    ['10,125', 10125, '10,125'], ['10.125', 10125, '10,125'],
    ['0,001', 1, '0,001'], ['0,010', 10, '0,01'], ['0,100', 100, '0,1'],
    ['  1.005\t', 1005, '1,005'], ['1,001', 1001, '1,001'],
    ['9007199254740.990', 9007199254740990, '9007199254740,99'],
    ['9007199254740,991', 9007199254740991, '9007199254740,991'],
  ];
  for (const [kg, grams, display] of cases) {
    const label = JSON.stringify(kg);
    assert.equal(workout.validateSet(kg, '8'), null, label);
    assert.deepEqual(workout.parseSet(input(kg)), {grams, reps:8}, label);
    assert.equal(workout.formatKg(grams), display, label);
    assert.deepEqual(workout.parseSet(input(display)), {grams, reps:8}, label);
  }
  assert.equal(workout.formatSet({grams:null, reps:8}), '8 rep.');
  assert.equal(workout.formatSet({grams:0, reps:8}), '0 kg × 8 rep.');
});

test('F05 cargas inválidas são recusadas sem normalização silenciosa', () => {
  for (const kg of [
    '-1', '-0', 'abc', '+2', '10 kg', '1#', '1,,2', '1..2', '1,2.3', '1.2,3',
    '1,0000', '0.0001', '1,', '1.', ',5', '.5', ',', '1e2', 'NaN', 'Infinity',
    '1 0', '1, 5', '9007199254740.992', '9007199254741', '9'.repeat(1000),
  ]) {
    assert.equal(workout.validateSet(kg, '8'), loadError, JSON.stringify(kg));
    assert.throws(() => workout.parseSet(input(kg)), {message:loadError}, JSON.stringify(kg));
  }
});

test('F05 repetições exigem inteiros positivos seguros', () => {
  for (const [reps, expected] of [
    ['1', 1], ['12', 12], ['  007\t', 7], ['999999999', 999999999],
    ['9007199254740990', 9007199254740990], ['9007199254740991', 9007199254740991],
  ]) {
    assert.equal(workout.validateSet('0', reps), null, reps);
    assert.deepEqual(workout.parseSet(input('0', reps)), {grams:0, reps:expected}, reps);
  }
  for (const reps of ['', ' ', '0', '-1', '1,0', '1.0', 'abc', '1e2', '+1', '1 2', '9007199254740992']) {
    assert.equal(workout.validateSet('0', reps), repsError, JSON.stringify(reps));
    assert.throws(() => workout.parseSet(input('0', reps)), {message:repsError}, JSON.stringify(reps));
  }
});

test('F05 metas e registros preservam NULL, zero e gramas inteiros após reabrir', async t => {
  const {api, f} = await setup(t);
  const goals = [input(''), input('0,000'), input('1.001'), input('9007199254740,991', '1')];
  await api.savePlan(1, plan('A', [single(1, {sets:goals, rest:'0'}, goals.length)]));
  const session = await api.startWorkout(1);
  // Execute em ordem diferente da prescrição para distinguir a última conclusão.
  for (const i of [0, 1, 3, 2]) {
    await api.saveSet(session.id, session.sets[i].id, goals[i], true);
    t.mock.timers.tick(1);
  }
  await api.finishWorkout(session.id, 'complete');

  const reopened = f.open();
  const expected = [[null, 8], [0, 8], [1001, 8], [9007199254740991, 1]];
  for (const table of ['plan_set', 'session_set']) {
    const rows = f.rows(`SELECT grams, reps, typeof(grams) AS kind FROM ${table} ORDER BY number`);
    assert.deepEqual(rows.map(row => [row.grams, row.reps, row.kind]), [
      [null, 8, 'null'], [0, 8, 'integer'], [1001, 8, 'integer'], [9007199254740991, 1, 'integer'],
    ]);
  }
  const detail = await reopened.loadHistoryEntry(session.id);
  assert.deepEqual(detail.sets.map(set => [set.grams, set.reps]), expected);
  assert.deepEqual(detail.sets.map(set => [set.targetGrams, set.targetReps]), expected);
  const {entries, record} = await reopened.listExerciseHistory(1);
  assert.deepEqual(entries.map(entry => entry.id), [session.id]);
  assert.deepEqual(entries[0].sets.map(set => [set.grams, set.reps]), expected);
  assert.equal(record.grams, 9007199254740991);
  const display = detail.sets.map(set => workout.formatKg(set.grams));
  assert.deepEqual(display, ['', '0', '1,001', '9007199254740,991']);
  assert.deepEqual(display.map(kg => workout.parseSet(input(kg)).grams), [null, 0, 1001, 9007199254740991]);
  const next = await reopened.startWorkout(1);
  assert.deepEqual(next.sets.map(set => [set.targetGrams, set.targetReps]), expected);
  assert.deepEqual((await reopened.loadPrevious(next.id)).get(1), {grams:1001, reps:8, note:null});
  assert.deepEqual({...await reopened.lastTraditionalSet(1)}, {grams:1001, reps:8});
  f.check();
});

test('F05 recusa metas e registros inválidos e preserva a precisão nas reduções', async t => {
  const {api, f} = await setup(t);
  const original = (await api.loadWorkout()).plans;
  for (const [values, error] of [
    [input('1,0001'), /carga válida/],
    [input('10', '0'), /repetições maior que zero/],
    [input('10', '1000000000'), /999\.999\.999/],
  ]) {
    await assert.rejects(api.savePlan(1, plan('A', [single(1, {sets:[values]})])), error);
    assert.deepEqual((await api.loadWorkout()).plans, original);
  }
  await assert.rejects(api.savePlan(1, plan('A', [single(1, {drops:[input('1,')]})])), /redução 1.*carga válida/);
  await api.savePlan(1, plan('A', [single(1, {sets:[input('1,005','3')], drops:[input('0.010','2')], rest:'0'})]));
  const session = await api.startWorkout(1);
  const id = session.sets[0].id;
  await assert.rejects(api.saveSet(session.id, id, input('1,'), false), {message:loadError});
  await assert.rejects(api.saveSet(session.id, id, input('0', '9007199254740992'), true), {message:repsError});
  assert.deepEqual((await api.loadWorkout()).session, session);
  await api.saveSet(session.id, id, input('1,005','3'), true);
  const pending = (await api.loadWorkout()).session;
  await assert.rejects(api.saveSet(session.id, id, input('0.0001','2'), true, 1), {message:loadError});
  assert.deepEqual((await api.loadWorkout()).session, pending);
  await api.saveSet(session.id, id, input('0.010','2'), true, 1);
  const reopened = f.open();
  const {sets:[set]} = (await reopened.loadWorkout()).session;
  assert.deepEqual([set.grams, set.reps, set.targetGrams, set.targetReps], [1005, 3, 1005, 3]);
  assert.deepEqual(set.drops.map(step => [step.grams, step.reps]), [[10, 2]]);
  const report = await reopened.finishWorkout(session.id, 'complete');
  assert.equal(report.repetitions, 5);
  assert.equal(report.volume, 3035);
  assert.equal(volumeText(report.volume), '3,035 kg');
  assert.equal((await reopened.listExerciseHistory(1)).entries.length, 0);
  f.check();
});

test('F05 distingue volumes consecutivos no limite seguro', () => {
  assert.equal(volumeText(9007199254740990), '9.007.199.254.740,99 kg');
  assert.equal(volumeText(Number.MAX_SAFE_INTEGER), '9.007.199.254.740,991 kg');
});

test('F05 formata volumes inteiros em pt-BR com precisão de um grama', () => {
  for (const [grams, expected] of [
    [0, '0 kg'],
    [-0, '-0 kg'],
    [1, '0,001 kg'],
    [10, '0,01 kg'],
    [100, '0,1 kg'],
    [999, '0,999 kg'],
    [1000, '1 kg'],
    [1001, '1,001 kg'],
    [1010, '1,01 kg'],
    [1100, '1,1 kg'],
    [1500, '1,5 kg'],
    [3035, '3,035 kg'],
    [1000000, '1.000 kg'],
    [12500500, '12.500,5 kg'],
    [-1, '-0,001 kg'],
    [-Number.MAX_SAFE_INTEGER, '-9.007.199.254.740,991 kg'],
  ]) {
    assert.equal(volumeText(grams), expected, `volume em gramas: ${grams}`);
  }
});

test('F05 preserva a formatação de valores fracionários e fora da faixa segura', () => {
  for (const [grams, expected] of [
    [0.49, '0 kg'],
    [0.5, '0,001 kg'],
    [1000.5, '1,001 kg'],
    [-1000.5, '-1,001 kg'],
    [9007199254740992, '9.007.199.254.740,992 kg'],
  ]) {
    assert.equal(volumeText(grams), expected, `volume em gramas: ${grams}`);
  }
});

for (const version of [12, 20]) {
  test(`F01 v${version} preserva histórico paginado, rascunho e prazo de descanso em arquivo`, async t => {
    const f = file(t);
    await assert.rejects(f.open({stopAt:version}).loadWorkout(), /fixture ready/);
    const draft = {name:'  Rascunho F01  ', objective:'', blocks:[single(1, {guidance:undefined, sets:[input('1,','')]})]};
    const deadline = Date.now() + 90000;
    f.db.exec(`
      INSERT INTO exercise_library(id,name,nameKey,origin) VALUES(1,'E1','e1','local');
      INSERT INTO plan(id,name,division,objective) VALUES(40,'F01 Livre','','');
      INSERT INTO plan_exercise(planId,position,id,name,detail,rest,libraryId)
        VALUES(40,0,'livre','E1','',90,1);
      INSERT INTO plan_set(planId,exercise,number,grams,reps)
        VALUES(40,0,1,0,8),(40,0,2,NULL,8);
      WITH RECURSIVE ids(id) AS (VALUES(1) UNION ALL SELECT id+1 FROM ids WHERE id<120)
      INSERT INTO session(id,planId,name,division,objective,startedAt,endedAt)
        SELECT id,40,'F01 Livre','','',id*1000,id*1000+500 FROM ids;
      INSERT INTO session(id,planId,name,division,objective,startedAt)
        VALUES(121,40,'F01 Livre','','',${Date.now()});
      INSERT INTO session_exercise(sessionId,position,id,name,detail,rest,libraryId)
        SELECT id,0,'livre','E1','',90,1 FROM session;
      INSERT INTO session_set(sessionId,exercise,number,targetGrams,targetReps,grams,reps,completedAt)
        SELECT id,0,1,0,8,0,8,COALESCE(endedAt,startedAt) FROM session ORDER BY id;
      INSERT INTO session_set(sessionId,exercise,number,targetReps,reps) VALUES(121,0,2,8,8);
      INSERT INTO rest(sessionId,source,endsAt) VALUES(121,121,${deadline});
    `);
    f.db.prepare('INSERT INTO plan_draft(scope,content) VALUES (?,?)').run('plan:40', JSON.stringify({draft}));
    if (version === 20) f.db.exec(`
      INSERT INTO plan(id,name,division,objective,archivedAt) VALUES(41,'Arquivo F01','','',150);
      UPDATE plan_exercise SET guidance='Guia F01' WHERE planId=40;
      UPDATE session_exercise SET guidance='Guia F01', note='Nota F01' WHERE sessionId=121;
    `);
    const snapshot = () => [
      'SELECT id,name,objectiveId FROM plan ORDER BY id',
      'SELECT * FROM plan_set ORDER BY number',
      'SELECT id,planId,startedAt,endedAt FROM session ORDER BY id',
      'SELECT sessionId,position,id,libraryId FROM session_exercise ORDER BY sessionId,position',
      'SELECT id,sessionId,exercise,number,targetGrams,grams,reps,completedAt FROM session_set ORDER BY id',
      'SELECT * FROM rest',
      'SELECT scope,hex(content) FROM plan_draft',
    ].map(f.rows);
    f.check(version);
    const before = snapshot();
    if (version === 20) {
      await assert.rejects(f.open({beforeCommit() { throw Error('F01 rollback'); }}).loadWorkoutStart(), /F01 rollback/);
      f.check(version);
      assert.deepEqual(snapshot(), before);
      assert.deepEqual(f.rows("SELECT name FROM sqlite_master WHERE name='plan_baseline' OR name GLOB 'invalidate_*'"), []);
    }
    const expectedDraft = JSON.parse(JSON.stringify(draft));
    for (let opening = 0; opening < 2; opening++) {
      const api = f.open();
      const state = await api.loadWorkout();
      f.check();
      assert.deepEqual(snapshot(), before);
      assert.equal(state.session.id, 121);
      assert.equal(state.session.rest.source, 121);
      assert.equal(state.session.rest.endsAt, deadline);
      assert.equal(state.session.exercises[0].guidance, version === 20 ? 'Guia F01' : null);
      assert.equal(state.session.exercises[0].note, version === 20 ? 'Nota F01' : null);
      assert.deepEqual(await api.loadPlanDraft('plan:40'), expectedDraft);
      const historyIds = (await api.listHistoryIndex()).map(entry => entry.id);
      assert.deepEqual(historyIds, Array.from({length:120}, (_, i) => 120-i));
      for (let offset = 0; offset < historyIds.length; offset += 30) {
        const page = historyIds.slice(offset, offset + 30);
        assert.deepEqual((await api.loadHistoryPage(page)).map(entry => entry.id), page);
      }
      assert.equal((await api.loadHistoryEntry(1)).sets[0].grams, 0);
      assert.deepEqual(f.rows('SELECT sessionId FROM plan_baseline'), []);
      if (version === 20) assert.equal((await api.loadArchivedPlans()).plans[0].id, 41);
    }
  });
}

async function setup(t, options) {
  const f = file(t);
  const api = f.open(options);
  const state = await api.loadWorkout();
  assert.deepEqual(state.plans,[]);
  f.check();
  f.db.exec("INSERT INTO exercise_library(id,name,nameKey,origin) VALUES(1,'E1','e1','local'),(2,'E2','e2','local'),(3,'E3','e3','local')");
  await api.saveObjective(undefined,'Base');
  await api.savePlan(undefined,plan('A'));
  return {api,f};
}

test('RE01 prévia combinada corresponde à ficha reaberta', async t => {
  const {api,f} = await setup(t);
  const station = {libraryId:2, name:'E2', guidance:'Controle', ...input('0','7')};
  const circuit = {kind:'circuit', rounds:'3', rest:'40', exercises:[station, station]};
  const [original] = (await api.savePlan(1, plan('A', [
    single(1, {}, 2), single(1), circuit,
  ]))).plans;
  const {id, exercises:[a,b,c,d], sets} = await api.startWorkout(1);
  await api.replaceExercise(id, a.position, 3);
  await api.removeSet(id, sets[0].id);
  const added = await api.addSet(id, a.position, sets[1].id);
  const avulsa = added.sets.find(s => s.exercise === a.position && s.number === 2);
  await api.saveSet(id, avulsa.id, input('99','5'), true);
  const {session} = await api.addExercise(id, 1, {count:'1', ...input('0','9'), rest:'30'});
  const extra = session.exercises.at(-1);
  await api.reorderExercises(id, [c.id,d.id,extra.id,b.id,a.id]);
  await api.finishWorkout(id, 'partial');
  const history = await api.loadHistoryEntry(id);
  const review = await api.reviewPlan(id);
  const {diff} = review;
  const goals = {[avulsa.id]:input('2,5','11')};
  const empty = previewPlan(diff, {keys:[], goals});
  assert.equal(empty.effective, false);
  assert.deepEqual(empty.draft.blocks, [...diff.blocks.values()]);
  await assert.rejects(api.updateFromWorkout(id, {keys:[], goals}), /Selecione uma alteração/);

  const keys = diff.changes.map(change => change.key);
  for (const [invalidGoal, error] of [
    [input('2,5001', '11'), /carga válida/],
    [input('2,5', '1000000000'), /999\.999\.999/],
  ]) {
    const invalid = {keys, goals:{[avulsa.id]:invalidGoal}};
    assert.match(previewPlan(diff, invalid).error, error);
    await assert.rejects(api.updateFromWorkout(id, invalid), error);
    assert.deepEqual((await api.loadWorkout()).plans[0], original);
    assert.deepEqual(await api.loadHistoryEntry(id), history);
  }
  const addLabel = diff.changes.find(change => change.key === 'add:' + avulsa.id).label;
  assert.match(addLabel, /^Posição original 1 · adicionar série/);
  const selection = {keys, goals};
  const full = previewPlan(diff, selection);
  assert.equal(full.error, null);
  assert.deepEqual(full.order, [c.id,extra.id,b.id,a.id]);
  assert.deepEqual(full.draft.blocks.at(-1).exercise.sets, [input('','8'), goals[avulsa.id]]);
  assert.equal(full.draft.blocks.at(-1).exercise.name, 'E3');
  assert.equal(full.draft.blocks.at(-1).exercise.guidance, undefined);
  const screen = reviewScreen(review, selection);
  const [before, after] = renderedText(screen).split('Antes · Ficha original')[1].split('Depois · Com a seleção');
  assert.match(before, /Posição original 1 · E1.*Série 2 · 8 rep\. · 4 kg.*Orientação: Guia 1/);
  assert.match(after, /Posição na prévia 2 · Posição original 4 · E2 · 7 rep\. · 0 kg · Orientação: Controle/);
  assert.match(after, /Posição na prévia 3 · Extra 1 · E1/);
  assert.match(after, /Posição na prévia 4 · Posição original 2 · E1/);
  assert.match(after, /Posição na prévia 5 · Posição original 1 · E3.*Série 2 · 11 rep\. · 2,5 kg/);
  const addedChoice = screen.children[2].map(choice => choice.children[0]).find(node => node.accessibilityLabel === addLabel);
  assert.equal(addedChoice.accessibilityRole, 'checkbox');
  assert.equal(addedChoice.accessibilityState.checked, true);
  const initialScreen = reviewScreen(review);
  assert.match(renderedText(initialScreen), /Igual à ficha original/);
  assert.equal(initialScreen.children.find(node => node?.label === 'Atualizar ficha').disabled, true);

  const partial = previewPlan(diff, {keys:keys.filter(key => key !== extra.id && key !== 'replace:' + a.id), goals});
  assert.deepEqual(partial.order, [c.id,b.id,a.id]);
  assert.equal(partial.draft.blocks.at(-1).exercise.guidance, 'Guia 1');
  assert.deepEqual(partial.draft.blocks.at(-1).exercise.sets, [input(), goals[avulsa.id]]);
  const withoutAddition = previewPlan(diff, {keys:keys.filter(key => key !== 'add:' + avulsa.id), goals});
  assert.deepEqual(withoutAddition.draft.blocks.at(-1).exercise.sets, [input('','8')]);
  assert.deepEqual((await api.loadWorkout()).plans[0], original);

  await api.updateFromWorkout(id, selection);
  const reopened = f.open();
  const [persisted] = (await reopened.loadWorkout()).plans;
  const expected = full.draft.blocks.flatMap(block => block.kind === 'circuit'
    ? block.exercises.map(entry => ({entry, rest:0, sets:[entry]}))
    : [{entry:block.exercise, rest:Number(block.exercise.rest), sets:block.exercise.sets}]);
  assert.deepEqual(persisted.exercises.map(e => [e.libraryId,e.name,e.guidance,e.rest,e.sets.map(({grams,reps}) => ({grams,reps}))]),
    expected.map(({entry, rest, sets}) => [entry.libraryId,entry.name,entry.guidance || null,rest,sets.map(workout.parseSet)]));
  assert.deepEqual(persisted.circuits, [{position:0,size:2,rounds:3,rest:40}]);
  assert.deepEqual(persisted.exercises.slice(0,2).map(e => e.id), [c.id,d.id]);
  assert.equal(persisted.exercises[3].id, b.id);
  assert.deepEqual(await reopened.loadHistoryEntry(id), history);
  assert.equal(await reopened.reviewPlan(id), null);
});

function loadHistoryPoints() {
  const modules = {
    react: {},
    'react/jsx-runtime': {},
    'react-native': { StyleSheet: { create: styles => styles } },
    'react-native-svg': {},
    './theme': theme,
    './ui': {},
    './progress': { volumeText },
    './workout': workout,
  };
  return loadSource(require.resolve('../src/ExerciseHistoryChart.tsx'), name => modules[name]).historyPoints;
}

test('F treino parcial preserva revisão, referências da ficha e métricas após substituição',async t=>{
  let {api,f}=await setup(t);
  await api.savePlan(undefined,plan('B',[single(3)]));
  await api.setAutoSequence(1,true);
  const first=await api.startWorkout(2);
  await api.saveSet(first.id,first.sets[0].id,input('0'),true);
  await api.finishWorkout(first.id,'partial');
  t.mock.timers.tick(1000);
  const {id,sets,exercises:[a,b]}=await api.startWorkout(1);
  await api.saveSet(id,sets[1].id,input(''),true);
  const {session:changed}=await api.replaceExercise(id,0,3);
  assert.equal(changed.exercises[0].guidance,null);
  assert.equal(changed.sets[0].grams,null);
  const added=await api.addSet(id,0,sets[0].id);
  const avulsa=added.sets.find(s=>s.exercise===0 && s.number===2);
  const removed=await api.removeSet(id,sets[0].id);
  assert.deepEqual((await removed.restore()).sets,added.sets);
  await api.saveSet(id,sets[0].id,input('99'),false);
  const {personalRecord,session}=await api.saveSet(id,avulsa.id,input('32,5','9'),true);
  assert.equal(personalRecord,true);
  assert.ok(session.rest);
  await api.saveExerciseNote(id,a.id,3,'Nota');
  const extra=(await api.addExercise(id,1,{count:'1',...input(),rest:'30'})).session.exercises.at(-1);
  assert.equal((await api.setExerciseSkipped(id,extra.position,true)).exercises.at(-1).skipped,1);
  await api.setExerciseSkipped(id,extra.position,false);
  const moved=await api.reorderExercises(id,[extra.id,b.id,a.id]);
  assert.deepEqual(moved.rest,session.rest);
  api=f.open();
  assert.deepEqual((await api.loadWorkout()).session,moved);
  const report=await api.finishWorkout(id,'partial');
  assert.equal(report.volume,292500);
  assert.equal(report.repetitions,17);
  assert.deepEqual(report.records.map(r=>[r.libraryId,r.grams]),[[3,32500]]);
  const history=await api.loadHistoryEntry(id);
  assert.equal(history.exercises[1].guidance,'Guia 2');
  assert.equal(history.exercises[2].note,'Nota');
  const state=await api.loadWorkout();
  assert.equal(workout.suggestPlan(state.plans,state.activity,state.objectives[0]).id,2);
  const {diff}=await api.reviewPlan(id);
  const unchanged = { keys: [], goals: {} };
  const beforeReview = state.plans.find(plan => plan.id === 1);
  await assert.rejects(api.updateFromWorkout(id, unchanged), /Selecione uma alteração/);
  assert.deepEqual((await api.loadWorkout()).plans.find(plan => plan.id === 1), beforeReview);
  assert.deepEqual(await api.loadHistoryEntry(id), history);
  const selection={
    keys:diff.changes.map(c=>c.key).filter(k=>k!==extra.id),
    goals:{ [avulsa.id]: input('0','11') },
  };
  const results=await Promise.all([api.updateFromWorkout(id,selection),api.updateFromWorkout(id,selection)]);
  assert.ok(results[0]);
  assert.equal(results[1],null);
  api=f.open();
  assert.deepEqual(await api.loadHistoryEntry(id),history);
  const next=await api.startWorkout(1);
  t.mock.timers.tick(1000);
  assert.deepEqual(next.exercises.map(e=>[e.libraryId,e.guidance,e.note]),[[2,'Guia 2',null],[3,null,null]]);
  assert.deepEqual(next.sets.map(s=>[s.targetGrams,s.targetReps]),[[4000,8],[null,8],[0,11]]);
  assert.deepEqual((await api.loadPrevious(next.id)).get(3),{grams:32500,reps:9,note:'Nota'});
  await api.setExerciseSkipped(next.id,0,true);
  await api.finishWorkout(next.id,'partial');
  assert.equal((await api.listHistory()).length,3);
  assert.deepEqual((await api.loadWorkout()).last,state.last);
  assert.deepEqual({...await api.lastTraditionalSet(3)},{grams:32500,reps:9});
  assert.equal((await api.listExerciseHistory(1)).entries.length,0);
  const points=loadHistoryPoints();
  const blank=await api.listExerciseHistory(2);
  assert.deepEqual(points(blank.entries,'load'),[]);
  assert.deepEqual(points(blank.entries,'reps').map(p=>p.value),[8]);
  const {entries,record,notes}=await api.listExerciseHistory(3);
  assert.equal(record.grams,32500);
  assert.equal(notes[0].note,'Nota');
  for(const [metric,values] of Object.entries({load:[0,32500],reps:[8,9],volume:[0,292500]}))
    assert.deepEqual(points(entries,metric).map(p=>p.value),values);
  f.check();
});

for (const scenario of ['drop set', 'rest-pause', 'sem nota', 'empate', 'interrompida']) {
  test('C01 observação da última série completa intercalada — ' + scenario, async t => {
    const {api, f} = await setup(t);
    const pause = scenario === 'rest-pause';
    const method = pause ? {restPause:{seconds:'30', blocks:'2'}} : {drops:[input('3','2')]};
    await api.savePlan(1, plan('A', [single(1, method), single(1)]));
    const {id, exercises:[a,b], sets:[first,second]} = await api.startWorkout(1);
    assert.ok(first.id < second.id);
    if (scenario !== 'sem nota') await api.saveExerciseNote(id, a.id, 1, 'A');
    await api.saveExerciseNote(id, b.id, 1, 'B');
    await api.saveSet(id, first.id, input(), true);
    if (pause) {
      t.mock.timers.tick(30001);
      await api.saveSet(id, first.id, input('4','3'), true, 1);
    }
    await api.setExerciseSkipped(id, a.position, true);
    t.mock.timers.tick(30001);
    await api.saveSet(id, second.id, input('5','4'), true);
    await api.setExerciseSkipped(id, a.position, false);
    if (scenario !== 'empate') t.mock.timers.tick(1000);
    if (scenario === 'interrompida') await api.stopMethodSet(id, first.id);
    else await api.saveSet(id, first.id, input('3','2'), true, pause ? 2 : 1);
    const report = await api.finishWorkout(id, 'complete');
    assert.equal(report.done, scenario === 'interrompida' ? 1 : 2);

    const reopened = f.open();
    const next = await reopened.startWorkout(1);
    const note = scenario === 'sem nota' ? null
      : scenario === 'empate' || scenario === 'interrompida' ? 'B' : 'A';
    assert.deepEqual((await reopened.loadPrevious(next.id)).get(1), {grams:5000, reps:4, note});
    f.check();
  });
}

test('C02 dias só com pulados continuam consultáveis sem aumentar a frequência', async t => {
  const {api, f} = await setup(t);
  const day = dayStart(Date.now());
  for (let i = 0; i < 2; i++) {
    const s = await api.startWorkout(1);
    await api.saveExerciseNote(s.id, s.exercises[0].id, 1, 'Pulado');
    for (const e of s.exercises) await api.setExerciseSkipped(s.id, e.position, true);
    await api.finishWorkout(s.id, 'partial');
  }
  const reopened = f.open();
  const history = await reopened.listHistory();
  assert.equal(history.length, 2);
  assert.equal((await reopened.loadHistoryEntry(history[0].id)).exercises[0].note, 'Pulado');
  const { counts, trainingDays } = calendarFrequency(history, day, dayStart(day, 1));
  assert.equal(counts.get(day), 0);
  assert.equal(trainingDays, 0);
  assert.equal((await reopened.loadStatistics()).reports.length, 0);
  f.check();
});

test('C02 dia misto conta só execuções, inclusive série interrompida, e respeita filtros', async t => {
  const {api, f} = await setup(t);
  await api.savePlan(undefined, plan('B', [single(1, {drops:[input()]})]));
  const day = dayStart(Date.now());
  const next = dayStart(day, 1);
  const skipped = await api.startWorkout(1);
  await api.setExerciseSkipped(skipped.id, 0, true);
  await api.finishWorkout(skipped.id, 'partial');
  const partial = await api.startWorkout(2);
  await api.saveSet(partial.id, partial.sets[0].id, input(), true);
  await api.stopMethodSet(partial.id, partial.sets[0].id);
  assert.equal((await api.finishWorkout(partial.id, 'complete')).done, 0);
  const regular = await api.startWorkout(1);
  await api.saveSet(regular.id, regular.sets[0].id, input('', '8'), true);
  await api.finishWorkout(regular.id, 'partial');
  const history = await api.listHistory();
  const { counts, trainingDays } = calendarFrequency(history, day, next);
  assert.equal(counts.get(day), 2);
  assert.equal(trainingDays, 1);
  const {reports} = await api.loadStatistics({start:day, end:next});
  assert.equal(reports.length, counts.get(day));
  assert.equal(periodTotals(reports).days, trainingDays);
  assert.equal(calendarFrequency(history.filter(e => e.planId === 1), day, next).counts.get(day), 1);
  f.check();
});

test('C02 calendário respeita limites locais do mês e distingue dia vazio de pulado', () => {
  const first = new Date(2026, 11, 1).getTime();
  const next = new Date(2027, 0, 1).getTime();
  const {counts, trainingDays} = calendarFrequency([
    {endedAt:first - 1, registered:1}, {endedAt:first, registered:0},
    {endedAt:next - 1, registered:3}, {endedAt:next, registered:1},
  ], first, next);
  assert.deepEqual([...counts], [[first, 0], [dayStart(next, -1), 1]]);
  assert.equal(counts.has(dayStart(first, 1)), false);
  assert.equal(trainingDays, 1);
});

test('C03 concluir a última disponível leva à revisão e mantém descanso e sessão ativa', async t => {
  const {api, f} = await setup(t);
  const {id, sets:[a,b]} = await api.startWorkout(1);
  const skipped = await api.setExerciseSkipped(id, a.exercise, true);
  assert.equal(workout.sessionNavigation(skipped).pending.id, b.id);
  const {session} = await api.saveSet(id, b.id, input(), true);
  assert.deepEqual(workout.sessionNavigation(session), {pending:undefined, reviewSkipped:true});
  assert.equal(session.rest.source, b.id);
  assert.equal(session.sets.filter(workout.isSetPending).length, 1);
  const reopened = f.open();
  const active = (await reopened.loadWorkout()).session;
  assert.deepEqual(active, session);
  assert.equal(workout.sessionNavigation(active).reviewSkipped, true);
  await assert.rejects(reopened.finishWorkout(id, 'complete'), reopened.WorkoutRuleError);
  const resumed = await reopened.setExerciseSkipped(id, a.exercise, false);
  assert.equal(workout.sessionNavigation(resumed).pending.id, a.id);
  assert.deepEqual(resumed.rest, session.rest);
  const finished = await reopened.saveSet(id, a.id, input(), true);
  assert.deepEqual(workout.sessionNavigation(finished.session), {pending:undefined, reviewSkipped:false});
  f.check();
});

test('C03 encerrar método parcial leva à revisão somente depois da última etapa disponível', async t => {
  const {api, f} = await setup(t);
  await api.savePlan(1, plan('A', [single(1), single(2, {drops:[input('3')]})]));
  const {id, sets:[a,b]} = await api.startWorkout(1);
  await api.setExerciseSkipped(id, a.exercise, true);
  const {session} = await api.saveSet(id, b.id, input(), true);
  assert.equal(workout.sessionNavigation(session).pending.id, b.id);
  assert.equal(workout.sessionNavigation(session).reviewSkipped, false);
  const stopped = await api.stopMethodSet(id, b.id);
  assert.deepEqual(workout.sessionNavigation(stopped), {pending:undefined, reviewSkipped:true});
  assert.equal(stopped.rest.source, b.id);
  assert.equal((await api.finishWorkout(id, 'partial')).registered, 1);
  f.check();
});

test('C03 remoção esgota a fila e desfazer recupera a pendência com o mesmo descanso', async t => {
  const {api, f} = await setup(t);
  await api.savePlan(1, plan('A', [single(1), single(2, {}, 2)]));
  const {id, sets:[a,b,c]} = await api.startWorkout(1);
  await api.setExerciseSkipped(id, a.exercise, true);
  const {session} = await api.saveSet(id, b.id, input(), true);
  assert.equal(workout.sessionNavigation(session).reviewSkipped, false);
  const removed = await api.removeSet(id, c.id);
  assert.deepEqual(workout.sessionNavigation(removed.session), {pending:undefined, reviewSkipped:true});
  assert.deepEqual(removed.session.rest, session.rest);
  const restored = await removed.restore();
  assert.equal(workout.sessionNavigation(restored).pending.id, c.id);
  assert.equal(workout.sessionNavigation(restored).reviewSkipped, false);
  assert.deepEqual(restored.rest, session.rest);
  f.check();
});

test('C04 aviso, resumo e histórico concordam com relógio regressivo ou empatado', async t => {
  const {api,f} = await setup(t);
  const initial = Date.now();
  const runs = [
    [initial, '5', '8', false],
    [initial - 60000, '6', '8', true],
    [initial - 60000, '6', '9', true],
    [initial - 60000, '6', '9', false],
  ];
  const expected = new Map();
  for (const [time, kg, reps, record] of runs) {
    t.mock.timers.setTime(time);
    const session = await api.startWorkout(1);
    const saved = await api.saveSet(session.id, session.sets[0].id, input(kg,reps), true);
    assert.equal(saved.personalRecord, record);
    const summary = await api.finishWorkout(session.id, 'partial');
    assert.equal(summary.endedAt, time);
    assert.equal(summary.records.length, Number(record));
    expected.set(session.id, summary.records);
  }
  const reopened = f.open();
  for (const report of await reopened.listHistory()) {
    assert.deepEqual(report.records, expected.get(report.id));
  }
  const stats = await reopened.loadStatistics({start:initial - 60000, end:initial});
  assert.equal(stats.reports.reduce((sum, report) => sum + report.records.length, 0), 2);
  f.check();
});

test('D03 recorde exige marca finalizada e supera a melhor série da sessão atual', async t => {
  const { api } = await setup(t);
  const first = await api.startWorkout(1);
  assert.equal((await api.saveSet(first.id, first.sets[0].id, input('0'), true)).personalRecord, false);
  await api.finishWorkout(first.id, 'partial');
  await api.savePlan(undefined, plan('B', [single(1, {}, 3)]));
  const active = await api.startWorkout(2);
  for (const [index, kg, reps, expected] of [
    [0, '5', '8', true],
    [1, '4', '15', false],
    [2, '5', '9', true],
  ]) {
    const saved = await api.saveSet(active.id, active.sets[index].id, input(kg, reps), true);
    assert.equal(saved.personalRecord, expected);
  }
  assert.deepEqual((await api.finishWorkout(active.id, 'complete')).records.map(mark => [mark.grams, mark.reps]), [[5000, 9]]);
});

test('D02 troca recupera apenas a referência antiga do substituto após perder confirmação', async t => {
  const { api, f } = await setup(t);
  await api.savePlan(undefined, plan('B', [single(3)]));
  const old = await api.startWorkout(2);
  await api.saveExerciseNote(old.id, old.exercises[0].id, 3, 'Referência antiga');
  await api.saveSet(old.id, old.sets[0].id, input('6'), true);
  await api.finishWorkout(old.id, 'complete');
  for (let i = 0; i < 33; i++) {
    t.mock.timers.tick(1000);
    const entry = await api.startWorkout(1);
    await api.saveSet(entry.id, entry.sets[1].id, input('7'), true);
    await api.finishWorkout(entry.id, 'partial');
  }
  const active = await api.startWorkout(1);
  const reference = (await api.loadPrevious(active.id)).get(2);
  let loseConfirmation = true;
  const queries = [];
  const reopened = f.open({ onQuery: query => queries.push(query), afterCommit() {
    if (!loseConfirmation) return;
    loseConfirmation = false;
    throw new Error('confirmação perdida');
  } });
  const result = await reopened.replaceExercise(active.id, 0, 3);
  const references = queries.filter(query => query.kind === 'read' &&
    query.rows.some(row => Object.hasOwn(row, 'note') && !Object.hasOwn(row, 'position')));
  assert.equal(references.length, 1);
  assert.deepEqual(references[0].rows.map(row => row.libraryId), [3]);
  assert.deepEqual([...result.previous], [[3, { grams: 6000, reps: 8, note: 'Referência antiga' }]]);
  assert.deepEqual(await reopened.loadPrevious(active.id), new Map([[2, reference], ...result.previous]));
  assert.equal(result.session.exercises[0].libraryId, 3);
  f.check();
});

async function performanceFixture(t, count) {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2030, 0, 1) });
  const db = memoryDatabase(t);
  const queries = [];
  const api = storage(db, { onQuery: query => queries.push(query) });
  await api.loadWorkoutStart();
  seedHistory(db, count);
  return { db, api, queries, async measure(action) {
    queries.length = 0;
    const value = await action();
    const reads = queries.filter(query => query.kind === 'read');
    const writes = queries.filter(query => query.kind === 'write');
    return { value, reads, writes, rows: reads.flatMap(query => query.rows) };
  } };
}

test('F07 D01 página mantém escopo e paridade com IDs intercalados (RD01)', async t => {
  const count = 96;
  const { db, api, measure } = await performanceFixture(t, count);
  assert.equal(api.historyPageSize, 30);
  await api.archivePlan(1);
  const index = await api.listHistoryIndex();
  const firstPage = index.slice(0, 30).map(row => row.id);
  const contiguous = rankingInputs(db, firstPage);
  const cards = reports => reports.map(({ previous, increases, ...row }) => row);
  assert.deepEqual(await api.loadHistoryPage(firstPage), cards((await api.listHistory()).slice(0, 30)));
  const empty = await measure(() => api.loadHistoryPage([]));
  assert.deepEqual(empty.value, []);
  assert.equal(empty.reads.length, 0);
  interleaveHistory(db, count);
  const scattered = await api.listHistoryIndex();
  const ids = scattered.map(row => row.id);
  assert.equal(ids.length, count);
  assert.deepEqual([...ids].sort((a, b) => a - b), Array.from({ length: count }, (_, i) => firstId + i));
  assert.deepEqual(scattered, [...scattered].sort((a, b) => b.endedAt - a.endedAt || b.id - a.id));
  assert.ok(scattered.some(row => !row.registered));
  assert.ok(ids.slice(0, 30).includes(firstId));
  assert.ok(rankingInputs(db, ids.slice(0, 30)) > 2 * contiguous);
  const full = await api.listHistory();
  const pages = [];
  for (let offset = 0; offset < count; offset += api.historyPageSize) {
    const requested = ids.slice(offset, offset + api.historyPageSize);
    const page = await measure(() => api.loadHistoryPage(requested));
    assert.deepEqual(page.value.map(row => row.id), requested);
    assert.ok(page.reads.length <= 2);
    assert.equal(page.writes.length, 0);
    const requestedIds = new Set(requested);
    assert.ok(page.rows.every(row => requestedIds.has(row.sessionId ?? row.id)));
    const records = page.reads.find(query => query.sql.includes('), past AS ('));
    assert.ok(records, 'consulta de recordes da página ausente');
    const eligible = db.prepare(`
      SELECT count(*) AS series, count(DISTINCT sessionId) AS sessions
      FROM session_set WHERE sessionId IN (SELECT value FROM json_each(?)) AND completedAt IS NOT NULL
    `).get(JSON.stringify(requested));
    const inputs = recordWindowInputs(db, records);
    assert.equal(inputs.rankedSeries, eligible.series);
    assert.ok(inputs.windowMarks <= 2 * 5 * eligible.sessions);
    pages.push(...page.value);
  }
  assert.deepEqual(pages, cards(full));
  assert.ok(pages.some(row => row.records.length > 0));
  const skipped = scattered.find(row => !row.registered);
  const detail = await api.loadHistoryDetail(skipped.id);
  assert.equal(detail.entry.registered, 0);
  assert.ok(detail.session.exercises.some(exercise => exercise.skipped));
  const start = scattered[5].endedAt;
  const end = scattered[0].endedAt;
  const stats = await measure(() => api.loadStatistics({ start, end }));
  assert.deepEqual(stats.value.reports, pages.filter(row => row.registered && row.endedAt >= start && row.endedAt < end));
  assert.ok(stats.reads.length <= 4);
  assert.equal(stats.writes.length, 0);
  const period = new Set(stats.value.reports.map(report => report.id));
  assert.ok(stats.rows.filter(row => Object.hasOwn(row, 'sessionId') || Object.hasOwn(row, 'endedAt'))
    .every(row => period.has(row.sessionId ?? row.id)));
});

test('F07 RD01 compara marcas intermediárias na ordem de execução e mantém o exercício efetivo', async t => {
  const { db, api } = await performanceFixture(t, 8);
  const ids = Array.from({ length: 8 }, (_, i) => firstId + i);
  const { libraryId } = db.prepare('SELECT libraryId FROM session_exercise WHERE sessionId=? AND position=0').get(ids[0]);
  const setMark = db.prepare('UPDATE session_set SET grams=?, reps=? WHERE sessionId=? AND exercise=0');
  [[null, 20], [0, 8], [0, 9], [0, 9], [100, 8], [50, 20], [100, 8], [100, 9]]
    .forEach(([grams, reps], i) => setMark.run(grams, reps, ids[i]));
  db.exec('UPDATE session_exercise SET libraryId=NULL WHERE position>0');
  const duplicate = db.prepare(`
    UPDATE session_exercise SET libraryId=?, name='Efetivo', originalLibraryId=original.libraryId,
      originalName=original.name, id='extra-efetivo'
    FROM plan_exercise original
    WHERE sessionId=? AND session_exercise.position=1 AND original.planId=1 AND original.position=1
  `);
  duplicate.run(libraryId, ids[6]);
  db.prepare('UPDATE session_set SET grams=100, reps=9 WHERE sessionId=? AND exercise=1').run(ids[6]);
  db.prepare('UPDATE session_exercise SET libraryId=? WHERE sessionId=? AND position>0').run(libraryId, ids[4]);
  db.prepare('UPDATE session_exercise SET libraryId=? WHERE sessionId=? AND position=1').run(libraryId, ids[3]);
  db.prepare(`
    INSERT INTO session_drop (setId, step, targetReps, grams, reps, completedAt)
    SELECT id, 1, 8, grams, reps, completedAt FROM session_set WHERE sessionId=? AND exercise=1
  `).run(ids[3]);
  db.prepare("UPDATE session_set SET tempo=? WHERE sessionId=? AND exercise=1")
    .run(JSON.stringify({ descent: 3, bottomPause: 0, ascent: 2, topPause: 0 }), ids[4]);
  db.prepare('UPDATE session_set SET restPauseSeconds=20 WHERE sessionId=? AND exercise=2').run(ids[4]);
  db.prepare('INSERT INTO session_circuit VALUES (?, 3, 2, 4, 0)').run(ids[4]);
  // The unrequested 100 g mark precedes the target by ID, even with a later date.
  db.prepare('UPDATE session SET endedAt=(SELECT endedAt FROM session WHERE id=?) + 1 WHERE id=?')
    .run(ids[7], ids[4]);
  const requested = [ids[1], ids[2], ids[3], ids[5], ids[6], ids[7]];
  const page = await api.loadHistoryPage(requested);
  assert.deepEqual(page, (await api.listHistory()).filter(row => requested.includes(row.id))
    .map(({ previous, increases, ...row }) => row));
  assert.deepEqual(page.flatMap(row => row.records.map(mark => [row.id, mark.grams, mark.reps])), [
    [ids[6], 100, 9], [ids[2], 0, 9],
  ]);
  assert.equal(page.find(row => row.id === ids[6]).records[0].exerciseName, 'Efetivo');
});

test('F07 D03/D04 concluir e finalizar mantêm a transferência limitada sob crescimento do histórico', async t => {
  const { db, api, measure } = await performanceFixture(t, 12);
  async function run(kg, expectedRecord) {
    const session = await api.startWorkout(1);
    const completion = await measure(() => api.saveSet(session.id, session.sets[0].id, input(kg), true));
    assert.equal(completion.value.personalRecord, expectedRecord);
    const finish = await measure(() => api.finishWorkout(session.id, 'partial'));
    const { objectives, last, ...summary } = finish.value;
    assert.deepEqual({ ...last }, { planId: session.planId, objectiveId: null });
    assert.equal(summary.records.length, Number(expectedRecord));
    assert.deepEqual(summary, (await api.loadHistoryDetail(session.id)).entry);
    const allowedIds = new Set([session.id, summary.previous.id]);
    for (const operation of [completion, finish]) {
      assert.ok(operation.rows.every(row => row.sessionId === undefined || allowedIds.has(row.sessionId)),
        'histórico de marcas transferido para JavaScript');
      assert.ok(operation.rows.length <= 80, 'transferência além da sessão e da comparação');
    }
    db.prepare('DELETE FROM session WHERE id=?').run(session.id);
    return [completion, finish].map(operation => [operation.reads.length, operation.writes.length]);
  }
  const small = await run('0', false);
  extendHistory(db, 12, 192);
  assert.deepEqual(await run('0', false), small);
  assert.deepEqual(await run('30', true), small);
});

test('F07 D05 abertura quente limita consultas e transfere apenas fichas ativas', async t => {
  const { db, api, measure } = await performanceFixture(t, 12);
  const open = () => measure(api.loadWorkoutStart);
  const small = await open();
  extendHistory(db, 12, 192);
  db.exec(`
    WITH RECURSIVE ids(i) AS (SELECT 2 UNION ALL SELECT i+1 FROM ids WHERE i<50)
    INSERT INTO plan(id,name,division,objective,archivedAt)
      SELECT i,'Arquivada ' || i,'','',123 FROM ids;
    INSERT INTO plan_exercise(planId,position,id,name,detail,rest,libraryId)
      SELECT p.id,e.position,e.id,e.name,e.detail,e.rest,e.libraryId
      FROM plan p CROSS JOIN plan_exercise e WHERE p.archivedAt IS NOT NULL AND e.planId=1;
    INSERT INTO plan_set(planId,exercise,number,grams,reps)
      SELECT p.id,s.exercise,s.number,s.grams,s.reps
      FROM plan p CROSS JOIN plan_set s WHERE p.archivedAt IS NOT NULL AND s.planId=1;
  `);
  const large = await open();
  assert.deepEqual(large.value.plans, small.value.plans);
  assert.deepEqual(large.value.activity.map(row => [row.planId, row.duration, row.completed]), [[1, 0, 0]]);
  assert.equal(large.writes.length, 0);
  assert.equal(large.reads.length, small.reads.length);
  assert.ok(large.reads.length <= 9);
  assert.equal(large.rows.length, small.rows.length);
});

test('F07 D06 hidratação e reordenação mantêm operações em lote em ficha extensa', async t => {
  const { db, api, measure } = await performanceFixture(t, 12);
  async function reorder() {
    const session = await api.startWorkout(1);
    const ids = session.exercises.map(row => row.id).reverse();
    const result = await measure(() => api.reorderExercises(session.id, ids));
    assert.deepEqual(result.value.exercises.map(row => row.id), ids);
    assert.deepEqual(result.value.sets.map(row => row.id).sort((a, b) => a - b), session.sets.map(row => row.id));
    const batch = result.writes.filter(query => query.changes === ids.length);
    assert.equal(batch.length, 1, 'atualização da ordem em lote');
    assert.ok(result.rows.length <= 2 * (session.sets.length + ids.length) + 8);
    db.prepare('DELETE FROM session WHERE id=?').run(session.id);
    return [result.reads.length, result.writes.length];
  }
  const small = await reorder();
  db.exec(`
    WITH RECURSIVE positions(i) AS (SELECT 5 UNION ALL SELECT i+1 FROM positions WHERE i<31)
    INSERT INTO plan_exercise(planId,position,id,name,detail,rest,libraryId)
      SELECT 1,i,'ext-' || i,p.name,'',60,p.libraryId FROM positions
      CROSS JOIN plan_exercise p WHERE p.planId=1 AND p.position=0;
    INSERT INTO plan_set(planId,exercise,number,grams,reps)
      SELECT 1,position,n,10000,8 FROM plan_exercise CROSS JOIN
      (SELECT 1 n UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4)
      WHERE planId=1 AND position>=5;
  `);
  assert.deepEqual(await reorder(), small);
});

test('D04 resumo preserva a comparação da ficha e o recorde entre fichas', async t => {
  const { api } = await setup(t);
  await api.savePlan(undefined, plan('B', [single(1)]));
  for (const [planId, kg] of [[1, '5'], [2, '10']]) {
    const session = await api.startWorkout(planId);
    await api.saveSet(session.id, session.sets[0].id, input(kg), true);
    await api.finishWorkout(session.id, 'partial');
    t.mock.timers.tick(1000);
  }
  const current = await api.startWorkout(1);
  const saved = await api.saveSet(current.id, current.sets[0].id, input('7'), true);
  assert.equal(saved.personalRecord, false);
  const { objectives, last, ...summary } = await api.finishWorkout(current.id, 'partial');
  assert.deepEqual(summary.increases, [{ name: 'E1', grams: 2000 }]);
  assert.deepEqual(summary.records, []);
  assert.equal(summary.previous.id, 1);
  assert.deepEqual(summary, (await api.listHistory()).find(report => report.id === current.id));
});

test('D01 páginas, calendário e período preservam a ordem e o contexto dos recordes', async t => {
  const { api } = await setup(t);
  const initial = Date.now();
  for (const [offset, kg] of [[0, '5'], [2000, '7'], [1000, '8'], [1000, '8'], [3000, null]]) {
    t.mock.timers.setTime(initial + offset);
    const session = await api.startWorkout(1);
    if (kg === null) {
      await api.setExerciseSkipped(session.id, 0, true);
    } else {
      await api.saveSet(session.id, session.sets[0].id, input(kg), true);
    }
    await api.finishWorkout(session.id, 'partial');
  }
  const full = await api.listHistory();
  const index = await api.listHistoryIndex();
  assert.deepEqual(index.map(row => row.id), [5, 2, 4, 3, 1]);
  assert.deepEqual(index.map(row => row.registered), [0, 1, 1, 1, 1]);
  assert.deepEqual(await api.loadHistoryPage(index.slice(2, 4).map(row => row.id)),
    full.slice(2, 4).map(({ previous, increases, ...entry }) => entry));
  const detail = await api.loadHistoryDetail(2);
  assert.deepEqual(detail.entry, full.find(entry => entry.id === 2));
  const { reports } = await api.loadStatistics({ start: initial + 1000, end: initial + 2000 });
  assert.deepEqual(reports, full.slice(2, 4).map(({ previous, increases, ...entry }) => entry));
  assert.deepEqual(reports.map(entry => entry.records.length), [0, 1]);
});

test('D01/D10 histórico paginado mantém empates e um filtro sobreposto após cancelamento', async t => {
  const { api, f } = await setup(t);
  const now = Date.now();
  const size = api.historyPageSize;
  for (let i = 0; i < 2 * size + 1; i++) {
    t.mock.timers.setTime(now + (i % 3) * 1000);
    const session = await api.startWorkout(1);
    if (i % 10 === 0) {
      await api.setExerciseSkipped(session.id, 0, true);
    } else {
      await api.saveSet(session.id, session.sets[0].id, input(String(i)), true);
    }
    await api.finishWorkout(session.id, 'partial');
  }
  await api.archivePlan(1);
  const index = await api.listHistoryIndex();
  const expected = [...index].sort((a, b) => b.endedAt - a.endedAt || b.id - a.id);
  assert.equal(index.length, 2 * size + 1);
  assert.deepEqual(index, expected);
  assert.equal(new Set(index.map(row => row.id)).size, index.length);
  const ids = index.map(row => row.id);
  const first = await api.loadHistoryPage(ids.slice(0, size));
  const controller = new AbortController();
  const obsolete = api.loadHistoryPage(ids.slice(size, 2 * size), controller.signal);
  controller.abort();
  const filtered = index.filter(row => row.planId === 1 && row.endedAt >= now + 1000 && row.endedAt < now + 2000);
  const next = api.loadHistoryPage(filtered.map(row => row.id));
  await assert.rejects(obsolete, /cancelada/i);
  assert.deepEqual((await next).map(row => row.id), filtered.map(row => row.id));
  const second = await api.loadHistoryPage(ids.slice(size, 2 * size));
  const last = await api.loadHistoryPage(ids.slice(2 * size));
  const full = await api.listHistory();
  assert.deepEqual([...first, ...second, ...last], full.map(({ previous, increases, ...entry }) => entry));
  assert.deepEqual([...first, ...second, ...last].map(row => row.id), ids);
  f.check();
});

test('D05 carga inicial recupera a sessão e adia métricas e fichas arquivadas', async t => {
  const { api, f } = await setup(t);
  await api.savePlan(undefined, plan('Arquivada', [single(3)]));
  await api.archivePlan(2);
  f.db.exec("UPDATE plan_exercise SET tempo='{}' WHERE planId=2");
  const first = await api.startWorkout(1);
  for (const set of first.sets) await api.saveSet(first.id, set.id, input(), true);
  t.mock.timers.tick(60000);
  await api.finishWorkout(first.id, 'complete');
  const active = await api.startWorkout(1);
  await api.saveSet(active.id, active.sets[0].id, input(), true);
  const reopened = f.open();
  const startup = await reopened.loadWorkoutStart();
  const full = await reopened.loadWorkout();
  assert.deepEqual(startup.session, full.session);
  assert.ok(startup.session.rest);
  assert.deepEqual(startup.plans, full.plans);
  assert.deepEqual(startup.activity.map(({ planId, lastAt }) => ({ planId, lastAt })),
    full.activity.map(({ planId, lastAt }) => ({ planId, lastAt })));
  assert.deepEqual(startup.blockedPlans, []);
  assert.match((await reopened.loadArchivedPlans()).blockedPlans[0], /Arquivada/);
  assert.deepEqual(await reopened.loadPlanActivity(), full.activity);
  assert.equal(full.activity[0].duration, 60000);
});

test('D08 relógio visual muda no segundo e o treino só recebe a transição de fim', t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10000 });
  const visual = [];
  const status = [];
  const display = watchRestDeadline(12500, true, value => visual.push(value));
  const screen = watchRestDeadline(12500, false, value => status.push(value));
  display.sync(true);
  screen.sync(true);
  t.mock.timers.tick(499);
  assert.deepEqual(visual, [3]);
  t.mock.timers.tick(1);
  assert.deepEqual(visual, [3, 2]);
  assert.deepEqual(status, [1]);
  t.mock.timers.tick(1000);
  assert.deepEqual(visual, [3, 2, 1]);
  t.mock.timers.tick(1000);
  assert.deepEqual(visual, [3, 2, 1, 0]);
  assert.deepEqual(status, [1, 0]);
});

test('D08 suspensão cancela ticks e o retorno consulta o prazo absoluto', t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10000 });
  const visual = [];
  const clock = watchRestDeadline(14500, true, value => visual.push(value));
  clock.sync(true);
  t.mock.timers.tick(500);
  clock.sync(false);
  t.mock.timers.tick(2000);
  assert.deepEqual(visual, [5, 4, 4]);
  clock.sync(true);
  assert.equal(visual.at(-1), 2);
  clock.sync(false);
  t.mock.timers.tick(3000);
  assert.equal(visual.at(-1), 2);
  clock.sync(true);
  assert.equal(visual.at(-1), 0);
  clock.stop();
  t.mock.timers.tick(5000);
  assert.equal(visual.length, 6);
});

test('D09 rascunho conserva a última versão e aguarda a confirmação antes de sair', async t => {
  const { api } = await setup(t);
  const writes = new DraftWrites();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const persisted = [];
  const edit = name => writes.submit(async () => {
    if (name === 'primeira') await gate;
    await api.savePlanDraft('new:test', { draft: plan(name) });
    persisted.push(name);
  });
  const done = edit('primeira');
  void edit('intermediária');
  void edit('última');
  assert.equal(writes.wait(), done);
  release();
  assert.equal(await done, true);
  assert.deepEqual(persisted, ['primeira', 'última']);
  assert.equal((await api.loadPlanDraft('new:test')).name, 'última');
  assert.equal(await writes.submit(async () => { throw Error('falha'); }), false);
  assert.equal(await writes.wait(), false);
  assert.equal((await api.loadPlanDraft('new:test')).name, 'última');
  await api.discardPlanDraft('new:test');
  assert.equal(await api.loadPlanDraft('new:test'), undefined);
});

test('D09/A02 rascunho mais recente e rollback preservam o texto após reabrir', async t => {
  let { api, f } = await setup(t);
  const scope = 'plan:1';
  const draft = value => plan('A', [single(1, { guidance: value })]);
  const writes = new DraftWrites();
  let loseConfirmation = true;
  let rejectCommit = false;
  api = f.open({
    beforeCommit() { if (rejectCommit) throw Error('rascunho revertido'); },
    afterCommit() {
      if (loseConfirmation) {
        loseConfirmation = false;
        throw Error('confirmação perdida');
      }
    },
  });
  const submit = value => writes.submit(() => api.savePlanDraft(scope, { draft: draft(value) }));
  const completed = submit('primeira');
  void submit('intermediária');
  void submit('  última\nlinha em edição  ');
  assert.equal(await completed, true);
  rejectCommit = true;
  assert.equal(await submit('alteração revertida'), false);
  api = f.open();
  assert.deepEqual(await api.loadPlanDraft(scope), draft('  última\nlinha em edição  '));
  assert.equal((await api.loadWorkout()).plans[0].name, 'A');
  f.check();
});

test('D10 cancelamento de leitura enfileirada nem abre o banco e libera a próxima operação', async t => {
  const f = file(t);
  const api = f.open();
  const operations = new Operations();
  const unexpected = () => assert.fail('Operação cancelada reapareceu');
  const read = operations.run('read', api.listHistoryIndex, unexpected, () => {}, unexpected, unexpected);
  assert.equal(operations.cancelRead(), true);
  await read;
  assert.equal(f.rows('PRAGMA user_version')[0].user_version, 0);
  await api.loadWorkout();
  assert.deepEqual(await api.listHistoryIndex(), []);
  f.check();
});

test('D11 finalização só elimina referências válidas sem revisão', async t => {
  let { api, f } = await setup(t);
  const first = await api.startWorkout(1);
  await api.saveSet(first.id, first.sets[0].id, input('7'), true);
  api = f.open({ afterCommit() { throw Error('confirmação perdida'); } });
  assert.equal((await api.finishWorkout(first.id, 'partial')).id, first.id);
  assert.equal(await api.reviewPlan(first.id, true), null);
  assert.deepEqual(f.rows('SELECT sessionId FROM plan_baseline'), []);
  assert.equal((await api.loadHistoryEntry(first.id)).sets[0].grams, 7000);

  const bad = await api.startWorkout(1);
  await api.saveSet(bad.id, bad.sets[0].id, input(), true);
  f.db.prepare('UPDATE plan_baseline SET snapshot=? WHERE sessionId=?').run('{', bad.id);
  await api.finishWorkout(bad.id, 'partial');
  await assert.rejects(api.reviewPlan(bad.id, true), /referência/i);

  const changed = await api.startWorkout(1);
  await api.reorderExercises(changed.id, changed.exercises.map(item => item.id).reverse());
  await api.saveSet(changed.id, changed.sets[0].id, input(), true);
  f.db.prepare('UPDATE plan_baseline SET stale=1 WHERE sessionId=?').run(changed.id);
  await api.finishWorkout(changed.id, 'partial');
  assert.equal((await api.reviewPlan(changed.id, true)).conflict, true);
  assert.deepEqual(f.rows('SELECT sessionId FROM plan_baseline ORDER BY sessionId').map(row => row.sessionId), [bad.id, changed.id]);
  f.check();
});

test('D12 busca indexada conserva busca sem acentos e prioridade do grupo', () => {
  const items = [
    { id: 1, name: 'Extensão A', muscleGroup: 'back' },
    { id: 2, name: 'Extensão B', muscleGroup: 'chest' },
    { id: 3, name: 'Extensão C', muscleGroup: 'chest' },
    { id: 4, name: 'Remada', muscleGroup: 'back' },
  ];
  const catalog = workout.indexExerciseCatalog(items);
  const query = workout.exerciseNameKey('Extensao');
  assert.deepEqual(workout.findExercises(catalog, query, 3).map(item => item.id), [2, 1]);
  assert.deepEqual(workout.findExercises(catalog, query).map(item => item.id), [1, 2, 3]);
  assert.equal(catalog.byId.get(4), items[3]);
  assert.deepEqual(reorderWindow(5000, 96, 240000, 640), { start: 2498, end: 2509 });
  assert.deepEqual(reorderWindow(2, 96, 0, 640), { start: 0, end: 2 });
});

for (const allSkipped of [false, true]) {
  test('C05 recusa descarte com ' + (allSkipped ? 'todos os exercícios pulados' : 'um exercício pulado'), async t => {
    const {api,f} = await setup(t);
    await api.setAutoSequence(1,true);
    const session = await api.startWorkout(1);
    const [first, second] = session.exercises;
    await api.saveExerciseNote(session.id, first.id, first.libraryId, 'Rever no próximo treino');
    await api.setExerciseSkipped(session.id, first.position, true);
    if (allSkipped) await api.setExerciseSkipped(session.id, second.position, true);
    const before = await api.loadWorkout();
    for (let attempt = 0; attempt < 2; attempt++) {
      await assert.rejects(api.finishWorkout(session.id, 'discard'), api.WorkoutRuleError);
    }
    const reopened = f.open();
    assert.deepEqual((await reopened.loadWorkout()).session, before.session);
    assert.deepEqual(await reopened.listHistory(), []);
    const report = await reopened.finishWorkout(session.id, 'partial');
    assert.equal(report.registered, 0);
    const history = await reopened.loadHistoryEntry(session.id);
    assert.deepEqual(history.exercises.map(e => e.skipped), [1, Number(allSkipped)]);
    assert.equal(history.exercises[0].note, 'Rever no próximo treino');
    assert.equal(report.last, before.last);
    assert.deepEqual(report.objectives, before.objectives);
    assert.deepEqual((await reopened.loadStatistics()).reports, []);
    f.check();
  });
}

test('C05 permite descartar sessão vazia sem exercícios pulados', async t => {
  const {api,f} = await setup(t);
  const session = await api.startWorkout(1);
  assert.equal(await api.finishWorkout(session.id, 'discard'), null);
  const reopened = f.open();
  assert.equal((await reopened.loadWorkout()).session, null);
  assert.deepEqual(await reopened.listHistory(), []);
  await assert.rejects(reopened.finishWorkout(session.id, 'discard'), reopened.WorkoutRuleError);
  f.check();
});

test('E10 tempo falado usa unidades e plural em vez de separar os dígitos', () => {
  assert.equal(spokenDuration(0), '0 segundos');
  assert.equal(spokenDuration(1), '1 segundo');
  assert.equal(spokenDuration(60), '1 minuto');
  assert.equal(spokenDuration(121), '2 minutos e 1 segundo');
});

test('C06 cronômetro renderiza zero ao vencer e mantém os valores correndo e pausado', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 });
  const element = (type, props) => ({type, ...props});
  const exports = loadSource(require.resolve('../src/RestTimer.tsx'), name => {
    if (name === 'react/jsx-runtime') return {jsx:element, jsxs:element};
    if (name === 'react') return {useState:value => [value, () => {}], useEffect:() => {}};
    if (name === 'react-native') return {
      StyleSheet:{create:styles => styles}, useWindowDimensions:() => ({width:390,fontScale:1}), View:'View',
    };
    if (name === './workout') return workout;
    if (name === './restClock') return require('../src/restClock.ts');
    if (name === './ui') return {Copy:'Copy', Touch:'Touch', Button:'Button'};
    if (name === './theme') return Object.fromEntries(
      ['colors','fonts','radius','size','space','type'].map(key => [key, {}]));
    return {default:name};
  });
  const render = (rest, now) => {
    t.mock.timers.setTime(now);
    return exports.RestTimer({ rest, preview: '', busy: false });
  };
  const check = (rest, now, status, spoken, visible, hasActions) => {
    const tree = render(rest, now);
    const [control, actions] = tree.children[0].children;
    assert.equal(control.accessibilityLabel, status);
    assert.equal(control.accessibilityValue.text, spoken);
    assert.equal(control.accessibilityLiveRegion, 'none');
    assert.equal(control.children[0].children[1].children, visible);
    assert.equal(Boolean(actions), hasActions);
  };
  check({source:1, endsAt:61000}, 1000, 'Descanso', '1 minuto', '01:00', true);
  check({source:1, pausedMs:31000}, 90000, 'Descanso pausado', '31 segundos', '00:31', true);
  check({source:1, endsAt:61000}, 90000, 'Descanso concluído', '0 segundos', '00:00', false);
  check({source:1, endsAt:61000, short:true}, 61000, 'Pausa curta concluída', '0 segundos', '00:00', false);
});

test('T métodos, bloqueios e circuito entre voltas',async t=>{
  let {api,f}=await setup(t);
  const tempo={descent:'4',bottomPause:'0',ascent:'3',topPause:'0'};
  const station=i=>({libraryId:i,name:'E'+i,guidance:'Lado '+i,...input()});
  await api.savePlan(1,plan('A',[
    single(1,{drops:[input('3'),input('2')]}),
    single(2,{restPause:{seconds:'30',blocks:'2'}}),single(3,{tempo}),
    {kind:'circuit',rounds:'2',rest:'60',exercises:[station(1),station(2)]},
  ]));
  const s=await api.startWorkout(1);
  const {id,sets:[drop,pause,slow]}=s;
  for(const row of s.sets.slice(0,5)){
    await assert.rejects(api.replaceExercise(id,row.exercise,row.exercise===0?2:1),api.WorkoutRuleError);
    await assert.rejects(api.removeSet(id,row.id),api.WorkoutRuleError);
    assert.deepEqual(await api.addSet(id,row.exercise,row.id),s);
  }
  const [a,b,c,d,e]=s.exercises.map(x=>x.id);
  await assert.rejects(api.reorderExercises(id,[d,a,e,b,c]),api.WorkoutRuleError);
  await api.saveSet(id,drop.id,input(),true);
  await api.saveSet(id,drop.id,input('3'),true,1);
  const stopped=await api.stopMethodSet(id,drop.id);
  assert.ok(stopped.sets[0].stoppedAt);
  await api.saveSet(id,pause.id,input(),true);
  await api.changeRest(id,pause.id,'skip');
  const block=await api.saveSet(id,pause.id,input('4','3'),true,1);
  assert.ok(block.session.rest.short);
  api=f.open();
  assert.deepEqual((await api.loadWorkout()).session,block.session);
  await api.changeRest(id,pause.id,'skip');
  await api.saveSet(id,pause.id,input('4','2'),true,2);
  await api.saveSet(id,slow.id,input(),true);
  const moved=await api.reorderExercises(id,[d,e,a,b,c]);
  assert.deepEqual(moved.sets.map(r=>r.exercise),[3,4,3,4,0,1,2]);
  for(const row of moved.sets.slice(0,2)) await api.saveSet(id,row.id,input(),true);
  const lap=(await api.loadWorkout()).session;
  assert.equal(lap.rest.source,moved.sets[1].id);
  api=f.open();
  assert.deepEqual((await api.loadWorkout()).session,lap);
  await api.saveSet(id,moved.sets[2].id,input(),true);
  await api.finishWorkout(id,'partial');
  const h=await api.loadHistoryEntry(id);
  assert.deepEqual(h.circuits,s.circuits);
  assert.deepEqual(h.sets.at(-1).tempo,slow.tempo);
  assert.equal(h.sets[4].stoppedAt,stopped.sets[0].stoppedAt);
  assert.deepEqual(h.sets[5].drops.map(r=>r.reps),[3,2]);
  assert.equal(h.sets.slice(0,4).filter(r=>r.completedAt).length,3);
  for(const i of [1,2,3]) assert.deepEqual((await api.listExerciseHistory(i)).entries,[]);
  f.check();
});

test('I isolamento simultâneo de legado, rascunhos, referência e cadências',async t=>{
  const legacy='{"sets":[null]}';
  let {api,f}=await setup(t,{prototypeData:legacy});
  await api.duplicatePlan(1);
  await api.duplicatePlan(1);
  await api.archivePlan(2);
  const s=await api.startWorkout(1);
  await api.reorderExercises(s.id,s.exercises.map(e=>e.id).reverse());
  await api.saveSet(s.id,s.sets[0].id,input(),true);
  await api.finishWorkout(s.id,'partial');
  const history=await api.loadHistoryEntry(s.id);
  const active=await api.startWorkout(1);
  const draft=plan('',[]);
  await api.savePlanDraft('new:unassigned',{draft});
  f.db.exec(`INSERT INTO plan_draft VALUES('plan:2','{'),('plan:3','{"draft":1}');
    UPDATE plan_baseline SET snapshot='[]' WHERE sessionId=1;
    UPDATE plan_exercise SET tempo='false' WHERE planId=2 AND position=0;`);
  const state=await api.loadWorkout();
  assert.ok(state.legacyWarning);
  assert.deepEqual(state.session,active);
  assert.equal(state.blockedPlans.length,1);
  f.db.prepare("UPDATE session_set SET tempo='{' WHERE id=?").run(active.sets[0].id);
  const raw=()=>['SELECT * FROM plan_draft ORDER BY scope','SELECT * FROM plan_baseline ORDER BY sessionId',
    'SELECT * FROM plan_exercise WHERE planId=2','SELECT * FROM session_set ORDER BY id'].map(f.rows);
  const before=raw();
  api=f.open({prototypeData:legacy});
  const isolated=await api.loadWorkout();
  assert.ok(isolated.blockedSession);
  assert.equal(isolated.blockedPlans.length,1);
  await assert.rejects(api.startWorkout(3),api.CadenceError);
  await assert.rejects(api.finishWorkout(active.id,'discard'),api.CadenceError);
  await assert.rejects(api.restorePlan(2),api.CadenceError);
  await assert.rejects(api.deletePlan(3),api.WorkoutRuleError);
  await assert.rejects(api.discardPlanDraft('plan:2'),api.WorkoutRuleError);
  assert.equal(await api.updateFromWorkout(s.id,{keys:['order'],goals:{}}),null);
  assert.deepEqual(await api.loadPlanDraft('new:unassigned'),draft);
  assert.deepEqual(await api.loadHistoryEntry(s.id),history);
  await api.saveObjective(1,'Atualizado');
  assert.equal((await api.loadWorkout()).objectives[0].name,'Atualizado');
  assert.deepEqual(raw(),before);
  assert.equal(f.rows('SELECT id FROM session').length,2);
  f.check();
});

test('N CA-21 rollback em remoção e desfazer, confirmação perdida',async t=>{
  let {api,f}=await setup(t);
  await api.savePlan(1,plan('A',[single(1,{},4)]));
  const {id,sets}=await api.startWorkout(1);
  const target=sets[1].id;
  await api.saveSet(id,target,input('0'),false);
  const {session}=await api.saveSet(id,sets[2].id,input(),true);
  let fail=/UPDATE session_set SET number/;
  let shifts = 0;
  const options={beforeRun(sql){
    if (fail?.test(sql) && (!sql.includes('SET number') || ++shifts === 2)) throw Error('N rollback');
  }};
  api=f.open(options);
  await assert.rejects(api.removeSet(id,target),/N rollback/);
  api=f.open(options);
  assert.deepEqual((await api.loadWorkout()).session,session);
  fail=null;
  const removed=await api.removeSet(id,target);
  assert.deepEqual(removed.session.sets.map(r=>r.number),[1,2,3]);
  fail=/INSERT INTO session_set/;
  await assert.rejects(removed.restore(),/N rollback/);
  api=f.open({afterCommit(){throw Error('N commit');}});
  assert.deepEqual((await api.loadWorkout()).session,removed.session);
  const second=await api.removeSet(id,sets[0].id);
  assert.deepEqual(await second.restore(),removed.session);
  assert.deepEqual((await f.open().loadWorkout()).session,removed.session);
  f.check();
});

for(const action of ['archivePlan','deletePlan','uncertain']) test('R revisão '+action,async t=>{
  let {api,f}=await setup(t);
  const s=await api.startWorkout(1);
  await api.reorderExercises(s.id,s.exercises.map(e=>e.id).reverse());
  await api.saveSet(s.id,s.sets[0].id,input(),true);
  await api.finishWorkout(s.id,'partial');
  const history=await api.loadHistoryEntry(s.id);
  const selection={keys:(await api.reviewPlan(s.id)).diff.changes.map(c=>c.key),goals:{}};
  const apply=()=>api.updateFromWorkout(s.id,selection);
  if(action==='uncertain'){
    let busy=true, commits=0;
    api=f.open({afterCommit(){commits++;throw Error('lost');},beforeCheck(){if(busy)throw Error('busy');}});
    let receipt;
    await assert.rejects(apply(),err=>{receipt=err;return err instanceof api.UnconfirmedWrite;});
    await assert.rejects(receipt.verify(),api.UnconfirmedWrite);
    busy=false;
    assert.deepEqual((await receipt.verify()).plans[0].exercises.map(e=>e.libraryId),[2,1]);
    assert.equal(commits,1);
  }else await api[action](1);
  api=f.open();
  assert.equal(await apply(),null);
  assert.deepEqual(await api.loadHistoryEntry(s.id),history);
  const plans=(await api.loadWorkout()).plans;
  if(action==='deletePlan') assert.deepEqual(plans,[]);
  else assert.deepEqual(plans[0].exercises.map(e=>e.libraryId),action==='archivePlan'?[1,2]:[2,1]);
  f.check();
});

test('X troca atômica, extras repetidos e homônimos',async t=>{
  let {api,f}=await setup(t);
  await api.savePlan(1,plan('A',[single(1),single(1)]));
  const s=await api.startWorkout(1);
  const {id}=s;
  await api.addSet(id,0,s.sets[0].id);
  const before=(await api.saveSet(id,s.sets[0].id,input('7'),false)).session;
  let fail=/UPDATE session_set SET targetGrams/;
  api=f.open({beforeRun(sql){if(fail.test(sql)) throw Error('X rollback');}});
  await assert.rejects(api.replaceExercise(id,0,2),/X rollback/);
  api=f.open({beforeRun(sql){if(fail.test(sql)) throw Error('X rollback');}});
  assert.deepEqual((await api.loadWorkout()).session,before);
  fail=/INSERT INTO session_set/;
  await api.replaceExercise(id,0,2);
  const {session}=await api.replaceExercise(id,0,3);
  assert.equal(session.exercises[0].originalLibraryId,1);
  assert.deepEqual(session.sets.map(r=>r.grams),[null,null,4000]);
  assert.deepEqual(session.sets.at(-1),s.sets[1]);
  const add=()=>api.addExercise(id,2,{count:'1',rest:'60',...input()});
  await assert.rejects(add(),/X rollback/);
  assert.deepEqual((await api.loadWorkout()).session,session);
  api=f.open();
  const extras=[];
  for(let i=0;i<3;i++) extras.push((await add()).session.exercises.at(-1));
  const remaining=await api.removeExtra(id,extras[1].id);
  assert.deepEqual(remaining.exercises.map(e=>e.position),[0,1,2,4]);
  await api.saveSet(id,remaining.sets.at(-1).id,input('7'),true);
  await assert.rejects(api.removeExtra(id,extras[2].id),api.WorkoutRuleError);
  await api.saveSet(id,s.sets[0].id,input('12'),true);
  await api.finishWorkout(id,'partial');
  // Historical labels can coincide even though catalog keys must be unique.
  f.db.exec("UPDATE session_exercise SET name='Mesmo' WHERE libraryId IN(2,3)");
  assert.equal((await api.listExerciseHistory(2)).record.grams,7000);
  assert.equal((await api.listExerciseHistory(3)).record.grams,12000);
  const next=await api.startWorkout(1);
  assert.deepEqual(next.sets.map(r=>r.grams),[4000,4000]);
  assert.deepEqual(next.exercises.map(e=>e.libraryId),[1,1]);
  f.check();
});

test('S ordem de conclusão, duplicidade e progresso',async t=>{
  const {api,f}=await setup(t);
  await api.savePlan(1,plan('A',[single(1,{},3)]));
  const {id,sets:[a,b,c]}=await api.startWorkout(1);
  await api.saveSet(id,c.id,input(),true);
  t.mock.timers.tick(10);
  await api.saveSet(id,a.id,input('32,5','9'),true);
  const add=()=>api.addSet(id,0,c.id);
  const [first,second]=await Promise.all([add(),add()]);
  assert.deepEqual(first,second);
  assert.equal(first.sets.length,4);
  const extra=first.sets[3];
  assert.deepEqual([extra.grams,extra.reps],[32500,9]);
  assert.deepEqual(first.sets[1],b);
  await assert.rejects(api.removeSet(id,c.id),api.WorkoutRuleError);
  await api.removeSet(id,extra.id);
  const done=(await api.saveSet(id,b.id,input(),true)).session;
  assert.ok(done.sets.every(workout.isSetComplete));
  const pending=await add();
  assert.equal(workout.nextSessionSet(pending).id,pending.sets[3].id);
  await assert.rejects(api.finishWorkout(id,'complete'),api.WorkoutRuleError);
  await api.removeSet(id,pending.sets[3].id);
  assert.equal((await api.finishWorkout(id,'complete')).registered,3);
  f.check();
});

for(const kg of ['','0']) test('V avulsas com carga '+(kg||'vazia'),async t=>{
  const {api}=await setup(t);
  await api.savePlan(1,plan('A',[single(1,{sets:[input(kg,'12')]})]));
  const {id,sets:[row]}=await api.startWorkout(1);
  await api.saveSet(id,row.id,input('8','9'),false);
  const other=(await api.addSet(id,0,row.id)).sets[1];
  assert.deepEqual([other.grams,other.reps],[kg==='0'?0:null,12]);
  await api.removeSet(id,row.id);
  await assert.rejects(api.removeSet(id,other.id),api.WorkoutRuleError);
  await api.saveSet(id,other.id,input('5','7'),false);
  const last=(await api.addSet(id,0,other.id)).sets[1];
  assert.deepEqual([last.grams,last.reps],[5000,7]);
});

test('RE02 foco de transição usa o nó atual e cancela pedidos cobertos ou desmontados', async t => {
  const frames = new Map();
  const checks = [];
  const focused = [];
  const state = { currentState: 'active' };
  let id = 0;
  const animationFrames = {
    requestAnimationFrame(callback) {
      frames.set(++id, callback);
      return id;
    },
    cancelAnimationFrame: key => frames.delete(key),
  };
  for (const [name, value] of Object.entries(animationFrames)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else delete globalThis[name];
    });
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }
  const modules = {
    react: { createContext: value => ({ value }) },
    'react/jsx-runtime': {},
    'react-native': {
      AccessibilityInfo: {
        isScreenReaderEnabled: () => new Promise(resolve => checks.push(resolve)),
        sendAccessibilityEvent: (node, event) => focused.push([node, event]),
      },
      AppState: state,
      StyleSheet: { create: styles => styles },
    },
    './theme': theme,
  };
  const { scheduleTransitionFocus: schedule } = loadSource(require.resolve('../src/ui.tsx'), name => modules[name]);
  function frame() {
    for (const [key, callback] of frames) {
      frames.delete(key);
      callback();
    }
  }
  async function resolve(enabled = true) {
    checks.shift()(enabled);
    await Promise.resolve();
  }
  let target = 'serie anterior';
  let settled = 0;
  const obsolete = schedule(() => target, () => { settled++; });
  frame();
  obsolete();
  schedule(() => target, () => { settled++; });
  frame();
  target = 'proxima serie';
  await resolve();
  await resolve();
  assert.deepEqual(focused, [['proxima serie', 'focus']]);
  assert.equal(settled, 1);

  schedule(() => null);
  frame();
  await resolve();
  schedule(() => 'voz desligada', () => { settled++; });
  frame();
  await resolve(false);
  schedule(() => 'fora do aplicativo');
  frame();
  state.currentState = 'background';
  await resolve();
  const unmount = schedule(() => 'painel fechado');
  unmount();
  frame();
  assert.equal(checks.length, 0);
  assert.equal(settled, 2);
  assert.deepEqual(focused, [['proxima serie', 'focus']]);
});

// The RNTL coverage exercises real navigation. Keep the synchronous effect
// scenario for intermediate keyboard/ref and recovery states it does not drive.
test('RE02 fluxo de foco no treino distingue registro, pausa, teclado, painel e recuperação', () => {
  const ts = require('typescript');
  const source = readFileSync(require.resolve('../App.tsx'), 'utf8');
  const start = source.indexOf('  useLayoutEffect(() => {\n    if (closingPanel) return;');
  const end = source.indexOf('\n\n  useEffect', start);
  assert.ok(start > 0 && end > start);
  const effect = new Function('state', `with (state) { ${ts.transpile(source.slice(start, end))} }`);
  const ref = current => ({ current });
  let cleanup, next, inputFocused = false;
  const state = {
    panel: null, closingPanel: null, dismissal: 0, recovery: null,
    showExercises: false, shortPause: false, focusRevision: 0, busy: false, keyboardOpen: false,
    previousFocus: ref({ panel: null, showExercises: false, shortPause: false, revision: -1 }),
    pendingFocus: ref(null), focusUndo: ref(false),
    exerciseListHeading: ref('exercicios'), workoutAction: ref('serie 1'),
    registrationContext: ref('pausa curta'), exerciseHeading: ref('exercicio'),
    undoButton: ref(null), exerciseMenu: ref('opcoes'), workoutMenu: ref('ordem'),
    addButton: ref('adicionar'), editRestButton: ref('descanso'), consultButton: ref('historico'),
    kgInput: ref({ isFocused: () => inputFocused }), repsInput: ref(null),
    useLayoutEffect(run) { cleanup?.(); cleanup = run(); },
    scheduleTransitionFocus(target, settled) {
      next = () => { const node = target(); settled(); return node; };
      return () => { next = undefined; };
    },
  };
  function render(patch) { Object.assign(state, patch); effect(state); }
  function focus() { const callback = next; next = undefined; return callback?.(); }
  render();
  assert.equal(focus(), 'serie 1');
  render({ busy: true });
  assert.equal(focus(), undefined);
  state.workoutAction.current = 'serie 2';
  render({ busy: false, focusRevision: 1 });
  assert.equal(focus(), 'serie 2');
  render({ busy: true });
  state.workoutAction.current = 'serie 3';
  render({ busy: false, focusRevision: 2 });
  assert.equal(focus(), 'serie 3');

  state.workoutAction.current = null;
  render({ shortPause: true, focusRevision: 3 });
  assert.equal(focus(), 'pausa curta');
  state.workoutAction.current = 'bloco seguinte';
  render({ shortPause: false });
  assert.equal(focus(), 'bloco seguinte');
  render({ keyboardOpen: true, focusRevision: 4 });
  assert.equal(focus(), undefined);
  inputFocused = true;
  render({ keyboardOpen: false });
  assert.equal(focus(), null);
  inputFocused = false;
  render({ panel: 'note' });
  render({ panel: null, closingPanel: {} });
  assert.equal(focus(), undefined);
  render({ closingPanel: null, dismissal: 1 });
  assert.equal(focus(), 'opcoes');
  render({ busy: true });
  render({ busy: false, recovery: {} });
  assert.equal(focus(), undefined);
  render({ recovery: null });
  assert.equal(focus(), undefined);
  render({ showExercises: true });
  assert.equal(focus(), 'exercicios');
});
const activePlans = async api => (await api.loadWorkoutStart()).plans;
const archivedPlans = async api => (await api.loadArchivedPlans()).plans;
const planPositions = f => f.rows('SELECT id, objectiveId, objectivePosition FROM plan ORDER BY id')
  .map(row => [row.id, row.objectiveId, row.objectivePosition]);

async function recordWorkout(api, planId) {
  const session = await api.startWorkout(planId);
  await api.saveSet(session.id, session.sets[0].id, input('42', '9'), true);
  const report = await api.finishWorkout(session.id, 'partial');
  return { id: session.id, report };
}

function archiveFixture(name = 'A') {
  const station = { libraryId: 2, name: 'E2', guidance: 'Controle', ...input('0', '7') };
  return plan(name, [
    single(1, {}, 2),
    single(1, { drops: [input('3', '5')] }),
    single(2, { restPause: { seconds: '30', blocks: '2' } }),
    single(3, { tempo: { descent: '4', bottomPause: '1', ascent: '3', topPause: '0' } }),
    { kind: 'circuit', rounds: '3', rest: '40', exercises: [station, station] },
  ]);
}

test('F03 arquiva, reabre, restaura e rearquiva com posição reservada, prescrição e histórico intactos', async t => {
  const { api, f } = await setup(t);
  await api.savePlan(undefined, archiveFixture('B'));
  await api.savePlan(undefined, plan('C'));
  const [, original] = await activePlans(api);
  const prior = await api.startWorkout(1);
  await api.saveSet(prior.id, prior.sets[0].id, input('30', '8'), true);
  await api.finishWorkout(prior.id, 'partial');
  const { id, report } = await recordWorkout(api, 2);
  assert.deepEqual(report.records.map(record => [record.libraryId, record.grams]), [[1, 42000]]);
  const history = await api.loadHistoryEntry(id);
  const statistics = await api.loadStatistics();
  const exerciseHistory = await api.listExerciseHistory(1);

  await api.archivePlan(2);
  const reopened = f.open();
  assert.deepEqual((await activePlans(reopened)).map(item => item.id), [1, 3]);
  assert.deepEqual(await archivedPlans(reopened), [{ ...original, archivedAt: 1700000000000 }]);
  await assert.rejects(reopened.startWorkout(2), reopened.WorkoutRuleError);
  await reopened.movePlanInObjective(1, 3, -1);
  await reopened.savePlan(undefined, plan('D'));
  assert.deepEqual(planPositions(f), [[1, 1, 3], [2, 1, 2], [3, 1, 1], [4, 1, 4]]);

  async function checkHistory(connection) {
    assert.deepEqual((await connection.listHistory()).map(entry => entry.id), [id, prior.id]);
    assert.deepEqual(await connection.loadHistoryEntry(id), history);
    assert.deepEqual(await connection.loadStatistics(), statistics);
    assert.deepEqual(await connection.listExerciseHistory(1), exerciseHistory);
  }

  await checkHistory(reopened);
  await reopened.restorePlan(2);
  const restored = f.open();
  const active = await activePlans(restored);
  assert.deepEqual(active.map(item => item.id), [3, 2, 1, 4]);
  assert.deepEqual(active[1], original);
  assert.deepEqual(await archivedPlans(restored), []);
  assert.deepEqual(planPositions(f), [[1, 1, 3], [2, 1, 2], [3, 1, 1], [4, 1, 4]]);
  await checkHistory(restored);

  t.mock.timers.tick(1000);
  await restored.archivePlan(2);
  assert.deepEqual(await archivedPlans(restored), [{ ...original, archivedAt: 1700000001000 }]);
  await checkHistory(restored);
  f.check();
});

test('F03 sessão em andamento bloqueia arquivamento e permanece retomável', async t => {
  const { api, f } = await setup(t);
  const [original] = await activePlans(api);
  const session = await api.startWorkout(1);
  await assert.rejects(api.archivePlan(1), /Ficha indisponível ou em treino/);
  const reopened = f.open();
  assert.deepEqual((await reopened.loadWorkoutStart()).session, session);
  assert.deepEqual(await activePlans(reopened), [original]);
  assert.deepEqual(await archivedPlans(reopened), []);
  assert.deepEqual(planPositions(f), [[1, 1, 1]]);
  f.check();
});

const longPlanName = 'Treino '.repeat(40) + 'final';
for (const { label, original = 'A', occupied, objective = 'Base', expected } of [
  { label: 'nome original disponível', occupied: [], expected: 'A' },
  { label: 'nome original ocupado', occupied: ['A'], expected: 'A (restaurada)' },
  { label: 'primeiro sufixo ocupado', occupied: ['A', 'A (restaurada)'], expected: 'A (restaurada 2)' },
  { label: 'múltiplos sufixos ocupados', occupied: ['A', 'A (restaurada)', 'A (restaurada 2)', 'A (restaurada 3)'], expected: 'A (restaurada 4)' },
  { label: 'maiúsculas e minúsculas', occupied: ['a', 'a (RESTAURADA)'], expected: 'A (restaurada 2)' },
  { label: 'espaços externos e Unicode equivalente', original: '  Ágil  ', occupied: ['  A\u0301gil  '], expected: 'Ágil (restaurada)' },
  { label: 'conflito sem objetivo', objective: '', occupied: ['A', 'A (restaurada)'], expected: 'A (restaurada 2)' },
  { label: 'nome longo sem truncamento', original: longPlanName, occupied: [longPlanName], expected: longPlanName + ' (restaurada)' },
]) test('F03 restaura com ' + label, async t => {
  const { api, f } = await setup(t);
  await api.savePlan(1, { ...plan(original), objective });
  await api.archivePlan(1);
  for (const name of occupied) await api.savePlan(undefined, { ...plan(name), objective });
  await api.restorePlan(1);
  const reopened = f.open();
  assert.equal((await activePlans(reopened)).find(item => item.id === 1).name, expected);
  assert.deepEqual(await archivedPlans(reopened), []);
  f.check();
});

test('F03 homônimas em outro objetivo e no arquivo não ocupam o nome no destino', async t => {
  const { api, f } = await setup(t);
  await api.archivePlan(1);
  await api.savePlan(undefined, { ...plan('A'), objective: 'Outro' });
  await api.savePlan(undefined, plan('A'));
  await api.archivePlan(3);
  await api.restorePlan(1);
  assert.deepEqual((await activePlans(api)).map(item => [item.id, item.name, item.objectiveId]), [
    [1, 'A', 1], [2, 'A', 2],
  ]);
  assert.deepEqual((await archivedPlans(api)).map(item => [item.id, item.name]), [[3, 'A']]);
  f.check();
});

test('F03 recupera ficha com objetivo indisponível e resolve colisão entre fichas sem objetivo', async t => {
  const { api, f } = await setup(t);
  const [original] = await activePlans(api);
  await api.archivePlan(1);
  await api.savePlan(undefined, { ...plan('A'), objective: '' });
  // Simula referência órfã legada. O esquema atual impede excluir o objetivo vinculado.
  f.db.exec('PRAGMA foreign_keys = OFF; DELETE FROM objective WHERE id = 1; PRAGMA foreign_keys = ON');
  assert.equal(f.rows('PRAGMA foreign_key_check').length, 1);
  await api.restorePlan(1);
  const reopened = f.open();
  assert.deepEqual((await activePlans(reopened)).find(item => item.id === 1), {
    ...original, name: 'A (restaurada)', objective: '', objectiveId: null,
  });
  assert.deepEqual(planPositions(f), [[1, null, null], [2, null, null]]);
  f.check();
});

test('F03 duplica arquivada como ficha ativa independente, sem transferir histórico', async t => {
  const { api, f } = await setup(t);
  await api.savePlan(1, archiveFixture());
  const { id } = await recordWorkout(api, 1);
  const history = await api.loadHistoryEntry(id);
  await api.archivePlan(1);
  const [original] = await archivedPlans(api);
  await api.savePlan(undefined, plan('a (CÓPIA)'));
  await api.savePlan(undefined, plan('A (cópia 2)'));
  const { copy } = await api.duplicatePlan(1);
  assert.equal(copy.id, 4);
  assert.equal(copy.name, 'A (cópia 3)');
  const reopened = f.open();
  assert.deepEqual((await activePlans(reopened)).map(item => item.id), [2, 3, 4]);
  assert.deepEqual(await archivedPlans(reopened), [original]);
  assert.deepEqual(planPositions(f), [[1, 1, 1], [2, 1, 2], [3, 1, 3], [4, 1, 4]]);
  assert.deepEqual((await activePlans(reopened)).find(item => item.id === 4), copy);
  const prescription = ({ exercises, ...header }) => ({
    ...header,
    exercises: exercises.map(({ id, planId, sets, drops, ...entry }) => ({
      ...entry,
      sets: sets.map(({ planId, ...set }) => set),
      drops: drops?.map(({ planId, ...step }) => step),
    })),
  });
  assert.deepEqual(prescription(copy), prescription({ ...original, id: 4, name: 'A (cópia 3)', archivedAt: null }));
  const originalIds = new Set(original.exercises.map(entry => entry.id));
  assert.equal(new Set(copy.exercises.map(entry => entry.id)).size, original.exercises.length);
  for (const entry of copy.exercises) {
    assert.equal(originalIds.has(entry.id), false);
    assert.equal(entry.planId, 4);
    for (const set of [...entry.sets, ...(entry.drops ?? [])]) assert.equal(set.planId, 4);
  }

  await reopened.savePlan(4, plan('Cópia editada', [single(3, {}, 3)]));
  assert.deepEqual(await archivedPlans(reopened), [original]);
  assert.equal((await activePlans(reopened)).find(item => item.id === 4).exercises[0].sets.length, 3);
  assert.deepEqual((await reopened.listHistory()).map(entry => entry.id), [id]);
  assert.deepEqual(await reopened.loadHistoryEntry(id), history);
  assert.deepEqual((await reopened.loadPlanActivity()).map(item => item.planId), [1]);
  f.check();
});

for (const operation of ['archivePlan', 'restorePlan', 'duplicatePlan']) {
  test('F03 rollback de ' + operation + ' preserva fichas, vínculos e histórico após reabertura', async t => {
    const { api, f } = await setup(t);
    await api.savePlan(1, archiveFixture());
    const { id } = await recordWorkout(api, 1);
    if (operation !== 'archivePlan') {
      await api.archivePlan(1);
      await api.savePlan(undefined, plan('A'));
    }
    async function snapshot(connection) {
      return {
        active: await activePlans(connection), archived: await archivedPlans(connection),
        positions: planPositions(f), history: await connection.loadHistoryEntry(id),
        plans: ['plan', 'plan_exercise', 'plan_set', 'plan_drop', 'plan_circuit']
          .map(table => f.rows('SELECT * FROM ' + table + ' ORDER BY 1,2,3')),
      };
    }
    const before = await snapshot(api);
    const failing = f.open({ beforeCommit() { throw Error('F03 falha antes do commit'); } });
    await assert.rejects(failing[operation](1), /F03 falha antes do commit/);
    const reopened = f.open();
    assert.deepEqual(await snapshot(reopened), before);
    f.check();
  });
}

async function sequenceState(api, objectiveId) {
  const { plans, objectives, activity } = await api.loadWorkout();
  const objective = objectives.find(item => item.id === objectiveId);
  const next = workout.suggestPlan(plans.filter(item => item.objectiveId === objectiveId), activity, objective);
  return [objective.lastPlanId, next?.id];
}

test('F03 sequência ignora próximas e últimas fichas arquivadas e recupera a posição ao restaurar', async t => {
  const { api, f } = await setup(t);
  await api.savePlan(undefined, plan('B'));
  await api.savePlan(undefined, plan('C'));
  await api.setAutoSequence(1, true);
  await recordWorkout(api, 1);
  assert.deepEqual(await sequenceState(api, 1), [1, 2]);
  await api.archivePlan(2);
  assert.deepEqual(await sequenceState(api, 1), [1, 3]);

  await api.savePlan(undefined, plan('B'));
  await api.restorePlan(2);
  assert.deepEqual(await sequenceState(api, 1), [1, 2]);
  assert.equal((await activePlans(api)).find(item => item.id === 2).name, 'B (restaurada)');
  t.mock.timers.tick(1000);
  await recordWorkout(api, 3);
  assert.deepEqual(await sequenceState(api, 1), [3, 4]);
  await api.archivePlan(3);
  assert.deepEqual(await sequenceState(api, 1), [1, 2]);
  await api.archivePlan(1);
  assert.deepEqual(await sequenceState(api, 1), [null, 2]);
  await api.archivePlan(2);
  await api.archivePlan(4);

  const reopened = f.open();
  assert.deepEqual(await sequenceState(reopened, 1), [null, undefined]);
  assert.deepEqual(await activePlans(reopened), []);
  assert.equal((await reopened.listHistory()).length, 2);
  f.check();
});

test('F03 sequências independentes preservam o objetivo capturado após mover uma ficha e ignoram treino sem execução', async t => {
  const { api, f } = await setup(t);
  await api.savePlan(undefined, plan('B'));
  const other = name => ({ ...plan(name), objective: 'Outro' });
  await api.savePlan(undefined, other('C'));
  await api.savePlan(undefined, other('D'));
  await api.saveObjective(undefined, 'Vazio');
  for (const id of [1, 2, 3]) await api.setAutoSequence(id, true);
  await recordWorkout(api, 3);
  t.mock.timers.tick(1000);
  const { id } = await recordWorkout(api, 1);
  const history = await api.loadHistoryEntry(id);
  assert.deepEqual(await sequenceState(api, 1), [1, 2]);
  assert.deepEqual(await sequenceState(api, 2), [3, 4]);
  assert.deepEqual(await sequenceState(api, 3), [null, undefined]);

  await api.assignPlan(1, 2);
  assert.deepEqual(await sequenceState(api, 1), [null, 2]);
  assert.deepEqual(await sequenceState(api, 2), [3, 4]);
  t.mock.timers.tick(1000);
  const skipped = await api.startWorkout(4);
  await api.setExerciseSkipped(skipped.id, 0, true);
  assert.equal((await api.finishWorkout(skipped.id, 'partial')).registered, 0);
  const reopened = f.open();
  assert.deepEqual(await sequenceState(reopened, 2), [3, 4]);
  assert.deepEqual(await reopened.loadHistoryEntry(id), history);
  assert.equal((await reopened.loadHistoryEntry(skipped.id)).exercises[0].skipped, 1);
  assert.deepEqual(planPositions(f), [[1, 2, 3], [2, 1, 2], [3, 2, 1], [4, 2, 2]]);
  f.check();
});

for (const version of [13, 14]) {
  test(`F03 B04 v${version} preserva histórico e descanso sem inferir vínculos legados`, async t => {
    const f = file(t);
    await assert.rejects(f.open({ stopAt: version }).loadWorkout(), /fixture ready/);
    f.db.exec(`
      -- Casos de transferência, renomeação, exclusão, desvínculo e reutilização de nome.
      INSERT INTO objective (id, name, nameKey) VALUES
        (1,'Base','base'), (2,'Outro','outro'), (3,'Renomeado','renomeado'),
        (4,'Reutilizado','reutilizado'), (5,'Coincidente','coincidente');
      INSERT INTO plan (id, name, division, objective, objectiveId, objectivePosition) VALUES
        (1,'A','','',2,1), (2,'B','','',1,1), (3,'C','','',2,2), (4,'Livre','','',NULL,NULL),
        (5,'E','','',3,1), (6,'F','','',4,1), (7,'G','','',5,1), (8,'H','','',3,2);
      INSERT INTO exercise_library (id,name,nameKey,origin) VALUES (9001,'Legado','legado','local');
      INSERT INTO plan_exercise (planId,position,id,name,detail,rest,libraryId)
        SELECT id,0,'legado-' || id,'Legado','',60,9001 FROM plan;
      INSERT INTO plan_set (planId,exercise,number,grams,reps) SELECT id,0,1,0,8 FROM plan;
      INSERT INTO session (id,planId,name,division,objective,startedAt,endedAt) VALUES
        (11,1,'A','','Base',1,20), (12,4,'Livre','','Desvinculado',2,30),
        (13,5,'E','','Antes',3,40), (14,8,'H','','Excluído',4,50),
        (15,6,'F','','Reutilizado',5,60), (16,7,'G','','Coincidente',6,70),
        (17,1,'A','','Base',7,NULL), (18,4,'Livre','','',8,80);
      INSERT INTO session_exercise (sessionId,position,id,name,detail,rest,libraryId)
        SELECT id,0,'sessao-' || id,'Legado','',60,9001 FROM session;
      INSERT INTO session_set (id,sessionId,exercise,number,targetReps,grams,reps,completedAt)
        SELECT id+100,id,0,1,8,42000,9,startedAt+10 FROM session;
      INSERT INTO session_set (id,sessionId,exercise,number,targetReps,grams,reps)
        VALUES (200,17,0,2,8,42000,9);
      INSERT INTO rest VALUES (17,117,${Date.now() + 60000},NULL);
    `);
    if (version === 14) {
      // Reproduz o estado que a migração publicada deixava em disco.
      f.db.exec(`
        UPDATE objective SET autoSequence = 1;
        UPDATE session SET objectiveId = (SELECT objectiveId FROM plan WHERE id = session.planId);
      `);
    }
    const snapshot = () => [
      'SELECT id, planId, name, division, objective, startedAt, endedAt FROM session ORDER BY id',
      'SELECT id, sessionId, exercise, number, targetReps, grams, reps, completedAt FROM session_set ORDER BY id',
      'SELECT sessionId, position, id, libraryId FROM session_exercise ORDER BY 1,2',
      'SELECT * FROM rest',
    ].map(f.rows);
    const before = snapshot();
    assert.deepEqual(before.map(rows => rows.length), [8, 9, 8, 1]);
    f.check(version);
    if (version === 13) {
      await assert.rejects(f.open({ beforeCommit() { throw Error('B04 falha antes do commit'); } }).loadWorkout(),
        /B04 falha antes do commit/);
      f.check(13);
      assert.equal(f.rows('PRAGMA table_info(session)').some(column => column.name === 'objectiveId'), false);
      assert.deepEqual(snapshot(), before);
    }

    await f.open().loadWorkout();
    const reopened = f.open();
    const state = await reopened.loadWorkout();
    assert.deepEqual(state.objectives.map(item => [item.id, item.autoSequence]),
      [[1, 1], [2, 1], [3, 1], [4, 1], [5, 1]]);
    assert.deepEqual(snapshot(), before);
    assert.deepEqual(f.rows('SELECT id, objectiveId FROM session ORDER BY id').map(row => [row.id, row.objectiveId]),
      [2, null, 3, 3, 4, 5, 2, null].map((id, index) => [11 + index, version === 14 ? id : null]));
    assert.deepEqual(await sequenceState(reopened, 1), [null, 2]);
    assert.deepEqual(await sequenceState(reopened, 2), version === 14 ? [1, 3] : [null, 1]);
    assert.deepEqual(await sequenceState(reopened, 3), version === 14 ? [8, 5] : [null, 5]);
    assert.deepEqual(state.session.rest, { source: 117, endsAt: Date.now() + 60000, short: false });
    assert.equal(state.session.id, 17);
    assert.equal(state.session.objective, 'Base');
    assert.equal((await reopened.loadHistoryEntry(11)).sets[0].grams, 42000);
    const historyIds = [11, 12, 13, 14, 15, 16, 18];
    assert.deepEqual((await reopened.loadHistoryPage(historyIds)).map(row => row.id), historyIds.toReversed());
    assert.equal((await reopened.finishWorkout(17, 'partial')).registered, 1);
    assert.equal((await reopened.loadHistoryEntry(17)).objective, 'Base');
    assert.deepEqual(await sequenceState(reopened, 2), version === 14 ? [1, 3] : [null, 1]);

    t.mock.timers.tick(1000);
    const modern = await recordWorkout(reopened, 1);
    const final = f.open();
    assert.equal((await final.loadHistoryEntry(modern.id)).objective, 'Outro');
    assert.equal(f.rows(`SELECT objectiveId FROM session WHERE id = ${modern.id}`)[0].objectiveId, 2);
    assert.deepEqual(await sequenceState(final, 2), [1, 3]);
    assert.deepEqual(await sequenceState(final, 1), [null, 2]);
    f.check();
  });
}
