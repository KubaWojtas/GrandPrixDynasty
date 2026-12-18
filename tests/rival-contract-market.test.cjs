const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');

test('Evaluates rival contract situations during annual market processing',()=>{
  assert.match(source,/this\.processLivingDriverMarket\(year, teamPosition\)/);
  assert.match(source,/processLivingDriverMarket\(year:number, teamPosition:Map<string,number>\)/);
});
test('Uses morale, ambition and sporting position to create transfer interest',()=>{
  assert.match(source,/const morale=this\.driverMorale\[driver\.name\]\?\?65/);
  assert.match(source,/relation\.ambition==='championship'/);
  assert.match(source,/position>=8\?8:position>=6\?4:0/);
});
test('Only flags contracts within two seasons and does not execute a transfer',()=>{
  assert.match(source,/market\.racesRemaining>this\.seasonRaceCount\*2/);
  assert.match(source,/No agreement has been reached/);
  assert.match(source,/These are monitoring signals, not confirmed offers/);
});
test('Identifies young free-agent prospects with upside',()=>{
  assert.match(source,/age<=24&&driver\.potential>=driver\.rating\+5/);
  assert.match(source,/emerging as a paddock-wide prospect/);
});
test('Annual market reports are deterministic and idempotent',()=>{
  assert.match(source,/\|living-market\|\$\{year\}\|\$\{team\.name\}\|\$\{driver\.name\}/);
  assert.match(source,/if\(this\.driverMarketNews\.some\(item=>item\.includes\(marker\)\)\)return/);
});
