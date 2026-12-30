const day = 86400000;
const epoch = Date.UTC(2020, 0, 1);
const firstId = 10001;

function seedHistory(db, count) {
  db.exec('BEGIN');
  try {
    db.exec(`
      INSERT INTO plan(id,name,division,objective) VALUES (1,'Sintética','','');
      INSERT INTO exercise_library(name,nameKey,origin)
      VALUES ('Banco A','banco a','local'),('Banco B','banco b','local'),
             ('Banco C','banco c','local'),('Banco D','banco d','local'),('Banco E','banco e','local');
      INSERT INTO plan_exercise(planId,position,id,name,detail,rest,libraryId)
        SELECT 1, row_number() OVER (ORDER BY id)-1, 'occ-' || id, name, '', 60, id
        FROM exercise_library WHERE nameKey IN ('banco a','banco b','banco c','banco d','banco e');
      INSERT INTO plan_set(planId,exercise,number,grams,reps)
        SELECT 1,position,n,10000,8 FROM plan_exercise CROSS JOIN
        (SELECT 1 n UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4);
    `);
    extendHistory(db, 0, count);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

// Add sessions in registration order. Pairs share an end time to exercise the ID tiebreak.
function extendHistory(db, offset, count) {
  db.prepare(`
    WITH RECURSIVE seq(i) AS (SELECT ? UNION ALL SELECT i+1 FROM seq WHERE i+1 < ?),
    times AS (SELECT i, ? + (i/2)*? AS stamp FROM seq)
    INSERT INTO session(id,planId,name,division,objective,startedAt,endedAt)
      SELECT ?+i,1,'Sintética','','',stamp-3600000,stamp FROM times
  `).run(offset, count, epoch, day, firstId);
  db.prepare(`
    INSERT INTO session_exercise(sessionId,position,id,name,detail,rest,libraryId,skipped,note)
      SELECT s.id,p.position,p.id,p.name,p.detail,p.rest,p.libraryId,
        CASE WHEN s.id%17=0 AND p.position=0 THEN 1 ELSE 0 END, 'Sessão ' || s.id
      FROM session s CROSS JOIN plan_exercise p WHERE s.id BETWEEN ? AND ? AND p.planId=1
  `).run(firstId + offset, firstId + count - 1);
  db.prepare(`
    INSERT INTO session_set(sessionId,exercise,number,targetGrams,targetReps,grams,reps,completedAt)
      SELECT e.sessionId,e.position,p.number,p.grams,p.reps,
        CASE WHEN e.position=0 THEN e.sessionId-? ELSE 20000 END,p.reps,
        CASE WHEN e.sessionId%17<>0 THEN s.endedAt END
      FROM session_exercise e JOIN session s ON s.id=e.sessionId
      JOIN plan_set p ON p.exercise=e.position AND p.planId=1 WHERE e.sessionId BETWEEN ? AND ?
  `).run(firstId, firstId + offset, firstId + count - 1);
}

function interleaveHistory(db, count) {
  const recentId = firstId + count - 26;
  const pair = db.prepare('SELECT id, startedAt, endedAt FROM session WHERE id IN (?, ?) ORDER BY id').all(firstId, recentId);
  const change = db.prepare('UPDATE session SET startedAt=?, endedAt=? WHERE id=?');
  const align = db.prepare('UPDATE session_set SET completedAt=? WHERE sessionId=? AND completedAt IS NOT NULL');
  db.exec('BEGIN');
  try {
    for (const [target, source] of [[pair[0], pair[1]], [pair[1], pair[0]]]) {
      change.run(source.startedAt, source.endedAt, target.id);
      align.run(source.endedAt, target.id);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

// Count eligible inputs to the original RD01 ranking window on this traditional-only fixture.
function rankingInputs(db, ids) {
  return db.prepare(`
    WITH bounds AS (
      SELECT e.libraryId, min(e.sessionId) AS firstId, max(e.sessionId) AS lastId
      FROM session_exercise e JOIN session_set ss ON ss.sessionId=e.sessionId AND ss.exercise=e.position
      WHERE e.sessionId IN (SELECT value FROM json_each(?)) AND ss.completedAt IS NOT NULL
      GROUP BY e.libraryId
    )
    SELECT count(*) AS series FROM bounds b JOIN session_exercise e
      ON e.libraryId=b.libraryId AND e.sessionId BETWEEN b.firstId AND b.lastId
    JOIN session_set ss ON ss.sessionId=e.sessionId AND ss.exercise=e.position
    WHERE ss.completedAt IS NOT NULL
  `).get(JSON.stringify(ids)).series;
}

function recordWindowInputs(db, { sql, args }) {
  // Run the same CTEs as the page query, measuring their cardinality before results are filtered.
  const end = sql.lastIndexOf('\n    SELECT ');
  if (end < 0) throw new Error('Projeção final da consulta de recordes indisponível');
  return db.prepare(sql.slice(0, end) + `
    SELECT (SELECT count(*) FROM ranked) AS rankedSeries,
           (SELECT count(*) FROM marks) AS windowMarks
  `).get(...args);
}

module.exports = { seedHistory, extendHistory, interleaveHistory, rankingInputs, recordWindowInputs, firstId };
