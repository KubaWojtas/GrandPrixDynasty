const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer } = require('./helpers/real-game.cjs');

test('the rivals page puts every car on the track by speed, and marks yours', () => {
  const game = newCareer('Williams', 11, 2027), track = game.carTrack();
  assert.equal(track.cars.length, game.constructors.length);
  assert.equal(track.cars.filter(car => car.own).length, 1);
  const x = track.cars.map(car => car.x);
  assert.deepEqual(x, [...x].sort((a, b) => b - a), 'the faster car is further to the right');
  assert.ok(x.at(-1) >= 60 && x[0] <= track.width - 60, 'every car fits');
  for (const lane of [0, 1, 2]) {
    const row = track.cars.filter(car => car.lane === lane);
    row.slice(1).forEach((car, i) => assert.ok(row[i].x - car.x >= 106, `${row[i].name} and ${car.name} do not touch`));
  }
});

test('the table compares each area with your car in seconds', () => {
  const html = appTemplate();
  for (const column of ['To the best', 'To you', 'Power unit', 'Aero', 'Chassis', 'Working on']) assert.ok(html.includes(`<th scope="col">${column}</th>`), column);
});
