const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');
const second = loadTs('src/app/domain/second-careers.ts');

/** Winters one after another, without the races in between. */
function winters(game, count, each = () => {}) {
  for (let i = 0; i < count; i++) { game.processDriverCareerYear(); each(); game.seasonYear++; }
}
function retire(game, name, exit, over = {}) {
  const profile = game.driverCareerProfile(name), entry = game.careerDriverMarket.find(driver => driver.name === name);
  Object.assign(profile, { retired: true, exit, retiredYear: game.seasonYear, retiredTeam: entry.currentTeam, retiredRating: entry.rating, retirementReason: 'x', legacyRole: 'mentor' }, over);
  game.careerDriverMarket = game.careerDriverMarket.filter(driver => driver.name !== name);
  return profile;
}
const someone = game => game.careerDriverMarket.find(driver => driver.currentTeam === 'Free Agent' && driver.rating >= 74).name;

test('only a driver of 24 to 34 with a seat takes a break, and it is rare', () => {
  assert.equal(second.breakReason({ age: 28, hasSeat: true, roll: 0.001 }), 'break');
  assert.equal(second.breakReason({ age: 28, hasSeat: true, roll: 0.5 }), '');
  assert.equal(second.breakReason({ age: 28, hasSeat: false, roll: 0.001 }), '');
  assert.equal(second.breakReason({ age: 22, hasSeat: true, roll: 0.001 }), '');
  assert.equal(second.breakReason({ age: 36, hasSeat: true, roll: 0.001 }), '');
});

test('a break often ends in a comeback, a normal retirement seldom, an injury never', () => {
  const chance = over => second.comebackChance({ exit: 'break', age: 31, yearsAway: 3, ...over });
  assert.ok(chance({}) >= 0.3);
  assert.equal(chance({ yearsAway: 1 }), 0, 'not after one year');
  assert.equal(chance({ yearsAway: 7 }), 0, 'not after seven years');
  assert.equal(chance({ age: 42 }), 0);
  assert.ok(chance({ exit: 'choice' }) > 0 && chance({ exit: 'choice' }) <= 0.08);
  assert.equal(chance({ exit: 'final' }), 0);
  assert.equal(chance({ exit: undefined }), 0, 'a career from an older save');
});

test('years away cost speed, and more at an older age', () => {
  assert.ok(second.comebackRating(88, 28, 4) < 88 && second.comebackRating(88, 28, 4) >= 83);
  assert.ok(second.comebackRating(88, 36, 3) < second.comebackRating(88, 28, 3));
});

test('a driver who returns is a free agent with his own past, once', () => {
  const game = newCareer('Williams', 12), name = someone(game), profile = retire(game, name, 'break', { retiredRating: 84 });
  const age = profile.age;
  game.seasonYear += 4;
  game.returnToRacing(name);
  const entry = game.careerDriverMarket.find(driver => driver.name === name);
  assert.equal(entry.currentTeam, 'Free Agent');
  assert.ok(entry.rating < 84 && entry.annualSalary > 0);
  assert.equal(game.driverAttributeProfiles[name].name, name);
  assert.equal(profile.retired, false);
  assert.equal(profile.retirementReason, undefined);
  assert.equal(profile.legacyRole, undefined);
  assert.equal(profile.age, age, 'the winter counts the years, not the return');
  assert.ok(game.careerMail.some(mail => mail.subject === `${name} wants to race again`));
  assert.ok(game.driverProfileFor(name).moments.some(moment => /Came back/.test(moment.text)));
  Object.assign(profile, { retired: true, exit: 'break', retiredYear: game.seasonYear - 3 });
  assert.equal(game.mayReturnToRacing(profile), false, 'one comeback in a career');
});

test('a retired driver grows older, and his page says what he does', () => {
  const game = newCareer('Williams', 12), name = someone(game), profile = retire(game, name, 'final', { retiredRating: 81 }), age = profile.age;
  game.seasonYear++;
  winters(game, 2);
  assert.equal(profile.age, age + 2);
  assert.equal(game.driverProfileFor(name).team, 'Retired');
  assert.equal(game.driverProfileFor(name).rating, 81);
  assert.equal(game.secondCareerLine(profile), '');
  profile.exit = 'break';
  assert.match(game.secondCareerLine(profile), /break.*may race again/);
});

test('in many careers drivers take a break and some come back, with nobody twice on the market', () => {
  let breaks = 0, returns = 0, years = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const game = newCareer('Williams', seed), seen = new Set();
    winters(game, 12, () => {
      years++;
      for (const profile of Object.values(game.driverCareerProfiles)) {
        if (profile.retired && profile.exit === 'break' && profile.retiredYear === game.seasonYear) breaks++;
        if (profile.returnedYear && !seen.has(profile.name)) { seen.add(profile.name); returns++; }
      }
      const names = game.careerDriverMarket.map(driver => driver.name);
      assert.equal(new Set(names).size, names.length);
      assert.ok(game.careerDriverMarket.every(driver => !game.driverCareerProfile(driver.name).retired));
    });
  }
  assert.ok(breaks / years > 0.08 && breaks / years < 0.6, `breaks a year ${(breaks / years).toFixed(2)}`);
  assert.ok(returns >= 5 && returns < years / 2, `returns ${returns} in ${years} years`);
});

test('a break, and a job you gave a former driver, survive a reload', () => {
  const game = newCareer('Williams', 12), name = someone(game);
  retire(game, name, 'break', { legacyRole: 'mentor', legacyTrust: 80, legacyTeam: 'Williams' });
  game.appointFormerDriverToStaff(name, 'driverCoach');
  assert.equal(game.activeAlumniStaff('driverCoach').name, name);
  saveForReal(game);
  const again = reopen(game), profile = again.driverCareerProfiles[name];
  assert.equal(profile.exit, 'break');
  assert.equal(profile.retiredYear, game.seasonYear);
  assert.equal(profile.retiredRating, game.driverCareerProfiles[name].retiredRating);
  assert.equal(again.activeAlumniStaff('driverCoach')?.name, name);
  assert.equal(profile.staffCareerRating, game.driverCareerProfiles[name].staffCareerRating);
});
