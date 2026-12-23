const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('Sponsorship management has its own Finances destination tab without adding HQ tabs', () => {
  assert.match(app, /class="money sponsors hq-sponsorship-panel" \[hidden\]="careerHqTab !== 'sponsors'"/);
  assert.match(app, /<h2>Your partners<\/h2>/);
  assert.doesNotMatch(app, /<nav class="career-hq-tabs"/);
});

test('Sponsor offers include guaranteed payments, performance targets, terms and a negotiation trade-off', () => {
  assert.match(app, /type SponsorTarget = 'points' \| 'top5' \| 'podium'/);
  assert.match(app, /type SponsorDeal =/);
  assert.match(app, /\(click\)="negotiateSponsor\(offer\)"/);
  assert.match(app, /chooseSponsorPackage\(/);
  assert.match(app, /baseFactor:1\.12,bonusFactor:0\.82/);
  assert.match(app, /finishSponsorNegotiation\(accept:boolean\)/);
  assert.match(app, /compromise terms/);
  assert.match(app, /Paid after every Grand Prix/);
});

test('Sponsor slots are capped at one title partner and three secondary partners', () => {
  assert.match(app, /get hasTitleSponsor\(\): boolean/);
  assert.match(app, /this\.sponsorContracts\.filter\(deal => deal\.tier === 'secondary'\)\.length < 3/);
  assert.match(app, /canSignSponsor\(offer: SponsorDeal\): boolean/);
});

test('Sponsor payments and bonuses settle only through the completed race lifecycle', () => {
  assert.match(app, /settleSponsorContracts\(race: Race\): void/);
  assert.match(app, /this\.recordFinance\(`\$\{deal\.name\} · guaranteed sponsorship`, deal\.basePayment, 'income', race\.round\)/);
  assert.match(app, /this\.recordFinance\(`\$\{deal\.name\} · performance bonus`, deal\.performanceBonus, 'income', race\.round\)/);
  assert.match(app, /this\.settleSponsorContracts\(completed\)/);
  assert.match(app, /const settlementKey = this\.raceSettlementKey\(completed\)/);
});

test('Sponsor reputation, offers, contracts and updates persist in local career saves', () => {
  for (const field of ['sponsorOffers', 'sponsorContracts', 'sponsorOfferSequence', 'sponsorReputation', 'sponsorNews']) {
    assert.match(app, new RegExp(`${field}:this\\.${field}`));
    assert.match(app, new RegExp(`this\\.${field} =`));
  }
  assert.match(app, /this\.refreshSponsorOffers\(\); this\.save\(\);/);
});

test('New careers seed commercial offers and contracts progress across race weekends', () => {
  assert.match(app, /this\.driverContracts = \{\}; this\.ensureDriverContracts\(\); this\.sponsorContracts = \[\]; this\.sponsorOffers = \[\];/);
  assert.match(app, /this\.seedCareerDriverMarket\(\); this\.save\(\)/);
  assert.match(app, /const remainingRaces = deal\.remainingRaces - 1/);
  assert.match(app, /this\.sponsorReputation = Math\.min\(100, this\.sponsorReputation \+ 1\)/);
  assert.match(app, /this\.sponsorReputation = Math\.max\(0, this\.sponsorReputation - 1\)/);
  assert.match(app, /const reputationMultiplier = \(0\.62 \+ this\.sponsorReputation \/ 450 \+ this\.teamReputation \/ 300 \+ this\.commercialAppeal \/ 500 \+ this\.commercialBiddingHeat \/ 700\) \* \(this\.sponsorEconomyIndex \/ 100\)/);
});
