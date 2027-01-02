const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace, tick } = require('./helpers/real-game.cjs');
const { radioMessages, radioNow } = loadTs('src/app/domain/driver-radio.ts');

const ME = 'Max Mine', MATE = 'Otto Other', RIVAL = 'Rik Rival', FOE = 'Fred Foe';
/** Cars in this order, each with the gap to the car ahead. */
const lap = (number, cars, extra = {}) => { let time = number * 90; return { lap: number, entries: cars.map(([name, gap], at) => ({ name, position: at + 1, status: 'Running', tyreAge: 5, elapsedSeconds: time += gap, ...extra[name] })) }; };
const laps = (from, to, cars, extra) => Array.from({ length: to - from + 1 }, (_, i) => lap(from + i, typeof cars === 'function' ? cars(from + i) : cars, extra));
const driver = (name, more = {}) => ({ name, voice: 'calm', readsRain: false, outHereLastYear: false, hadPodium: true, ...more });
const race = (more = {}) => ({ key: 'k', laps: 60, tense: false, quiet: () => false, rainStarts: () => false, drivers: [driver(ME)], ...more });
const FIELD = [[FOE, 0], [ME, 9], [RIVAL, 9]];
const topics = (list, facts) => radioMessages(list, facts).map(message => `${message.lap} ${message.driver} ${message.topic}`);

test('nothing happens, so nobody talks', () => assert.deepEqual(topics(laps(1, 59, FIELD), race()), []));

test('a rival close by, ahead or behind, with the real name, gap and tyres', () => {
  const facts = voice => race({ drivers: [driver(ME, { voice, rival: RIVAL })] }), ahead = [[RIVAL, 0], [ME, 0.6]];
  assert.deepEqual(topics(laps(1, 20, ahead), facts('fiery')), [`3 ${ME} rival`], 'once a race, and not in the first laps');
  assert.equal(radioMessages(laps(1, 3, ahead, { [RIVAL]: { tyreAge: 11 } }), facts('analytical'))[0].text, 'Rival, 0.6 ahead, and his tyres are 6 laps older. I can use that.');
  assert.equal(radioMessages(laps(1, 3, [[ME, 0], [RIVAL, 1]]), facts('calm'))[0].why, 'his rival is behind');
  assert.deepEqual(topics(laps(1, 20, [[RIVAL, 0], [ME, 1.6]]), facts('fiery')), []);
  assert.deepEqual(topics(laps(1, 20, ahead), { ...facts('fiery'), quiet: () => true }), [], 'not behind the Safety Car');
  assert.deepEqual(topics(laps(1, 6, ahead, { [ME]: { status: 'DNF' } }), facts('fiery')), [], 'not when he is out');
});

test('pressure needs the same car for five laps in a row', () => {
  assert.deepEqual(topics(laps(1, 20, [[ME, 0], [FOE, 1]]), race()), [`7 ${ME} pressure`]);
  assert.deepEqual(topics(laps(1, 20, number => [[ME, 0], [FOE, number % 4 ? 1 : 2]]), race()), []);
});

test('behind his teammate only when he really catches him', () => {
  const both = tense => race({ tense, drivers: [driver(ME), driver(MATE)] }), closing = number => [[MATE, 0], [ME, Math.max(0.3, 1.6 - number * 0.1)]];
  assert.equal(radioMessages(laps(1, 6, closing), both(false))[0].text, 'I am faster than Otto. Tell me if I may pass him.');
  assert.equal(radioMessages(laps(1, 6, closing), both(true))[0].text, 'I am faster than Otto. You know it, and he knows it.');
  assert.deepEqual(topics(laps(1, 20, [[MATE, 0], [ME, 1]]), both(false)), []);
});

