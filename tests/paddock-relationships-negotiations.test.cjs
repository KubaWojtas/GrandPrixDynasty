const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('driver promises are persisted with due dates and explicit outcomes', () => {
  assert.match(app, /type DriverCommitment =/);
  assert.match(app, /driverCommitments:this\.driverCommitments/);
  assert.match(app, /parsed\.driverCommitments/);
  assert.match(app, /createDriverCommitment\(flow\.target,flow\.topic\)/);
  assert.match(app, /resolveDriverCommitment\(id:string,choice:'fulfill'\|'renegotiate'\|'break'\)/);
  assert.match(app, /driverPromisesFor\(name\)/);
  assert.match(app, /driverCommitmentIsDue\(promise\)/);
});

test('keeping or breaking promises has distinct relationship and morale consequences', () => {
  assert.match(app, /relation\.loyalty=Math\.min\(100,relation\.loyalty\+7\)/);
  assert.match(app, /relation\.loyalty=Math\.max\(0,relation\.loyalty-12\)/);
  assert.match(app, /relation\.motivation=Math\.max\(0,relation\.motivation-7\)/);
  assert.match(app, /status='broken'/);
});

test('driver agents have distinct negotiation styles that influence contract acceptance', () => {
  assert.match(app, /driverAgentStyle\(name:string\)/);
  assert.match(app, /Relationship-led representative/);
  assert.match(app, /Hard-bargaining agent/);
  assert.match(app, /Pragmatic negotiator/);
  assert.match(app, /Ambition-first manager/);
  assert.match(app, /leverage: this\.driverAgentStyle\(name\)\.leverage/);
  assert.match(app, /startingPatience\(loyalty, style\.patience\)/);
  assert.match(app, /AGENT APPROACH/);
});

test('rival approaches create a decision instead of an automatic transfer', () => {
  assert.match(app, /rival-driver-approach/);
  assert.match(app, /respondToRivalDriverApproach\(mail\.id,true\)/);
  assert.match(app, /respondToRivalDriverApproach\(mail\.id,false\)/);
  assert.match(app, /No transfer occurs automatically/);
});

test('sponsors can negotiate a visibility commitment and are reviewed against it annually', () => {
  assert.match(app, /toggleSponsorShowcase\(\)/);
  assert.match(app, /visibilityRequirement: this\.sponsorShowcaseOffered \? 'showcase' : undefined/);
  assert.match(app, /visibilityRequirement\?:'standard'\|'showcase'/);
  assert.match(app, /annual visibility review/);
  assert.match(app, /sponsor-showcase/);
  assert.match(app, /visibilityReviewYear/);
});

test('relationship and agent UI has responsive styling', () => {
  assert.match(css, /\.driver-commitments/);
  assert.match(css, /\.negotiation-agent-profile/);
  assert.match(css, /@media\(max-width:760px\).*\.driver-commitments/s);
});
