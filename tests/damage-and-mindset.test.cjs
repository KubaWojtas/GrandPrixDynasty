const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');

const damage = loadTs('src/app/domain/car-damage.ts');
const mindset = loadTs('src/app/domain/driver-mindset.ts');
const plan = loadTs('src/app/domain/live-pit-plan.ts');
const commentary = loadTs('src/app/domain/race-commentary.ts');

/** A seeded roll that is good enough to count outcomes with. */
const rolls = seed => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

function liveRace(seed, laps) {
  const game = newCareer('Haas', seed);
  startNextRace(game, false);
  while (game.liveRaceLap < laps) { if (game.pendingRaceDecision) game.letEngineerDecide(); game.nextRaceLap(); }
  if (game.pendingRaceDecision) game.letEngineerDecide();
  return game;
}
const lapOf = (game, lap) => game.pendingRace.liveSnapshots[lap - 1];
/** Calculates the next lap twice from the same situation, the second time after `change`, and returns both results for one car. */
function compareNextLap(game, name, change, changeRace = () => {}) {
  const lap = game.liveRaceLap, results = [];
  for (const changed of [false, true]) {
    const previous = structuredClone(lapOf(game, lap)), planned = structuredClone(lapOf(game, lap + 1));
    const race = game.pendingRace;
    game.pendingRace = { ...race, raceEvents: [...race.raceEvents], liveSnapshots: structuredClone(race.liveSnapshots) };
    if (changed) { change(previous.entries.find(entry => entry.name === name)); changeRace(game.pendingRace); }
    game.recalculateLiveLap(previous, planned);
    results.push(planned.entries.find(entry => entry.name === name));
    game.pendingRace = race;
  }
  return results;
}
/** A rival with clear road around it that neither stops nor retires on the next lap. */
const quietCar = game => {
  const now = lapOf(game, game.liveRaceLap).entries, next = lapOf(game, game.liveRaceLap + 1).entries;
  return now.find((entry, index) => !entry.fantasy && entry.status !== 'DNF' && !entry.damage && index > 0
    && entry.elapsedSeconds - now[index - 1].elapsedSeconds > 2 && next.find(other => other.name === entry.name).pitStops === entry.pitStops
    && next.find(other => other.name === entry.name).status !== 'DNF').name;
};

test('every damage is different: part, severity, time and what it does to the car', () => {
  const random = rolls(7), seen = new Set(), losses = new Set();
  for (let i = 0; i < 4000; i++) {
    const hit = damage.rollDamage(i % 2 ? 'attacker' : 'defender', random, 10);
    seen.add(`${hit.part} ${hit.severity}`);
    if (hit.part !== 'tyre') losses.add(hit.secondsPerLap);
  }
  assert.equal(seen.size, 18, 'six parts, three severities');
  assert.ok(losses.size > 100, `many different time losses (${losses.size})`);
  assert.ok(Math.min(...losses) < 0.1 && Math.max(...losses) > 1.6);
  const effects = (part, severity) => damage.damageEffects([damage.createDamage(part, severity, 0.5, 1)]);
  assert.ok(effects('suspension', 'medium').tyreWear > effects('floor', 'medium').tyreWear);
  assert.ok(effects('rear-wing', 'medium').mistakes > 1.5);
  assert.ok(effects('sidepod', 'heavy').overheating > 0.01 && effects('sidepod', 'heavy').pace < effects('floor', 'heavy').pace);
  assert.ok(damage.damageEffects([damage.createDamage('sidepod', 'medium', 0.5, 1)], true).overheating > effects('sidepod', 'medium').overheating);
  assert.deepEqual(damage.damageEffects(undefined), { pace: 0, tyreWear: 1, mistakes: 1, overheating: 0 });
});

