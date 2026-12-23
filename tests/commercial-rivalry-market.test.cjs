const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync('src/styles.css', 'utf8');

test('Adds a sponsor market outlook derived from commercial appeal and reputation', () => {
  assert.match(app, /get sponsorMarketOutlook\(\)/);
  assert.match(app, /sponsorLegalReputation < 35/);
  assert.match(app, /sponsorLegalReputation >= 70 && this\.commercialAppeal >= 70/);
  assert.match(app, /this\.commercialAppeal >= 50/);
});
test('Presents estimated rival commercial competition', () => {
  assert.match(app, /get sponsorMarketRivals\(\)/);
  assert.match(app, /Apex Energy/);
  assert.match(app, /Northstar Finance/);
  assert.match(app, /let rival of sponsorMarketRivals\.slice\(0,4\)/);
});
test('Market intelligence and exclusive talks have distinct costs and effects', () => {
  assert.match(app, /action==='market'\?50000:100000/);
  assert.match(app, /commercialBiddingHeat=Math\.min\(100,this\.commercialBiddingHeat\+bump\)/);
  assert.match(app, /performanceBonus\*1\.08/);
});
test('Commercial actions are gated by career state, race window, funds and per-window use', () => {
  assert.match(app, /canRunSponsorMarketAction\(action:'market'\|'exclusive'\)/);
  assert.match(app, /this\.paddockActionsAvailable/);
  assert.match(app, /sponsorMarketActionsUsed\.includes/);
});
test('Market actions create financial ledger entries, news, world events and inbox messages', () => {
  assert.match(app, /recordFinance\(action==='market'\?'Sponsor market intelligence':'Exclusive sponsor negotiations'/);
  assert.match(app, /this\.recordCareerWorldEvent\('media',this\.nextRound,action==='market'/);
  assert.match(app, /this\.addCareerMail\('management','Commercial director'/);
});
test('Market state is saved and safely restored with legacy defaults', () => {
  assert.match(app, /rivalSponsorMarket:this\.rivalSponsorMarket/);
  assert.match(app, /sponsorMarketNews:this\.sponsorMarketNews/);
  assert.match(app, /sponsorMarketActionsUsed:this\.sponsorMarketActionsUsed/);
  assert.match(app, /this\.sponsorMarketActionsUsed=Array\.isArray\(parsed\.sponsorMarketActionsUsed\)/);
  assert.match(app, /this\.sponsorMarketNews=Array\.isArray\(parsed\.sponsorMarketNews\)/);
});
test('New careers reset the commercial rivalry market', () => {
  assert.match(app, /this\.rivalSponsorMarket=\[\]; this\.sponsorMarketNews=\[\]; this\.sponsorMarketActionsUsed=\[\]/);
});
test('Rival market panel has responsive styling', () => {
  assert.match(css, /Sponsor market and commercial rivalry/);
  assert.match(css, /@media\(max-width:700px\)\{\.sponsor-market-rivals/);
});
