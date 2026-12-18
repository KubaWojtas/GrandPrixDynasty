// The Car page: a drawing in team colours, plain labels, and every action the old R&D panel had.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer } = require('./helpers/real-game.cjs');
const html = fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
const start = html.indexOf('<section class="car-page career-management-panel"');
const page = html.slice(start, html.indexOf('\n          </section>', start));

test('the car is painted in the team colour', () => {
  const game = newCareer('Williams', 5);
  assert.equal(game.carColor(), game.selectedCareerConstructor.color);
  assert.match(page, /\[style\.--car\]="carColor\(\)"/);
  assert.match(css, /\.car-drawing \.car-paint\{fill:var\(--car\)\}/);
});

test('upgrade buttons say plainly why they cannot be used', () => {
  const game = newCareer('Williams', 5);
  assert.equal(game.upgradeButtonLabel('aero'), 'Start new part');
  game.careerUpgrades.aero = 5;
  assert.equal(game.upgradeButtonLabel('aero'), 'Max level');
  assert.equal(game.upgradeCapability('reliability'), null);
  assert.equal(game.upgradeCapability('engine'), game.carPerformanceStats.find(stat => stat.key === 'power').value);
});

test('each car tab has its own view', () => {
  for (const tab of ['spec', 'development', 'history', 'rivals', 'regulations']) assert.ok(page.includes(`*ngIf="carViewTab === '${tab}'"`), tab);
});

test('every action of the old R&D panel is still here', () => {
  for (const call of ['buyUpgrade(upgrade.key)', 'validateDevelopmentProject(project)', 'cancelQueuedDevelopmentProject(queued.id)', 'setDevelopmentPriority(priority.key)',
    'startDevelopmentProject(package)', 'queueDevelopmentProject(package)', 'adaptToCurrentRegulation()'])
    assert.ok(page.includes(call), call);
});

test('the old panel is gone and the page uses the shared look', () => {
  assert.doesNotMatch(html, /class="panel career-management-panel"/);
  assert.doesNotMatch(html, /formula-car-illustration/);
  assert.doesNotMatch(page, /class="(?:primary|secondary)-btn|text-link-btn/);
  const dock = css.indexOf('/* Dock: readable labels');
  const styles = css.slice(css.lastIndexOf('/* Car */', dock), dock);
  assert.ok(styles.length > 20);
  for (const [, size] of styles.matchAll(/font:[^;}]*?(?<!\d)(\d+)px/g)) assert.ok(Number(size) >= 13, size);
});
