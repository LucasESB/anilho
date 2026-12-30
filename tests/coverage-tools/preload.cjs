const { writeFileSync } = require('node:fs');
const { registerHooks } = require('node:module');
const { join } = require('node:path');
const { fileURLToPath } = require('node:url');
const { files, instrument } = require('./instrument.cjs');

const scope = new Set(files);
const cache = new Map();

function coveredSource(filename, source) {
  if (!scope.has(filename)) throw new Error(`Arquivo fora do escopo de cobertura: ${filename}`);
  if (!cache.has(filename)) cache.set(filename, instrument(filename, source).code);
  return cache.get(filename);
}

registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (!url.startsWith('file:')) return result;
    const filename = fileURLToPath(url);
    if (!scope.has(filename)) return result;
    return { ...result, source: coveredSource(filename) };
  },
});

process.on('exit', () => {
  if (globalThis.__coverage__) {
    writeFileSync(join(process.env.ANILHO_COVERAGE_TEMP, `${process.pid}.json`),
      JSON.stringify(globalThis.__coverage__));
  }
});

module.exports = { coveredSource };
