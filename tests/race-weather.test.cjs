const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(name) {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'domain', `${name}.ts`), 'utf8');
  const module = { exports: {} };
  new Function('module', 'exports', 'require', ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(module, module.exports, id => load(id.replace('./', '')));
  return module.exports;
}
const w = load('race-weather');
const dice = seed => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const DRY = '0'.repeat(50);

test('a race without rain is dry on every lap', () => {
  assert.equal(w.raceSky(dice(1), 50, { startsWet: false, rainLap: -1, heavyRain: false }), DRY);
  assert.ok(w.trackWetness(DRY).every(wet => wet === 0));
});

test('rain comes on its lap, in three kinds, and can ease off or stop', () => {
  const skies = Array.from({ length: 300 }, (_, i) => w.raceSky(dice(i * 7919 + 3), 50, { startsWet: false, rainLap: 15, heavyRain: i % 5 === 0 }));
  for (const sky of skies) { assert.equal(sky.length, 50); assert.match(sky, /^0{14}[123]/); }
  for (const kind of ['1', '2', '3']) assert.ok(skies.some(sky => sky.includes(kind)));
  assert.ok(skies.some(sky => sky.endsWith('00')), 'some rain stops before the flag');
  assert.ok(skies.some(sky => !sky.endsWith('0')), 'some rain lasts to the flag');
  assert.ok(skies.every((sky, i) => sky.includes('3') === (i % 5 === 0)), 'heavy rain only when it was rolled');
  assert.match(w.raceSky(dice(4), 50, { startsWet: true, rainLap: -1, heavyRain: false }), /^[12]/);
});

test('the track gets wet quickly and dries over several laps', () => {
  const wet = w.trackWetness('00000' + '2'.repeat(10) + '0'.repeat(20));
  assert.equal(wet[4], 0);
  assert.ok(wet[7] > 0.6);
  assert.ok(wet[15] < wet[14] && wet[17] > 0.3, 'still damp three laps after the rain stopped');
  assert.equal(wet[34], 0);
  assert.ok(w.trackWetness('3')[0] === 1, 'a wet start is wet from lap 1');
});

test('each kind of rain has its own best tyre', () => {
  const best = wet => ['Medium', 'Intermediate', 'Wet'].sort((a, b) => w.tyreLapCost(a, wet) - w.tyreLapCost(b, wet))[0];
  assert.deepEqual([0, 0.35, 0.7, 1].map(best), ['Medium', 'Intermediate', 'Intermediate', 'Wet']);
  const slick = [0, 0.35, 0.7, 1].map(wet => w.tyreLoss('Soft', wet));
  assert.equal(slick[0], 0);
  assert.ok(slick[1] > 1 && slick[1] < 2.5 && slick[2] > 4 && slick[3] > slick[2]);
});

const change = (sky, lap, tyre, more = {}) => w.tyreChange({ sky, lap, laps: sky.length, tyre, pitLoss: 22.8, nerve: 1, margin: 0.3, ...more });

test('teams change to rain tyres in the rain, and drizzle is a gamble', () => {
  const rain = '0'.repeat(10) + '2'.repeat(40), drizzle = '0'.repeat(10) + '1'.repeat(40), heavy = '0'.repeat(10) + '3'.repeat(40);
  assert.equal(change(rain, 5, 'Medium'), null);
  assert.equal(change(rain, 13, 'Medium'), 'Intermediate');
  assert.equal(change(heavy, 14, 'Medium'), 'Wet');
  assert.equal(change(drizzle, 18, 'Medium', { nerve: 0.75 }), 'Intermediate');
  assert.equal(change(drizzle, 18, 'Medium', { nerve: 1.25 }), null);
  assert.equal(change(rain, 47, 'Medium'), null, 'too late to win the stop back');
  assert.equal(change(rain, 20, 'Intermediate'), null);
});

test('teams go back to slicks once the track is dry enough, not before', () => {
  const sky = '2'.repeat(15) + '0'.repeat(35);
  assert.equal(change(sky, 16, 'Intermediate'), null);
  const lap = Array.from({ length: 50 }, (_, i) => i + 1).find(l => change(sky, l, 'Intermediate') === 'slicks');
  assert.ok(lap > 18 && lap < 27, String(lap));
  assert.equal(w.lapsUntilSlicks(sky, lap - 3), w.lapsUntilSlicks(sky, lap - 2) + 1);
});

test('a team does not know what the sky will do next', () => {
  const stays = '0'.repeat(10) + '2'.repeat(40), stops = '0'.repeat(10) + '2'.repeat(5) + '0'.repeat(35);
  for (let lap = 1; lap <= 15; lap++) assert.equal(change(stays, lap, 'Medium'), change(stops, lap, 'Medium'));
});

test('the engineer warns before most changes, sometimes wrongly, and never after the fact', () => {
  const sky = '0'.repeat(20) + '2'.repeat(15) + '0'.repeat(15);
  const all = Array.from({ length: 400 }, (_, i) => w.weatherCalls(dice(i * 31 + 5), sky, 50));
  const forRain = all.map(calls => calls.find(call => call.sky === 2 && call.at >= 19 && call.at <= 23)).filter(Boolean);
  assert.ok(forRain.length > 320 && forRain.length < 400);
  for (const call of all.flat()) { assert.ok(call.lap >= 1 && call.at > call.lap); assert.ok(call.sure > 0 && call.sure < 1); }
  assert.ok(forRain.some(call => call.at !== 21), 'the lap can be off');
  const dry = Array.from({ length: 400 }, (_, i) => w.weatherCalls(dice(i * 17 + 9), DRY, 60)).filter(calls => calls.length).length;
  assert.ok(dry > 20 && dry < 200, `false alarms in a dry race: ${dry}`);
  assert.equal(w.weatherCalls(dice(3), DRY, 0).length, 0);
});

test('rain tyres wear fast on a dry track', () => {
  const wet = w.trackWetness('2'.repeat(10) + '0'.repeat(30));
  assert.equal(w.dryTrackWear('Intermediate', wet, 10, 9), 0);
  assert.ok(w.dryTrackWear('Intermediate', wet, 30, 29) > 20);
  assert.equal(w.dryTrackWear('Medium', wet, 30, 29), 0);
});

test('the race log names every change of the weather', () => {
  assert.deepEqual(w.weatherEvents('0012300').map(event => event.lap), [3, 4, 5, 6]);
  assert.match(w.weatherEvents('0012300')[1].text, /^Rain starts on lap 4/);
  assert.match(w.weatherEvents('0012300')[3].text, /^The rain stops on lap 6/);
  assert.equal(w.weatherSummary(DRY), 'Dry');
  assert.equal(w.weatherSummary('0'.repeat(9) + '1111'), 'Changeable · drizzle on lap 10');
  assert.equal(w.weatherSummary('33'), 'Wet start · heavy rain');
});

test('the forecast splits the race in four', () => {
  const parts = w.raceForecast(dice(8), 52, 60);
  assert.deepEqual(parts.map(part => [part.from, part.to]), [[1, 13], [14, 26], [27, 39], [40, 52]]);
  assert.ok(parts.every(part => part.chance >= 0 && part.chance <= 60));
  assert.ok(Math.max(...parts.map(part => part.chance)) >= 25);
  assert.ok(w.raceForecast(dice(8), 52, 0).every(part => part.chance === 0 && part.sky === 0));
});
