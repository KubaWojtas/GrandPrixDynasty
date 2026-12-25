const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');
const costs = loadTs('src/app/domain/team-costs.ts');
const pu = loadTs('src/app/domain/power-unit-allocation.ts');
const profiles = loadTs('src/app/domain/circuit-profiles.ts');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('bigger teams carry much bigger organisation costs and start with bigger reserves', () => {
  const small = costs.annualOrganisationCost(77), mid = costs.annualOrganisationCost(83), big = costs.annualOrganisationCost(94);
  assert.ok(small >= 7_000_000 && small <= 9_000_000, `small ${small}`);
  assert.ok(mid > small * 2 && mid < 30_000_000, `mid ${mid}`);
  assert.ok(big > 90_000_000 && big < 130_000_000, `big ${big}`);
  const perRace = costs.organisationCostPerRace(94, 23);
  assert.equal(perRace.people + perRace.buildings, Math.round(big / 23));
  assert.ok(costs.headcount(94) > costs.headcount(77));
  assert.ok(costs.startingBudget(94) > costs.startingBudget(77));
  assert.equal(costs.nextOrganisationRating(80, 90), 85, 'the organisation grows halfway towards the car each season');
  assert.equal(costs.nextOrganisationRating(94, 94, 205_000_000), 94, 'a champion can carry its size');
  const slump = costs.nextOrganisationRating(94, 94, 58_000_000);
  assert.ok(slump < 91 && slump > 88, `a slumping big team scales back: ${slump}`);
});

test('organisation costs are charged every race and the size is saved and grows each season', () => {
  const finance = read('src/app/features/contracts-and-finance.feature.ts');
  assert.match(finance, /workforce salaries`, organisation\.people/);
  assert.match(finance, /factory & buildings`, organisation\.buildings/);
  assert.match(read('src/app/features/game-setup.feature.ts'), /this\.careerBudget = teamCosts\.startingBudget\(team\.rating\)/);
  const rollover = read('src/app/features/season-rollover.feature.ts');
  assert.match(rollover, /teamCosts\.nextOrganisationRating\(before, this\.effectiveConstructorRating, this\.seasonIncome\)/);
  assert.ok(rollover.indexOf('this.resizeOrganisationForNewSeason();') < rollover.indexOf('this.seasonIncome = 0;'), 'resized before the income resets');
  assert.match(read('src/app/domain/save-load.ts'), /'teamOrganisationRating'/);
  assert.match(appTemplate(), /class="[^"]*organisation-cost-note"/);
});

test('parts are changed so that four units cover the season, and never after the last race', () => {
  const base = { allocation: 4, wearPerRace: 14, comfort: 70 };
  assert.equal(pu.partChangeAdvised({ ...base, wear: 72, replacements: 0, remainingRaces: 18 }), true, 'plenty of units left');
  assert.equal(pu.partChangeAdvised({ ...base, wear: 72, replacements: 2, remainingRaces: 9 }), false, 'one unit left cannot cover nine races: stretch');
  assert.equal(pu.partChangeAdvised({ ...base, wear: 84, replacements: 2, remainingRaces: 9 }), true, 'would not survive another race');
  assert.equal(pu.partChangeAdvised({ ...base, wear: 80, replacements: 3, remainingRaces: 3 }), false, 'last unit is stretched');
  assert.equal(pu.partChangeAdvised({ ...base, wear: 90, replacements: 3, remainingRaces: 3 }), true, 'last unit would fail: a fifth one with a penalty');
  assert.equal(pu.partChangeAdvised({ ...base, wear: 99, replacements: 0, remainingRaces: 0 }), false, 'nothing changes after the finale');
  assert.equal(pu.engineReplacementCost(0), 450_000, 'units inside the allocation come with the supply deal');
  assert.equal(pu.engineReplacementCost(3), 1_800_000, 'a fifth engine is bought at full price');
  assert.equal(pu.gearboxReplacementCost(3), 850_000);
  // A whole season at 14% a race fits in four engines.
  let state = pu.freshAiPowerUnit(), penalties = 0;
  for (let race = 1; race <= 23; race++) {
    state.engineWearPercent += 14; state.gearboxWearPercent += 15;
    const plan = pu.planAiPowerUnit(state, { team: 'Haas', engineFailed: false, remainingRaces: 23 - race });
    state = plan.state; penalties += plan.penalty;
  }
  assert.equal(penalties, 0);
});

test('simulated races wear parts at the live rate and the season sim manages your parts', () => {
  const sim = read('src/app/features/race-simulation.feature.ts');
  assert.match(sim, /const SIMULATED_ENGINE_WEAR_PER_LAP = 0\.24;/);
  assert.match(sim, /engineWearPercent:Math\.min\(100, lap \* SIMULATED_ENGINE_WEAR_PER_LAP\)/);
  assert.match(read('src/app/features/qualifying-and-draft.feature.ts'), /if \(this\.engineChangeAdvised\(asset\)\) this\.replaceEngineForSeasonSimulation\(asset\);/);
});

test('AI pit walls use Safety Cars and plan their stop for their tyre', () => {
  const wall = read('src/app/domain/pit-wall.ts');
  const { neutralisedStopChance } = loadTs('src/app/domain/pit-wall.ts');
  const due = { tyre: 'Medium', tyreAge: 15, lapsToPlannedStop: 6 };
  assert.equal(neutralisedStopChance({ ...due, neutralisationType: 'SAFETY CAR' }), 0.95);
  assert.equal(neutralisedStopChance({ ...due, neutralisationType: 'VIRTUAL SAFETY CAR' }), 0.7);
  assert.match(wall, /a cheap extra stop for fresh rubber/);
  assert.match(read('src/app/features/race-simulation.feature.ts'), /: lapPace\.bestOneStopLap\(laps, this\.strategyWearFactor/);
});

test('the Bahrain Grand Prix held in Malaysia uses the Sepang track', () => {
  assert.equal(profiles.circuitProfile('Bahrain Grand Prix · Malaysia', 'Sepang International Circuit').shortName, 'Sepang');
  assert.equal(profiles.circuitProfile('Bahrain Grand Prix', 'Sakhir').shortName, 'Sakhir');
});

test('the awards speak about your team, not a fantasy game, and use the real season length', () => {
  const app = require('./helpers/component-source.cjs').readComponentSource('src/app/app.component.ts');
  for (const old of ['Fantasy championship', 'Top drafted driver', 'Best fantasy weekend', 'Fantasy podiums', 'your fantasy entries', 'of 24']) assert.ok(!app.includes(old), old);
  assert.ok(!appTemplate().includes('of 24 rounds'));
});
