const { readFileSync } = require('node:fs');
const ts = require('typescript');

const readSource = process.env.ANILHO_COVERAGE_TEMP
  ? require('./coverage-tools/preload.cjs').coveredSource
  : filename => readFileSync(filename, 'utf8');
const factories = new Map();

function loadSource(filename, resolveImport) {
  if (!factories.has(filename)) {
    const options = filename.endsWith('.tsx') ? { jsx: ts.JsxEmit.ReactJSX } : { target: ts.ScriptTarget.ES2022 };
    const code = ts.transpile(readSource(filename), { ...options, module: ts.ModuleKind.CommonJS }, filename);
    factories.set(filename, new Function('require', 'exports', code));
  }
  const exports = {};
  // Cache the factory only. Each call gets fresh exports, imports and module state.
  factories.get(filename)(resolveImport, exports);
  return exports;
}

module.exports = { loadSource };
