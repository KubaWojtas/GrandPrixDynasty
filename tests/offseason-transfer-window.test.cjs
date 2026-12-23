const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const html = appTemplate();

test('Exposes a ranked free-agent shortlist from the existing driver market',()=>{
  assert.match(ts,/get offseasonTransferFreeAgents\(\):CareerMarketDriver\[\]/);
  assert.match(ts,/driver\.currentTeam==='Free Agent'/);
  assert.match(ts,/sort\(\(a,b\)=>b\.rating-a\.rating\)\.slice\(0,5\)/);
});
test('Identifies expiring rival contracts without listing own-team drivers',()=>{
  assert.match(ts,/get offseasonTransferExpiringDrivers\(\):CareerMarketDriver\[\]/);
  assert.match(ts,/driver\.currentTeam!=='Free Agent'&&driver\.racesRemaining>0/);
  assert.match(ts,/!this\.driverAlreadyOnMyTeam\(driver\)/);
});
test('Shortlist actions reuse the existing negotiation flow',()=>{
  assert.match(html,/\(click\)="startMarketNegotiation\(driver\)"/);
  assert.match(html,/navigateDock\('team','market'\)/);
  assert.match(html,/offseasonActive/);
});
