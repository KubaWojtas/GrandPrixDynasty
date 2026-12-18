const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('managed drivers can choose a focused attribute training programme', () => {
  assert.match(app, /driverTrainingFocusFor\(name:string\): DriverAttributeKey/);
  assert.match(app, /setDriverTrainingFocus\(name:string,focus:DriverAttributeKey\)/);
  assert.match(app, /trainDriverAttribute\(name:string\)/);
  assert.match(app, /Focused training · \$\{label\}/);
  assert.match(app, /trainDriverAttribute\(name\)/);
});

test('focused training is limited by window, calendar gap, budget and potential', () => {
  assert.match(app, /calendarTrainingDays>=7/);
  assert.match(app, /careerBudget>=250_000/);
  assert.match(app, /driverAttributeTrainingUsed\[this\.driverAttributeTrainingKey\(name\)\]===undefined/);
  assert.match(app, /driverOverallFromAttributes\(profile\.attributes\)<profile\.potential/);
});

test('training decisions and selected focus persist with career saves', () => {
  assert.match(app, /driverAttributeTrainingUsed:this\.driverAttributeTrainingUsed/);
  assert.match(app, /driverAttributeTrainingFocus:this\.driverAttributeTrainingFocus/);
  assert.match(app, /parsed\.driverAttributeTrainingUsed/);
  assert.match(app, /parsed\.driverAttributeTrainingFocus/);
});

test('scouting reports identify strengths and development areas from actual attribute profiles', () => {
  assert.match(app, /const sortedAttributes=this\.driverAttributeDefinitions/);
  assert.match(app, /attributeStrengths=sortedAttributes\.slice\(0,3\)/);
  assert.match(app, /developmentAreas=sortedAttributes\.slice\(-2\)/);
  assert.match(app, /attributeRanges:Partial<Record<DriverAttributeKey/);
  assert.match(app, /report\.attributeStrengths/);
  assert.match(app, /report\.attributeRanges/);
  assert.match(app, /Attribute ratings are approximate ranges/);
});

test('training cost and skill changes are recorded in finance, history and inbox', () => {
  assert.match(app, /recordFinance\(`Driver development · \$\{name\} · \$\{label\}`,250_000,'expense'\)/);
  assert.match(app, /changeDriverAttribute\(name,focus,1,`Focused training/);
  assert.match(app, /addCareerMail\('training','Driver performance coach'/);
});

test('training and scouting styles work in compact layouts', () => {
  assert.match(css, /\.driver-focused-training/);
  assert.match(css, /\.scout-attribute-ratings/);
  assert.match(css, /@media\(max-width:700px\).*?\.driver-focused-training/s);
});

test('academy training advances the matching driver attribute rather than only legacy substats', () => {
  assert.match(app, /focusMap:Record<AcademyDriver\['trainingFocus'\],DriverAttributeKey>/);
  assert.match(app, /Academy training · \$\{this\.academyFocusDescription\(legacyKey\)\}/);
  assert.match(app, /junior\.rating=this\.driverOverallFromAttributes\(profile\.attributes\)/);
});
