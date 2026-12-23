const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Puts the player race plan before the engineer recommendation', () => {
  const plan = app.indexOf('class="race-drivers strategy-driver-settings"');
  const recommendation = app.indexOf('One stop looks quicker', plan);
  const compare = app.indexOf('class="race-plans"', recommendation);
  assert.ok(plan >= 0 && recommendation > plan && compare > recommendation);
  assert.match(app.slice(plan, recommendation), /Each driver's plan/);
  assert.match(app.slice(recommendation, compare), /Weather, traffic and crashes can change the best call/);
});

test('Worn tyres affect lock-up risk and critically worn tyres can puncture', () => {
  assert.match(app, /wornTyreLockupRisk\s*=\s*Math\.max\(0, 65 - tyreConditionPercent\)/);
  assert.match(app, /: tyreLife\.punctureRisk\(priorTyreCondition\)/);
  const { punctureRisk } = require('./helpers/load-ts.cjs').loadTs('src/app/domain/tyre-life.ts');
  assert.ok(Math.abs(punctureRisk(15) - 0.08) < 1e-9 && Math.abs(punctureRisk(20) - 0.024) < 1e-9 && punctureRisk(25.1) === 0);
  assert.match(app, /suffers a puncture on lap/);
  assert.match(app, /puncture && !plannedPit \? 1 : 0/);
  assert.match(app, /const pitScheduled = plannedPit \|\| puncture/);
});

test('Explains the modelled tyre consequences', () => {
  assert.match(app, /critically worn tyres/);
  assert.match(css, /\.strategy-driver-settings/);
});
