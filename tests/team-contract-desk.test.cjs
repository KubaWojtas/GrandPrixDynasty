const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = appTemplate();
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Team navigation exposes a dedicated Contracts destination', () => {
  assert.match(html, /navigateDock\('team','contracts'\)/);
  assert.match(ts, /if \(tab === 'contracts'\) this\.careerHqTab = 'contracts'/);
  assert.match(html, /isContractsDestination\(\)/);
});

test('Contract desk surfaces driver and staff contract details and existing actions', () => {
  assert.match(html, /driverContractStatus\(driver\)/);
  assert.match(html, /beginDriverContractNegotiation\(driver, true\)/);
  assert.match(html, /staffContractStatus\(staff\)/);
  assert.match(html, /renewStaffContract\(staff\)/);
  assert.match(ts, /get expiringTeamContractCount/);
});

test('Contract desk has responsive presentation styles', () => {
  assert.match(css, /team-contracts-panel/);
  assert.match(css, /@media\(max-width:900px\)/);
});
