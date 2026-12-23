const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const component = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Adds a live integrity audit against actual career state', () => {
  assert.match(component, /get careerIntegrityAudit\(\)/);
  assert.match(component, /this\.careerSeasonHistory/);
  assert.match(component, /this\.completedRaces/);
  assert.match(component, /this\.constructors/);
  assert.match(component, /this\.careerBudget/);
  assert.match(component, /get careerIntegrityPassCount\(\)/);
});

test('live audit checks archive uniqueness and race-count/round consistency', () => {
  assert.match(component, /Season archive uniqueness/);
  assert.match(component, /Archived race coverage/);
  assert.match(component, /duplicateArchivedRounds/);
  assert.match(component, /raceResults\.length!==season\.racesCompleted/);
});

test('live audit checks valid ordered standings, active rival seats and finances', () => {
  assert.match(component, /Championship tables/);
  assert.match(component, /Rival seat coverage/);
  assert.match(component, /Team finances/);
  assert.match(component, /this\.careerTotalIncome/);
  assert.match(component, /this\.careerTotalExpenses/);
});

test('Career HQ overview displays live audit status and individual failures', () => {
  assert.match(component, /CAREER SIMULATION · LIVE VALIDATION/);
  assert.match(component, /\*ngFor="let check of careerIntegrityAudit"/);
  assert.match(component, /check\.ok \? 'PASS' : 'REVIEW'/);
  assert.match(styles, /career-integrity-grid/);
  assert.match(styles, /integrity-failed/);
});

test('audit is read-only and does not silently mutate or repair career saves', () => {
  const start = component.indexOf('  get careerIntegrityAudit()');
  const end = component.indexOf('  get hallOfFameSeasons()', start);
  assert.ok(start >= 0 && end > start);
  const getter = component.slice(start, end);
  assert.doesNotMatch(getter, /this\.(careerSeasonHistory|completedRaces|constructors|careerBudget)\s*=/);
  assert.match(component, /They flag inconsistencies; they do not silently rewrite a save/);
});
