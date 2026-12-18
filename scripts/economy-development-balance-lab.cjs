#!/usr/bin/env node
'use strict';

// Deterministic stress model. It is intentionally anchored to the
// actual live economy constants/formulas, but does not claim to execute Angular.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = require('../tests/helpers/component-source.cjs').readComponentSource(path.join(__dirname, '../src/app/app.component.ts'));

function capture(regex, label) {
  const match = source.match(regex);
  assert.ok(match, `Could not read live ${label} contract`);
  return match;
}
const design = require('../tests/helpers/load-ts.cjs').loadTs('src/app/domain/car-design.ts');
const upgradeCosts = ['aero', 'chassis', 'engine', 'reliability'].map(key => design.LEVEL_COSTS[key]);
// Finance rules now live in a pure domain module, so the lab runs the real code instead of scraping source text.
const finance = require('../tests/helpers/load-ts.cjs').loadTs('src/app/domain/finance.ts');
const prizeFloor = finance.PRIZE_FLOOR_PER_RACE;
const reserve = Number(capture(/readonly financeReserveTarget = ([0-9_]+)/, 'reserve target')[1].replaceAll('_', ''));

function hash32(value) { let h = 2166136261; for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619); return h >>> 0; }
function unit(seed, key) { return hash32(`${seed}|${key}`) / 0x100000000; }
function runCareer(seed) {
  const seedNum = hash32(seed);
  let budget = 20_000_000;
  let income = 0, expenses = 0, upgradesBought = 0, insolventRaces = 0;
  const raceNets = [];
  const sponsorCount = seedNum % 4; // 0–3 active guaranteed deals, intentionally includes no-sponsor starts.
  const sponsorPerRace = sponsorCount * (350_000 + (seedNum % 5) * 100_000);
  const driverPayroll = sponsorCount === 0 ? 2 * 12_000_000 / 24 : 2 * (2_500_000 + (seedNum % 8) * 1_400_000) / 24;
  const staffPayroll = (seedNum % 3) * 1_800_000 / 24;
  const scoutingPayroll = (seedNum % 2) * 1_000_000 / 24;
  for (let year = 0; year < 10; year++) {
    for (let round = 0; round < 24; round++) {
      const resultPrize = sponsorCount === 0 && driverPayroll > 900_000 ? prizeFloor : prizeFloor + Math.round(unit(seed, `${year}|${round}|result`) * 2_750_000);
      const sponsorship = sponsorPerRace;
      const merchandise = Math.round((25_000 + (seedNum % 75) * 1_800 + 40_000 + (seedNum % 3) * 95_000) * (0.85 + (60 + seedNum % 40) / 300));
      const operations = finance.operatingCostPerRace(60 + seedNum % 30);
      const costs = operations + driverPayroll + staffPayroll + scoutingPayroll;
      const net = resultPrize + sponsorship + merchandise - costs;
      raceNets.push(net);
      income += resultPrize + sponsorship + merchandise;
      expenses += costs;
      budget = Math.max(0, budget + net);
      if (budget === 0 && net < 0) insolventRaces++;
      // Investment opportunities follow the live upgrade costs and diminishing pace curve.
      if (round % 6 === 5 && year % 2 === 0) {
        const category = (year + round + seedNum) % 2;
        const level = Math.min(4, upgradesBought % 5);
        const cost = upgradeCosts[category][level];
        if (budget - cost >= reserve) {
          budget -= cost; expenses += cost; upgradesBought++;
        }
      }
    }
    // Rivals plan from their own budget and must never spend more than they have, or more than the cost cap.
    for (let position = 1; position <= 10; position++) {
      const rivalBudget = design.rivalDevelopmentIncome(position) - year * 1_250_000;
      const plan = design.planDevelopment({ levels: design.noLevels(), budget: rivalBudget, appetite: { engine: 1, aero: 1, chassis: 1, reliability: 1 } });
      assert.ok(plan.cost <= Math.max(0, rivalBudget) && plan.cost <= design.COST_CAP, 'rivals must stay within budget and cost cap');
    }
  }
  return {budget, income, expenses, upgradesBought, insolventRaces, averageRaceNet: raceNets.reduce((a,b)=>a+b,0)/raceNets.length, minRaceNet: Math.min(...raceNets), maxRaceNet: Math.max(...raceNets)};
}

// Diminishing gains are deliberate; the marginal price should never decrease as levels rise.
for (const [index, costs] of upgradeCosts.entries()) {
  assert.equal(costs.length, 5, `upgrade category ${index} must have five levels`);
  assert.ok(costs.every((cost, i) => Number.isFinite(cost) && cost > 0 && (i === 0 || cost >= costs[i - 1])), 'upgrade prices must be positive and non-decreasing');
}
assert.match(source, /get projectedNextRaceGuaranteedSponsorship\(\): number/);
assert.match(source, /get projectedNextRaceKnownIncome\(\): number \{ return this\.projectedNextRacePrizeFloor\+this\.projectedNextRaceGuaranteedSponsorship\+this\.projectedNextRaceMerchandiseRevenue; \}/);
assert.match(source, /get projectedNextRaceNet\(\): number \{ return finance\.netChange\(this\.projectedNextRaceKnownIncome,this\.projectedNextRaceKnownCosts\); \}/);

const runs = Array.from({length: 300}, (_, index) => runCareer(`stage240-${index}`));
assert.ok(runs.every(run => Number.isFinite(run.budget) && run.budget >= 0 && run.income >= 0 && run.expenses >= 0), 'all long-career finances must remain finite and non-negative');
assert.ok(runs.some(run => run.insolventRaces > 0), 'stress cases should reveal that careers without sponsorship can face cash pressure');
assert.ok(runs.some(run => run.upgradesBought > 0), 'reserve-aware investment should still permit development in affordable careers');
const avgNet = runs.reduce((sum, run) => sum + run.averageRaceNet, 0) / runs.length;
const insolventScenarioCount = runs.filter(run => run.insolventRaces > 0).length;
console.log('Career economy & development balance lab: PASS');
console.log(`Runs: ${runs.length} deterministic careers × 10 seasons × 24 race weekends (${runs.length * 240} modeled weekends)`);
console.log(`Average per-race net before optional upgrades: €${Math.round(avgNet).toLocaleString('en-GB')}`);
console.log(`Careers with at least one cash-pressure race: ${insolventScenarioCount}/${runs.length} (includes intentionally under-sponsored starts)`);
console.log(`Upgrade curve: ${upgradeCosts.flat().length} price points checked`);
console.log('Rival budgets and cost cap, cash-flow bounds and sponsor-aware forecast contracts: PASS');
