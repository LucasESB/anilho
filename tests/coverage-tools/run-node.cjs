const { spawnSync } = require('node:child_process');
const { mkdtempSync, readdirSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createCoverageMap } = require('istanbul-lib-coverage');
const { createContext } = require('istanbul-lib-report');
const reports = require('istanbul-reports');
const { files, root, instrument } = require('./instrument.cjs');

const dir = join(root, 'coverage', 'node');
const temp = mkdtempSync(join(tmpdir(), 'anilho-coverage-'));
try {
  rmSync(dir, { recursive: true, force: true });
  const result = spawnSync(process.execPath, [
    '--require', require.resolve('./preload.cjs'), '--test',
    ...process.argv.slice(2), 'tests/skip.cjs', 'tests/regression.cjs',
  ], { cwd: root, stdio: 'inherit', env: { ...process.env, ANILHO_COVERAGE_TEMP: temp } });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.exitCode = result.status ?? 1;
  } else {
    const coverageMap = createCoverageMap();
    for (const name of readdirSync(temp)) {
      coverageMap.merge(JSON.parse(readFileSync(join(temp, name), 'utf8')));
    }
    if (!coverageMap.files().length) throw new Error('Nenhum contador recebido dos testes Node.');
    for (const filename of files) {
      if (!coverageMap.data[filename]) coverageMap.addFileCoverage(instrument(filename).baseline);
    }
    const context = createContext({ dir, coverageMap });
    for (const format of ['text', 'html', 'json', 'lcovonly']) reports.create(format).execute(context);
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
