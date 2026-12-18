const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const component = require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts'));
const models = fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8');
const template = fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('FP1 nominations build persistent circuit-specific reserve familiarity', () => {
  assert.match(models, /trackKnowledge\?:Record<string,number>/);
  assert.match(component, /reserveTrackKnowledge\(reserve:AcademyDriver/);
  assert.match(component, /reserve\.trackKnowledge\[track\]=Math\.min\(100,familiarityBefore\+familiarityGain\)/);
  assert.match(template, /<h2>Friday practice for a reserve<\/h2>/);
  assert.match(template, /: \{\{ selectedReserveTrackKnowledge \}\} of 100/);
});

test('engineer feedback quality is calculated and affects the weekend setup trade-off', () => {
  assert.match(component, /reserveFeedbackLabel\(quality:number\)/);
  assert.match(component, /feedbackQuality=Math\.max\(30,Math\.min\(98/);
  assert.match(component, /setupBenefitSec=Math\.max\(0,Math\.min\(\.025/);
  assert.match(component, /reserveSetupBenefitForDriver\(name:string\)/);
  assert.match(component, /-this\.reserveSetupBenefitForDriver\(name\)/);
  assert.match(template, /<small>Feedback · \{\{ report\.engineerFeedback/);
});

test('AI rivals nominate reserve drivers for FP1 with pace and feedback benchmarks', () => {
  assert.match(component, /processRivalReservePractice\(\):void/);
  assert.match(component, /this\.constructors\.filter\(team=>team\.name!==this\.selectedCareerConstructorName\)/);
  assert.match(component, /rivalReservePracticeLog\.unshift/);
  assert.match(template, /Rivals did the same/);
  assert.match(template, /let rival of currentRivalReservePractice/);
});

test('FP1 rival logs and extended practice reports persist safely with existing careers', () => {
  assert.match(component, /rivalReservePracticeLog:this\.rivalReservePracticeLog/);
  assert.match(component, /parsed\?\.rivalReservePracticeLog/);
  assert.match(component, /trackName:typeof value\.trackName/);
  assert.match(component, /trackKnowledge:item\.trackKnowledge/);
});

test('new FP1 feedback and rival panels remain compact and responsive', () => {
  assert.match(css, /reserve-practice-feedback-grid/);
  assert.match(css, /reserve-rival-practice-list/);
  assert.match(css, /@media\(max-width:760px\)\{\.reserve-practice-feedback-grid/);
});
