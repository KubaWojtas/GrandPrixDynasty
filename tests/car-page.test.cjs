// The Car page: a drawing in team colours, plain labels, and every action the old R&D panel had.
const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer } = require('./helpers/real-game.cjs');
const html = appTemplate();
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
const start = html.indexOf('<section class="car-page career-management-panel"');
const page = html.slice(start, html.indexOf('\n          </section>', start));

test('the car is painted in the team colour', () => {
  const game = newCareer('Williams', 5);
  assert.equal(game.carColor(), game.selectedCareerConstructor.color);
  assert.match(fs.readFileSync(path.join(__dirname, '../src/app/pit-wall/pit-wall-panels.component.html'), 'utf8'), /\[style\.--car\]="g\.carColor\(\)"/);
  assert.match(css, /\.car-drawing \.car-paint\{fill:var\(--car\)\}/);
});

test('a part that cannot start says plainly why', () => {
  const game = newCareer('Williams', 5); game.careerBudget = 60_000_000;
  const card = key => game.partCards().find(part => part.key === key);
  assert.equal(card('floor').problem, '');
  assert.match(card('floor').line, /^First this season$/);
  assert.match(card('weight').line, /, \d kg left$/);
  game.openPartChoice('floor'); game.startPart(game.partChoice);
  assert.equal(game.partChoice, null, 'the window closes');
  assert.equal(card('floor').problem, 'One of each kind at a time.');
  assert.equal(card('floor').line, 'Being made');
});

test('the window shows the risk, the coming tracks and what is left', () => {
  const game = newCareer('Williams', 5); game.careerBudget = 60_000_000;
  game.openPartChoice('floor');
  const view = game.partChoiceView(game.partChoice);
  assert.deepEqual(view.risks.map(risk => risk.label), ['Safe', 'Normal', 'Bold']);
  assert.equal(view.tracks.length, 4); assert.ok(view.tracks.every(track => track.width > 0 && track.width <= 100));
  assert.equal(view.capAfter, game.shortMoney(game.costCapLeft - 7_400_000));
  assert.equal(view.budgetAfter, '€52.6m');
  game.openPartChoice('gearbox'); game.choosePartGoal(true);
  const reliable = game.partChoiceView(game.partChoice);
  assert.ok(reliable.canBeReliable); assert.deepEqual(reliable.tracks, []); assert.match(reliable.risks[1].gain, /^\+3 reliability$/);
});

test('the header says what the new parts bring and when the next one is due', () => {
  const game = newCareer('Williams', 5); game.careerBudget = 60_000_000;
  game.activeTab = 'development'; game.carViewTab = 'development';
  assert.equal(game.pageHero().title, 'New parts');
  game.openPartChoice('floor'); game.startPart(game.partChoice);
  assert.match(game.pageHero().sub, /^The first one is due around \d+ \w+\.$/);
  assert.equal(game.heroSideKind(), 'cap');
});

test('each car tab has its own view', () => {
  for (const tab of ['spec', 'development', 'rivals', 'regulations']) assert.ok(page.includes(`*ngIf="carViewTab === '${tab}'"`), tab);
});

test('every action of the old R&D panel is still here', () => {
  for (const call of ['openPartChoice(part.key)', 'validateDevelopmentProject(project)', 'setDevelopmentPriority(priority.key)', 'adaptToCurrentRegulation()'])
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
