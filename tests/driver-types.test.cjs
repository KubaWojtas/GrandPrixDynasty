const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');
const types = loadTs('src/app/domain/driver-types.ts');
const pace = loadTs('src/app/domain/lap-pace.ts');
const risk = loadTs('src/app/domain/race-risk.ts');
const skillsOf = (game, name) => game.driverAttributeProfile(name, game.driverRatingForName(name)).attributes;

test('a type changes the skills but not the rating', () => {
  const game = newCareer('Haas', 1), overall = skills => game.driverOverallFromAttributes(skills);
  for (const type of Object.keys(types.DRIVER_TYPES)) for (const rating of [62, 75, 84, 91, 98]) {
    const skills = types.typicalSkills(type, rating, overall);
    assert.equal(overall(skills), rating, `${type} ${rating}`);
  }
  const at = type => types.typicalSkills(type, 84, overall);
  assert.ok(at('rain-master').wetWeather >= at('complete').wetWeather + 10);
  assert.ok(at('raw-talent').composure <= at('complete').composure - 10);
  assert.ok(at('wall').defending - at('street-fighter').defending >= 8);
});

test('known drivers are the same kind of driver in every career', () => {
  for (const seed of [1, 2, 3]) {
    const game = newCareer('Haas', seed);
    assert.equal(game.driverType('Lewis Hamilton'), 'rain-master');
    assert.equal(game.driverType('Sergio Pérez'), 'tyre-whisperer');
    assert.equal(game.driverType('Nico Hülkenberg'), 'qualifier');
    const hamilton = skillsOf(game, 'Lewis Hamilton');
    assert.ok(hamilton.wetWeather > hamilton.tyreManagement);
  }
});

test('rookies come in every type', () => {
  const game = newCareer('Haas', 1), seen = new Set();
  for (let year = 2027; year < 2057; year++) for (const rookie of game.generateSeasonRookies(year)) {
    seen.add(game.driverType(rookie.name));
    assert.equal(game.driverOverallFromAttributes(skillsOf(game, rookie.name)), rookie.rating);
  }
  assert.equal(seen.size, Object.keys(types.DRIVER_TYPES).length);
});

test('a career from before driver types keeps its ratings, and types survive saving', () => {
  const game = newCareer('Haas', 1), name = 'Lewis Hamilton', rating = game.driverRatingForName(name);
  const profile = game.driverAttributeProfile(name, rating);
  delete profile.type;
  for (const key of Object.keys(profile.attributes)) profile.attributes[key] = rating;
  assert.equal(game.driverType(name), 'rain-master');
  assert.equal(game.driverOverallFromAttributes(skillsOf(game, name)), rating);
  saveForReal(game);
  const again = reopen(game);
  assert.equal(again.driverAttributeProfiles[name].type, 'rain-master');
  assert.deepEqual({ ...again.driverAttributeProfiles[name].attributes }, { ...profile.attributes });
});

test('every skill works in the right direction', () => {
  assert.ok(pace.racePaceEffect(90, 84) < 0, 'race pace makes a lap faster');
  assert.ok(pace.wetPace(true, 95) < 0 && pace.wetPace(true, 75) > 0);
  assert.equal(pace.wetPace(false, 95), 0);
  assert.ok(pace.launchEffect(1, 94) < pace.launchEffect(1, 74));
  assert.ok(pace.tyreWearFactor(94) < pace.tyreWearFactor(74));
  assert.ok(pace.consistencyCost(95) < pace.consistencyCost(75));
  assert.ok(pace.setupGain(95) > 0 && pace.setupGain(75) < 0);
  assert.ok(risk.liveLockupChance(72) > risk.liveLockupChance(90));
  assert.ok(risk.liveSpinChance(72, 80) > risk.liveSpinChance(90, 80));
});

test('racecraft wins places and defending keeps them, for every car', () => {
  const passes = change => { let times = 0; for (let roll = 0; roll < 1000; roll++) if (risk.passesCarAhead({ margin: 0.3, ease: 0.6, racecraft: 84, defending: 84, roll: roll / 1000, ...change })) times++; return times; };
  assert.ok(passes({ racecraft: 96 }) > passes({}) * 1.5);
  assert.ok(passes({ defending: 96 }) < passes({}) * 0.7);
  assert.ok(passes({ ease: 0, margin: 1 }) < 40, 'Monaco stays hard to pass');
  assert.equal(passes({ margin: 3, ease: 0, defending: 96 }), 1000, 'a much faster car always gets through');
});

test('good feedback helps testing and setup for the whole team', () => {
  const game = newCareer('Williams', 1);
  const project = { risk: 'normal', tested: false, failedTests: 0 };
  const [first, second] = game.fantasyDriverAssets.map(asset => game.driverAttributeProfile(asset.displayName || asset.name, asset.rating));
  first.attributes.feedback = second.attributes.feedback = 70;
  const before = game.partFailurePercent(project);
  second.attributes.feedback = 95;
  assert.equal(game.teamFeedback('Williams'), 95);
  assert.ok(game.partFailurePercent(project) < before - 8);
});

test('young stars keep their room to grow when a career starts', () => {
  const game = newCareer('Haas', 1);
  for (const name of ['Kimi Antonelli', 'Liam Lawson', 'Gabriel Bortoleto']) {
    const driver = game.careerDriverMarket.find(item => item.name === name);
    assert.ok(game.driverCareerProfile(name).potential >= driver.potential && driver.potential > driver.rating, name);
  }
});

test('drivers stay their own type while experience makes them better', () => {
  const game = newCareer('Haas', 1), overall = skills => game.driverOverallFromAttributes(skills);
  for (const type of Object.keys(types.DRIVER_TYPES)) {
    const skills = types.typicalSkills(type, 70, overall);
    for (let race = 0; race < 160; race++) skills[types.skillToDevelop(skills, types.typicalSkills(type, overall(skills), overall), race * 7919, race % 2 ? 'racePace' : undefined)]++;
    const rating = overall(skills), typical = types.typicalSkills(type, rating, overall);
    assert.ok(rating >= 84, type);
    for (const skill of types.DRIVER_SKILLS) assert.ok(Math.abs(skills[skill] - typical[skill]) <= 5, `${type} ${skill}: ${skills[skill]} instead of ${typical[skill]}`);
  }
});

test('rivals do not only gain race pace', () => {
  const game = newCareer('Haas', 1), name = 'Kimi Antonelli';
  const before = { ...skillsOf(game, name) };
  for (let round = 1; round <= 400; round++) game.progressDriverDevelopmentAfterRace({ round, name: 'Test', results: [], fantasyResults: [], weather: 'Dry' });
  const after = skillsOf(game, name), gains = types.DRIVER_SKILLS.filter(skill => after[skill] > before[skill]);
  assert.ok(gains.length >= 4, gains.join());
  assert.ok(after.racePace - before.racePace <= 6);
});
