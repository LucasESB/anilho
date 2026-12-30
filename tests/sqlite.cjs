const { DatabaseSync } = require('node:sqlite');
const { loadSource } = require('./load-source.cjs');
const workout = require('../src/workout.ts');

function comparisonModules() {
  const modules = { './workout': workout };
  for (const name of ['planEditor', 'planChanges']) {
    modules['./' + name] = loadSource(require.resolve('../src/' + name + '.ts'), key => modules[key]);
  }
  return modules;
}

function storage(db, { prototypeData = null, stopAt, beforeRun, beforeCommit, afterCommit, beforeCheck, onQuery } = {}) {
  const adapter = {
    isInTransactionAsync: () => { beforeCheck?.(); return db.isTransaction; },
    execAsync(sql) {
      db.exec(sql);
      onQuery?.({ kind: 'exec', sql });
    },
    runAsync(sql, ...args) {
      beforeRun?.(sql);
      const { changes, lastInsertRowid } = db.prepare(sql).run(...args);
      onQuery?.({ kind: 'write', sql, args, changes });
      return { changes, lastInsertRowId: lastInsertRowid };
    },
    getFirstAsync(sql, ...args) {
      const value = db.prepare(sql).get(...args) ?? null;
      onQuery?.({ kind: 'read', sql, args, rows: value ? [value] : [] });
      return value;
    },
    getAllAsync(sql, ...args) {
      const rows = db.prepare(sql).all(...args);
      onQuery?.({ kind: 'read', sql, args, rows });
      return rows;
    },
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
    ...comparisonModules(),
    'expo-sqlite': { openDatabaseAsync: () => adapter },
    '@react-native-async-storage/async-storage': { getItem: () => prototypeData },
  };
  modules['./persisted'] = loadSource(require.resolve('../src/persisted.ts'), name => modules[name]);
  return loadSource(require.resolve('../src/storage.ts'), name => modules[name]);
}

function memoryDatabase(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  return db;
}

module.exports = { storage, comparisonModules, memoryDatabase };
