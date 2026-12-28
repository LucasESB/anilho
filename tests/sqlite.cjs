const { readFileSync } = require('node:fs');
const ts = require('typescript');
const workout = require('../src/workout.ts');

function storage(db, { prototypeData = null, stopAt, beforeRun, beforeCommit, afterCommit, beforeCheck } = {}) {
  const adapter = {
    isInTransactionAsync: () => { beforeCheck?.(); return db.isTransaction; },
    execAsync: sql => db.exec(sql),
    runAsync(sql, ...args) {
      beforeRun?.(sql);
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

module.exports = { storage };
