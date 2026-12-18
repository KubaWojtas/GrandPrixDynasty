const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('Race screen shows driver fitness, active health status, and fitness programme controls', () => {
  assert.match(app, /class="ui-card race-fitness"/);
  assert.match(app, /<h2>Are the drivers fit\?<\/h2>/);
  assert.match(app, /activeDriverHealthStatuses/);
  assert.match(app, /upgradeFitnessProgram\(\)/);
});

test('health incidents use stable career, season, round and driver seeds', () => {
  assert.match(app, /processDriverHealthAfterRace\(race:Race\)/);
  assert.match(app, /\$\{this\.careerSaveId\}\|\$\{this\.seasonYear\}\|\$\{race\.round\}\|\$\{name\}\|health-incident/);
  assert.match(app, /this\.gameMode==='realistic'\?18:6/);
});

test('injury and illness severity create bounded lap-time penalties and recovery durations', () => {
  assert.match(app, /driverHealthPenalty\(name:string\): number/);
  assert.match(app, /severity==='minor'\?0\.07:severity==='moderate'\?0\.22:0\.42/);
  assert.match(app, /status\.roundsRemaining=Math\.max\(0,status\.roundsRemaining-1\)/);
  assert.match(app, /this\.driverHealthPenalty\(name\)/);
});

test('existing reserve substitution remains available for an injured or ill race driver', () => {
  assert.match(app, /<h2>Someone can't race\?<\/h2>/);
  assert.match(app, /regularRaceSeatAssets/);
  assert.match(app, /reserve cover is strongly recommended/);
  assert.match(app, /this\.fantasyRoster\[rosterIndex\] = \{\.\.\.originalAsset,name:reserve\.name/);
});

test('fitness programme has two guarded upgrades and charges the existing finance ledger', () => {
  assert.match(app, /get canUpgradeFitnessProgram\(\): boolean/);
  assert.match(app, /this\.fitnessProgramLevel===0\?1_250_000:2_000_000/);
  assert.match(app, /this\.recordFinance\(`Driver fitness & recovery programme · Level \$\{this\.fitnessProgramLevel\}`,cost,'expense'\)/);
  assert.match(app, /this\.fitnessProgramLevel\*0\.28/);
});

test('health state, news and programme level persist and older saves receive defaults', () => {
  assert.match(app, /driverHealthStatuses:this\.driverHealthStatuses/);
  assert.match(app, /driverHealthNews:this\.driverHealthNews/);
  assert.match(app, /fitnessProgramLevel:this\.fitnessProgramLevel/);
  assert.match(app, /parsed\.driverHealthStatuses && typeof parsed\.driverHealthStatuses === 'object'/);
  assert.match(app, /this\.fitnessProgramLevel = Number\.isFinite\(parsed\.fitnessProgramLevel\)/);
});

test('fitness and health layout is responsive', () => {
  assert.match(css, /\.race-week \.ui-card\{margin:0\}/);
  assert.match(css, /@media\(max-width:760px\)\{\.health-status-grid/s);
});