test('a pit stop fits a new nose and tyre, but the rest of the damage stays', () => {
  const nose = damage.createDamage('front-wing', 'heavy', 0.5, 5), floor = damage.createDamage('floor', 'light', 0.5, 6), tyre = damage.createDamage('tyre', 'light', 0.5, 6);
  assert.deepEqual(damage.afterStop([nose, floor, tyre]), [floor]);
  assert.equal(damage.afterStop([nose, tyre]), undefined);
  assert.ok(damage.repairSeconds([nose]) > damage.repairSeconds([damage.createDamage('front-wing', 'light', 0.5, 5)]));
  assert.equal(damage.repairSeconds([floor]), 0);
  const worse = damage.addDamage([damage.createDamage('floor', 'light', 0.5, 2)], damage.createDamage('floor', 'heavy', 0.5, 9));
  assert.equal(worse.length, 1);
  assert.equal(worse[0].severity, 'heavy');
});

test('a stop for a new nose has to earn itself back', () => {
  const worth = change => damage.repairWorthIt({ secondsPerLap: 1.2, repairSeconds: 5, lapsToPlannedStop: Infinity, lapsRemaining: 30, stopCost: 23, ...change });
  assert.equal(worth({}), true);
  assert.equal(worth({ secondsPerLap: 0.3 }), false, 'a scratch is not worth a stop');
  assert.equal(worth({ lapsRemaining: 15 }), false);
  assert.equal(worth({ secondsPerLap: 0.6, lapsToPlannedStop: 12 }), true, 'the planned stop only comes earlier');
  assert.equal(worth({ lapsToPlannedStop: 2 }), false, 'the stop is due anyway');
  assert.equal(worth({ secondsPerLap: 0 }), false, 'a floor cannot be replaced');
});

test('contact comes from character, skill and circumstances', () => {
  const chance = change => damage.contactChance({ attacker: 1, defender: 1, racecraft: 84, ease: 0.5, lap: 20, wet: false, heat: 1, ...change });
  const hothead = mindset.drivingStyle('The Hothead').contact, veteran = mindset.drivingStyle('The Veteran').contact;
  assert.ok(chance({ attacker: hothead }) > chance({ attacker: veteran }) * 2.5);
  assert.ok(chance({ racecraft: 70 }) > chance({ racecraft: 95 }));
  assert.ok(chance({ lap: 2 }) > chance({}) && chance({ wet: true }) > chance({}) && chance({ ease: 0 }) > chance({ ease: 1 }));
  assert.ok(chance({}) < 0.01, 'most fights stay clean');
  assert.ok(mindset.contactFactor({ personality: 'The Veteran', morale: 15, pressure: 0 }) > mindset.contactFactor({ personality: 'The Veteran', morale: 85, pressure: 0 }));
});

test('in a live race each damage costs its own time', () => {
  const game = liveRace(31, 20), name = quietCar(game);
  for (const [part, severity] of [['floor', 'light'], ['floor', 'heavy'], ['rear-wing', 'medium']]) {
    const hit = damage.createDamage(part, severity, 0.5, 18);
    const [whole, broken] = compareNextLap(game, name, car => { car.damage = [hit]; });
    const lost = broken.elapsedSeconds - whole.elapsedSeconds;
    assert.ok(Math.abs(lost - hit.secondsPerLap) < 0.05, `${severity} ${part}: ${lost.toFixed(2)}s lost, ${hit.secondsPerLap}s expected`);
    assert.deepEqual(broken.damage, [hit], 'and it stays on the car');
  }
  const [, punctured] = compareNextLap(game, name, car => { car.damage = [damage.createDamage('tyre', 'light', 0.5, 20)]; });
  assert.equal(punctured.tyreAge, 0, 'a cut tyre has to come off');
  assert.equal(punctured.damage, undefined);
});

