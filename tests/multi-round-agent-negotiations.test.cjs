const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('Supports multi-round driver-agent counteroffers with a bounded negotiation', () => {
  assert.match(source, /counterRivalTransferDriverTerms\(mailId:string\):void/);
  assert.match(source, /if\(round>=3\)/);
  assert.match(source, /action\.negotiationRound=round\+1/);
  assert.match(source, /driver-counter\|\$\{round\}/);
  assert.match(source, /Counter \(\{\{ mail\.action\.negotiationRound \|\| 1 \}\} of 3\)/);
});

test('Driver-agent negotiations can pause for the next Grand Prix and react to race results', () => {
  assert.match(source, /waitForTransferRace\(mailId:string\):void/);
  assert.match(source, /waitingForRace=true/);
  assert.match(source, /processPendingTransferNegotiations\(race:Race\):void/);
  assert.match(source, /const strong=position<=5\|\|points>=10/);
  assert.match(source, /processPendingTransferNegotiations\(completed\)/);
  assert.match(source, /waitForTransferRace\(mail\.id\)">Wait a race/);
});

test('Negotiation round, wait state and agent notes persist through save/load', () => {
  assert.match(source, /negotiationRound:Number\.isFinite\(mail\.action\.negotiationRound\)/);
  assert.match(source, /waitingForRace:!!mail\.action\.waitingForRace/);
  assert.match(source, /lastNegotiationNote:typeof mail\.action\.lastNegotiationNote/);
});
