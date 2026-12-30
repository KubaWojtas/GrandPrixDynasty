const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');
const second = loadTs('src/app/domain/second-careers.ts');

function retired(game, name = 'Fernando Alonso', over = {}) {
  const profile = game.driverCareerProfile(name);
  Object.assign(profile, { retired: true, exit: 'choice', retiredYear: game.seasonYear - 2, retiredTeam: 'Aston Martin', retiredRating: 84, legacyRole: 'unassigned' }, over);
  game.careerDriverMarket = game.careerDriverMarket.filter(driver => driver.name !== name);
  for (const team of game.constructors) for (const driver of team.drivers) if (driver.name === name) driver.name = 'Somebody Else';
  return profile;
}

test('a former driver looks for a job one to six years after racing, not while on a break', () => {
  const wants = over => second.wantsPaddockJob({ exit: 'choice', yearsAway: 2, seasons: 12, age: 42, roll: 0.01, ...over });
  assert.equal(wants({}), true);
  assert.equal(wants({ roll: 0.9 }), false);
  assert.equal(wants({ exit: 'break' }), false);
  assert.equal(wants({ exit: 'break', yearsAway: 7 }), false);
  assert.equal(wants({ yearsAway: 0 }), false);
  assert.equal(wants({ seasons: 2 }), false);
});

test('a long career makes a better sporting director', () => {
  assert.ok(second.paddockRating(18, 3) > second.paddockRating(5, 3));
  for (const seasons of [4, 30]) for (const seed of [0, 8]) { const rating = second.paddockRating(seasons, seed); assert.ok(rating >= 66 && rating <= 90, `${rating}`); }
});

test('you can hire a former driver like anybody else, and his page tells his racing past', () => {
  const game = newCareer('Williams', 12);
  retired(game);
  game.offerPaddockJob('Fernando Alonso');
  const offer = game.staffOffers.find(item => item.name === 'Fernando Alonso');
  assert.ok(['sportingDirector', 'headOfStrategy'].includes(offer.role));
  assert.ok(game.careerMail.some(mail => mail.subject === 'Fernando Alonso wants to work in the paddock'));
  game.openStaffProfile(offer.id);
  const page = game.staffProfileView();
  assert.equal(page.age, game.driverCareerProfile('Fernando Alonso').age);
  assert.ok(page.jobs.some(job => job.title === 'Racing driver' && job.team === 'Aston Martin'));
  assert.match(page.biography.join(' '), /raced/i);
  assert.doesNotMatch(page.biography.join(' '), /\b(he|his|him)\b/i);
  game.careerBudget = 90_000_000;
  game.hireStaff(offer);
  assert.equal(game.staffRoster[offer.role].name, 'Fernando Alonso');
  const profile = game.driverCareerProfile('Fernando Alonso');
  assert.match(game.secondCareerLine(profile), /at Williams/);
  assert.equal(game.mayReturnToRacing(profile), false);
  game.appointRetiredDriverRole('Fernando Alonso', 'mentor');
  assert.notEqual(profile.legacyRole, 'mentor', 'one job at a time');
});

test('a former driver you do not hire goes to a rival team', () => {
  const game = newCareer('Williams', 12), profile = retired(game);
  assert.equal(game.mayReturnToRacing(profile), true);
  game.offerPaddockJob('Fernando Alonso');
  assert.equal(game.mayReturnToRacing(profile), false, 'he waits for an answer');
  game.processFormerDriverJobs();
  assert.ok(!game.staffOffers.some(item => item.name === 'Fernando Alonso'));
  assert.ok(game.constructors.some(team => team.name === profile.paddockTeam) && profile.paddockTeam !== 'Williams');
  assert.match(game.secondCareerLine(profile), new RegExp(`at ${profile.paddockTeam}`));
  const move = game.paddockStaffMovements.find(item => item.name === 'Fernando Alonso');
  game.openStaffProfile(move.id);
  assert.equal(game.staffProfileView().team, profile.paddockTeam);
});

test('a rival team can choose a former driver as team principal, and he leads one team', () => {
  const game = newCareer('Williams', 12), profile = retired(game, 'Fernando Alonso', { retiredYear: game.seasonYear - 4 });
  assert.deepEqual(game.formerDriversForPrincipal(), ['Fernando Alonso']);
  game.constructorEvolutionHistory.push({ id: 'x', year: game.seasonYear, team: 'Audi', type: 'principal', from: 'A', to: 'Fernando Alonso', impact: '' });
  assert.equal(game.principalOf('Audi').name, 'Fernando Alonso');
  assert.deepEqual(game.formerDriversForPrincipal(), []);
  assert.match(game.secondCareerLine(profile), /Team principal at Audi/);
  assert.equal(game.mayReturnToRacing(profile), false);
});

test('over many winters former drivers find work, each with one job', () => {
  let offers = 0, rivals = 0, years = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const game = newCareer('Williams', seed);
    for (let i = 0; i < 12; i++) {
      game.processConstructorEvolution(); game.processDriverCareerYear(); game.processFormerDriverJobs(); game.seasonYear++; years++;
      const here = game.staffOffers.filter(item => item.id.startsWith('former-driver-'));
      assert.ok(here.length <= 1);
      offers += here.length;
      for (const offer of here) assert.ok(game.driverCareerProfile(offer.name).retired);
    }
    const working = Object.values(game.driverCareerProfiles).filter(profile => profile.paddockTeam);
    rivals += working.length;
    assert.ok(working.every(profile => profile.retired));
  }
  assert.ok(offers / years > 0.1 && offers / years < 0.7, `offers a year ${(offers / years).toFixed(2)}`);
  assert.ok(rivals > 0);
});

test('the job of a former driver survives a reload', () => {
  const game = newCareer('Williams', 12);
  retired(game);
  game.offerPaddockJob('Fernando Alonso');
  game.processFormerDriverJobs();
  saveForReal(game);
  const again = reopen(game), name = 'Fernando Alonso';
  assert.equal(again.secondCareerLine(again.driverCareerProfiles[name]), game.secondCareerLine(game.driverCareerProfiles[name]));
});
