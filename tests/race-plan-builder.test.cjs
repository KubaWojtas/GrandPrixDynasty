const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = appTemplate();
const plan = fs.readFileSync('src/app/features/weekend-and-stats.feature.ts', 'utf8');
const sim = fs.readFileSync('src/app/features/race-simulation.feature.ts', 'utf8');

test('the race plan is built from stints with a tyre each and pit stops that move a lap at a time', () => {
  assert.doesNotMatch(html, /type="range"[^>]*strategyPitLap/);
  assert.match(html, /<b>Lap \{\{ stint\.to \}\}<\/b>/);
  assert.match(html, /This plan loses \{\{ strategyTotalLoss\(strategyChartFocus\) \| number:'1\.1-1' \}\} s to tyres and stops/);
  assert.match(html, /\(click\)="setQuickestStrategyLaps\(strategyChartFocus\)">Quickest laps for these tyres<\/button>/);
  assert.match(html, /\(click\)="setStrategyChoice\(asset, 'balanced'\)">Our plan<\/button>/);
});

test('the chart and the totals use the tyres of the plan, and a one-compound plan follows the rules', () => {
  assert.match(plan, /return this\.strategyPlanTyres\(kind\)\[this\.strategyPlanStops\(kind\)\.filter\(stop => lap > stop\)\.length\];/);
  assert.match(plan, /lapPace\.bestCompoundForStint\(Math\.max\(1, lastStintLaps\), \[tyres\[0\]\], this\.strategyWearFactor\)/);
});

test('a plan belongs to the race it was made for', () => {
  assert.match(plan, /strategyCustomLap\(this: AppComponent, lap: number\): number \{ return this\.strategyPlanRound === this\.nextRound \? lap : 0; \}/);
  assert.match(plan, /if \(this\.strategyPlanRound === this\.nextRound\) return;/);
});

test('your cars race the plan: its stop count, pit laps and tyres', () => {
  assert.match(sim, /entry\.fantasy \? \(this\.strategyChartFocus === 'two' \? 2 : 1\) : aiStopCount\(entry\)/);
  assert.match(sim, /: entry\.fantasy \? \[Math\.max\(7, this\.strategyPitLapTwoA\), Math\.max\(14, this\.strategyPitLapTwoB\)\]/);
  assert.match(sim, /entry\.tyre = keepPlan \? plannedTyre : lapPace\.compoundForNextStint\(/);
});
