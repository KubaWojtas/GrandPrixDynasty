const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());

test('strategy projection includes a deterministic rival pit-response heuristic', () => {
  assert.match(source, /estimatedRivalPitResponse\(/);
  assert.match(source, /this\.estimatedRivalPitResponse\(offset, key, snapshot\?\.entries \?\? \[\], currentAge\)/);
  assert.match(source, /olderTyreRival/);
});

test('rival-aware projection remains transparent about its limitations', () => {
  assert.match(source, /simplified rival pit-response model/);
  assert.match(source, /not a literal simulated rival pit stop/);
});
