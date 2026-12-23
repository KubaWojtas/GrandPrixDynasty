const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('Checks driver consent against championship prospects and loyalty', () => {
  assert.match(source, /attemptRivalDriverTransfer\(mail:CareerMail,compensation:number\)/);
  assert.match(source, /const outgoingScore=50\+\(rivalProspects-myProspects\)/);
  assert.match(source, /const incomingScore=53\+\(myProspects-rivalProspects\)/);
  assert.match(source, /refused the move to/);
  assert.match(source, /declined to join/);
});

test('Incoming drivers can demand salary, role and multi-year terms', () => {
  assert.match(source, /action\.driverResponse='demands'/);
  assert.match(source, /action\.demandAnnualSalary=/);
  assert.match(source, /action\.demandRole=/);
  assert.match(source, /action\.demandYears=/);
  assert.match(source, /resolveRivalTransferDriverTerms\(mail\.id,'meet'\)/);
  assert.match(source, /resolveRivalTransferDriverTerms\(mail\.id,'walk'\)/);
});

test('Accepted transfer terms become a real contract and signing bonus is checked', () => {
  assert.match(source, /if\(this\.careerBudget<signingBonus\)/);
  assert.match(source, /contractEndYear:this\.seasonYear\+termYears-1/);
  assert.match(source, /role:action\.agreedRole\|\|'equal'/);
  assert.match(source, /racesRemaining:termRaces,originalTermRaces:termRaces,renewals:0,termYears/);
});

test('Pending driver consent and negotiated terms persist across save/load', () => {
  assert.match(source, /driverResponse:\['demands','accepted','refused','waiting'\]/);
  assert.match(source, /demandAnnualSalary:Number\.isFinite\(mail\.action\.demandAnnualSalary\)/);
  assert.match(source, /driverProspectNote:typeof mail\.action\.driverProspectNote/);
});
