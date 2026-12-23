const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadTs } = require('./helpers/load-ts.cjs');

const awards = loadTs('src/app/domain/season-awards.ts');
const html = appTemplate();
const table = [{ name: 'McLaren', points: 600 }, { name: 'Williams', points: 412, fantasy: true }, { name: 'Ferrari', points: 300 }];

test('the constructors award names the real champion, not your team', () => {
  const award = awards.constructorsAward(table, 'Williams', 23, 23, true);
  assert.equal(award.winner, 'McLaren');
  assert.equal(award.detail, 'You: P2 with 412 points · final classification');
});

test('when your team wins the award says so', () => {
  const award = awards.constructorsAward([{ name: 'Williams', points: 700, fantasy: true }, ...table.slice(0, 1)], 'Williams', 23, 23, true);
  assert.equal(award.winner, 'Williams (your team)');
  assert.match(award.detail, /^Champions with 700 points/);
});

test('during the season the award shows the leader', () => {
  const award = awards.constructorsAward(table, 'Williams', 22, 23, false);
  assert.equal(award.winner, 'McLaren leads');
  assert.equal(award.detail, 'You: P2 with 412 points · after 22 of 23 rounds');
});

test('drivers without a seat are labelled as stand-ins or as having left', () => {
  const races = Array.from({ length: 10 }, (_, i) => ({ results: [{ name: 'Regular' }, ...(i >= 3 && i < 5 ? [{ name: 'Stand In' }] : []), ...(i < 8 ? [{ name: 'Left Driver' }] : []), ...(i < 3 ? [{ name: 'Dropped Early' }] : []), ...(i >= 2 && i < 8 ? [{ name: 'Long Cover' }] : [])] }));
  assert.equal(awards.standingsNote('Stand In', races), 'stand-in, 2 races');
  assert.equal(awards.standingsNote('Left Driver', races), 'left the team, 8 races');
  assert.equal(awards.standingsNote('Dropped Early', races), 'left the team, 3 races', 'a driver dropped after three races left the team');
  assert.equal(awards.standingsNote('Long Cover', races), 'stand-in, 6 races', 'a reserve who covered six races is still a stand-in');
  assert.match(html, /<small class="season-tag" \*ngIf="row\.note">\{\{ row\.note \}\}<\/small>/);
});

test('nobody leads the constructors before a point is scored, and a tie at the top is a shared lead', () => {
  const zero = [{ name: 'Alpine', points: 0 }, { name: 'Williams', points: 0, fantasy: true }];
  assert.deepEqual([awards.constructorsAward(zero, 'Williams', 0, 23, false).winner, awards.constructorsAward(zero, 'Williams', 0, 23, false).detail], ['Awaiting results', 'after 0 of 23 rounds']);
  const tied = awards.constructorsAward([{ name: 'Ferrari', points: 40 }, { name: 'Williams', points: 40, fantasy: true }], 'Williams', 3, 23, false);
  assert.equal(tied.winner, 'Williams (your team) and Ferrari level');
  assert.equal(tied.detail, 'Level at the top with 40 points · after 3 of 23 rounds');
});
