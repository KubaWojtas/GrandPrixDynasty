const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('accepting a job schedules a takeover instead of interrupting the current season', () => {
  assert.match(app, /pendingManagerTakeover: PendingManagerTakeover \| null = null/);
  assert.match(app, /acceptedYear:this\.seasonYear/);
  assert.match(app, /Your current team's season will finish before the takeover/);
  assert.match(app, /if\(this\.seasonComplete\)\{this\.careerDismissed=false;this\.save\(\);this\.startNewYear\(\);\}/);
});

test('new employer takeover resets the garage to the employer driver line-up', () => {
  assert.match(app, /applyManagerTakeover\(move:PendingManagerTakeover\)/);
  assert.match(app, /const driver=target\.drivers\[seat\]/);
  assert.match(app, /constructorName:target\.name/);
  assert.match(app, /this\.driverContracts=\{\};this\.driverMorale=\{\};this\.driverRelations=\{\}/);
  assert.match(app, /this\.powerUnitStates=\{\}/);
});

test('new team receives its own budget, development baseline and facilities', () => {
  assert.match(app, /const newBudget=Math\.max\(7_000_000/);
  assert.match(app, /this\.careerBudget=newBudget/);
  assert.match(app, /this\.swapManagedCar\(previousTeam,target\.name\)/);
  assert.match(app, /this\.facilities=\{simulator:/);
  assert.match(app, /this\.developmentProjects=\[\]/);
});

test('previous employer archive captures season result and operational state', () => {
  assert.match(app, /type ManagerEmployerHistory/);
  assert.match(app, /this\.managerEmployerHistory=\[\.\.\.this\.managerEmployerHistory/);
  assert.match(app, /finalPosition:priorRecord\?\.finalPosition/);
  assert.match(app, /budgetAtDeparture:this\.careerBudget/);
  assert.match(app, /managerEmployerHistory:this\.managerEmployerHistory/);
});

test('Career HQ shows current team resources and previous appointments', () => {
  assert.match(app, /class="ui-card manager-employer-panel" aria-label="Your team"/);
  assert.match(app, /Operating budget/i);
  assert.match(app, /Earlier teams/);
  assert.match(app, /managerEmployerHistory/);
  assert.match(css, /\.manager-employer-metrics/);
  assert.match(css, /\.manager-employer-history/);
});

test('pending appointments and employer history are restored with bounded validation', () => {
  assert.match(app, /this\.pendingManagerTakeover=parsed\.pendingManagerTakeover/);
  assert.match(app, /this\.managerEmployerHistory=Array\.isArray\(parsed\.managerEmployerHistory\)/);
  assert.match(app, /this\.managerEmployerStartYear=Math\.max\(2026/);
});
