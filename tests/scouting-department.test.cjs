const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Exposes a dedicated scouting department and limits hiring to three scouts', () => {
  assert.match(source, /type CareerScout =/);
  assert.match(source, /careerScouts\.length<3/);
  assert.match(source, /Scouts for hire/);
  assert.match(source, /class="ui-card scouting-department-panel"/);
});

test('Scout ability, specialism and experience affect report uncertainty', () => {
  assert.match(source, /scoutingDepartmentQuality\(\)/);
  assert.match(source, /scoutSpecialismBonus\(/);
  assert.match(source, /const quality=Math\.min\(99/);
  assert.match(source, /const uncertainty = level === 'full' \? Math\.max\(1,Math\.ceil\(\(96-quality\)\/14\)\)/);
  assert.match(source, /scout\.reportsCompleted%3===0/);
});

test('Scout roster and focus assignments persist and payroll is recorded', () => {
  assert.match(source, /careerScouts:this\.careerScouts/);
  assert.match(source, /selectedScoutingDriverId:this\.selectedScoutingDriverId/);
  assert.match(source, /parsed\?\.careerScouts/);
  assert.match(source, /settleScoutPayroll\(completed\.round\)/);
  assert.match(source, /scouting salary/);
});

test('Scouting department has responsive layouts and quick/full report controls', () => {
  assert.match(source, /First report, €100k/);
  assert.match(source, /Full report, €250k/);
  assert.match(css, /\.scout-candidate-grid/);
  assert.match(css, /@media\(max-width:620px\)/);
});
