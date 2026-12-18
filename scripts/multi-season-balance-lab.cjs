#!/usr/bin/env node
'use strict';

// Stress test of the car rules over many careers: ratings, upgrade levels, spending and budgets must stay in bounds,
// with and without a rebuild after a major rule change.
const assert = require('node:assert/strict');
const { playGrid, design, RESERVE } = require('./grid-seasons.cjs');

const runs = Array.from({ length: 100 }, (_, index) => playGrid(`balance-seed-${index}`));
const seasons = runs.flat(), teams = seasons.flatMap(season => season.teams);
for (const team of teams) {
  assert.ok(team.rating >= 60 && team.rating <= 99, `${team.name}: ratings must stay bounded`);
  assert.ok(Object.values(team.levels).every(level => level >= 0 && level <= design.MAX_LEVEL), `${team.name}: development must remain bounded`);
  assert.ok(team.spent <= design.COST_CAP, `${team.name}: the cost cap applies to everyone`);
  assert.ok(team.budget >= RESERVE, `${team.name}: the reserve must be preserved`);
}
const spreads = runs.map(run => run.at(-1).teams.map(team => team.rating)).map(ratings => Math.max(...ratings) - Math.min(...ratings));
const average = values => values.reduce((sum, value) => sum + value, 0) / values.length;
assert.ok(average(spreads) > 4 && average(spreads) < 22, 'after ten seasons the field must be neither equal nor hopelessly apart');
const moved = kind => average(seasons.filter(season => !!season.major === kind).flatMap(season => season.teams.map(team => team.moved)));
assert.ok(moved(true) > moved(false) * 1.4, 'a major rule change must shake the order up more than a normal winter');
const rebuilds = seasons.filter(season => season.major).flatMap(season => season.teams);
assert.ok(rebuilds.some(team => team.rebuilt), 'teams rebuild after a major change');

console.log('Multi-season balance lab: PASS');
console.log('Runs: 100 deterministic seeds × 10 seasons × 10 rival teams');
console.log(`Average final car-rating spread: ${average(spreads).toFixed(2)} points`);
console.log(`Places moved per team: ${moved(false).toFixed(2)} in a normal winter, ${moved(true).toFixed(2)} after a major rule change`);
console.log('Checked: bounded ratings, levels, spending and budgets on regulation adaptation and non-adaptation paths.');
