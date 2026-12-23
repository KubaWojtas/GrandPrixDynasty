const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const component = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('Ship a deterministic ten-season rival/regulation stress harness', () => {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts/multi-season-balance-lab.cjs')], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /100 deterministic seeds × 10 seasons × 10 rival teams/);
  assert.match(result.stdout, /regulation adaptation and non-adaptation paths/);
});

test('rival development and regulation effects remain bounded in the live simulator', () => {
  assert.match(component, /Math\.min\(8, Math\.round\(\(\(this\.rivalCarDevelopment\[teamName\] \?\? 0\) \+ carDesign\.RIVAL_PACKAGE\.points\) \* 100\) \/ 100\)/);
  assert.match(component, /const adaptChance=Math\.max\(20,Math\.min\(94,58\+/);
  assert.match(component, /profile\.adaptedYear=year-1/);
});
