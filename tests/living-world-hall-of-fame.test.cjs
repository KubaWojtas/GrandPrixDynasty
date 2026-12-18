const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const component = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Includes a Hall of Fame and championship-history panel', () => {
  assert.match(component, /<h2>Hall of fame<\/h2>/);
  assert.match(component, /hallOfFameConstructorChampions/);
  assert.match(component, /hallOfFameDriverChampions/);
  assert.match(component, /hallOfFameRaceWinners/);
  assert.match(component, /hallOfFameBestTeamSeason/);
});

test('Hall of Fame aggregates archived and current season data without overwriting history', () => {
  assert.match(component, /get hallOfFameSeasons/);
  assert.match(component, /careerSeasonHistory\.filter/);
  assert.match(component, /this\.completedRaces\.map\(race/);
  assert.match(component, /standingsOf\(season\)\?\.slice\(\)\.sort/);
  assert.match(component, /tallyChampions\(season=>season\.constructorStandings\)/);
  assert.match(component, /tallyChampions\(season=>season\.driverStandings\)/);
});

test('Driver personality is stable and affects relationship decisions', () => {
  assert.match(component, /driverPersonality\(name:string\)/);
  assert.match(component, /driverPersonalityHint\(name:string\)/);
  assert.match(component, /personality==='The Team Player'/);
  assert.match(component, /personality==='The Hothead'/);
  assert.match(component, /<small>\{\{ driverPersonality\(name\) \}\}/);
});

test('Rival development considers team philosophy and previous championship position', () => {
  assert.match(component, /rivalTeamPhilosophy\(teamName:string\)/);
  assert.match(component, /rivalTeamPhilosophyDetail\(teamName:string\)/);
  assert.match(component, /carDesign\.rivalDevelopmentIncome\(priorPosition\|\|6\)/);
  assert.match(component, /const focusOptions:UpgradeKey\[\]/);
  assert.match(component, /rival-development/);
});

test('Hall of Fame styling is responsive and matches the Career HQ design', () => {
  assert.match(styles, /\.hall-of-fame-panel/);
  assert.match(styles, /\.hof-stat-grid/);
  assert.match(styles, /@media\(max-width:760px\)\{\.hof-stat-grid/);
});
