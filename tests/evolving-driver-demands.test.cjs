const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());

test('Evaluates driver demands at regular season checkpoints after race results are archived', () => {
  assert.match(source, /this\.completedRaces = \[\.\.\.this\.completedRaces, archivedRace\];\s*this\.updateScoutingFromRace\(completed\);\s*this\.generateDynamicDriverDemands\(completed\.round\);/);
  assert.match(source, /generateDynamicDriverDemands\(round:number\): void/);
  assert.match(source, /round<4\|\|round%4!==0/);
});

test('Considers results, morale, ambition, car competitiveness and rival interest', () => {
  for (const token of ['fantasyDriverPoints(name)', 'driverMoraleValue(name)<43', "relation.ambition==='championship'", 'effectiveConstructorRating', 'agent.rivalInterest>=45', 'sporting status', 'competitive direction']) {
    assert.ok(source.includes(token), `missing demand driver: ${token}`);
  }
});

test('Prevents duplicate unresolved requests and caps demand frequency', () => {
  assert.match(source, /existingSeasonDemands>=2/);
  assert.match(source, /mail\.action\?\.kind==='driver-demand'&&mail\.action\.targetId===name&&!mail\.action\.resolved/);
  assert.match(source, /driver-demand-checkpoint-\$\{this\.seasonYear\}-\$\{round\}-\$\{name\}/);
});

test('Allows driver-initiated early retention talks without enabling ordinary early renewals', () => {
  assert.match(source, /beginDriverContractNegotiation\(driver:FantasyAsset,allowEarlyTalks=false\)/);
  assert.match(source, /this\.beginDriverContractNegotiation\(driver,true\)/);
  assert.match(source, /if\(\(contract\.racesRemaining>this\.seasonRaceCount&&!allowEarlyTalks\)\|\|!this\.canManageTeamOrders\)/);
});
