const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
test('Exposes projected finishing order from live snapshot', () => {
  assert.match(source, /get projectedFinishingOrder\(\)/);
  assert.match(source, /Projected finishing order/);
  assert.match(source, /currentPosition: row.currentPosition/);
  assert.match(source, /projectedGap:/);
});
test('Projection is explicitly labelled as simplified estimate', () => {
  assert.match(source, /Simplified estimate/);
  assert.match(source, /how nearby rivals might react/);
});
