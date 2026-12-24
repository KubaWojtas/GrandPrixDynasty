const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const story = loadTs('src/app/domain/story-no-renewal.ts');

const facts = (extra = {}) => ({ name: 'Alex Albon', team: 'Williams', teammate: 'Carlos Sainz', position: 7, ambition: 'stability', carRating: 85, driverRating: 86, salary: 10_000_000, marketSalary: 10_000_000, offerSalary: 11_000_000, numberOne: false, numberTwo: false, teammateFavoured: false, points: 10, teammatePoints: 10, loyalty: 60, morale: 60, brokenYear: 0, brokenRecently: true, keptYear: 0, kept: 0, broken: 0, ...extra });

test('each reason comes from a real number, and without one there is no story', () => {
  const only = extra => [...story.causes(facts(extra))];
  assert.deepEqual(only({}), []);
  assert.deepEqual(only({ ambition: 'championship', carRating: 75 }), ['car']);
  assert.deepEqual(only({ ambition: 'championship', carRating: 76 }), [], 'ten points is not enough');
  assert.deepEqual(only({ carRating: 60 }), [], 'he is not after titles');
  assert.deepEqual(only({ salary: 7_400_000 }), ['money']);
  assert.deepEqual(only({ salary: 7_500_000 }), []);
  assert.deepEqual(only({ numberTwo: true }), ['place']);
  assert.deepEqual(only({ teammateFavoured: true }), ['place']);
  assert.deepEqual(only({ numberTwo: true, points: 9 }), [], 'his teammate scores more');
  assert.deepEqual(only({ brokenYear: 2026 }), ['promise']);
  assert.deepEqual(only({ brokenYear: 2021, brokenRecently: false }), [], 'too long ago to leave over');
  assert.deepEqual(only({ loyalty: 44 }), ['valued']);
  assert.deepEqual(only({ morale: 42 }), ['valued']);
});

test('the strongest reason comes first', () => {
  assert.equal(story.causes(facts({ loyalty: 44, salary: 2_000_000 }))[0], 'money');
  assert.equal(story.causes(facts({ loyalty: 5, salary: 7_400_000 }))[0], 'valued');
});

test('the first mail offers four answers: ask, two offers and accept', () => {
  let fits = 0;
  for (let roll = 0; roll < 90; roll++) {
    const keys = story.firstOptions('money', facts(), roll).map(option => option.key);
    assert.equal(keys.length, 4);
    assert.equal(keys[0], 'ask'); assert.equal(keys[3], 'accept');
    assert.equal(new Set(keys).size, 4);
    if (keys.includes('offer-pay')) fits++;
  }
  assert.ok(fits > 45 && fits < 80, `the right offer is there ${fits} of 90 times`);
});

test('the fitting answer works best but is never certain', () => {
  const chance = answers => story.stayChance('car', answers, facts({ ambition: 'championship' }));
  assert.ok(chance(['offer-upgrade', 'commit']) > chance(['ask', 'commit']));
  assert.ok(chance(['ask', 'commit']) > chance(['offer-pay', 'commit']));
  assert.ok(chance(['ask', 'commit']) > chance(['ask', 'smaller']));
  assert.ok(chance(['ask', 'smaller']) > chance(['ask', 'team-first']));
  assert.ok(chance(['ask', 'team-first']) > chance(['silence', 'silence']));
  assert.ok(story.stayChance('car', ['offer-upgrade', 'commit'], facts({ loyalty: 100, kept: 9 })) <= 92);
  assert.ok(story.stayChance('car', ['silence', 'silence'], facts({ loyalty: 0, broken: 9 })) >= 3);
});

test('kept and broken promises shift the result', () => {
  const chance = extra => story.stayChance('car', ['ask', 'commit'], facts(extra));
  assert.ok(chance({ kept: 1 }) > chance({}));
  assert.ok(chance({ broken: 1 }) < chance({}));
});

test('all four endings can be reached', () => {
  const end = (answers, roll, extra) => story.ending('car', answers, facts(extra), roll);
  assert.equal(end(['ask', 'commit'], 0), 'condition');
  assert.equal(end(['ask', 'smaller'], 0), 'open');
  assert.equal(end(['ask', 'commit'], 99), 'good');
  assert.equal(end(['accept'], 0), 'good');
  assert.equal(end(['ask', 'let-go'], 0), 'good');
  assert.equal(end(['silence', 'silence'], 99), 'angry');
});

test('every text exists in three versions, is filled in and calls him he', () => {
  const letters = [];
  for (const cause of ['car', 'money', 'place', 'promise', 'valued']) {
    letters.push(story.openingLetter(cause, facts({ brokenYear: 2026 })), story.openingLetter(cause, facts({ keptYear: 2026 })));
    for (const first of ['ask', 'offer-upgrade', 'offer-pay', 'offer-number-one', 'silence']) letters.push(story.replyLetter(cause, first, facts()));
    for (const ending of ['open', 'condition', 'good', 'angry']) letters.push(story.endingLetter(cause, ending, facts()));
  }
  for (const letter of letters) for (const part of letter) {
    assert.ok(part.versions.length >= 3 || part.key.startsWith('memory'), part.key);
    for (const text of part.versions) assert.doesNotMatch(`${text.subject ?? ''} ${text.body}`, /undefined|NaN|\$\{|\bthey\b|\btheir\b|\bshe\b/i);
    assert.equal(new Set(part.versions.map(text => text.body)).size, part.versions.length);
  }
});

test('an earlier promise is only mentioned when it happened', () => {
  const text = extra => story.openingLetter('money', facts(extra)).flatMap(part => part.versions.map(item => item.body)).join(' ');
  assert.doesNotMatch(text({}), /20\d\d/);
  assert.match(text({ brokenYear: 2028 }), /2028/);
});

test('silence as the last answer never opens the talks', () => {
  for (const answers of [['ask', 'silence'], ['silence', 'silence']]) assert.ok(['good', 'angry'].includes(story.ending('car', answers, facts({ loyalty: 100, kept: 3 }), 0)));
});

test('the number one driver is not offered number one status', () => {
  for (let roll = 0; roll < 36; roll++) {
    const keys = story.firstOptions('money', facts({ numberOne: true }), roll).map(option => option.key);
    assert.ok(!keys.includes('offer-number-one'));
    assert.equal(new Set(keys).size, 4);
  }
  assert.deepEqual([...story.causes(facts({ numberOne: true, teammateFavoured: true }))], []);
});

test('after the right offer he asks for a promise instead of repeating your offer', () => {
  const key = first => story.replyLetter('money', first, facts())[1].key;
  assert.equal(key('ask'), 'want-pay');
  assert.equal(key('offer-pay'), 'want-promise-pay');
});
