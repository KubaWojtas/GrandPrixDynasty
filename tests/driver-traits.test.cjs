const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, newLeagueCareer, startNextRace, playLiveRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const traits = loadTs('src/app/domain/driver-traits.ts');
const plain = value => JSON.parse(JSON.stringify(value));

const level = value => Object.fromEntries(['qualifying', 'racePace', 'consistency', 'racecraft', 'tyreManagement', 'wetWeather', 'starts', 'defending', 'feedback', 'composure'].map(key => [key, value]));
const lap = (number, more = {}) => ({ lap: number, position: 8, tyreAge: number, pitStops: 0, wet: false, ahead: 5, behind: 5, chaser: 'Rival', mistake: false, ...more });
const race = more => Array.from({ length: 50 }, (_, at) => lap(at + 1, { tyreAge: at % 15, ...more?.(at + 1) }));
const learn = (state, evidence, skills = level(80), races = 1) => { let next = state; for (let at = 0; at < races; at++) next = { ...traits.learnFromRace(next, evidence, skills, 80) }; return next; };
const start = (...list) => ({ traits: list, progress: {} });

test('a trait only changes its own skill, and only cracks under pressure is a weakness', () => {
  assert.equal(traits.traitEdge(['reads-the-rain'], 'wetWeather'), 5);
  assert.equal(traits.traitEdge(['reads-the-rain'], 'starts'), 0);
  assert.equal(traits.traitEdge(['cracks-under-pressure'], 'composure'), -10);
  assert.deepEqual(traits.DRIVER_TRAITS.filter(trait => traits.TRAITS[trait].edge < 0), ['cracks-under-pressure']);
});

test('drivers start with traits that fit them and never with a weakness', () => {
  assert.deepEqual(plain(traits.startingTraits('Sergio Pérez', level(80), 80, 1)), ['tyre-saver']);
  let some = 0;
  for (let seed = 0; seed < 4000; seed += 7) {
    const own = traits.startingTraits('Somebody New', { ...level(80), starts: 90, wetWeather: 90, defending: 90, composure: 60 }, 80, seed * 2654435761);
    assert.ok(own.length <= 2 && own.every(trait => ['first-lap-hero', 'reads-the-rain', 'hard-to-pass'].includes(trait)));
    some += own.length ? 1 : 0;
  }
  assert.ok(some > 100);
});

test('a race shows what a driver did, and a quiet race shows nothing', () => {
  assert.deepEqual(plain(traits.raceEvidence(8, race(), 50)), {});
  assert.deepEqual(plain(traits.raceEvidence(8, [], 50)), {}, 'out before the first lap ended');
  assert.ok(traits.raceEvidence(12, race(), 50)['first-lap-hero']);
  assert.ok(traits.raceEvidence(8, race(at => ({ wet: at < 20, position: at < 5 ? 8 : 5 })), 50)['reads-the-rain']);
  assert.ok(traits.raceEvidence(8, race(at => ({ tyreAge: at, position: at > 40 ? 6 : 8 })), 50)['tyre-saver']);
  assert.ok(!traits.raceEvidence(8, race(at => ({ tyreAge: at, position: at > 40 ? 12 : 8 })), 50)['tyre-saver'], 'he lost places on old tyres');
  assert.ok(traits.raceEvidence(8, race(at => ({ behind: at < 20 ? 0.6 : 5 })), 50)['hard-to-pass']);
  assert.ok(!traits.raceEvidence(8, race(at => ({ behind: at < 20 ? 0.6 : 5, chaser: `Rival ${at}` })), 50)['hard-to-pass'], 'a different car every lap was not held up');
  assert.ok(!traits.raceEvidence(8, race(at => ({ behind: at < 20 ? 0.6 : 5, chaser: at < 18 ? `Rival ${at >> 2}` : 'Rival', position: 8 + Math.min(4, at >> 2) })), 50)['hard-to-pass'], 'cars kept getting by');
  assert.ok(traits.raceEvidence(8, race(at => ({ ahead: at > 40 ? 0.9 : 5 })), 50)['cool-head']);
  const slip = plain(traits.raceEvidence(8, race(at => ({ ahead: at > 40 ? 0.9 : 5, mistake: at === 45 })), 50));
  assert.ok(slip['cracks-under-pressure'] && !slip['cool-head']);
  assert.deepEqual(plain(traits.raceEvidence(8, race(at => ({ mistake: at === 45 })), 50)), {}, 'a mistake on an empty road is not pressure');
});

test('a trait takes several races, comes sooner when his skills suit it, and fades without practice', () => {
  const racesFor = (skills, state = start()) => { for (let races = 1; races < 99; races++) if (learn(state, { 'hard-to-pass': 1 }, skills, races).traits.includes('hard-to-pass')) return races; };
  assert.ok(racesFor(level(80)) >= 6 && racesFor(level(80)) <= 10);
  assert.ok(racesFor({ ...level(80), defending: 90 }) < racesFor(level(80)));
  assert.ok(racesFor(level(80), start('tyre-saver')) > racesFor(level(80)), 'a second trait takes longer');
  const half = learn(start(), { 'hard-to-pass': 1 }, level(80), 3);
  assert.ok(learn(half, {}, level(80), 5).progress['hard-to-pass'] < half.progress['hard-to-pass']);
  assert.equal(learn(half, {}, level(80), 60).progress['hard-to-pass'], undefined);
  assert.equal(learn(start('tyre-saver', 'reads-the-rain', 'first-lap-hero'), { 'hard-to-pass': 1 }, level(80), 60).traits.length, traits.MAX_TRAITS);
});