test('a hot race day wears the tyres faster in the live race too', () => {
  const game = liveRace(32, 20), name = quietCar(game);
  const temperature = degrees => race => { race.forecastUsed = race.forecastUsed.map(day => ({ ...day, temperature: degrees })); };
  game.pendingRace.forecastUsed = game.pendingRace.forecastUsed.map(day => ({ ...day, temperature: 24 }));
  const [mild, hot] = compareNextLap(game, name, () => {}, temperature(33));
  const [, cold] = compareNextLap(game, name, () => {}, temperature(12));
  assert.ok(hot.tyreConditionPercent < mild.tyreConditionPercent && mild.tyreConditionPercent < cold.tyreConditionPercent);
  assert.ok(hot.engineWearPercent > mild.engineWearPercent, 'and the engine');
  const [dry, downpour] = compareNextLap(game, name, () => {}, race => { race.weather = 'Wet start · heavy rain'; });
  assert.equal(downpour.engineWearPercent, dry.engineWearPercent, 'heavy rain is not heat');
});

test('when a car is out, everything that was planned for it disappears', () => {
  const laps = [1, 2, 3, 4].map(lap => ({ lap, entries: [], events: [['A locks up on lap 1 and loses time.', 'A pits on lap 2 for fresh tyres (Hard).', 'SAFETY CAR deployed on lap 3 after A stops on track.', 'B pits on lap 4 for fresh tyres (Hard).'].slice(0, lap)].flat() }));
  const cancelled = plan.withdrawCar(laps, { name: 'A', fantasy: false }, 1);
  assert.deepEqual(cancelled, ['A pits on lap 2 for fresh tyres (Hard).']);
  assert.deepEqual(laps[3].events, ['A locks up on lap 1 and loses time.', 'SAFETY CAR deployed on lap 3 after A stops on track.', 'B pits on lap 4 for fresh tyres (Hard).']);
});

test('a collision is told, costs time and can end a race', () => {
  const game = liveRace(33, 20), race = game.pendingRace, lap = lapOf(game, 20);
  const [ahead, behind] = lap.entries.filter(entry => !entry.fantasy && entry.status !== 'DNF' && !entry.damage).slice(0, 5).filter((entry, i, all) => i === 0 || entry.team !== all[0].team);
  const before = behind.elapsedSeconds;
  const out = game.applyContact(lap, race, ahead, behind, { attacker: damage.createDamage('front-wing', 'heavy', 0.5, 20), defender: damage.createDamage('suspension', 'heavy', 0.5, 20), attackerLoss: 2, defenderLoss: 1, penaltySeconds: 10 });
  assert.equal(out, true);
  assert.equal(ahead.status, 'DNF');
  assert.equal(behind.damage[0].part, 'front-wing');
  assert.equal(behind.elapsedSeconds, before + 2);
  const log = race.raceEvents.join('\n');
  assert.match(log, new RegExp(`CONTACT: ${behind.name} and ${ahead.name} touch on lap 20`));
  assert.match(log, new RegExp(`DAMAGE: ${behind.name} has heavy front wing damage on lap 20 after contact with ${ahead.name}`));
  assert.match(log, new RegExp(`${ahead.name} retires on lap 20 with broken suspension`));
  const penalties = loadTs('src/app/domain/classification.ts').announcedTimePenalties(race.raceEvents);
  assert.ok(penalties.get(behind.name) >= 10);
  assert.ok(race.liveSnapshots.slice(20).every(later => !later.events.some(event => event.includes(ahead.name) && /pits on lap (?:2[1-9]|[3-9]\d)/.test(event))));
  for (const event of race.raceEvents.filter(event => /^(CONTACT|DAMAGE)|broken suspension|causing a collision/.test(event))) assert.ok(commentary.commentaryForEvent(event, 20, []), event);
  game.nextRaceLap();
  assert.equal(lapOf(game, 21).entries.find(entry => entry.name === ahead.name).status, 'DNF', 'and the car stays out');
});

