'use strict';

// Plays the winters of a ten-team grid with the game's real car rules (src/app/domain/car-design.ts). Seasons are not
// raced: a team's place follows from its car plus a little noise. It shows how the order develops in seconds; use
// career-giant-test.cjs for whole careers with races.
const { loadTs } = require('../tests/helpers/load-ts.cjs');
const design = loadTs('src/app/domain/car-design.ts');
const parts = loadTs('src/app/domain/car-parts.ts');

const TEAMS = { McLaren: 94, Ferrari: 93, 'Red Bull Racing': 92, Mercedes: 90, 'Aston Martin': 84, Williams: 83, 'Racing Bulls': 81, Haas: 80, Alpine: 79, Audi: 78 };
const RESERVE = 1_500_000;

function randomFrom(text) {
  let state = 2166136261;
  for (const letter of text) state = Math.imul(state ^ letter.charCodeAt(0), 16777619) >>> 0;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}

/** One career of the grid. Every season lists its teams in finishing order. */
function playGrid(seed, seasons = 10) {
  const random = randomFrom(seed);
  const teams = Object.entries(TEAMS).map(([name, rating], index) => ({
    name, design: design.startingDesign(name, rating), fitted: [], budget: RESERVE, place: index + 1,
    appetite: { engine: 0.85 + random() * 0.4, aero: 0.85 + random() * 0.4, chassis: 0.85 + random() * 0.4, reliability: 0.6 + random() * 0.3 },
  }));
  const history = [];
  let nextChange = design.yearsToNextMajorChange(random());
  for (let season = 0; season < seasons; season++) {
    const major = season === nextChange ? design.CAR_AREAS[Math.floor(random() * 3)] : null;
    if (major) nextChange += design.yearsToNextMajorChange(random());
    const shares = {};
    for (const team of teams) {
      if (season) team.design = design.winterDesign(team.design, parts.workOf(team.fitted));
      team.fitted = [];
      const overweight = parts.startingOverweight(random());
      let rebuildCost;
      if (major) {
        const group = design.ruleChangeGroup(team.name, major);
        shares[group] ??= design.ruleChangeShare(random());
        team.design = design.applyRuleChange(team.design, major, shares[group]);
        rebuildCost = design.rebuildCost(team.name, major);
      }
      const before = design.carRating(team.design);
      team.budget += design.rivalDevelopmentIncome(team.place);
      const plan = parts.planParts({ budget: team.budget - RESERVE, costCap: design.COST_CAP, appetite: team.appetite, overweight, risk: () => 'normal', rebuildCost, delayRebuild: random() < 0.2 });
      team.budget -= plan.cost;
      team.spent = plan.cost;
      team.rebuilt = plan.steps.includes('rebuild');
      for (const step of plan.steps) {
        if (step === 'rebuild') team.design = design.rebuiltDesign(team.design, major, random());
        else team.fitted.push({ part: step.part, ...parts.partPromise(step, team.fitted, parts.kgLeft(overweight, team.fitted)) });
      }
      team.rating = design.carRating(team.design, parts.workOf(team.fitted));
      team.result = (before + team.rating) / 2 + (random() - 0.5) * 2;
    }
    const order = [...teams].sort((a, b) => b.result - a.result);
    history.push({ major, teams: order.map((team, index) => ({ name: team.name, rating: team.rating, parts: team.fitted.length, budget: team.budget, spent: team.spent, rebuilt: team.rebuilt, moved: Math.abs(team.place - index - 1) })) });
    order.forEach((team, index) => { team.place = index + 1; });
  }
  return history;
}

module.exports = { playGrid, design, RESERVE };
