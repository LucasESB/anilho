const assert = require('node:assert/strict');
const { mkdtempSync, rmSync, statSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { storage } = require('../../../tests/sqlite.cjs');
const { seedHistory, interleaveHistory, rankingInputs, recordWindowInputs } = require('../../../tests/history-fixture.cjs');
const { environment, timing } = require('./metrics.cjs');

const count = 5000;
const repetitions = 7;

async function main() {
  const directory = mkdtempSync(join(tmpdir(), 'anilho-rd01-'));
  const path = join(directory, 'synthetic.db');
  let db;
  try {
    db = new DatabaseSync(path);
    let calls = 0;
    let rows = 0;
    let recordQuery;
    const api = storage(db, { onQuery(query) {
      if (query.kind === 'read') {
        calls++;
        rows += query.rows.length;
        if (query.sql.includes('), past AS (')) recordQuery = query;
      }
    } });
    await api.loadWorkoutStart();
    seedHistory(db, count);
    await api.archivePlan(1);
    const sets = db.prepare('SELECT count(*) AS total FROM session_set').get().total;
    assert.equal(sets, 100000);
    console.log(JSON.stringify({ benchmark: 'RD01', ...environment(db), sessions: count, sets }));

    let contiguous;
    let contiguousInputs;
    for (const phase of ['contíguo', 'intercalado', 'restaurado']) {
      if (phase !== 'contíguo') interleaveHistory(db, count);
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      const bytes = statSync(path).size;
      async function measure(operation, action) {
        const samples = [];
        const warmup = [];
        let value;
        let counters;
        for (let i = 0; i <= repetitions; i++) {
          calls = rows = 0;
          const start = performance.now();
          value = await action();
          (i ? samples : warmup).push(performance.now() - start);
          const observed = { calls, rows };
          if (counters) assert.deepEqual(observed, counters);
          counters = observed;
        }
        console.log(JSON.stringify({ phase, operation, bytes, ...timing(samples, warmup), ...counters }));
        return value;
      }
      const index = await measure('listHistoryIndex', () => api.listHistoryIndex());
      const ids = index.slice(0, api.historyPageSize).map(row => row.id);
      assert.equal(ids.length, 30);
      const page = await measure('loadHistoryPage', () => api.loadHistoryPage(ids));
      const windowInputs = recordWindowInputs(db, recordQuery);
      if (process.argv.includes('--explain')) {
        const plan = db.prepare('EXPLAIN QUERY PLAN ' + recordQuery.sql);
        console.log(JSON.stringify({ phase, recordPlan: plan.all(...recordQuery.args).map(row => row.detail) }));
      }
      const detail = await measure('loadHistoryDetail', () => api.loadHistoryDetail(ids[0]));
      const candidates = rankingInputs(db, ids);
      console.log(JSON.stringify({ phase, pageSize: ids.length, minId: Math.min(...ids), maxId: Math.max(...ids),
        rankingInputSeries: candidates, ...windowInputs }));

      const full = await api.listHistory();
      assert.equal(index.length, count);
      assert.equal(new Set(index.map(row => row.id)).size, count);
      assert.deepEqual(index, [...index].sort((a, b) => b.endedAt - a.endedAt || b.id - a.id));
      assert.deepEqual(index.map(row => row.id), full.map(row => row.id));
      assert.deepEqual(page, full.slice(0, ids.length).map(({ previous, increases, ...row }) => row));
      assert.deepEqual(detail.entry, full[0]);
      assert.ok(page.some(row => row.records.length));
      const skipped = index.slice(0, 30).find(row => !row.registered);
      assert.ok((await api.loadHistoryDetail(skipped.id)).session.exercises.some(row => row.skipped));
      if (phase === 'contíguo') {
        contiguous = page;
        contiguousInputs = candidates;
      } else if (phase === 'intercalado') {
        assert.ok(candidates > 2 * contiguousInputs);
        assert.equal(ids.filter(id => !contiguous.some(row => row.id === id)).length, 1);
      } else {
        assert.deepEqual(page, contiguous);
        assert.equal(candidates, contiguousInputs);
      }
    }
  } finally {
    db?.close();
    rmSync(directory, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