test('character and mood change how a driver drives', () => {
  const mind = (personality, morale = 60, pressure = 0) => ({ personality, morale, pressure });
  assert.ok(mindset.mistakeFactor(mind('The Hothead')) > mindset.mistakeFactor(mind('The Perfectionist')) * 1.5);
  assert.ok(mindset.mistakeFactor(mind('The Veteran', 20)) > mindset.mistakeFactor(mind('The Veteran', 90)));
  assert.ok(mindset.mistakeFactor(mind('The Hothead', 60, 1)) > mindset.mistakeFactor(mind('The Hothead')));
  assert.ok(mindset.mistakeFactor(mind('The Future Champion', 60, 1)) < mindset.mistakeFactor(mind('The Future Champion')));
  assert.ok(mindset.pressurePace('The Future Champion', 84, 1) < 0 && mindset.pressurePace('The Hothead', 84, 1) > 0);
  assert.equal(mindset.moralePace(60), 0);
  const gap = mindset.moralePace(20) - mindset.moralePace(90);
  assert.ok(gap > 0.12 && gap < 0.25, `noticeable, but it does not decide a race (${gap})`);
});

test('only drivers who can still win the title feel the pressure', () => {
  const pressure = change => mindset.titlePressure({ points: 300, leader: 310, second: 300, roundsLeft: 2, rounds: 22, ...change });
  assert.ok(pressure({}) > 0.8);
  assert.equal(pressure({ roundsLeft: 12 }), 0);
  assert.equal(pressure({ points: 100 }), 0);
  assert.equal(pressure({ points: 310, second: 150 }), 0, 'a safe leader is relaxed');
  assert.ok(pressure({ roundsLeft: 1, points: 305, second: 305 }) > pressure({ roundsLeft: 6 }));
});

test('mood follows what the car could do, and always fades', () => {
  const after = change => mindset.moraleAfterRace({ morale: 60, finish: 12, expected: 12, dnf: false, ...change });
  assert.ok(after({ finish: 6 }) > after({}) && after({ finish: 19 }) < after({}) && after({ dnf: true }) < 60);
  assert.ok(after({ beatTeammate: true }) > after({ beatTeammate: false }));
  let morale = 100;
  for (let i = 0; i < 30; i++) morale = after({ morale });
  assert.ok(Math.abs(morale - 60) <= 4);
  for (let i = 0; i < 60; i++) morale = after({ morale, finish: 1, expected: 1, beatTeammate: true });
  assert.ok(morale < 98, 'winning with the best car does not add up without end');
});

test('teammates help each other or fight, depending on character, friction and orders', () => {
  const answer = change => mindset.answerTeammate({ ahead: 'The Veteran', behind: 'The Veteran', friction: 40, margin: 0.8, order: 'none', ...change });
  assert.equal(answer({}), 'races');
  assert.equal(answer({ ahead: 'The Team Player' }), 'lets-by');
  assert.equal(answer({ friction: 70 }), 'fights');
  assert.equal(answer({ order: 'let-by' }), 'lets-by');
  assert.equal(answer({ order: 'let-by', ahead: 'The Hothead', friction: 60 }), 'fights', 'a hothead in a tense garage ignores the order');
  assert.equal(answer({ order: 'hold' }), 'holds');
  assert.ok(mindset.startingFriction('The Hothead', 'The Ambitious Star') > mindset.startingFriction('The Team Player', 'The Veteran') + 20);
  const friction = change => mindset.frictionAfterRace({ friction: 40, start: 40, a: 'The Hothead', b: 'The Veteran', places: 8, contact: false, helped: false, sharedPodium: false, ...change });
  assert.ok(friction({ contact: true }) >= 55 && friction({ helped: true }) < 40 && friction({ places: 1 }) > 40 && friction({}) === 40);
});

test('your team order decides who gives way', () => {
  const game = liveRace(34, 10), [one, two] = game.fantasyDriverAssets.map(asset => asset.displayName || asset.name);
  const cars = lapOf(game, 10).entries, car = name => cars.find(entry => entry.name === name);
  game.teamOrderPolicy = 'equal';
  assert.equal(game.teammateOrder(car(one), car(two)), 'none');
  game.teamOrderPolicy = 'driver2-priority';
  assert.equal(game.teammateOrder(car(one), car(two)), 'let-by');
  assert.equal(game.teammateOrder(car(two), car(one)), 'hold');
});

