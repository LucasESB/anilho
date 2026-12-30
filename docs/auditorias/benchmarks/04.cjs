const { DatabaseSync } = require('node:sqlite');
const { mkdtempSync, statSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { storage } = require('../../../tests/sqlite.cjs');
const { environment, timing } = require('./metrics.cjs');

const day = 86400000;
const now = Date.now();
const directory = mkdtempSync(join(tmpdir(), 'anilho-a04-'));
const explain = process.argv.includes('--explain');
let scope;
const plans = new Map();
const path = join(directory, 'synthetic.db');
let db;
let calls = 0;
let rows = 0;
let commits = 0;

const adapter = {
  get isTransaction() { return db.isTransaction; },
  exec(sql) {
    if (sql === 'COMMIT') commits++;
    return db.exec(sql);
  },
  prepare(sql) {
    const stmt = db.prepare(sql);
    return {
      run: (...args) => { calls++; return stmt.run(...args); },
      get: (...args) => { calls++; const value = stmt.get(...args); rows += Number(!!value); return value; },
      all: (...args) => {
        calls++;
        const value = stmt.all(...args);
        rows += value.length;
        const key = scope + ' ' + sql.trim().replace(/\s+/g, ' ');
        if (explain && scope && [5000, 'extensa'].includes(scale) && !plans.has(key)) {
          plans.set(key, db.prepare('EXPLAIN QUERY PLAN ' + sql).all(...args).map(row => row.detail));
        }
        return value;
      },
    };
  },
};

let scale;
const openWorkout = api => (api.loadWorkoutStart ?? api.loadWorkout)();
async function measure(name, repetitions, action) {
  const samples = [];
  const warmup = [];
  scope = name;
  for (let i = 0; i <= repetitions; i++) {
    calls = rows = commits = 0;
    const start = performance.now();
    await action();
    const ms = performance.now() - start;
    (i || !repetitions ? samples : warmup).push(ms);
  }
  console.log(JSON.stringify({ scale, name, ...timing(samples, warmup), calls, rows, commits }));
  scope = undefined;
}

function seedPlan(exercises, sets, rounds) {
  db.exec(`
    INSERT INTO objective (id,name,nameKey,autoSequence) VALUES (1,'Teste','teste',1);
    INSERT INTO plan (id,name,division,objective,objectiveId,objectivePosition)
      VALUES (1,'Sintética','','Teste',1,1);
  `);
  const insert = db.prepare('INSERT INTO exercise_library (name,nameKey,origin) VALUES (?,?,?)');
  for (let i = 0; i < 10; i++) insert.run('Sintético ' + i, 'sintético ' + i, 'local');
  const ids = db.prepare("SELECT id, name FROM exercise_library WHERE nameKey LIKE 'sintético %' ORDER BY id").all();
  if (ids.length < 10) throw new Error('Catálogo incompleto');
  const occurrence = db.prepare('INSERT INTO plan_exercise (planId,position,id,name,detail,rest,libraryId) VALUES (1,?,?,?,?,60,?)');
  const target = db.prepare('INSERT INTO plan_set VALUES (1,?,?,?,10)');
  for (let pos = 0; pos < exercises; pos++) {
    const { id, name } = ids[pos % ids.length];
    occurrence.run(pos, 'occ-' + pos, name, '', id);
    for (let n = 1; n <= (rounds && pos < 12 ? 1 : sets); n++) target.run(pos, n, 10000);
  }
  if (rounds) db.exec(`INSERT INTO plan_circuit (planId,position,size,rounds,rest) VALUES (1,0,6,${rounds},60),(1,6,6,${rounds},60)`);
  return ids;
}

async function main() {
  db = new DatabaseSync(path);
  console.log(JSON.stringify({ benchmark: '04', ...environment(db) }));
  const api = storage(adapter);
  scale = 0;
  await measure('primeira abertura', 0, () => openWorkout(api));
  await measure('abertura conexão quente', 7, () => openWorkout(api));
  const ids = seedPlan(5, 4, 0);
  let count = 0;
  for (scale of [0, 100, 500, 1000, 5000]) {
    if (scale > count) {
      db.exec('BEGIN');
      db.prepare(`WITH RECURSIVE n(i) AS (SELECT ? UNION ALL SELECT i+1 FROM n WHERE i < ?)
        INSERT INTO session (id,planId,name,division,objective,startedAt,endedAt,objectiveId)
        SELECT 10000+i,1,'Sintética','','Teste',?- (? - i)*?,?- (? - i)*?,1 FROM n`)
        .run(count + 1, scale, now-day-3600000, 5000, day, now-day, 5000, day);
      db.prepare(`INSERT INTO session_exercise(sessionId,position,id,name,detail,rest,libraryId,note)
        SELECT s.id,p.position,p.id,p.name,p.detail,p.rest,p.libraryId,CASE WHEN s.id % 10=0 THEN 'Nota sintética' END
        FROM session s CROSS JOIN plan_exercise p WHERE s.id BETWEEN ? AND ?`).run(10001+count,10000+scale);
      db.prepare(`INSERT INTO session_set(sessionId,exercise,number,targetGrams,targetReps,grams,reps,completedAt)
        SELECT e.sessionId,e.position,p.number,p.grams,p.reps,p.grams+e.sessionId%1000,p.reps,s.endedAt
        FROM session_exercise e JOIN session s ON s.id=e.sessionId
        JOIN plan_set p ON p.exercise=e.position AND p.planId=1 WHERE e.sessionId BETWEEN ? AND ?`)
        .run(10001+count,10000+scale);
      db.exec('COMMIT');
      count = scale;
      db.exec('BEGIN');
      db.prepare('UPDATE session SET startedAt=?-(?-id)*?, endedAt=?-(?-id)*?')
        .run(now-day-3600000,10000+scale,day,now-day,10000+scale,day);
      db.exec('UPDATE session_set SET completedAt=(SELECT endedAt FROM session WHERE id=sessionId)');
      db.exec('COMMIT');
    }
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    console.log(JSON.stringify({ scale, finalized: count, sets: count*20, bytes: statSync(path).size }));
    await measure('abertura conexão quente', 7, () => openWorkout(api));
    if (api.loadPlanActivity) await measure('atividade detalhada adiada', 7, api.loadPlanActivity);
    await measure('histórico', 7, async () => {
      if (!api.listHistoryIndex) return api.listHistory();
      const index = await api.listHistoryIndex();
      return api.loadHistoryPage(index.slice(0, api.historyPageSize).map(entry => entry.id));
    });
    await measure('estatísticas 7 dias', 7, () => api.loadStatistics({ start: now-7*day, end: now }));
    await measure('exercício todos', 7, () => api.listExerciseHistory(ids[0].id));
    if (count) await measure('detalhe', 7, () => api.loadHistoryEntry(10000+count));
    if (count && api.loadHistoryDetail) await measure('detalhe com resumo', 7, () => api.loadHistoryDetail(10000+count));
    await active(api, ids, 7);
  }
  db.close();
  const extensivePath = join(directory, 'extensive.db');
  db = new DatabaseSync(extensivePath);
  const extensive = storage(adapter);
  scale = 'extensa';
  await extensive.loadWorkout();
  const extensiveIds = seedPlan(32, 50, 100);
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  console.log(JSON.stringify({ scale, bytes: statSync(extensivePath).size }));
  await active(extensive, extensiveIds, 7, true);
  scale = 'extensa com métodos';
  db.exec(`
    INSERT INTO plan_drop(planId,exercise,step,grams,reps) VALUES (1,29,1,8000,8),(1,29,2,6000,8);
    UPDATE plan_exercise SET restPauseSeconds=20, restPauseBlocks=2 WHERE planId=1 AND position=30;
    UPDATE plan_exercise SET tempo='{"descent":3,"bottomPause":0,"ascent":2,"topPause":0}' WHERE planId=1 AND position=31;
    PRAGMA wal_checkpoint(TRUNCATE);
  `);
  console.log(JSON.stringify({ scale, bytes: statSync(extensivePath).size }));
  await active(extensive, extensiveIds, 7, true);
  if (explain) for (const [key, details] of plans) console.log(JSON.stringify({ query: key, details }));
}

async function active(api, ids, repetitions, extensive = false) {
  // Volta ao mesmo estado fora da janela de medição das próximas amostras de cada comando.
  let session;
  let report;
  async function sample(name, action, reset) {
    if (!reset) return measure(name, repetitions, action);
    const samples = [];
    const warmup = [];
    for (let i = 0; i <= repetitions; i++) {
      await reset();
      calls = rows = commits = 0;
      scope = name;
      const start = performance.now();
      await action();
      (i ? samples : warmup).push(performance.now() - start);
      scope = undefined;
    }
    console.log(JSON.stringify({ scale, name, ...timing(samples, warmup), calls, rows, commits }));
  }
  const clear = () => db.exec('DELETE FROM session WHERE endedAt IS NULL OR startedAt >= ' + (now-1000));
  await sample('iniciar', async () => { session = await api.startWorkout(1); }, clear);
  console.log(JSON.stringify({ scale, activeSets: session.sets.length, activeExercises: session.exercises.length }));
  await sample('retomar leitura + referências', async () => {
    await openWorkout(api);
    await api.loadPrevious(session.id);
  });
  const selected = extensive ? 12 : 0;
  const sets = session.sets.filter(set => set.exercise === selected);
  const last = sets.at(-1);
  await sample('adicionar série', () => api.addSet(session.id, selected, last.id),
    () => db.prepare('DELETE FROM session_set WHERE sessionId=? AND exercise=? AND number>?').run(session.id, selected, last.number));
  const extra = db.prepare('SELECT id FROM session_set WHERE sessionId=? AND exercise=? AND number=?').get(session.id, selected, last.number+1);
  await sample('remover série intermediária', () => api.removeSet(session.id, sets[1].id), () => {
    db.prepare('UPDATE session_set SET number=? WHERE id=?').run(last.number+1, extra.id);
    // Restaurar os números em ordem descendente para preservar a chave única.
    for (const set of sets.slice(2).reverse()) db.prepare('UPDATE session_set SET number=? WHERE id=?').run(set.number,set.id);
    db.prepare(`INSERT OR IGNORE INTO session_set(id,sessionId,exercise,number,targetGrams,targetReps,grams,reps)
      VALUES (?,?,?,?,10000,10,10000,10)`).run(sets[1].id,session.id,selected,2);
  });
  const occurrence = session.exercises.find(e => e.position === selected);
  const substitute = ids.find(id => id.id !== occurrence.libraryId);
  await sample('substituir', () => api.replaceExercise(session.id, selected, substitute.id),
    () => db.prepare('UPDATE session_exercise SET libraryId=?,name=?,originalLibraryId=NULL,originalName=NULL WHERE sessionId=? AND position=?')
      .run(occurrence.libraryId,occurrence.name,session.id,selected));
  const ordered = session.exercises.map(e => e.id);
  const reordered = [...ordered.slice(0,-2), ordered.at(-1), ordered.at(-2)];
  await sample('reordenar', () => api.reorderExercises(session.id,reordered),
    () => db.prepare('UPDATE session_exercise SET displayOrder=NULL WHERE sessionId=?').run(session.id));
  await sample('concluir série com carga', () => api.saveSet(session.id,sets[0].id,{kg:'20',reps:'10'},true),
    () => db.prepare('UPDATE session_set SET completedAt=NULL WHERE id=?').run(sets[0].id));
  await sample('finalizar parcial', async () => { report=await api.finishWorkout(session.id,'partial'); },
    () => db.prepare('UPDATE session SET endedAt=NULL WHERE id=?').run(session.id));
  if (!report) throw new Error('Resumo ausente');
  let review;
  await sample('ler revisão', async () => { review = await api.reviewPlan(session.id,true); });
  if (!review?.diff.changes.length) throw new Error('Revisão sem mudanças');
  // Executa a revisão sobre a fixture e reverte a transação para repetir a mesma seleção.
  await sample('aplicar revisão', async () => {
    revertCommit = true;
    try {
      const result = await api.updateFromWorkout(session.id,{keys:review.diff.changes.map(c=>c.key),goals:{}});
      if (!result) throw new Error('Atualização ausente');
    } finally { revertCommit = false; }
  });
  clear();
}

let revertCommit = false;
const exec = adapter.exec;
adapter.exec = sql => revertCommit && sql === 'COMMIT' ? db.exec('ROLLBACK') : exec(sql);
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => {
  if (db?.isOpen) db.close();
  rmSync(directory,{recursive:true,force:true});
});
