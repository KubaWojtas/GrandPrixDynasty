const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const component = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = appTemplate();

test('market negotiations automatically target the earliest-expiring user seat', () => {
  assert.match(component, /suggestedDriverSuccessionSeat\(\):0\|1/);
  assert.match(component, /this\.canJoinAtOnce\(driver\)\?this\.marketNegotiationSeat:this\.suggestedDriverSuccessionSeat\(\)/);
  assert.match(component, /sort\(\(a,b\)=>a\.remaining-b\.remaining\|\|a\.index-b\.index\)/);
});

test('market negotiation identifies the outgoing driver and succession context', () => {
  assert.match(component, /driverSuccessionSeatName\(\)/);
  assert.match(component, /marketNegotiationSeatNeedsSuccession\(\):boolean/);
  assert.match(html, /marketNegotiationSeatNeedsSuccession\(\)/);
  assert.match(html, /Other drivers join next season, in the seat whose contract ends first/);
});

test('confirmed pre-contract agreements protect their seat from automatic fallback replacement', () => {
  const method = component.match(/resolveExpiredManagedContracts\(\):void \{[\s\S]*?\n/)[0];
  assert.match(method, /preContractAgreements\.some/);
  assert.match(method, /item\.seat===seat/);
  assert.match(method, /if\(planned\)continue/);
});

test('pre-contract seat protection only applies to pending agreements effective by next season', () => {
  const method = component.match(/resolveExpiredManagedContracts\(\):void \{[\s\S]*?\n/)[0];
  assert.match(method, /item\.status==='pending'/);
  assert.match(method, /item\.effectiveYear<=this\.seasonYear\+1/);
});