test('the rain, last year and a first podium', () => {
  const rain = drivers => radioMessages(laps(1, 10, FIELD), race({ drivers, rainStarts: number => number === 10 }))[0];
  assert.equal(rain([driver(RIVAL, { readsRain: true }), driver(ME)]).driver, RIVAL);
  assert.equal(rain([driver(ME), driver(RIVAL, { readsRain: true })]).driver, RIVAL, 'the one who likes it speaks');
  assert.deepEqual(topics(laps(1, 20, FIELD), race({ drivers: [driver(ME, { outHereLastYear: true })] })), [`5 ${ME} out-here`]);
  assert.equal(radioMessages(laps(1, 59, FIELD), race({ drivers: [driver(ME, { hadPodium: false })] }))[0].text, 'P2 with 8 laps to go. I know what this would be. Just give me the gaps.');
});

test('one message at a time, five quiet laps between two of the same driver, also after a question to you', () => {
  const facts = race({ drivers: [driver(ME, { rival: RIVAL, outHereLastYear: true }), driver(FOE, { outHereLastYear: true })] }), cars = [[RIVAL, 0], [ME, 0.6], [FOE, 9]];
  assert.deepEqual(topics(laps(1, 30, cars), facts), [`3 ${ME} rival`, `5 ${FOE} out-here`, `8 ${ME} out-here`]);
  assert.deepEqual([3, 4, 5].map(to => radioNow(laps(1, to, cars), race({ drivers: [driver(ME, { rival: RIVAL })] }))?.lap ?? 0), [3, 3, 0], 'it stays two laps');
  assert.deepEqual(topics(laps(1, 30, cars, { [ME]: { radioLap: 4 } }), race({ drivers: [driver(ME, { outHereLastYear: true })] })), [`9 ${ME} out-here`]);
  assert.equal(radioNow([], facts), null);
});

test('every line is filled in, for every voice', () => {
  for (const voice of ['calm', 'fiery', 'analytical', 'upbeat']) for (const key of ['a', 'b', 'c', 'd', 'e']) for (const tyreAge of [5, 20]) {
    const drivers = [driver(ME, { voice, rival: RIVAL, outHereLastYear: true, hadPodium: false, readsRain: tyreAge === 5 })];
    for (const cars of [[[RIVAL, 0], [ME, 0.6], [FOE, 1]], [[ME, 0], [RIVAL, 0.6]]]) for (const message of radioMessages(laps(1, 59, cars, { [RIVAL]: { tyreAge } }), race({ key, drivers, rainStarts: number => number === 30 })))
      assert.doesNotMatch(message.text, /[{}]|undefined|NaN/);
  }
});

test('in real races the driver on the radio is yours and still driving, and the talking changes nothing', () => {
  const run = (team, seed, listen) => {
    const game = newCareer(team, seed), heard = new Set();
    startNextRace(game, false);
    assert.equal(game.driverRadio(), null);
    game.autoRace();
    while (!game.liveRaceOver) {
      game.films = []; // No screen here to play them.
      if (game.pendingRaceDecision) { game.handledRaceDecisionKeys.push(`${game.pendingRaceDecision.kind}:${game.pendingRaceDecision.lap}`); game.pendingRaceDecision = null; }
      if (game.autoRaceHandle) tick(); else game.autoRace();
      const radio = listen && game.driverRadio();
      if (!radio) continue;
      assert.equal(radio, game.driverRadio(), 'the same lap keeps the same message');
      assert.ok(game.liveOwnCars.some(car => car.name === radio.driver));
      heard.add(`${radio.lap} ${radio.driver}: ${radio.text}`);
    }
    return { heard: [...heard], order: game.liveRaceLapSnapshot.entries.map(car => `${car.name} ${car.elapsedSeconds}`) };
  };
  const all = [];
  for (const [team, seed] of [['Williams', 11], ['Haas', 3]]) {
    const loud = run(team, seed, true);
    assert.deepEqual(loud.order, run(team, seed, false).order);
    all.push(...loud.heard);
  }
  assert.ok(all.length >= 2 && all.length <= 24, all.join('\n'));
  if (process.env.SHOW_RADIO) console.log(all.join('\n'));
});
