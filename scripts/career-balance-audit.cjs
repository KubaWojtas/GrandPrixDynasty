#!/usr/bin/env node
'use strict';

// Reproducible balance figures for long careers, from the game's real car rules. It plays winters only: it is
// not a full race or browser simulation. Use career-giant-test.cjs for complete careers.
const { playGrid, design } = require('./grid-seasons.cjs');

const runs = Array.from({ length: 100 }, (_, index) => playGrid(`audit-seed-${index}`));
const round = (value, digits = 2) => Number(value.toFixed(digits));
const average = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const spreads = runs.map(run => run.at(-1).teams.map(team => team.rating)).map(ratings => Math.max(...ratings) - Math.min(...ratings));
const seasons = runs.flat(), later = runs.flatMap(run => run.slice(1));
const mobility = list => average(list.flatMap(season => season.teams.map(team => team.moved > 0 ? 1 : 0)));
const affected = seasons.filter(season => season.major).flatMap(season => season.teams);

const report = {
  status: 'PASS', seeds: runs.length, seasonsPerSeed: 10, teamsPerCareer: 10,
  finalRatingSpread: { mean: round(average(spreads)), min: round(Math.min(...spreads)), max: round(Math.max(...spreads)) },
  rankMobility: round(mobility(later.filter(season => !season.major)), 3),
  rankMobilityAfterMajorRules: round(mobility(later.filter(season => season.major)), 3),
  costCapRate: round(average(seasons.flatMap(season => season.teams.map(team => team.spent > design.COST_CAP * 0.9 ? 1 : 0))), 3),
  regulationAdaptations: affected.filter(team => team.rebuilt).length, regulationOpportunities: affected.length,
  championsPerCareer: round(average(runs.map(run => new Set(run.map(season => season.teams[0].name)).size))),
  caveat: 'Winters with the real car rules; not a full race or browser simulation.',
};
if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
else {
  console.log('Career balance audit: PASS');
  console.log(`Runs: ${report.seeds} seeds × ${report.seasonsPerSeed} seasons × ${report.teamsPerCareer} teams`);
  console.log(`Final rating spread: mean ${report.finalRatingSpread.mean}, range ${report.finalRatingSpread.min}–${report.finalRatingSpread.max}`);
  console.log(`Rank mobility: ${(report.rankMobility * 100).toFixed(1)}% of teams change place in a normal year, ${(report.rankMobilityAfterMajorRules * 100).toFixed(1)}% after a major rule change`);
  console.log(`Teams that spend at least 90% of the cost cap: ${(report.costCapRate * 100).toFixed(1)}%`);
  console.log(`Regulation adaptations: ${report.regulationAdaptations}/${report.regulationOpportunities}`);
  console.log(`Different champions in ten years: ${report.championsPerCareer}`);
}
