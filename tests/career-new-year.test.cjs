const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());

test('season finale offers starting a new year instead of a new draft', () => {
  assert.match(app, /continueSeasonFromCareerHq\(\): void/);
  assert.match(app, /season-awards-btn/);
  assert.match(app, /Season awards & next year/);
  assert.match(app, /openSeasonAwardsBeforeRollover\(\)/);
  assert.match(app, /home-season-end/);
  assert.doesNotMatch(app, /START A NEW DRAFT/);
  assert.doesNotMatch(app, /newDraft\(\): void/);
});

test('next season archives the finished year and continues the same career', () => {
  const method = app.match(/startNewYear\(\): void \{([\s\S]*?)\n  \}/);
  assert.ok(method, 'startNewYear method exists');
  const body = method[1];
  assert.match(body, /careerSeasonHistory = \[\.\.\.this\.careerSeasonHistory/);
  assert.match(body, /racesCompleted:this\.completedRaces\.length/);
  assert.match(body, /seasonYear \+= 1/);
  assert.match(body, /this\.resetForNewSeason\(\)/);
  const reset = app.match(/resetForNewSeason\(\): void \{([\s\S]*?)\n  \}/)[1];
  assert.match(reset, /this\.completedRaces = \[\]/);
  assert.match(reset, /this\.powerUnitStates = \{\}/);
  assert.match(body, /this\.ensureDriverContracts\(\)/);
  assert.doesNotMatch(body + reset, /careerBudget\s*=|carParts\s*=|careerTransactions\s*=|driverContracts\s*=\s*\{\}/);
});

test('season year and archived seasons persist across reloads', () => {
  assert.match(app, /seasonYear:this\.seasonYear, careerSeasonHistory:this\.careerSeasonHistory/);
  assert.match(app, /this\.seasonYear = Number\.isFinite\(parsed\.seasonYear\)/);
  assert.match(app, /this\.careerSeasonHistory = Array\.isArray\(parsed\.careerSeasonHistory\)/);
});
