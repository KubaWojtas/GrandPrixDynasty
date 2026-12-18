const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));

test('Adds persisted ownership succession and sale state with migration defaults', () => {
  assert.match(source, /ownershipTenureYears = 0/);
  assert.match(source, /ownershipStartYear = 2026/);
  assert.match(source, /ownershipSuccessionRisk = 18/);
  assert.match(source, /ownershipSaleStatus: 'none'\|'pending'\|'rejected'\|'completed'/);
  assert.match(source, /ownershipSaleStatus:this\.ownershipSaleStatus/);
  assert.match(source, /this\.ownershipSaleStatus=\['none','pending','rejected','completed'\]\.includes\(parsed\.ownershipSaleStatus\)\?parsed\.ownershipSaleStatus:'none'/);
  assert.match(source, /ownershipStartYear:this\.ownershipStartYear/);
});

test('Presents ownership succession as an owner-only decision', () => {
  assert.match(source, /Could the team be sold\?/);
  assert.match(source, /ownershipSuccessionRisk/);
  assert.match(source, /Owner decision/);
  assert.match(source, /Only the owner decides on a sale/);
  assert.doesNotMatch(source, /EXPLORE TEAM SALE|ACCEPT SALE|REJECT OFFER/);
});

test('Allows the player to negotiate a team sale before the season starts', () => {
  assert.match(source, /get canOpenOwnershipSaleNegotiations\(\): boolean/);
  assert.match(source, /openOwnershipSaleNegotiations\(\): void/);
  assert.match(source, /this\.completedRaces\.length===0/);
  assert.match(source, /this\.ownershipSaleStatus='pending'/);
});

test('Records accepted sales while preserving sporting continuity and applying transition capital', () => {
  assert.match(source, /resolveOwnershipSale\(decision:'accept'\|'reject'\): void/);
  assert.match(source, /this\.ownershipSaleStatus='completed'/);
  assert.match(source, /recordFinance\(`Team sale transition reserve · \${buyer}`,this\.ownershipSaleOffer\*0\.08,'income'\)/);
  assert.match(source, /existing team, contracts, sporting history and results/);
  assert.match(source, /this\.ownershipStartYear=this\.seasonYear/);
});

test('Creates unsolicited acquisition offers when succession risk becomes critical', () => {
  assert.match(source, /this\.ownershipSuccessionRisk>=75/);
  assert.match(source, /Meridian Global Motorsport/);
  assert.match(source, /Unsolicited team acquisition offer/);
});

test('Logs accepted and rejected ownership decisions in career history', () => {
  assert.match(source, /Team sale negotiations opened/);
  assert.match(source, /Ownership succession completed/);
  assert.match(source, /Team sale offer rejected/);
  assert.match(source, /addCareerChronicle\(this\.seasonYear,'politics'/);
});
