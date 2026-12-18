// Loads pure TypeScript domain modules for behavioural tests, using the project's own
// `typescript` devDependency. Relative imports between domain modules (`./finance`) are resolved
// recursively; anything else falls through to Node's normal require. Only for modules with no Angular imports.
const fs = require('node:fs');
const path = require('node:path');
let ts;
try { ts = require('typescript'); }
catch { throw new Error('tests/helpers/load-ts.cjs needs the "typescript" devDependency: run `npm install` first.'); }

const projectRoot = path.join(__dirname, '..', '..');

function loadTs(relativePath, cache = {}) {
  const file = path.resolve(projectRoot, relativePath);
  if (cache[file]) return cache[file].exports;
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: file,
  });
  const module = { exports: {} };
  cache[file] = module; // registered before evaluation so circular imports do not recurse forever
  const localRequire = (id) => id.startsWith('./') || id.startsWith('../')
    ? loadTs(path.relative(projectRoot, path.resolve(path.dirname(file), id.endsWith('.ts') ? id : id + '.ts')), cache)
    : require(id);
  new Function('module', 'exports', 'require', outputText)(module, module.exports, localRequire);
  return module.exports;
}

module.exports = { loadTs };
