const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');

/** A live race on which this sky falls, driven up to `lap`. Decisions on the way are answered with staying out. */
function rainyRace(sky, lap, calls = []) {
  const game = newCareer('Williams', 21);
  startNextRace(game, false);
  const race = game.pendingRace;
  race.sky = sky(race.totalLaps); race.weatherCalls = calls;
  for (const snap of race.liveSnapshots) for (const car of snap.entries) if (car.fantasy) { car.status = 'Finished'; car.pitStops = 0; car.tyre = 'Medium'; }
  drive(game, lap);
  return game;
}
function drive(game, lap) {
  while (game.liveRaceLap < lap) {
    if (game.pendingRaceDecision) game.pendingRaceDecision = null;
    game.nextRaceLap();
  }
}
const rainFrom = (from, kind = '2') => laps => '0'.repeat(from - 1) + kind.repeat(laps - from + 1);
const own = game => game.liveRaceLapSnapshot.entries.filter(car => car.fantasy && car.status !== 'DNF');

test('rain asks you what to do, with the tyre that suits it', () => {
  const view = rainyRace(rainFrom(8), 8);
  assert.equal(view.pendingRaceDecision.kind, 'rain');
  assert.equal(view.pendingRaceDecision.title, 'Box for intermediates?');
  assert.deepEqual(view.rainDecisionOptions().map(option => option.choice), ['intermediate', 'split', 'stay-slicks']);
  view.applyRaceDecision('split');
  assert.deepEqual(own(view).map(car => car.tyre).sort(), ['Intermediate', 'Medium']);
});

test('you are asked again when the track is dry enough for slicks, and not in between', () => {
  const sky = laps => '2'.repeat(12) + '0'.repeat(laps - 12);
  const game = rainyRace(sky, 1);
  for (const snap of game.pendingRace.liveSnapshots) for (const car of snap.entries) if (car.fantasy) car.tyre = 'Intermediate';
  const asked = [];
  for (let lap = 2; lap <= 26; lap++) { drive(game, lap); if (game.pendingRaceDecision?.kind === 'rain') asked.push([lap, game.pendingRaceDecision.title]); }
  assert.equal(asked.length, 1, JSON.stringify(asked));
  assert.ok(asked[0][0] > 15 && asked[0][0] < 21);
  assert.equal(asked[0][1], 'Back to slicks?');
});

test('the weather box shows now, the engineer\'s expectation and the laps, and never the real future', () => {
  const game = rainyRace(rainFrom(20), 6, [{ lap: 6, at: 11, sky: 2, sure: 0.7 }]);
  const box = game.liveWeather();
  assert.equal(box.now, 'Dry');
  assert.equal(box.next, 'Rain in about 5 laps');
  assert.equal(box.sure, 'Engineer: fairly sure');
  assert.equal(box.change, true);
  assert.deepEqual(box.strip.map(part => [part.sky, part.past, part.laps]), [[0, true, 6], [0, false, 4], [2, false, game.pendingRace.totalLaps - 10]]);
  assert.ok(game.liveRaceEvents.some(event => /^WEATHER: The engineer expects rain in about 5 laps/.test(event)));
  game.pendingRace.weatherCalls = [];
  assert.equal(game.liveWeather().next, 'No change expected soon');
  assert.equal(game.liveWeather().change, false);
});

test('your cars show what the wrong tyres cost', () => {
  const game = rainyRace(rainFrom(3), 6);
  assert.match(game.liveCars()[0].grip, /^Loses about \d\.\d s a lap on the wet track$/);
});

test('on a wet or drying track the pop-up offers all five tyres', () => {
  const game = rainyRace(rainFrom(3), 6);
  game.pendingRaceDecision = null;
  game.pwOpenPit(own(game)[0].name);
  const view = game.pitPopupView();
  assert.deepEqual(view.tyres.map(tyre => tyre.name), ['Soft', 'Medium', 'Hard', 'Intermediate', 'Wet']);
  assert.equal(view.tyre, 'Intermediate');
  assert.equal(view.pick, 'stop');
  assert.equal(view.tyres[3].note, 'Best on this track');
  assert.ok(view.tyres.every(tyre => !tyre.used || tyre.name === 'Medium'));
});

test('waiting for a dry track plans the stop on a later lap, and the plan survives a reload', () => {
  const sky = laps => '2'.repeat(8) + '0'.repeat(laps - 8);
  let game = rainyRace(sky, 1);
  for (const snap of game.pendingRace.liveSnapshots) for (const car of snap.entries) if (car.fantasy) car.tyre = 'Intermediate';
  drive(game, 11);
  game.pendingRaceDecision = null;
  const name = own(game)[0].name;
  game.pwOpenPit(name);
  const view = game.pitPopupView();
  assert.equal(view.pick, 'wait');
  assert.ok(view.wait.laps >= 1 && view.wait.laps <= 8);
  assert.match(view.wait.text, /dry enough for slicks in about \d laps?/);
  game.planStopFromPopup();
  const stop = 11 + view.wait.laps;
  assert.equal(game.liveCars().find(car => car.name === name).stop, `Stops on lap ${stop} for ${view.wait.tyre.toLowerCase()}s`);
  delete game.save;
  saveForReal(game);
  game = reopen(game);
  game.save = () => {};
  drive(game, stop - 1);
  assert.equal(own(game).find(car => car.name === name)?.tyre ?? 'out', 'Intermediate');
  drive(game, stop);
  const car = own(game).find(item => item.name === name);
  assert.equal(car.tyre, view.wait.tyre);
  assert.equal(car.tyreAge, 0);
});

