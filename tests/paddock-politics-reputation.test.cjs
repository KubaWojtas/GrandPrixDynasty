const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('paddock politics is placed in the existing Season & Finance HQ and keeps three HQ tabs', () => {
  assert.match(app, /class="season history-page paddock-politics-panel" \[hidden\]="careerHqTab !== 'seasonFinance'"/);
  assert.doesNotMatch(app, /<nav class="career-hq-tabs"/);
});

test('team reputation changes with settled race results and remains bounded', () => {
  assert.match(app, /updateTeamReputation\(race:Race\)/);
  assert.match(app, /this\.updateTeamReputation\(race\)/);
  assert.match(app, /this\.teamReputation=Math\.max\(0,Math\.min\(100,this\.teamReputation\+delta\)\)/);
});

test('three distinct paddock actions have costs and meaningful effects', () => {
  assert.match(app, /id:'fia-forum',title:'FIA technical forum',cost:450_000/);
  assert.match(app, /id:'sponsor-showcase',title:'Commercial showcase',cost:250_000/);
  assert.match(app, /id:'talent-summit',title:'Driver & staff networking',cost:350_000/);
  assert.match(app, /adaptationCost:Math\.max\(1_500_000,this\.upcomingRegulation\.adaptationCost-250_000\)/);
  assert.match(app, /sponsor satisfaction still depends on race targets/);
  assert.match(app, /discountedSigningBonus\(driver\.signingBonus,this\.paddockPoliticsUsed\.includes\(`\$\{this\.seasonYear\}:talent-summit`\)\)/);
  const market = require('./helpers/load-ts.cjs').loadTs('src/app/domain/driver-market.ts');
  assert.equal(market.discountedSigningBonus(1_000_000, true), 900_000);
  assert.equal(market.discountedSigningBonus(1_000_000, false), 1_000_000);
});

test('paddock actions are budget-gated, once per season, and locked during race weekends', () => {
  assert.match(app, /get paddockActionsAvailable\(\): boolean/);
  assert.match(app, /!this\.paddockPoliticsUsed\.includes\(`\$\{this\.seasonYear\}:\$\{actionId\}`\)/);
  assert.match(app, /this\.careerBudget>=action\.cost/);
  assert.match(app, /this\.recordFinance\(`Paddock politics · \$\{action\.title\}`,action\.cost,'expense'\)/);
});

test('team and sponsor reputation influence newly generated sponsor offer value', () => {
  assert.match(app, /const reputationMultiplier = \(0\.62 \+ this\.sponsorReputation \/ 450 \+ this\.teamReputation \/ 300 \+ this\.commercialAppeal \/ 500 \+ this\.commercialBiddingHeat \/ 700\) \* \(this\.sponsorEconomyIndex \/ 100\)/);
});

test('reputation, used actions and briefing history persist through local save migration', () => {
  assert.match(app, /teamReputation:this\.teamReputation,[\s\S]*paddockPoliticsUsed:this\.paddockPoliticsUsed, paddockPoliticsNews:this\.paddockPoliticsNews/);
  assert.match(app, /this\.teamReputation = Number\.isFinite\(parsed\.teamReputation\)/);
  assert.match(app, /this\.paddockPoliticsUsed = Array\.isArray\(parsed\.paddockPoliticsUsed\)/);
  assert.match(app, /this\.paddockPoliticsNews = Array\.isArray\(parsed\.paddockPoliticsNews\)/);
});

test('politics UI is responsive', () => {
  assert.match(styles, /\.paddock-action-grid\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(styles, /@media\(max-width:760px\)\{\.paddock-reputation-summary\{grid-template-columns:1fr\}/);
});
