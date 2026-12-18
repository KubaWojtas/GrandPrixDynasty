const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
const race = html.slice(html.indexOf(`<ng-container *ngIf="activeTab === 'race'">`), html.indexOf(`<ng-container *ngIf="activeTab === 'analysis'">`));

test('race weekend uses the calm cards and keeps every action', () => {
  assert.match(race, /class="ui-card race-hero"/);
  assert.match(race, /class="market-split race-week"/);
  for (const call of ['runFullQualifying()', 'playCasualRace()', 'setWingLevel(option.key)', 'replaceEngine(asset)', 'replaceGearbox(asset)', 'upgradeFitnessProgram()', 'runReservePractice()', 'substituteReserveForRace()', 'openCalendarRace(i)']) assert.ok(race.includes(call), call);
  assert.doesNotMatch(race, /class="panel /);
});

test('qualifying, grid and race plan are calm cards', () => {
  assert.match(race, /class="ui-card race-session qualifying-session-panel"/);
  assert.match(race, /class="ui-card race-session final-grid-panel"/);
  assert.match(race, /class="ui-card race-session strategy-screen"/);
  assert.match(html, /class="ui-card race-flow"[^>]*aria-label="Race weekend steps"/);
  assert.match(html, /\(click\)="strategyScreenOpen=false; simulateRace\(\)"/);
});

test('live race keeps its controls and decisions', () => {
  assert.match(race, /class="ui-card race-live"/);
  for (const call of ['autoRace()', 'skipToNextDecision()', 'finishRace()', 'setRacePlaybackSpeed(speed)', 'toggleStrategyPlanner()', 'applyStrategyPlan(option)', "applyRaceDecision('pit')", "resolveEngineerStrategy('undercut')", 'handleRadioAction(radio)']) assert.ok(race.includes(call), call);
  assert.doesNotMatch(race, />[A-Z][A-Z ]{6,}</);
});

test('race styles live in their own section', () => {
  assert.match(css, /\/\* Race weekend \*\/[\s\S]*\.race-hero\{[\s\S]*\.race-live-facts/);
});

test('race decisions, radio and the post-race window use the calm look', () => {
  assert.match(race, /<section class="race-call" \*ngIf="pendingRaceDecision as decision" role="dialog"/);
  assert.match(race, /class="race-radio" aria-label="Race engineer team radio"/);
  assert.match(race, /class="ui-table compact-timing-table"/);
  assert.doesNotMatch(race, /class="panel-inset|class="decision-option|class="team-radio-panel/);
  const summary = html.slice(html.indexOf('<section class="race-summary-modal race-sum"'));
  for (const call of ['openRaceDebrief()', 'backToRaceResults()', 'openRaceReportInInbox()', 'dismissRaceSummary()', "applyCareerDebriefChoice(raceSummary,'reliability')"]) assert.ok(summary.includes(call), call);
  assert.doesNotMatch(summary.slice(0, summary.indexOf('</section>')), />[A-Z][A-Z ]{6,}</);
});

test('the pit options driver box always shows the driver the panel is about', () => {
  assert.match(race, /<select \[ngModel\]="selectedStrategyEntry\?\.name" \(ngModelChange\)="selectedStrategyDriver=\$event; save\(\)"/);
  assert.doesNotMatch(race, /\[\(ngModel\)\]="selectedStrategyDriver"/);
});
