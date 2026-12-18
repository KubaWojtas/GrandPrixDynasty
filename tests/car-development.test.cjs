const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('upgrades count once, through the car rating, for the player as for rivals', () => {
  assert.doesNotMatch(app, /upgradeLapGains|upgradePaceGain/);
  assert.match(app, /get managedCarLapTimeGain\(\): number \{ return this\.facilities\.simulator/);
  assert.match(app, /entry\.fantasy && this\.careerStarted \? this\.managedCarLapTimeGain : 0/);
});

test('development pace gain is applied in qualifying and both race simulation paths', () => {
  assert.match(app, /lapSeconds:lapBase\+\(100-pace\)\*\.035-\(isManagedTeam \? this\.managedCarLapTimeGain : 0\)/);
  assert.match(app, /const paceAdvantage = lapPace\.paceAdvantage\(\{paceRating:entry\.paceRating,racePaceSkill,driverRating:entry\.driverRating,managedCarLapTimeGain:\(entry\.fantasy && this\.careerStarted \? this\.managedCarLapTimeGain : 0\)\}\)/);
  const pace = require('./helpers/load-ts.cjs').loadTs('src/app/domain/lap-pace.ts');
  const base = { paceRating: 88, racePaceSkill: 80, driverRating: 80 };
  assert.ok(pace.paceAdvantage({ ...base, managedCarLapTimeGain: 0.3 }) < pace.paceAdvantage({ ...base, managedCarLapTimeGain: 0 }), 'car development makes the managed car faster');
  assert.match(app, /const lapTime = Math\.max\(baseLap \* 0\.94, baseLap \+ \(88 - paceRating\) \* 0\.035 \+ lapPace\.racePaceEffect\(racePaceSkill, driverRating\) - \(entry\.fantasy && this\.careerStarted \? this\.managedCarLapTimeGain : 0\)/);
});

test('rival development is seasonal, bounded, used in qualifying and race pace, and persisted', () => {
  assert.match(app, /developRivalsForNewSeason\(year: number\)/);
  assert.match(app, /this\.developRivalsForNewSeason\(this\.seasonYear\)/);
  assert.match(app, /rivalRating\(teamName: string, baseRating: number\)/);
  assert.match(app, /const rivalTeamRating = this\.rivalRating\(team\.name, team\.rating\)/);
  assert.match(app, /rivalCarDevelopment:this\.rivalCarDevelopment/);
  assert.match(app, /parsed\.rivalCarDevelopment && typeof parsed\.rivalCarDevelopment === 'object'/);
});

test('career UI explains the gain of this season and rival progress', () => {
  assert.match(app, /Gained this season/);
  assert.match(app, /Rivals gained/);
  assert.match(app, /get carPerformanceStats/);
  assert.match(app, /What the car is good at/);
  assert.match(css, /\.development-impact-strip/);
});
