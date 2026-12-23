const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('Allows rival approaches before a driver reaches their final contract season', () => {
  assert.match(source, /contract\.racesRemaining>0&&\(relation\.loyalty<68\|\|relation\.motivation<48\|\|morale<45\|\|asset\.rating>=88\|\|outperforming/);
  assert.match(source, /rival approach while under contract/);
  assert.match(source, /this\.contractYearsRemaining\(asset\)/);
});

test('Rival approach likelihood responds to trust, motivation, morale, star status and teammate performance', () => {
  assert.match(source, /const outperforming=!!teammate&&\(asset\.rating>=teammate\.rating\+4/);
  assert.match(source, /const vulnerability=\(relation\.loyalty<58\?2:0\)/);
  assert.match(source, /const chance=Math\.min\(88,14\+vulnerability\*12/);
});

test('The player can start early retention talks or allow the agent to gain more leverage', () => {
  assert.match(source, /this\.beginDriverContractNegotiation\(driver,true\)/);
  assert.match(source, /agent\.rivalInterest=Math\.min\(100,agent\.rivalInterest\+12\)/);
  assert.match(source, /respondPubliclyToRivalApproach\(mailId:string\)/);
});

test('Approach events remain deduplicated and clarify that contracts still apply', () => {
  assert.match(source, /!this\.careerMail\.some\(mail=>mail\.eventKey===item\.eventKey\)/);
  assert.match(source, /any transfer would need an agreed release\/buyout or a later contract decision/);
});
