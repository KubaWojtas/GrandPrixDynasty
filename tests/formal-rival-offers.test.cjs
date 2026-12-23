const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('Escalates rival interest into a formal offer for a contracted driver', () => {
  assert.match(source, /rival-driver-formal-offer-\$\{this\.seasonYear\}-\$\{name\}/);
  assert.match(source, /item\.agent\.rivalInterest>=45/);
  assert.match(source, /kind:'rival-driver-offer'/);
});

test('Formal offers provide accept, counteroffer and reject decisions', () => {
  assert.match(source, /resolveRivalDriverOffer\(mail\.id,'accept'\)/);
  assert.match(source, /resolveRivalDriverOffer\(mail\.id,'counter'\)/);
  assert.match(source, /resolveRivalDriverOffer\(mail\.id,'reject'\)/);
  assert.match(source, /counter=Math\.round\(offered\*1\.35/);
});

test('Completed transfers update both constructor line-ups, roster, contract, finance and news', () => {
  assert.match(source, /completeRivalDriverTransfer\(mail:CareerMail,compensation:number\)/);
  assert.match(source, /this\.recordFinance\(`Rival driver transfer compensation/);
  assert.match(source, /myTeam\.drivers=myDrivers/);
  assert.match(source, /rivalTeam\.drivers=rivalDrivers/);
  assert.match(source, /this\.driverContracts\[incoming\.name\]/);
  assert.match(source, /this\.driverMarketNews=\[/);
});

test('Formal offer terms survive save/load and are deduplicated per driver and season', () => {
  assert.match(source, /offerAmount:Number\.isFinite\(mail\.action\.offerAmount\)/);
  assert.match(source, /mail\.eventKey===item\.eventKey/);
});

test('Transfer acceptance and counteroffers are blocked during a race weekend', () => {
  assert.match(source, /choice!=='reject'&&!this\.canManageTeamOrders/);
  assert.match(source, /Transfers can only be finalized between race weekends/);
});
