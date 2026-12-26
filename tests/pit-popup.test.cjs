const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');

/** A live race a few laps in, with the pit pop-up open for the first of your cars. */
function openPitPopup() {
  const game = newCareer('Williams', 7, 2027);
  startNextRace(game, false);
  for (let lap = 0; lap < 40 && game.liveRaceLap < 8; lap++) { game.pendingRaceDecision = null; game.nextRaceLap(); }
  game.pendingRaceDecision = null;
  const car = game.strategyPlannerDrivers[0];
  game.pwOpenPit(car.name);
  return { game, car };
}

test('the pit options stay the same objects while nothing changes, so a button survives a press', () => {
  const { game } = openPitPopup();
  const before = game.strategyPlannerOptions, after = game.strategyPlannerOptions;
  assert.ok(before.length >= 4);
  before.forEach((option, i) => assert.equal(after[i], option));
});

test('pressing the mouse does not refresh the page', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'app.component.ts'), 'utf8');
  assert.doesNotMatch(source, /@HostListener\('window:pointerdown'/);
  assert.match(source, /runOutsideAngular\(\(\) => window\.addEventListener\('pointerdown'/);
});

for (const key of ['stay', 'pit', 'undercut', 'overcut']) test(`choosing "${key}" in the pit pop-up closes it`, () => {
  const { game, car } = openPitPopup();
  const stops = car.pitStops;
  game.applyStrategyPlan(game.strategyPlannerOptions.find(option => option.key === key));
  assert.equal(game.strategyPlannerOpen, false);
  const now = game.liveRaceLapSnapshot.entries.find(entry => entry.name === car.name);
  if (key === 'pit' || key === 'undercut') assert.equal(now.tyreAge, 0); else assert.equal(now.pitStops, stops);
});

const own = (game, car) => game.liveRaceLapSnapshot.entries.find(entry => entry.name === car.name);

test('the pop-up offers the three dry tyres, and the one he already used cannot be the first stop', () => {
  const { game, car } = openPitPopup();
  const pit = game.pitPopupView();
  assert.deepEqual(pit.tyres.map(tyre => tyre.name), ['Soft', 'Medium', 'Hard']);
  assert.deepEqual(pit.tyres.filter(tyre => tyre.used).map(tyre => tyre.name), [car.tyre]);
  assert.equal(pit.tyres.filter(tyre => tyre.chosen).length, 1);
  assert.equal(pit.tyres.find(tyre => tyre.chosen).name, pit.tyre);
  assert.notEqual(pit.tyre, car.tyre);
});

test('the engineer picks the same tyre as a stop without a choice gets', () => {
  const { game, car } = openPitPopup();
  const pick = game.pitPopupView().tyre;
  game.applyStrategyPlan(game.strategyPlannerOptions.find(option => option.key === 'pit'));
  assert.equal(own(game, car).tyre, pick);
});

test('the stop fits the tyres you chose', () => {
  const { game, car } = openPitPopup();
  const other = game.pitPopupView().tyres.find(tyre => !tyre.used && !tyre.chosen).name;
  game.pitTyre = other;
  assert.equal(game.pitPopupView().tyre, other);
  game.boxFromPopup();
  assert.equal(own(game, car).tyre, other);
  assert.equal(own(game, car).pitStops, car.pitStops);
  assert.equal(own(game, car).tyreAge, 0);
  assert.equal(game.strategyPlannerOpen, false);
  assert.ok(game.pendingRace.raceEvents.some(event => event.includes(`${car.name} pits on lap ${game.liveRaceLap} for fresh ${other.toLowerCase()} tyres`)));
});

test('a choice for one driver does not carry over to the other, and a used tyre is refused', () => {
  const { game, car } = openPitPopup();
  const pick = game.pitPopupView().tyre;
  game.pitTyre = car.tyre;
  assert.equal(game.pitPopupView().tyre, pick);
  game.pwOpenPit(game.strategyPlannerDrivers[1].name);
  assert.equal(game.pitTyre, '');
});

test('in the rain the choice is between the two rain tyres', () => {
  const { game, car } = openPitPopup();
  game.pendingRace.raceEvents = [...game.pendingRace.raceEvents, `Rain arrives on lap ${game.liveRaceLap}`];
  assert.deepEqual(game.pitPopupView().tyres.map(tyre => tyre.name), ['Intermediate', 'Wet']);
  game.pitTyre = 'Wet';
  game.boxFromPopup();
  assert.equal(own(game, car).tyre, 'Wet');
});

test('the pop-up says what a stop costs, and a Safety Car makes it cheaper', () => {
  const { game, car } = openPitPopup();
  game.pendingRace.raceEvents = game.pendingRace.raceEvents.filter(event => !/SAFETY CAR|Track clear/.test(event));
  const green = game.pitPopupView();
  const before = car.elapsedSeconds;
  assert.ok(green.after.position >= green.car.position);
  game.pendingRace.raceEvents.push(`SAFETY CAR deployed on lap ${game.liveRaceLap}`);
  assert.ok(game.pitPopupView().cost < green.cost);
  game.pendingRace.raceEvents.pop();
  game.boxFromPopup();
  const lost = own(game, car).elapsedSeconds - before;
  assert.ok(lost >= green.cost - 0.01 && lost <= green.cost + 1, 'the real stop costs what was promised, plus at most a second of traffic');
});

test('three choices, one of them the engineer\'s, and Escape goes back to the race', () => {
  const { game } = openPitPopup();
  assert.ok(['stop', 'stay', 'push'].includes(game.pitPopupView().pick));
  game.homeScreenOpen = false;
  game.handleCommandPaletteShortcut({ key: 'Escape', target: null, preventDefault() {} });
  assert.equal(game.strategyPlannerOpen, false);
});
