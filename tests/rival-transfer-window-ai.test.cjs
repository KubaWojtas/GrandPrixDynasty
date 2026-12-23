const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts'));
const template = fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8');

test('Resolves a rival transfer window at off-season start', () => {
  assert.match(source, /resolveRivalOffseasonTransferWindow\(\)/);
  assert.match(source, /this\.resolveRivalOffseasonTransferWindow\(\);this\.careerCalendarNews/);
});
test('Rival AI only signs available drivers and requires a meaningful seat upgrade', () => {
  assert.match(source, /item\.currentTeam==='Free Agent'\|\|\(item\.racesRemaining>0&&item\.racesRemaining<=this\.seasonRaceCount\)/);
  assert.match(source, /item\.rating>=weakest\.rating\+2/);
  assert.match(source, /salaryPressure/);
  assert.match(source, /incumbentRelation\.loyalty/);
  assert.match(source, /!this\.driverAlreadyOnMyTeam\(item\)/);
});
test('Transfer resolution updates both line-ups and the market', () => {
  assert.match(source, /team\.drivers\[seat\]=\{name:candidate\.name,rating:candidate\.rating,team:team\.name\}/);
  assert.match(source, /candidate\.currentTeam=team\.name/);
  assert.match(source, /oldMarket\.currentTeam='Free Agent'/);
  assert.match(source, /Rival transfer window resolved/);
});
test('Transfer resolution is capped and idempotent per season', () => {
  assert.match(source, /if\(this\.driverMarketNews\.some\(item=>item\.includes\(marker\)\)\)return/);
  assert.match(source, /if\(moves\.length>=budget\)break/);
});
test('Keeps transfer-window reporting compact in existing Career HQ', () => {
  assert.match(source, /Rival transfer window/);
  assert.match(template, /home-transfers/);
});
