const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { mkdtempSync, rmSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { storage } = require('./sqlite.cjs');
const workout = require('../src/workout.ts');
const { calendarFrequency, dayStart, periodTotals } = require('../src/progress.ts');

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

// Compile the actual pure chart calculation without mounting React Native.
function chart() {
  const ts = require('typescript');
  const source = readFileSync(require.resolve('../src/ExerciseHistoryChart.tsx'),'utf8');
  const start = source.indexOf('export function historyPoints');
  const end = source.indexOf('export function ExerciseHistoryChart');
  assert.ok(start>=0 && end>start);
  const code = ts.transpile(source.slice(start,end),{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022});
  const out = {};
  new Function('exports','formatSet','volumeText',code)(out,workout.formatSet,String);
  return out.historyPoints;
}

test('F treino, métricas, revisão parcial e nova sessão',async t=>{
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
  const selection={keys:diff.changes.map(c=>c.key).filter(k=>k!==extra.id),goals:{}};
  const results=await Promise.all([api.updateFromWorkout(id,selection),api.updateFromWorkout(id,selection)]);
  assert.ok(results[0]);
  assert.equal(results[1],null);
  api=f.open();
  assert.deepEqual(await api.loadHistoryEntry(id),history);
  const next=await api.startWorkout(1);
  t.mock.timers.tick(1000);
  assert.deepEqual(next.exercises.map(e=>[e.libraryId,e.guidance,e.note]),[[2,'Guia 2',null],[3,null,null]]);
  assert.deepEqual(next.sets.map(s=>[s.targetGrams,s.targetReps]),[[4000,8],[null,8],[null,8]]);
  assert.deepEqual((await api.loadPrevious(next.id)).get(3),{grams:32500,reps:9,note:'Nota'});
  await api.setExerciseSkipped(next.id,0,true);
  await api.finishWorkout(next.id,'partial');
  assert.equal((await api.listHistory()).length,3);
  assert.deepEqual((await api.loadWorkout()).last,state.last);
  assert.deepEqual({...await api.lastTraditionalSet(3)},{grams:32500,reps:9});
  assert.equal((await api.listExerciseHistory(1)).entries.length,0);
  const points=chart();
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
    expected.set(session.id, Number(record));
  }
  const reopened = f.open();
  for (const report of await reopened.listHistory()) {
    assert.equal(report.records.length, expected.get(report.id));
  }
  const stats = await reopened.loadStatistics({start:initial - 60000, end:initial});
  assert.equal(stats.reports.reduce((sum, report) => sum + report.records.length, 0), 2);
  f.check();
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

test('C06 cronômetro renderiza zero ao vencer e mantém os valores correndo e pausado', () => {
  const ts = require('typescript');
  const source = readFileSync(require.resolve('../src/RestTimer.tsx'), 'utf8');
  const code = ts.transpile(source, {module:ts.ModuleKind.CommonJS, jsx:ts.JsxEmit.ReactJSX});
  const element = (type, props) => ({type, ...props});
  const exports = {};
  new Function('exports', 'require', code)(exports, name => {
    if (name === 'react/jsx-runtime') return {jsx:element, jsxs:element};
    if (name === 'react') return {useState:value => [value, () => {}], useEffect:() => {}};
    if (name === 'react-native') return {
      StyleSheet:{create:styles => styles}, useWindowDimensions:() => ({width:390,fontScale:1}), View:'View',
    };
    if (name === './workout') return workout;
    if (name === './ui') return {Copy:'Copy', Touch:'Touch', Button:'Button'};
    if (name === './theme') return Object.fromEntries(
      ['colors','fonts','radius','size','space','type'].map(key => [key, {}]));
    return {default:name};
  });
  const label = (rest, now) => JSON.stringify(exports.RestTimer({
    rest, ms:workout.remainingMs(rest, now), preview:'', busy:false,
  }));
  assert.match(label({source:1, endsAt:61000}, 1000), /Descanso, 01:00/);
  assert.match(label({source:1, pausedMs:31000}, 90000), /Pausado, 00:31/);
  assert.match(label({source:1, endsAt:61000}, 90000), /Descanso concluído.*00:00/);
  assert.match(label({source:1, endsAt:61000, short:true}, 61000), /Pausa curta concluída.*00:00/);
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
  const options={beforeRun(sql){if(fail?.test(sql)) throw Error('N rollback');}};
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
