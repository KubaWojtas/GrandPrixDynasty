const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));

test('driver agents persist personality and remember negotiation history', () => {
  assert.match(app, /type DriverAgentProfile =/);
  assert.match(app, /driverAgentProfiles:this\.driverAgentProfiles/);
  assert.match(app, /driverAgentNews:this\.driverAgentNews/);
  assert.match(app, /driverAgentProfile\(name:string\):DriverAgentProfile/);
  assert.match(app, /rejectedOffers=Math\.min\(20,a\.rejectedOffers\+1\)/);
  assert.match(app, /brokenPromises=Math\.min\(20,a\.brokenPromises\+1\)/);
});

test('rejected offers and rival interest influence future contract negotiations', () => {
  assert.match(app, /rivalInterest: agent\.rivalInterest/);
  assert.match(app, /demandMultiplier: agent\.demandMultiplier/);
  assert.match(app, /driverAgentDemandNote\(contract\.driverName\)/);
  assert.match(app, /indicative annual salary/);
});

test('agents can leak rival talks and the player has three meaningful press responses', () => {
  assert.match(app, /kind:'agent-media-response'/);
  assert.match(app, /respondToAgentMedia\(mailId:string,choice:'confirm'\|'deny'\|'criticise'\)/);
  assert.match(app, /respondPubliclyToRivalApproach\(mailId:string\)/);
  assert.match(app, /Confirm the talks/);
  assert.match(app, /Deny the story/);
  assert.match(app, /Criticise the agent/);
});
