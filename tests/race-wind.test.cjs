const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');
const wind = loadTs('src/app/domain/race-wind.ts');
const profiles = loadTs('src/app/domain/circuit-profiles.ts');

/** A career whose three weekend days all have this wind and no rain. */
const windyCareer = (seed, strength, rainChance = 0) => {
  const game = newCareer('Williams', seed), days = game.trueWeekendForecast.map(day => ({ ...day, rainChance, wind: strength }));
  for (const forecast of ['trueWeekendForecast', 'weekendForecast']) Object.defineProperty(game, forecast, { get: () => days });
  return game;
};

test('calm air does nothing; more wind costs more time and brings more mistakes', () => {
  assert.equal(wind.windLoss(0, 60, 'low'), 0);
  assert.equal(wind.windMistakes(0, 60, 'low'), 1);
  for (const effect of [wind.windLoss, wind.windMistakes]) assert.ok(effect(2, 80, 'medium') > effect(1, 80, 'medium') && effect(1, 80, 'medium') > effect(0, 80, 'medium'));
});

test('consistent drivers lose less in the wind, and a low wing makes it worse', () => {
  for (const effect of [wind.windLoss, wind.windMistakes]) {
    assert.ok(effect(2, 95, 'medium') < effect(2, 70, 'medium'));
    assert.ok(effect(2, 80, 'low') > effect(2, 80, 'medium') && effect(2, 80, 'medium') > effect(2, 80, 'high'));
  }
});

test('all three kinds of wind happen, strong wind least often', () => {
  const count = [0, 0, 0];
  for (let i = 0; i < 1000; i++) count[wind.rollWind((i + 0.5) / 1000)]++;
  assert.ok(count[2] > 100 && count[2] < count[1] && count[1] < count[0]);
});

test('the engineer goes for less risk with the wing in a strong wind', () => {
  const car = { powerEdge: 0, downforceEdge: 0 }, vegas = profiles.circuitProfile('Las Vegas Grand Prix');
  assert.ok(profiles.wingLevelCost(car, vegas, 'low', 0, 2) - profiles.wingLevelCost(car, vegas, 'medium', 0, 2)
    > profiles.wingLevelCost(car, vegas, 'low', 0, 0) - profiles.wingLevelCost(car, vegas, 'medium', 0, 0));
  assert.equal(profiles.wingLevelCost(car, vegas, 'low'), profiles.wingLevelCost(car, vegas, 'low', 0, 0));
});

test('the wind of a weekend is fixed, leaves the rain alone, and a later day can be one step off', () => {
  let wrong = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const game = newCareer('Williams', seed), truth = game.trueWeekendForecast, shown = game.weekendForecast;
    assert.deepEqual(truth, game.trueWeekendForecast);
    truth.forEach((day, index) => {
      assert.ok([0, 1, 2].includes(day.wind));
      assert.ok(Math.abs(shown[index].wind - day.wind) <= 1);
      if (shown[index].wind !== day.wind) wrong++;
    });
  }
  assert.ok(wrong > 5 && wrong < 60, `${wrong} of 120 days were off`);
});

test('strong wind makes a race slower and messier, and a calm race stays as it was', () => {
  const total = strength => {
    let time = 0, trouble = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const game = windyCareer(seed, strength);
      startNextRace(game, false);
      const race = game.pendingRace;
      time += Math.min(...race.liveSnapshots.at(-1).entries.filter(car => car.status !== 'DNF').map(car => car.elapsedSeconds));
      trouble += race.raceEvents.filter(event => / locks up on lap /.test(event)).length;
    }
    return { time, trouble };
  };
  const calm = total(0), none = total(undefined), strong = total(2);
  assert.deepEqual(calm, none, 'an old save without wind races as before');
  assert.ok(strong.time > calm.time);
  assert.ok(strong.trouble > calm.trouble * 1.2, `${calm.trouble} lock-ups in calm air, ${strong.trouble} in strong wind`);
});

test('the wind costs time in a live lap too, more with a low wing', () => {
  const lapWith = (strength, wing) => {
    const game = windyCareer(3, strength);
    game.wingLevelChoice = wing;
    startNextRace(game, false);
    const race = game.pendingRace, previous = structuredClone(race.liveSnapshots[4]), planned = structuredClone(race.liveSnapshots[5]);
    race.forecastUsed = race.forecastUsed.map(day => ({ ...day, wind: strength }));
    game.recalculateLiveLap(previous, planned);
    const car = planned.entries.find(entry => entry.fantasy), before = previous.entries.find(entry => entry.name === car.name);
    return { car, lost: game.windLossOf(race, car.name, 80, wing), before };
  };
  assert.ok(lapWith(2, 'low').lost > lapWith(2, 'medium').lost);
  assert.equal(lapWith(0, 'low').lost, 0);
  assert.match(fs.readFileSync('src/app/features/live-race.feature.ts', 'utf8'), /\+ windPenalty/);
});

test('the wind is on the race plan, in the weather box and in the notes for the race', () => {
  const game = windyCareer(5, 2);
  assert.deepEqual(game.planWeather().days.map(day => day.wind), ['Strong wind', 'Strong wind', 'Strong wind']);
  assert.ok(game.raceRuleNotes().some(note => /^Strong wind is expected on Sunday/.test(note)));
  startNextRace(game, false);
  const weather = game.liveWeather();
  assert.equal(weather.wind, 'Strong wind');
  assert.match(weather.windDetail, /mistakes/i);
  assert.match(game.liveWeatherLabel, /strong wind/);
  assert.ok(game.pendingRace.raceEvents.some(event => /^WIND: /.test(event)));
  const calm = windyCareer(5, 0);
  assert.ok(!calm.raceRuleNotes().some(note => /wind/i.test(note)));
  startNextRace(calm, false);
  assert.equal(calm.liveWeather().wind, 'Calm');
  assert.doesNotMatch(calm.liveWeatherLabel, /wind/i);
  const panels = fs.readFileSync('src/app/pit-wall/pit-wall-panels.component.html', 'utf8');
  assert.match(panels, /\{\{ weather\.wind \}\}/);
  assert.match(panels, /\{\{ day\.wind \}\}/);
});
