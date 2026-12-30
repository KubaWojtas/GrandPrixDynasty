// Your own contract starts in the season your career starts, also in older saves.
const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');

test('a career saved with a contract from before its first season gets the right years', () => {
  const game = newCareer('Williams', 5, 2027);
  Object.assign(game, { managerContractStartYear: 2026, managerContractEndYear: 2028 });
  saveForReal(game);
  const back = reopen(game);
  assert.deepEqual([back.managerContractStartYear, back.managerContractEndYear], [2027, 2029]);
  saveForReal(back);
  const again = reopen(back);
  assert.deepEqual([again.managerContractStartYear, again.managerContractEndYear], [2027, 2029], 'only once');
});
