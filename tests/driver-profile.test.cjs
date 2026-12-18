const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadTs } = require('./helpers/load-ts.cjs');

const profile = loadTs('src/app/domain/driver-profile.ts');
const html = fs.readFileSync('src/app/app.component.html', 'utf8');
const feature = fs.readFileSync('src/app/features/driver-profile.feature.ts', 'utf8');
const app = fs.readFileSync('src/app/app.component.ts', 'utf8');

const races = [
  { round: 1, name: 'Australian GP', results: [{ name: 'Ana', team: 'Alpha', position: 1, points: 25, status: 'Finished' }], qualifying: [{ name: 'Ana', position: 3, points: 0 }] },
  { round: 2, name: 'Chinese GP', results: [{ name: 'Ana', team: 'Alpha', position: 0, points: 0, status: 'Retired' }], qualifying: [{ name: 'Ana', position: 5, points: 0 }] },
  { round: 3, name: 'Japanese GP', results: [{ name: 'Ana', team: 'Alpha', position: 4, points: 12, status: 'Finished' }] },
  { round: 4, name: 'Bahrain GP', results: [{ name: 'Bo', team: 'Beta', position: 1, points: 25, status: 'Finished' }] },
];

test('the season statistics count starts, wins, podiums, points and retirements', () => {
  const stats = profile.driverSeasonStats('Ana', races);
  assert.deepEqual({ starts: stats.starts, wins: stats.wins, podiums: stats.podiums, points: stats.points, retirements: stats.retirements, best: stats.bestFinish },
    { starts: 3, wins: 1, podiums: 1, points: 37, retirements: 1, best: 1 });
  assert.equal(stats.averageFinish, 2.5, 'a retirement does not count as a finishing position');
  assert.equal(stats.averageGrid, 4, 'a race without a qualifying result is left out of the average grid');
  assert.deepEqual(stats.races.map(row => row.out ? 'out' : row.finish), [1, 'out', 4]);
  assert.equal(profile.driverSeasonStats('Nobody', races).bestFinish, null);
});

test('skills the team has not measured are rounded to the nearest five', () => {
  assert.deepEqual([82, 83, 98, 101].map(profile.estimatedAttribute), [80, 85, 100, 100]);
  assert.match(feature, /const measured = !!own \|\| team === 'Academy' \|\| \(report\?\.level === 'full' && !!report\.attributeRatings\);/);
});

test('the profile opens from a driver\'s name, from search, and closes with Esc', () => {
  assert.match(html, /<div class="driver-profile-backdrop" \*ngIf="driverProfileView\(\) as profile" \(click\)="closeDriverProfile\(\)">/);
  assert.ok((html.match(/class="name-link" \(click\)="openDriverProfile\(/g) || []).length >= 10, 'names in the standings, market and results open the profile');
  assert.match(app, /items\.push\(\{id:`driver-\$\{driver\.name\}`,label:driver\.name,description:`Driver profile · \$\{driver\.rating\} rating · \$\{driver\.team\}`,category:'Driver',icon:'♙',action:'driver-profile',driverName:driver\.name\}\)/);
  assert.match(app, /if \(event\.key === 'Escape' && this\.driverProfileName\) \{/);
  assert.match(fs.readFileSync('src/app/features/navigation.feature.ts', 'utf8'), /if\(item\.action==='driver-profile' && item\.driverName\) \{ this\.openDriverProfile\(item\.driverName\); return; \}/);
});
