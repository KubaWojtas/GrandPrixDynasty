const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { appTemplate } = require('./helpers/app-template.cjs');
const { newCareer, startNextRace, tick } = require('./helpers/real-game.cjs');
const { raceCues, readSoundSettings, DEFAULT_SOUND } = loadTs('src/app/domain/race-sounds.ts');

const calm = { race: 'r', lap: 10, lights: 0, over: false, speed: 1, radio: '', decision: '', flag: '', stops: 0, out: 0, best: 5, points: true, slowStop: false, contact: false };
const cues = (now, before = {}) => raceCues({ ...calm, ...before }, { ...calm, lap: 11, ...now });

test('each moment of the race has its own sound', () => {
  assert.deepEqual(cues({ lap: 0, lights: 1 }, { lap: 0 }), ['light']);
  assert.deepEqual(cues({ lap: 1 }, { lap: 0, lights: 5 }), ['start']);
  assert.deepEqual(cues({}), []);
  assert.deepEqual(cues({ stops: 1 }), ['stop']);
  assert.deepEqual(cues({ stops: 1, slowStop: true }), ['slow-stop']);
  assert.deepEqual(cues({ radio: 'a' }), ['radio']);
  assert.deepEqual(cues({ flag: 'yellow' }), ['yellow']);
  assert.deepEqual(cues({ flag: 'sc' }), ['safety-car']);
  assert.deepEqual(cues({ flag: 'red' }), ['red']);
  assert.deepEqual(cues({ contact: true }), ['contact']);
  assert.deepEqual(cues({ out: 1 }), ['contact']);
});

test('the crowd is louder for points and loudest for a win', () => {
  assert.deepEqual(cues({ over: true, best: 14, points: false }), ['crowd']);
  assert.deepEqual(cues({ over: true }), ['crowd-points']);
  assert.deepEqual(cues({ over: true, best: 1 }), ['crowd-win']);
});

test('at most two sounds at once, one at high speed, and a sound never repeats while nothing changes', () => {
  const busy = { out: 1, flag: 'sc', decision: 'safety-car-11-', radio: 'a', stops: 1 };
  assert.deepEqual(cues(busy), ['contact', 'safety-car']);
  assert.deepEqual(cues({ ...busy, speed: 4 }), ['contact']);
  assert.deepEqual(cues({ radio: 'a', stops: 1, flag: 'yellow', speed: 8 }), []);
  assert.deepEqual(raceCues({ ...calm, ...busy }, { ...calm, ...busy }), []);
  assert.deepEqual(cues({ flag: 'sc' }, { flag: 'sc' }), []);
});

test('laps played in one go are silent, apart from the question that stops them', () => {
  assert.deepEqual(cues({ lap: 40, over: true, best: 1, stops: 2 }), []);
  assert.deepEqual(cues({ lap: 20, stops: 1, decision: 'rain-20-' }), ['radio']);
  assert.deepEqual(raceCues(null, { ...calm, flag: 'red' }), []);
  assert.deepEqual(cues({ race: 'next', flag: 'red' }), []);
});

test('sound is on at a low volume until you choose, and a broken choice falls back to that', () => {
  assert.deepEqual(DEFAULT_SOUND, { on: true, volume: 30 });
  assert.deepEqual(readSoundSettings('{"on":false,"volume":0}'), { on: false, volume: 0 });
  for (const text of [null, '', 'null', '[]', '{"on":"no","volume":900}']) assert.deepEqual(readSoundSettings(text), DEFAULT_SOUND, String(text));
});

/** Plays a race through its lights to the flag, following the sound or not. */
function played(follow) {
  const game = newCareer('Williams', 11), heard = [];
  startNextRace(game, false);
  if (follow) game.followRaceSound();
  game.autoRace();
  while (!game.liveRaceOver) {
    if (game.pendingRaceDecision) { game.handledRaceDecisionKeys.push(`${game.pendingRaceDecision.kind}:${game.pendingRaceDecision.lap}`); game.pendingRaceDecision = null; }
    if (!game.autoRaceHandle) game.autoRace();
    const before = game.soundMoment;
    tick();
    if (follow) { game.followRaceSound(); heard.push(...raceCues(before, game.soundMoment)); }
  }
  return { heard, order: game.liveRaceLapSnapshot.entries.map(entry => `${entry.name} ${entry.elapsedSeconds}`) };
}

test('a real race sounds from the lights to the flag, and listening changes nothing', () => {
  const { heard, order } = played(true);
  assert.deepEqual(heard.slice(0, 6), ['light', 'light', 'light', 'light', 'light', 'start']);
  assert.match(heard.at(-1), /^crowd/);
  assert.equal(heard.filter(cue => cue === 'start' || cue.startsWith('crowd')).length, 2);
  assert.ok(heard.some(cue => cue === 'stop' || cue === 'slow-stop'), 'your cars stop');
  assert.deepEqual(played(false).order, order);
});

test('the choice is kept in the browser, apart from the career, and both places can change it', () => {
  const game = newCareer('Williams', 3);
  assert.deepEqual({ ...game.raceSound }, DEFAULT_SOUND);
  game.setRaceSound({ on: false });
  game.setRaceSound({ volume: 70 });
  assert.deepEqual({ ...new game.constructor().raceSound }, { on: false, volume: 70 });
  startNextRace(game, false);
  assert.equal(game.heroActions().find(action => action.key === 'sound').label, 'Sound off');
  game.runHeroAction('sound');
  assert.equal(game.raceSound.on, true);
  assert.equal(game.heroActions().find(action => action.key === 'sound').label, 'Sound on');
  const html = appTemplate();
  assert.match(html, /RACE SOUNDS/);
  assert.match(html, /tryRaceSound\(sound\.cue\)/);
});
