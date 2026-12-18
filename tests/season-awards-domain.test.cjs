const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadTs } = require('./helpers/load-ts.cjs');

const awards = loadTs('src/app/domain/season-awards.ts');
const html = fs.readFileSync('src/app/app.component.html', 'utf8');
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
  const races = Array.from({ length: 10 }, (_, i) => ({ results: [{ name: 'Regular' }, ...(i < 2 ? [{ name: 'Stand In' }] : []), ...(i < 8 ? [{ name: 'Left Driver' }] : [])] }));
  assert.equal(awards.standingsNote('Stand In', races), 'stand-in, 2 races');
  assert.equal(awards.standingsNote('Left Driver', races), 'left the team, 8 races');
  assert.match(html, /<small class="season-tag" \*ngIf="row\.note">\{\{ row\.note \}\}<\/small>/);
});
