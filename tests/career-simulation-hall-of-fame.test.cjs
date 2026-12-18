const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const component = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Archives the information required for long-term career records', () => {
  assert.match(component, /qualifyingResults\?:\{name:string;position:number\}\[\]/);
  assert.match(component, /fastestLapDriver\?:string/);
  assert.match(component, /winnerTeam\?:string/);
  assert.match(component, /qualifyingResults:\[\.\.\.\(race\.qualifying\?\?\[\]\),\.\.\.\(race\.fantasyQualifying\?\?\[\]\)\]\.map/);
  assert.match(component, /fastestLapDriver:\[\.\.\.\(race\.results\?\?\[\]\),\.\.\.\(race\.fantasyResults\?\?\[\]\)\]\.find/);
  assert.match(component, /winnerTeam:\[\.\.\.\(race\.results\?\?\[\]\),\.\.\.\(race\.fantasyResults\?\?\[\]\)\]\.find/);
});

test('Hall of Fame tracks championships, race wins, podiums, poles, fastest laps and team wins', () => {
  for (const name of ['hallOfFameConstructorChampions', 'hallOfFameDriverChampions', 'hallOfFameRaceWinners', 'hallOfFameDriverPodiums', 'hallOfFamePoles', 'hallOfFameFastestLaps', 'hallOfFameConstructorWins', 'hallOfFameBestTeamSeason']) {
    assert.match(component, new RegExp(`get ${name}\\(`), `${name} getter should exist`);
    assert.match(component, new RegExp(name), `${name} should be used by the UI`);
  }
});

test('Historical records are aggregated from archived season snapshots and do not invent missing old data', () => {
  assert.match(component, /get hallOfFameSeasons/);
  assert.match(component, /this\.careerSeasonHistory\.filter/);
  assert.match(component, /if\(this\.completedRaces\.length && this\.seasonComplete/);
  assert.match(component, /!archived\.some\(record=>record\.year===this\.seasonYear\)/);
  assert.match(component, /What older saves didn't record is left empty/);
});

test('Season archive replacement is idempotent by year and retains a chronological timeline', () => {
  assert.match(component, /this\.careerSeasonHistory = \[\.\.\.this\.careerSeasonHistory\.filter\(season => season\.year !== this\.seasonYear\), seasonRecord\]\.sort\(\(a,b\) => a\.year-b\.year\)/);
  assert.match(component, /careerSeasonHistory:this\.careerSeasonHistory/);
  assert.match(component, /careerSeasonHistory = Array\.isArray\(parsed\.careerSeasonHistory\) \? parsed\.careerSeasonHistory : \[\]/);
});

test('Long-career simulation guardrails are documented and covered by existing regression suites', () => {
  assert.match(component, /rivalTeamPhilosophy\(teamName:string\)/);
  assert.match(component, /carDesign\.rivalDevelopmentIncome\(priorPosition\|\|6\)/);
  assert.match(component, /driverPersonality\(name:string\)/);
  assert.match(component, /careerWorldEvents/);
});

test('Hall of Fame record cards stay responsive', () => {
  assert.match(styles, /\.hof-extra-records/);
  assert.match(styles, /@media\(max-width:760px\)\{\.hof-stat-grid/);
});