test('rivals have moods and garage tension too, and those survive a save', () => {
  const game = newCareer('Haas', 35);
  for (let race = 0; race < 4; race++) startNextRace(game, true);
  const rivals = game.constructors.filter(team => team.name !== 'Haas').flatMap(team => team.drivers.map(driver => driver.name));
  const moods = rivals.map(name => game.driverMoraleValue(name));
  assert.ok(new Set(moods).size > 5, `moods differ (${moods})`);
  assert.ok(moods.every(mood => mood >= 20 && mood <= 98));
  assert.ok(Object.keys(game.teammateRelationships).length >= 11);
  assert.ok(Object.keys(game.teammateRelationships).length <= 14, 'old pairs are cleaned up');
  const restore = require('./helpers/load-ts.cjs').loadTs('src/app/domain/save-restore.ts');
  const tools = Object.values(restore).find(value => value && typeof value.driverMorale === 'function');
  assert.deepEqual(tools.driverMorale({ driverMorale: game.driverMorale }), { ...game.driverMorale });
  assert.equal(Object.keys(tools.teammateRelationships({ teammateRelationships: game.teammateRelationships })).length, Object.keys(game.teammateRelationships).length);
});

test('an unhappy rival is slower in the race', () => {
  const pace = morale => {
    const game = newCareer('Haas', 38);
    for (const team of game.constructors) for (const driver of team.drivers) if (driver.name === 'Lando Norris') game.driverMorale[driver.name] = morale;
    startNextRace(game, false);
    return lapOf(game, 5).entries.find(entry => entry.name === 'Lando Norris').elapsedSeconds;
  };
  assert.ok(pace(10) > pace(95));
});

test('nobody is a veteran at twenty, and known drivers keep their character', () => {
  assert.equal(mindset.basePersonality('Invented Name', 4, 20), 'The Future Champion');
  assert.equal(mindset.basePersonality('Invented Name', 4, 34), 'The Veteran');
  assert.equal(mindset.basePersonality('Nico Hülkenberg', 0), 'The Veteran');
  const game = newCareer('Haas', 36);
  const own = game.fantasyDriverAssets[0].displayName || game.fantasyDriverAssets[0].name;
  assert.ok(game.driverPersonalityOnTrack(own).length > 20);
  assert.equal(game.driverMoodOnTrack(own), 'no effect on track');
  game.driverMorale[own] = 20;
  assert.match(game.driverMoodOnTrack(own), /0\.10s a lap slower, more mistakes/);
});

test('your engineer asks about each damaged front wing once', () => {
  const game = liveRace(37, 15);
  const own = lapOf(game, 15).entries.find(entry => entry.fantasy && entry.status !== 'DNF');
  own.damage = [damage.createDamage('front-wing', 'heavy', 0.5, 15), damage.createDamage('floor', 'light', 0.5, 15)];
  for (let lap = 0; lap < 3 && game.pendingRaceDecision?.kind !== 'damage'; lap++) { if (game.pendingRaceDecision) game.letEngineerDecide(); game.nextRaceLap(); }
  assert.equal(game.pendingRaceDecision?.kind, 'damage');
  assert.equal(game.pendingRaceDecision.driverName, own.name);
  assert.match(game.pendingRaceDecision.description, /loses about 1\.3s a lap/);
  game.applyRaceDecision('limp');
  game.nextRaceLap();
  assert.notEqual(game.pendingRaceDecision?.kind, 'damage');
  const car = lapOf(game, game.liveRaceLap).entries.find(entry => entry.name === own.name);
  assert.match(game.damageTag(car), /FLOOR \+0\.2s/);
});

test('on a phone the race controls do not cover the decision you have to make', () => {
  const css = require('node:fs').readFileSync(require('node:path').resolve(__dirname, '../src/styles.css'), 'utf8');
  assert.ok(css.lastIndexOf('.live-race-sticky-banner{position:static}') > css.lastIndexOf('.live-race-sticky-banner{position:sticky'));
});
