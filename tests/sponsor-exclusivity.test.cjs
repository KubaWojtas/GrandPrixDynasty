const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');
test('Models sponsor categories and detects active category conflicts', () => {
  assert.match(app, /sponsorCategory\(deal:/);
  assert.match(app, /sponsorCategoryConflicts\(deal:SponsorDeal\)/);
  assert.match(app, /sponsorConflictNames\(deal:SponsorDeal\)/);
});
test('exclusivity raises guaranteed payments and blocks conflicting signings', () => {
  assert.match(app, /negotiateSponsorExclusivity\(deal:SponsorDeal\)/);
  assert.match(app, /basePayment:Math\.round\(deal\.basePayment\*\(1\+premium\/100\)/);
  assert.match(app, /categoryBlocked=this\.sponsorContracts\.some/);
  assert.match(app, /removeSponsorExclusivity\(deal:SponsorDeal\)/);
});
test('existing conflicting sponsor contracts can be ended with explicit consequences', () => {
  assert.match(app, /endConflictingSponsor\(protectedDeal:SponsorDeal,conflict:SponsorDeal\)/);
  assert.match(app, /sponsorReputation=Math\.max\(0,this\.sponsorReputation-2\)/);
  assert.match(app, /this\.sponsorContracts=this\.sponsorContracts\.filter\(item=>item\.id!==conflict\.id\)/);
});
test('exclusivity is persisted and has responsive UI documentation', () => {
  assert.match(app, /categoryExclusivity:!!deal\.categoryExclusivity/);
  assert.match(app, /sponsorContracts:this\.sponsorContracts/);
  assert.match(app, /Offer exclusivity, \+10%/); assert.match(app, /endConflictingSponsor\(deal, conflict\)/);
  assert.match(css, /Sponsor exclusivity and category conflicts/);
});
