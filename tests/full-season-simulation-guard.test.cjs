const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ts = require('./helpers/component-source.cjs').readComponentSource(path.join(__dirname, '../src/app/app.component.ts'));
const sim = ts.match(/simulateFullSeason\(\): void \{([\s\S]*?)\n  \}/)[1];

test('full-season simulation cannot loop forever when qualifying refuses to run', () => {
  // runQualifying returns without progress for an injured driver or an unacknowledged briefing.
  assert.doesNotMatch(sim, /while \(this\.qualifyingRound !== this\.nextRound\) this\.runQualifying\(\);/);
  assert.match(sim, /const before = `\$\{this\.qualifyingRound\}\|\$\{this\.qualifyingStage\}`;/);
  assert.match(sim, /if \(`\$\{this\.qualifyingRound\}\|\$\{this\.qualifyingStage\}` === before\) \{ blocker = /);
});

test('full-season simulation stops when a race could not be simulated and says why', () => {
  assert.match(sim, /if \(this\.completedRaces\.length === completedBefore\) blocker = /);
  assert.match(sim, /while \(!this\.seasonComplete && !blocker\)/);
  assert.match(sim, /Simulation paused before Round \$\{this\.nextRound\}/);
  assert.ok(sim.indexOf('if (blocker) {') < sim.indexOf("this.openRace(this.latestRace)"), 'a paused simulation keeps the tab that shows the blocker');
});
