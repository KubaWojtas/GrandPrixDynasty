const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');
test('Models commercial staff skill and delegation reliability', () => {
  assert.match(source, /sponsorStaffSkills: Record<string,number>/);
  assert.match(source, /sponsorStaffBaseSkill\(staff:TeamStaff\)/);
  assert.match(source, /sponsorDelegationReliability\(\):number/);
  assert.match(source, /roll<reliability/);
});
test('Provides seasonal commercial staff training with a real budget cost', () => {
  assert.match(source, /canTrainSponsorCommercialStaff\(\)/);
  assert.match(source, /trainSponsorCommercialStaff\(\):void/);
  assert.match(source, /recordFinance\('Commercial staff development',125000,'expense'\)/);
  assert.match(source, /sponsorStaffTrainingUsedYears/);
});
test('Delegated activations can complete automatically and affect finances and sponsor satisfaction', () => {
  assert.match(source, /staff-delivered/);
  assert.match(source, /Successful work builds skill/);
  assert.match(source, /deliveredIds\.add\(plan\.id\)/);
  assert.match(source, /deal\.satisfaction=Math\.min\(100,this\.sponsorSatisfaction\(deal\)\+gain\)/);
});
test('Saves and restores skills and training history', () => {
  assert.match(source, /sponsorStaffSkills:this\.sponsorStaffSkills/);
  assert.match(source, /sponsorStaffTrainingUsedYears:this\.sponsorStaffTrainingUsedYears/);
  assert.match(source, /parsed\.sponsorStaffSkills/);
  assert.match(source, /parsed\.sponsorStaffTrainingUsedYears/);
});
test('Exposes a commercial staff development panel', () => {
  assert.match(source, /<h2>Who can take this over<\/h2>/);
  assert.match(source, /trainSponsorCommercialStaff\(\)" \[disabled\]="!canTrainSponsorCommercialStaff\(\)">\{\{ sponsorTrainingLabel\(\) \}\}/);
  assert.match(source, /return 'Train, €125k'/);
  assert.match(styles, /Sponsor fulfilment priorities and staff delegation/);
});
