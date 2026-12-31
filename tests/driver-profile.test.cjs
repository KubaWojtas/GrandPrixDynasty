const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadTs } = require('./helpers/load-ts.cjs');

const profile = loadTs('src/app/domain/driver-profile.ts');
const html = appTemplate();
const feature = fs.readFileSync('src/app/features/driver-profile.feature.ts', 'utf8');
const app = require('./helpers/component-source.cjs').readComponentSource('src/app/app.component.ts');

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

test('a free agent has an asking salary, not earnings or a contract end', () => {
  const { DriverProfileFeature } = loadTs('src/app/features/driver-profile.feature.ts');
  const view = market => {
    const game = {
      driverProfileName: 'Ana', careerSeasonHistory: [], allMySeasons: [], fantasyDriverAssets: [], careerDriverMarket: [market], driverStandings: [], driverScoutReports: {}, completedRaces: [],
      driverAttributeDefinitions: [], seasonYear: 2026, seasonRaceCount: 23,
      driverComparisonInfo: () => null, driverCareerProfile: () => ({ age: 22, seasons: 0, experience: 0 }), driverAttributeProfile: () => ({ attributes: {}, potential: 85 }),
      shortMoney: value => `${value / 1_000_000}M`, driverMarketSigningBonus: driver => driver.signingBonus, driverHealthStatus: () => null, rivalAbsence: () => undefined, isRecovering: () => false, driverInjuries: [], recurringInjury: () => null,
      driverAgentProfile: () => ({ style: 'pragmatic' }), agentCommissionPct: () => 6, driverPersonalSponsor: () => 0,
      driverComparisonPotentialLabel: () => '', driverTypeLabel: () => '', driverTypeSummary: () => '', driverTraitsView: () => ({ traits: [], learning: '' }), driverCareerMilestones: () => [], driverType: () => 'complete', driverBiography: DriverProfileFeature.prototype.driverBiography,
    };
    game.driverProfileFor = DriverProfileFeature.prototype.driverProfileFor;
    return Object.fromEntries(DriverProfileFeature.prototype.driverProfileView.call(game).contract.map(term => [term.label, term.value]));
  };
  const driver = { id: 'a', name: 'Ana', rating: 75, potential: 85, annualSalary: 2_500_000, signingBonus: 300_000 };
  assert.deepEqual(view({ ...driver, currentTeam: 'Free Agent', racesRemaining: 0 }), { Team: 'None, free agent', 'Asking salary': 'About 2.5M a year', 'Signing bonus': 'About 0.3M', Agent: 'Pragmatic · takes 6% on signing' });
  assert.deepEqual(view({ ...driver, currentTeam: 'Ferrari', racesRemaining: 30 }), { Team: 'Ferrari', 'Runs until': 'End of 2027 (2 seasons)', Salary: 'About 2.5M a year', Agent: 'Pragmatic · takes 6% on signing' });
  assert.equal(view({ ...driver, currentTeam: 'Ferrari', racesRemaining: 10 })['Runs until'], 'End of 2026 (this season)');
});

test('the profile has four tabs, and the long lists scroll inside their own card', () => {
  for (const tab of ['overview', 'career', 'relationships', 'compare']) {
    assert.ok(html.includes(`(click)="driverProfileTab = '${tab}'"`), tab);
    assert.ok(html.includes(`*ngIf="driverProfileTab === '${tab}'"`), tab);
  }
  const css = fs.readFileSync('src/styles.css', 'utf8');
  // The Career tab has its own template, because the main template is at Angular's size limit.
  const driverPopup = html.slice(html.indexOf('*ngIf="driverProfileView() as profile"'), html.indexOf('<gpd-staff-profile')) + fs.readFileSync('src/app/profiles/driver-career.component.html', 'utf8');
  assert.equal((driverPopup.match(/driver-profile-scroll [^"]*" tabindex="0"/g) || []).length, 4, 'all four lists can be scrolled with the keyboard');
  assert.match(css, /\.driver-profile-history\{max-height:410px\}/);
});

test('the overview has the contract, the skills from strong to weak and the place in the season', () => {
  const { newCareer, startNextRace } = require('./helpers/real-game.cjs');
  const game = newCareer('Williams', 5, 2027);
  game.openDriverProfile(game.driverName(game.fantasyDriverAssets[0]));
  assert.equal(game.driverProfileView().seasonPlace, null, 'no place before the first race');
  startNextRace(game, true);
  const view = game.driverProfileView();
  assert.deepEqual(view.skills.map(skill => skill.value), view.attributes.map(skill => skill.value).sort((a, b) => b - a));
  assert.equal(game.driverStandings[view.seasonPlace - 1].name, view.name);
  const overview = html.slice(html.indexOf(`*ngIf="driverProfileTab === 'overview'"`), html.indexOf(`*ngIf="driverProfileTab === 'relationships'"`));
  assert.match(overview, /let term of profile\.contract/);
  assert.match(html, /\(click\)="talkToDriverFromProfile\(market\)"/);
});

test('search results stay the same objects while nothing changes, so a mouse press on one is not lost', () => {
  const { newCareer } = require('./helpers/real-game.cjs');
  const game = newCareer('Williams', 5, 2027);
  game.commandPaletteQuery = 'Carlos Sainz';
  const before = game.filteredCommandItems, after = game.filteredCommandItems;
  assert.ok(before.length);
  before.forEach((item, i) => assert.equal(after[i], item));
});
