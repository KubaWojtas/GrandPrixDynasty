// The season-end overview, taken from a real career that ran to the last race.
const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, startNextRace } = require('./helpers/real-game.cjs');

const finished = () => {
  const game = newCareer('Williams', 5, 2027);
  while (!game.seasonComplete) startNextRace(game, true);
  return game;
};
const game = finished();

test('the overview says where the team finished, in words', () => {
  const words = ['', 'won the championship', 'finished second', 'finished third', 'finished fourth', 'finished fifth', 'finished sixth', 'finished seventh', 'finished eighth', 'finished ninth', 'finished tenth', 'finished eleventh'];
  const { position, points } = game.finalFantasyStanding;
  assert.equal(game.seasonEnd().sub, `Williams ${words[position]} with ${points} point${points === 1 ? '' : 's'}`);
  assert.deepEqual(game.seasonEnd().facts.map(fact => fact.label), ['Final position', 'Best finish', 'Season points']);
  assert.equal(game.seasonEnd().facts[0].value, `P${position}`);
});

test('a season without one finish shows no best finish', () => {
  const races = game.completedRaces;
  game.completedRaces = races.map(race => ({ ...race, fantasyResults: race.fantasyResults.map(result => ({ ...result, status: 'DNF', position: 21 })) }));
  assert.deepEqual([game.seasonEnd().facts[1].value, game.seasonEnd().facts[1].note], ['–', 'No car finished']);
  game.completedRaces = races;
});

test('the awards of the whole grid name the champion with the points of the champion', () => {
  const awards = game.seasonEnd().awards;
  assert.equal(awards.length, 2);
  assert.deepEqual(awards.map(award => award.title), ["Constructors' championship", 'Most race wins']);
  assert.equal(awards[0].winner, game.championshipStandings[0].name);
  assert.equal(awards[0].detail, `${game.championshipStandings[0].points} points`);
  assert.ok(awards.every(award => !award.detail.includes('·')), JSON.stringify(awards));
});

test('the money is the money of the season, and it only carries over when you keep the job', () => {
  const end = game.seasonEnd();
  assert.deepEqual(end.money.map(item => item.label), ['Income', 'Expenses', 'Net', 'Championship bonus']);
  assert.equal(end.money[0].value, game.shortMoney(game.seasonIncome));
  assert.match(end.moneyNote, /carries into next season\.$/);
  game.careerDismissed = true;
  assert.doesNotMatch(game.seasonEnd().moneyNote, /carries/);
  game.careerDismissed = false;
});

test('both tables show the top five and your own rows', () => {
  const end = game.seasonEnd();
  assert.deepEqual(end.drivers.slice(0, 5).map(row => row.position), [1, 2, 3, 4, 5]);
  assert.equal(end.drivers.filter(row => row.fantasy).length, 2);
  assert.deepEqual(end.teams.slice(0, 5).map(row => row.position), [1, 2, 3, 4, 5]);
  assert.equal(end.teams.filter(row => row.fantasy).length, 1);
});
