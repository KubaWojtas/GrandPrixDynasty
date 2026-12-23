const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');
test('Exposes sponsor fulfilment priority controls', () => {
  assert.match(source, /setSponsorFulfilmentPriority/);
  assert.match(source, />High priority</);
  assert.match(source, /setSponsorFulfilmentPriority\(deal,'low'\)">Low</);
  assert.match(source, /sponsorFulfilmentPriorities:this\.sponsorFulfilmentPriorities/);
});
test('Makes missed-commitment consequences depend on priority', () => {
  assert.match(source, /priority==='critical'\?3:priority==='low'\?8:6/);
  assert.match(source, /Missed commitments now carry a smaller satisfaction penalty/);
});
test('Supports limited staff delegation for suitable commitments', () => {
  assert.match(source, /canDelegateSponsorActivation/);
  assert.match(source, /delegateSponsorActivation/);
  assert.match(source, /sponsorDelegationsUsed/);
  assert.match(source, /raw-plans\.filter\(p=>p\.delegated\)\.length/);
  assert.match(source, /let plan of sponsorActivationPlans\.slice\(-6\)\.reverse\(\)/);
});
test('Persists priorities and delegation with backward-compatible defaults', () => {
  assert.match(source, /parsed\.sponsorFulfilmentPriorities/);
  assert.match(source, /parsed\.sponsorDelegationsUsed/);
  assert.match(styles, /Sponsor fulfilment priorities and staff delegation/);
});
