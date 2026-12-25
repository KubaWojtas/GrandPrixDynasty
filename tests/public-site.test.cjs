const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');

/** Loads the module as if the page were open on `hostname`. */
function openedOn(hostname) {
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(root, 'src/app/local-backend.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const module = { exports: {} };
  new Function('module', 'exports', 'require', 'location', outputText)(module, module.exports, () => ({ EMPTY: 'dropped' }), { hostname });
  return module.exports;
}
const send = (hostname, url) => openedOn(hostname).localBackendOnly({ url }, () => 'sent');

test('the public site never calls the backend on the player\'s own computer', () => {
  for (const host of ['grandprixdynasty.com', 'grandprixdynasty.web.app', 'localhost.example.com']) {
    assert.equal(send(host, 'http://localhost:8080/api/historical/drivers'), 'dropped');
    assert.equal(send(host, 'https://api.jolpi.ca/ergast/f1/2012/1/results.json'), 'sent');
  }
  assert.equal(send('localhost', 'http://localhost:8080/api/historical/drivers'), 'sent');
});

test('Firebase serves the folder Angular builds and has a project', () => {
  const { hosting } = JSON.parse(fs.readFileSync(path.join(root, 'firebase.json'), 'utf8'));
  const { projects } = JSON.parse(fs.readFileSync(path.join(root, 'angular.json'), 'utf8'));
  assert.equal(hosting.public, `${Object.values(projects)[0].architect.build.options.outputPath}/browser`);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, '.firebaserc'), 'utf8')).projects.default, 'grandprixdynasty');
});
