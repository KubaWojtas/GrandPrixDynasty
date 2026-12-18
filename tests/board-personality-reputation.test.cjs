const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
test('Career HQ exposes patient, demanding and commercial board personalities', () => {
  assert.match(app, /type ManagerBoardPersonality = 'patient'\|'demanding'\|'commercial'/);
  assert.match(app, /value="patient">Patient builder/);
  assert.match(app, /value="demanding">Win at all costs/);
  assert.match(app, /value="commercial">Business first/);
});
test('board personality can only be changed before the season starts', () => {
  assert.match(app, /setManagerBoardPersonality\(style: ManagerBoardPersonality\)/);
  assert.match(app, /if\(this\.completedRaces\.length>0\|\|this\.seasonComplete\|\|this\.careerDismissed\)return/);
});
test('board personality changes the confidence response to results', () => {
  assert.match(app, /managerBoardPersonality==='demanding'\?4:0/);
  assert.match(app, /managerBoardPersonality==='patient'\?-2:0/);
  assert.match(app, /managerBoardPersonality==='commercial'\?20:12/);
  assert.match(app, /managerBoardPersonality==='demanding'\?6:0/);
});
test('manager reputation is visible with contextual standing labels', () => {
  assert.match(app, /Reputation \{\{ managerReputationScore \}\}/);
  assert.match(app, /get managerReputationLabel\(\)/);
  assert.match(app, /Elite paddock reputation/);
  assert.match(app, /Building credibility/);
});
test('employment settings persist and older saves default to a patient board', () => {
  assert.match(app, /managerBoardPersonality:this\.managerBoardPersonality/);
  assert.match(app, /this\.managerBoardPersonality=\['patient','demanding','commercial'\]\.includes\(parsed\.managerBoardPersonality\)\?parsed\.managerBoardPersonality:'patient'/);
});
test('objective and salary remain negotiable before the first race', () => {
  assert.match(app, /setBoardSeasonGoal\(\$event\)/);
  assert.match(app, /\[\(ngModel\)\]="managerAnnualSalary"/);
  assert.match(app, /negotiateManagerContract\(\)/);
});
test('Board profile styling is responsive and documented', () => {
  assert.match(css, /\.manager-board-profile/);
  assert.match(css, /@media\(max-width:560px\)\{\.manager-board-profile/);
});
