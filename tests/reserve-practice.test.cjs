const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('reserve practice is available in the race weekend UI before qualifying', () => {
  assert.match(app, /reserve-practice-panel/);
  assert.match(app, /\(click\)="runReservePractice\(\)" \[disabled\]="!canRunReservePractice">Send them out/);
  assert.match(app, /qualifyingRound !== nextRound && reserveDrivers\.length/);
});

test('only reserve-role academy drivers are eligible and the session is one per round', () => {
  assert.match(app, /get reserveDrivers\(\): AcademyDriver\[\] \{ return this\.academyRoster\.filter\(driver => driver\.role === 'reserve'\)/);
  assert.match(app, /!this\.currentReservePractice/);
  assert.match(app, /this\.reservePracticeRecords\[this\.currentReservePracticeKey\] = record/);
});

test('reserve practice adds experience and separate practice development progress', () => {
  assert.match(app, /reserve\.experience = Math\.max\(0, reserve\.experience \?\? 0\) \+ 2/);
  assert.match(app, /reserve\.practiceProgress = Math\.max\(0, reserve\.practiceProgress \?\? 0\) \+ 1/);
  assert.match(app, /reserve\.practiceProgress >= 3/);
});

test('practice setup trade-off applies to the selected race driver only for the current round', () => {
  assert.match(app, /confidencePenalty=Math\.max\(\.035,Math\.min\(\.12,\.12-feedbackQuality\*\.00075\)\)/);
  assert.match(app, /reservePracticePenaltyForDriver\(name:string\)/);
  assert.match(app, /orderEffect\+this\.reservePracticePenaltyForDriver\(name\)/);
  assert.match(app, /record\?\.raceDriverName === name \? record\.confidencePenalty : 0/);
  assert.match(app, /reserveSetupBenefitForDriver\(name:string\)/);
  assert.match(app, /reserveSetupBenefitForDriver\(name:string\)/);
});

test('practice records and reserve experience persist and are sanitized on load', () => {
  assert.match(app, /reservePracticeRecords:this\.reservePracticeRecords/);
  assert.match(app, /parsed\?\.reservePracticeRecords/);
  assert.match(app, /practiceSessions:Math\.max\(0,Math\.floor\(Number\(item\.practiceSessions\)/);
  assert.match(app, /experience:Math\.max\(0,Math\.floor\(Number\(item\.experience\)/);
});

test('reserve practice controls are responsive', () => {
  assert.match(css, /\.reserve-practice-controls/);
  assert.match(css, /@media\(max-width:760px\)\{\.reserve-practice-panel \.reserve-practice-controls/s);
});
