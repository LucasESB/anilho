const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join, relative } = require('node:path');
const { files, root } = require('./instrument.cjs');

function report(filename) {
  const data = JSON.parse(readFileSync(filename, 'utf8'));
  assert.deepEqual(Object.keys(data).sort(), files.slice().sort(), filename);
  for (const [file, coverage] of Object.entries(data)) {
    assert.equal(coverage.path, file);
    const lines = sourceLines(file);
    const check = location => {
      for (const { line, column } of [location.start, location.end]) {
        assert.ok(line >= 1 && line <= lines.length && column >= 0 && column <= lines[line - 1].length,
          `${file}:${line}:${column}`);
      }
    };
    Object.values(coverage.statementMap).forEach(check);
    Object.values(coverage.fnMap).forEach(fn => { check(fn.decl); check(fn.loc); });
    Object.values(coverage.branchMap).forEach(branch => {
      check(branch.loc);
      branch.locations.forEach((location, index) => {
        // Istanbul has no source span for the implicit else of an if.
        if (branch.type === 'if' && index === 1 && location.start.line === undefined) return;
        check(location);
      });
    });
  }
  return data;
}

function sourceLines(file) {
  return readFileSync(file, 'utf8').split(/\r?\n/);
}

function originalLine(file, fragment) {
  const lines = sourceLines(file);
  const matches = lines.flatMap((text, index) => text.includes(fragment) ? [index + 1] : []);
  assert.equal(matches.length, 1, `${relative(root, file)}: ${fragment}`);
  return matches[0];
}

function probe(data, file, fragment, metric, matches, expected) {
  const filename = join(root, file);
  const line = originalLine(filename, fragment);
  const coverage = data[filename];
  const ids = Object.keys(coverage[metric.map]).filter(id => matches(coverage[metric.map][id], line));
  assert.equal(ids.length, 1, `${file}:${line}`);
  const counts = [coverage[metric.counts][ids[0]]].flat();
  assert.deepEqual(counts.map(count => count > 0), expected, `${file}:${line}`);
  console.log(`${file}:${line} ${fragment} → ${counts.join(', ')}`);
}

function fn(data, file, declaration, name, hit) {
  probe(data, file, declaration, { map: 'fnMap', counts: 'f' },
    (entry, line) => entry.decl.start.line === line && entry.name === name, [hit]);
}

function branch(data, file, condition, hits) {
  probe(data, file, condition, { map: 'branchMap', counts: 'b' },
    (entry, line) => entry.loc.start.line === line && entry.type === 'if', hits);
}

function statement(data, file, fragment, hit) {
  probe(data, file, fragment, { map: 'statementMap', counts: 's' },
    (entry, line) => entry.start.line === line, [hit]);
}

const paths = process.argv.slice(2);
assert.equal(paths.length, 4, 'Informe os JSONs de Node completo, Node F05, Jest completo e Jest um toque.');
const [node, f05, ui, oneTap] = paths.map(report);

for (const data of [node, f05]) {
  fn(data, 'src/workout.ts', 'export function parseSet(', 'parseSet', true);
  branch(data, 'src/workout.ts', 'if (kg.trim() &&', [true, true]);
  fn(data, 'src/progress.ts', 'export function volumeText(', 'volumeText', true);
  branch(data, 'src/progress.ts', 'if (!Number.isSafeInteger(grams))', [true, true]);
  fn(data, 'src/storage.ts', 'export async function saveSet(', 'saveSet', true);
  statement(data, 'src/storage.ts', "      await db.runAsync('UPDATE session_set SET grams = ?, reps = ?, completedAt = ? WHERE id = ?',", true);
}
fn(node, 'src/progress.ts', 'export function calendarFrequency(', 'calendarFrequency', true);
fn(f05, 'src/progress.ts', 'export function calendarFrequency(', 'calendarFrequency', false);
fn(node, 'src/progress.ts', 'export function weeklyTotals(', 'weeklyTotals', false);
statement(node, 'src/storage.ts', 'committed = row?.token === token;', true);
statement(f05, 'src/storage.ts', 'committed = row?.token === token;', false);

for (const data of [ui, oneTap]) {
  fn(data, 'App.tsx', 'function submit(set: TrainingSet)', 'submit', true);
  statement(data, 'App.tsx', 'return await saveSet(session.id, set.id, input, true, step);', true);
  fn(data, 'src/storage.ts', 'export async function saveSet(', 'saveSet', false);
}
statement(ui, 'App.tsx', 'setError({ field, message: validation });', true);
statement(oneTap, 'App.tsx', 'setError({ field, message: validation });', false);

for (const [data, hit] of [[node, true], [f05, false]]) {
  fn(data, 'src/ExerciseHistoryChart.tsx', 'export function historyPoints(', 'historyPoints', hit);
  fn(data, 'src/ui.tsx', 'export function scheduleTransitionFocus(', 'scheduleTransitionFocus', hit);
}
fn(node, 'src/ExerciseHistoryChart.tsx', 'export function ExerciseHistoryChart(', 'ExerciseHistoryChart', false);
fn(node, 'src/ui.tsx', 'export function useTransitionFocus(', 'useTransitionFocus', false);
branch(node, 'src/ExerciseHistoryChart.tsx', "if (!sets.length || (metric !== 'reps' && !loaded.length))", [true, true]);
branch(node, 'src/ui.tsx', 'if (!current) return;', [true, true]);

for (const [data, file] of [[node, 'App.tsx'], [ui, 'index.ts']]) {
  assert.ok(Object.values(data[join(root, file)].s).every(count => count === 0), file);
}
