const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('Stores attribute estimates as ranges instead of exposing exact ratings', () => {
  assert.match(source, /attributeRanges\?:Partial<Record<DriverAttributeKey/);
  assert.match(source, /const attributeRanges:Partial<Record<DriverAttributeKey/);
  assert.match(source, /attributeRanges\[item\.key\]=\{low:/);
  assert.match(source, /report\.attributeRanges\?\.\[stat\.key\]\?\.low/);
  assert.doesNotMatch(source, /report\.attributeRatings\?\.\[stat\.key\]\s*\}\}<\/b>/);
});

test('Scout quality and report level control attribute uncertainty', () => {
  assert.match(source, /const radius=level==='full'\?Math\.max\(1,Math\.ceil\(\(98-quality\)\/18\)\):Math\.max\(3,Math\.ceil\(\(98-quality\)\/7\)\)/);
  assert.match(source, /const estimated=Math\.max\(35,Math\.min\(99,item\.value\+bias\)\)/);
  assert.match(source, /Attribute estimates have been narrowed, but uncertainty remains/);
});

test('Attribute uncertainty persists across save and load', () => {
  assert.match(source, /attributeRanges,scoutName/);
  assert.match(source, /attributeRanges:r\.attributeRanges/);
  assert.match(source, /high:Math\.max\(35,Math\.min\(99,Math\.round\(Number\(value\.high\)\)\)\)/);
});
