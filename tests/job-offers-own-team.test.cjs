const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const setup = fs.readFileSync('src/app/features/game-setup.feature.ts', 'utf8');
const persistence = fs.readFileSync('src/app/features/persistence.feature.ts', 'utf8');
const board = fs.readFileSync('src/app/features/board-and-ownership.feature.ts', 'utf8');

test('a new career starts without job offers from the previous save', () => {
  assert.match(setup, /this\.selectedCareerConstructorName = team\.name; this\.teamName = team\.name; this\.managerJobOffers = \[\]; this\.selectedManagerJobOfferId = ''; this\.managerJobMarketNotice = '';/);
});

test('your own team is never among the teams that want to hire you', () => {
  assert.match(board, /const available=this\.constructors\.filter\(team=>team\.name!==this\.selectedCareerConstructorName\)/);
  assert.match(persistence, /offer\.team!==this\.selectedCareerConstructorName&&this\.constructors\.some/);
});
