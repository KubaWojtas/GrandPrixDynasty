const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Offers three priced sponsor activation deliverables', () => {
  assert.match(app, /sponsorActivationCost\(kind:'social'\|'hospitality'\|'appearance'\)/);
  const pricing = require('./helpers/load-ts.cjs').loadTs('src/app/domain/pricing.ts');
  assert.deepEqual(['social', 'hospitality', 'appearance'].map(pricing.sponsorActivationCost), [25_000, 100_000, 60_000]);
  assert.match(app, /deliverSponsorActivation\(deal:SponsorDeal,kind:'social'\|'hospitality'\|'appearance'\)/);
  assert.match(app, /<h3 class="drivers-sub">Keep them happy<\/h3>/);
});

test('Sponsor activations affect satisfaction, commercial metrics and finance', () => {
  assert.match(app, /this\.recordFinance\(`\$\{this\.sponsorActivationLabel\(kind\)\} · \$\{deal\.name\}`,cost,'expense'\)/);
  assert.match(app, /satisfactionGain=kind==='social'\?5:kind==='hospitality'\?7:8/);
  assert.match(app, /this\.commercialFanPopularity=Math\.min\(100,this\.commercialFanPopularity\+4\)/);
  assert.match(app, /this\.sponsorReputation=Math\.min\(100,this\.sponsorReputation\+2\)/);
  assert.match(app, /Sponsor activation delivered/);
});

test('Activation use is limited per partner and race window and persists in saves', () => {
  assert.match(app, /sponsorActivationKey\(deal:SponsorDeal/);
  assert.match(app, /!this\.sponsorActivationActionsUsed\.includes\(this\.sponsorActivationKey\(deal,kind\)\)/);
  assert.match(app, /sponsorActivationActionsUsed:this\.sponsorActivationActionsUsed/);
  assert.match(app, /sponsorActivationActionsUsed=Array\.isArray\(parsed\.sponsorActivationActionsUsed\)/);
  assert.match(css, /sponsor-activation-options/);
});