test('cracks under pressure can be unlearned, and never goes together with a cool head', () => {
  const steps = [];
  let state = start('cracks-under-pressure');
  for (let races = 0; races < 30; races++) { state = traits.learnFromRace(state, { 'cool-head': 1 }, level(80), 80); steps.push(state.lost ?? state.learned); assert.ok(state.traits.length <= 1); }
  assert.deepEqual(steps.filter(Boolean), ['cracks-under-pressure', 'cool-head']);
  assert.ok(learn(start('cool-head'), { 'cracks-under-pressure': 1.5 }, level(80), 7).traits.length === 0);
  assert.ok(!learn(start('cracks-under-pressure'), { 'cool-head': 1 }, { ...level(80), composure: 65 }, 6).traits.length, 'also when he is not calm by nature');
  // With three traits he can still lose the weakness.
  assert.ok(!learn(start('tyre-saver', 'reads-the-rain', 'cracks-under-pressure'), { 'cool-head': 1 }, level(80), 12).traits.includes('cracks-under-pressure'));
});

test('traits and progress survive saving, and an older save gets the starting traits', () => {
  const game = newCareer('Haas', 1), name = 'Lewis Hamilton';
  assert.deepEqual(plain(game.driverTraitState(name).traits), ['reads-the-rain', 'tyre-saver']);
  Object.assign(game.driverAttributeProfiles[name], { traits: ['cool-head'], traitProgress: { 'hard-to-pass': 42 } });
  delete game.driverAttributeProfile('Fernando Alonso', 88).traits;
  saveForReal(game);
  const again = reopen(game);
  assert.deepEqual(plain(again.driverTraitState(name)), { traits: ['cool-head'], progress: { 'hard-to-pass': 42 } });
  assert.deepEqual(plain(again.driverTraitState('Fernando Alonso').traits), ['first-lap-hero', 'hard-to-pass']);
  assert.deepEqual(plain(traits.restoreTraits({ traits: ['cool-head', 'cracks-under-pressure', 'nonsense'], traitProgress: { 'tyre-saver': 'x' } })), { traits: ['cool-head'], traitProgress: {} });
  assert.deepEqual(plain(traits.restoreTraits({ traits: 'broken' })), {});
});

test('a race teaches every driver on the grid, in F1 and in a lower league', () => {
  for (const game of [newCareer('Haas', 3), newLeagueCareer('MP Motorsport', 3)]) {
    // The F2 weekend starts with a sprint; the feature race is the one that counts.
    for (let races = 0; races < 2 && !game.completedRaces.length; races++) playLiveRace(game);
    const learning = Object.values(game.driverAttributeProfiles).filter(profile => Object.keys(profile.traitProgress ?? {}).length);
    assert.ok(learning.length >= 4, `${learning.length} drivers are learning`);
  }
});

test('the race wire names a trait of your driver once a race, and the profile shows it', () => {
  const game = newCareer('Haas', 5), names = game.fantasyDriverAssets.map(asset => asset.displayName || asset.name);
  for (const name of names) { game.driverAttributeProfile(name, 80); game.driverAttributeProfiles[name].traits = ['tyre-saver', 'cool-head', 'hard-to-pass']; }
  startNextRace(game, false);
  game.stopAutoRace();
  game.racePlaybackResumes = false;
  const race = game.pendingRace;
  let told = 0;
  while (game.liveRaceLap < race.totalLaps) {
    if (game.pendingRaceDecision) game.letEngineerDecide();
    game.nextRaceLap();
    const now = race.raceEvents.filter(event => event.startsWith('TRAIT: ')).length;
    if (now > told) assert.equal(game.liveWire()[0].label, 'Driver trait', `on top of the wire on lap ${game.liveRaceLap}`);
    told = now;
  }
  const shown = race.raceEvents.filter(event => event.startsWith('TRAIT: '));
  assert.ok(shown.length, 'at least one trait was at work');
  const kinds = shown.map(event => event.replace(/( and keeps .+)? on lap \d+\.$/, ''));
  assert.equal(new Set(kinds).size, kinds.length, 'each only once');
  assert.ok(!game.liveWire().some(item => item.text.startsWith('TRAIT')));
  const view = game.driverTraitsView(names[0], true);
  assert.equal(view.traits.length, 3);
  assert.equal(game.driverTraitsView('Max Verstappen', false).learning, '', 'what a rival is learning stays unknown');
});

test('your own driver gets a mail when he learns a trait', () => {
  const game = newCareer('Haas', 3), name = game.fantasyDriverAssets[0].displayName || game.fantasyDriverAssets[0].name;
  startNextRace(game, false);
  const race = game.pendingRace;
  while (game.liveRaceLap < race.totalLaps) { if (game.pendingRaceDecision) game.letEngineerDecide(); game.nextRaceLap(); }
  const profile = game.driverAttributeProfile(name, 80);
  profile.traits = []; profile.traitProgress = Object.fromEntries(traits.DRIVER_TRAITS.slice(3, 4).map(trait => [trait, 200]));
  game.pendingRaceDecision = null;
  game.finishRace();
  assert.deepEqual(plain(profile.traits), ['hard-to-pass']);
  assert.ok(game.careerMail.some(mail => mail.subject === `${name}: hard to pass`));
});
