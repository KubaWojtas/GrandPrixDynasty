// Staff profiles: a short biography, the contract and the jobs before and with your team.
const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer } = require('./helpers/real-game.cjs');
const staff = loadTs('src/app/domain/staff-profile.ts');
const html = appTemplate();

const engineer = { id: 'staff-x', name: 'Grace Holm', roleKey: 'raceEngineer', roleTitle: 'Race Engineer', kind: 'technical', rating: 84, experienceYears: 9, team: 'Haas', since: 2024 };

test('jobs before the current one climb toward the role, at other teams, and end when the current job starts', () => {
  const jobs = staff.pastJobs(engineer, 2027);
  assert.ok(jobs.length >= 1 && jobs.length <= 2);
  assert.equal(jobs[0].from, 2018, 'nine years in the sport');
  assert.equal(jobs.at(-1).to, 2024);
  assert.ok(jobs.every(job => job.team !== 'Haas'));
  assert.ok(jobs.every(job => ['Data engineer', 'Performance engineer'].includes(job.title)));
  assert.deepEqual(staff.pastJobs(engineer, 2027), jobs, 'the same person always has the same story');
  assert.deepEqual(staff.pastJobs({ ...engineer, experienceYears: 0, since: 2027 }, 2027), []);
});

test('older jobs only go to teams that raced under that name then', () => {
  for (let i = 0; i < 60; i++) {
    for (const job of staff.pastJobs({ ...engineer, id: `old-${i}`, experienceYears: 20, since: 2025 }, 2027)) {
      if (job.from < 2024) assert.notEqual(job.team, 'Racing Bulls');
      if (job.from < 2016) assert.ok(!['Haas', 'Alpine', 'Aston Martin', 'Audi', 'Cadillac'].includes(job.team), `${job.team} in ${job.from}`);
    }
  }
});

test('commercial people start at an agency and scouts at junior teams', () => {
  const marketing = staff.pastJobs({ ...engineer, id: 'c1', roleKey: 'marketingSpecialist', roleTitle: 'Marketing specialist', kind: 'commercial', experienceYears: 4 }, 2027);
  assert.match(marketing[0].team, /agency|consultancy/);
  const scout = staff.pastJobs({ ...engineer, id: 's1', roleKey: 'scout', roleTitle: 'Driver scout', kind: 'scout' }, 2027);
  assert.ok(scout.every(job => ['Prema', 'ART Grand Prix', 'Hitech', 'Carlin', 'MP Motorsport', 'Trident'].includes(job.team)));
});

test('the biography says who, where from and what for, and only names a specialism the player knows', () => {
  const jobs = staff.pastJobs(engineer, 2027);
  const [who, story, known] = staff.staffBiography(engineer, jobs, 2027);
  assert.match(who, /^Grace Holm is a race engineer at Haas, aged \d+, with 9 years in the sport\.$/);
  assert.match(story, /^Started in 2018 as an? .+ at .+\..*Has been at Haas since 2024\.$/);
  assert.equal(known, 'A strong, proven race engineer.');
  assert.match(staff.staffBiography(engineer, jobs, 2027, 'Tyre management').at(-1), /Known for tyre management\.$/);
  assert.match(staff.staffBiography({ ...engineer, team: '' }, jobs, 2027)[1], /Is looking for a new job\.$/);
});

test('your race engineer opens with contract, trust and the job at your team', () => {
  const game = newCareer('Williams', 5);
  const own = game.staffRoster.raceEngineer;
  game.openStaffProfile(own.id);
  const view = game.staffProfileView();
  assert.equal(view.name, own.name);
  assert.equal(view.status, 'Your race engineer');
  assert.deepEqual(view.contract.map(term => term.label).slice(0, 3), ['Salary', 'Contract', 'Renewals']);
  assert.ok(view.contract.some(term => term.label === 'Trust in you'));
  assert.deepEqual([view.jobs[0].team, view.jobs[0].to, view.jobs[0].title], ['Williams', null, 'Race engineer'], 'the newest job is the one at your team');
  assert.ok(view.jobs[0].from < game.seasonYear, 'starting staff were at the team before you');
  assert.deepEqual(view.tiles.map(tile => tile.label), ['Rating', 'Trust in you', 'Loyalty']);
  assert.deepEqual(view.terms.map(term => term.label), ['Salary', 'Contract', 'Renewals'], 'a number on a tile is not repeated in the contract');
  assert.deepEqual(view.place, { label: 'Manage on the staff page', tab: 'staff' });
  game.goToStaffFromProfile(view.place);
  assert.deepEqual([game.staffProfileId, game.staffTab], ['', 'staff']);
});

test('people you can hire show what they ask for and no team', () => {
  const game = newCareer('Williams', 5);
  const offer = game.staffOffers[0];
  game.openStaffProfile(offer.id);
  const view = game.staffProfileView();
  assert.equal(view.team, 'No team');
  assert.equal(view.status, 'Free to hire');
  assert.deepEqual(view.tiles.map(tile => tile.label), ['Rating', 'Experience']);
  assert.ok(view.contract.some(term => term.label === 'Asks for'));
  assert.ok(view.jobs.every(job => job.to !== null), 'no current job');
  const scout = game.scoutCandidates[0];
  game.openStaffProfile(scout.id);
  assert.equal(game.staffProfileView().roleTitle, 'Driver scout');
  game.closeStaffProfile();
  assert.equal(game.staffProfileView(), null);
});

test('a race engineer who left shows the years with you between the jobs before and after', () => {
  const game = newCareer('Williams', 5);
  const own = game.staffRoster.raceEngineer;
  game.seasonYear = 2028;
  game.archiveStaffCareer('raceEngineer', own, 'Ferrari');
  delete game.staffRoster.raceEngineer;
  game.openStaffProfile(own.id);
  const view = game.staffProfileView();
  assert.equal(view.status, 'Race Engineer at Ferrari');
  assert.deepEqual(view.jobs.slice(0, 2).map(job => job.team), ['Ferrari', 'Williams']);
  assert.ok(view.withYou.some(line => line.includes('Moved to Ferrari in 2028')));
});

test('every staff name in the staff, contract, hiring and scouting lists opens the profile', () => {
  for (const variable of ['staff', 'specialist', 'person', 'protege', 'candidate', 'target', 'move', 'scout']) {
    assert.match(html, new RegExp(`\\(click\\)="openStaffProfile\\(${variable}\\.id\\)">\\{\\{ ${variable}\\.name \\}\\}`), `${variable} names open the profile`);
  }
  assert.match(html, /openStaffProfile\(move\.staffId\)/);
});

test('the key staff on the staff page, contracts and page header open the profile too', () => {
  const panels = fs.readFileSync(path.join(__dirname, '../src/app/pit-wall/pit-wall-panels.component.html'), 'utf8');
  assert.equal((panels.match(/\*ngIf="row\.staffId as id; else plainStaffName" \(click\)="g\.openStaffProfile\(id\)"/g) || []).length, 2, 'key staff and contracts');
  assert.equal((panels.match(/\*ngIf="role\.staffId as id; else vacant\w*" \(click\)="g\.openStaffProfile\(id\)"/g) || []).length, 2, 'payroll and the page header');
  const game = newCareer('Williams', 5);
  const ids = Object.values(game.staffRoster).map(person => person.id).sort();
  assert.deepEqual(game.contractRows().staff.map(row => row.staffId).sort(), ids);
  assert.deepEqual(game.staffChart().map(role => role.staffId).sort(), ids);
});
