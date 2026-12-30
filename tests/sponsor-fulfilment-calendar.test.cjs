const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');
test('Exposes sponsor fulfilment calendar and workload UI', () => {
  assert.match(source, /<h2>Work before the next race<\/h2>/);
  assert.match(source, /sponsorWorkloadForWindow/);
  assert.match(source, /Plan social, 1 point/);
  assert.match(source, /Plan appearance, 2/);
});
test('Limits planned workload and driver appearances', () => {
  assert.match(source, /sponsorWorkloadForWindow\+points<=4/);
  assert.match(source, /sponsorDriverLoadForWindow<3/);
  assert.match(source, /plan\.status==='planned'\?\{\.\.\.plan,status:'delivered'\}/);
});
test('Persists sponsor activation plans in career saves', () => {
  assert.match(source, /sponsorActivationPlans:this\.sponsorActivationPlans/);
  assert.match(source, /parsed\.sponsorActivationPlans/);
  assert.match(styles, /\.sponsor-fulfilment-calendar/);
});
test('Penalises missed planned deliverables when the calendar advances', () => {
  assert.match(source, /resolveOverdueSponsorActivations\(\):void/);
  assert.match(source, /status:'missed'/);
  assert.match(source, /sponsorSatisfaction\(deal\)-penalty/);
});
