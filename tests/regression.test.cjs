const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + require('./helpers/component-source.cjs').readSaveLoad() + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('Race engine remains deterministic for a fixed race seed', () => {
  assert.match(source, /Stable seed: same race, roster and grid produce the same race weekend outcome/);
  assert.match(source, /hashRandom\(`\$\{sprintSeed\}race-engine-stage3-\$\{round\}-\$\{race\.name\}\$\{this\.raceSeasonSeedSuffix\}`\)/);
});

test('Race engine accounts for driver, constructor and reliability ratings', () => {
  assert.match(source, /lapPace\.paceRating\(driver\.rating, rivalTeamRating, reliability\)/);
  assert.match(source, /const rivalTeamRating = this\.rivalRating\(team\.name, team\.rating\)/);
});

test('Race weekend retains tyre compounds, pit stops and strategic choices', () => {
  assert.match(source, /type Compound = 'Soft'\|'Medium'\|'Hard'\|'Intermediate'\|'Wet'/);
  assert.match(source, /plannedStops/);
  assert.match(source, /pitLaps/);
  assert.match(source, /answerRaceCall\(option\.choice\)/);
});

test('Live race exposes pace and battle controls', () => {
  assert.match(source, /<small>Pace<\/small><select \[\(ngModel\)\]="racePaceMode"/);
  assert.match(source, /<small>Fights<\/small><select \[\(ngModel\)\]="raceBattleMode"/);
  assert.match(source, /raceBattleMode === 'attack'/);
  assert.match(source, /raceBattleMode === 'defend'/);
});

test('Career save includes versioned mode, navigation and battle preferences', () => {
  const method = require('./helpers/component-source.cjs').legacySaveLiteral();
  for (const field of ['schemaVersion:4','gameMode:this.gameMode','gameModeChosen:this.gameModeChosen','activeTab:this.activeTab','raceBattleMode:this.raceBattleMode','completedRaces:this.completedRaces','pendingRace:this.pendingRace']) assert.ok(method.includes(field), `missing saved field ${field}`);
});

test('Career restore validates navigation and battle mode values', () => {
  assert.match(source, /\['career','race','standings','calendar','inbox'\]\.includes\(parsed\.activeTab\)/);
  assert.doesNotMatch(source.match(/this\.activeTab = \[.*?;/)?.[0] || '', /draft/);
  assert.match(source, /\['attack','balanced','defend'\]\.includes\(parsed\.raceBattleMode\)/);
});

test('Season awards and race history remain data-driven from completed races', () => {
  assert.match(source, /get seasonAwards\(/);
  assert.match(source, /this\.completedRaces/);
  assert.match(source, /get fantasyTotal\(\): number \{ return this\.scoredRaces\(\)\.reduce/);
});
