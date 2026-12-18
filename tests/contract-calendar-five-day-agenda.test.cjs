const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Calendar tab exposes five dated race-weekend agenda days and paddock watch', () => {
  assert.match(source, /get fiveDayAgenda\(\): FiveDayAgendaItem\[\]/);
  assert.match(source, /<h3 class="drivers-sub">The next five days<\/h3>/);
  assert.match(source, /<h2>Paddock watch<\/h2>/);
  assert.match(source, /Teammate rivalry/);
  assert.match(styles, /\.five-day-agenda-grid/);
});

test('Contract calendar lists driver expiry dates and pending pre-contracts', () => {
  assert.match(source, /get contractCalendarEntries\(\): ContractCalendarEntry\[\]/);
  assert.match(source, /<h2>Contract dates<\/h2>/);
  assert.match(source, /contractEndYear/);
  assert.match(source, /pre-contract/);
});

test('A contracted driver in their final season can agree a pre-contract without an immediate transfer fee', () => {
  assert.match(source, /isPreContractTarget\(driver:CareerMarketDriver\):boolean/);
  assert.match(source, /AGREE PRE-CONTRACT/);
  assert.match(source, /effectiveYear:this\.seasonYear\+1/);
  assert.match(source, /marketNegotiationExclusiveActive\(driver:CareerMarketDriver\):boolean/);
  assert.match(source, /marketNegotiationExclusiveActive\(target\)/);
  assert.match(source, /this\.applyPreContractAgreements\(\)/);
  assert.match(source, /Pre-contract signing bonus ·/);
});

test('Pre-contracts persist, are validated at season rollover and produce a signing announcement', () => {
  assert.match(source, /preContractAgreements:this\.preContractAgreements/);
  assert.match(source, /parsed\.preContractAgreements/);
  assert.match(source, /Pre-contract signing announced/);
  assert.match(source, /Pre-contract cancelled/);
});
