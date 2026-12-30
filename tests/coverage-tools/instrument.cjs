const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { createInstrumenter } = require('istanbul-lib-instrument');

const root = join(__dirname, '../..');
const files = [
  'App.tsx', 'index.ts',
].map(name => join(root, name)).concat(
  readdirSync(join(root, 'src'), { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts'))
    .map(entry => join(entry.parentPath, entry.name)),
);

function instrument(filename, source = readFileSync(filename, 'utf8')) {
  // Record positions before TypeScript erases types or emits JavaScript helpers.
  const instrumenter = createInstrumenter({
    esModules: true,
    parserPlugins: ['typescript', ...(filename.endsWith('.tsx') ? ['jsx'] : [])],
    coverageGlobalScope: 'globalThis',
    coverageGlobalScopeFunc: false,
    preserveComments: true,
  });
  const code = instrumenter.instrumentSync(source, filename);
  return { code, baseline: instrumenter.lastFileCoverage() };
}

module.exports = { files, root, instrument };