test('staying out after all takes a planned stop away again', () => {
  const sky = laps => '2'.repeat(8) + '0'.repeat(laps - 8);
  const game = rainyRace(sky, 1);
  for (const snap of game.pendingRace.liveSnapshots) for (const car of snap.entries) if (car.fantasy) car.tyre = 'Intermediate';
  drive(game, 11);
  game.pendingRaceDecision = null;
  const name = own(game)[0].name;
  game.pwOpenPit(name); game.planStopFromPopup();
  game.pwOpenPit(name); game.stayOutFromPopup('stay');
  assert.equal(game.liveCars().find(car => car.name === name).stop, '');
  assert.ok(game.pendingRace.liveSnapshots.every(snap => snap.entries.find(car => car.name === name).pitStops === 0));
});

test('the race plan shows when it could rain, the weekend and which tyres work', () => {
  const game = newCareer('Williams', 21);
  const plan = game.planWeather();
  assert.equal(plan.parts.length, 4);
  assert.deepEqual(plan.days.map(day => day.day), ['Friday', 'Saturday', 'Sunday']);
  assert.deepEqual(plan.tyres.map(row => row.name), ['Slicks', 'Intermediates', 'Full wets']);
  assert.ok(plan.advice.length > 20);
  assert.strictEqual(game.planWeather(), plan, 'the same object while nothing changed');
});

test('the field and the weather share one box with a switch', () => {
  const html = fs.readFileSync('src/app/pit-wall/pit-wall-panels.component.html', 'utf8');
  assert.match(html, /\(click\)="g\.liveBox = 'field'"/);
  assert.match(html, /\(click\)="g\.liveBox = 'weather'"/);
  assert.equal(newCareer('Williams', 21).liveBox, 'field');
});

test('a race saved before the sky was stored still has its rain', () => {
  const game = newCareer('Williams', 21);
  const old = { totalLaps: 50, weather: 'Changeable · heavy rain on lap 12', raceEvents: ['Rain starts on lap 12; pit crews prepare intermediate tyres.'] };
  assert.equal(game.rainOnLap(old, 11), false);
  assert.equal(game.rainOnLap(old, 12), true);
  assert.equal(game.engineerTyre({ ...old, liveSnapshots: [] }, { name: 'A', fantasy: true, pitStops: 0, tyre: 'Medium' }, 16), 'Wet');
});

test('no undercut question while the engineer expects rain', () => {
  const game = rainyRace(laps => '0'.repeat(laps), 12);
  const race = game.pendingRace, lap = game.liveRaceLapSnapshot, [mine] = own(game);
  const ahead = lap.entries.find(car => !car.fantasy);
  Object.assign(mine, { position: 2, tyreAge: 12, elapsedSeconds: 1000.5, damage: undefined });
  Object.assign(ahead, { position: 1, tyreAge: 12, elapsedSeconds: 1000 });
  lap.entries = [ahead, mine];
  race.liveSnapshots[14].entries.find(car => car.name === mine.name).pitStops = 1;
  assert.match(game.findUndercutOpportunity(lap) ?? '', /UNDERCUT WINDOW/);
  race.weatherCalls = [{ lap: 11, at: 15, sky: 2, sure: 0.7 }];
  assert.equal(game.findUndercutOpportunity(lap), null);
});

test('a stop that was planned for a dry track never puts slicks on in the rain', () => {
  const game = rainyRace(laps => '2'.repeat(laps), 1), race = game.pendingRace;
  const [first, second] = own(game).map(car => car.name);
  for (const snap of race.liveSnapshots) for (const car of snap.entries) if (car.fantasy) {
    const after = snap.lap >= 12;
    Object.assign(car, { status: 'Finished', pitStops: after ? 1 : 0, tyre: after ? 'Hard' : car.name === first ? 'Intermediate' : 'Medium' });
  }
  drive(game, 11);
  game.pendingRaceDecision = null;
  drive(game, 12);
  const car = name => own(game).find(item => item.name === name);
  assert.deepEqual([car(first).tyre, car(first).pitStops], ['Intermediate', 0], 'already on the right tyres: no stop');
  assert.deepEqual([car(second).tyre, car(second).pitStops], ['Intermediate', 1], 'the stop stays, with other tyres');
});

test('on a dry track slicks lose nothing, whatever the compound', () => {
  const game = rainyRace(laps => '0'.repeat(laps), 3);
  assert.equal(game.liveWeather().detail, 'The track is dry. Slicks are the right tyres.');
  assert.ok(['Soft', 'Medium', 'Hard'].every(tyre => game.tyreGripText({ tyre }) === ''));
});

test('a rival who fits rain tyres is a pit stop in the race wire, not weather news', () => {
  const game = newCareer('Williams', 21);
  assert.equal(game.raceEventClass('Isack Hadjar pits on lap 16 for fresh tyres (Intermediate).'), 'event-pit-stop');
  assert.equal(game.raceEventClass('Rain starts on lap 16; pit crews prepare intermediate tyres.'), 'event-weather');
});

test('the weekend cards on the race plan show an icon that fits the weather', () => {
  const game = newCareer('Williams', 21);
  Object.defineProperty(game, 'weekendForecast', { get: () => [{ day: 'Sunday', icon: '🌤️', rainChance: 48, temperature: 28 }] });
  const [sunday] = game.planWeather().days;
  assert.deepEqual([sunday.name, sunday.icon], ['Rain', '🌧️']);
});
