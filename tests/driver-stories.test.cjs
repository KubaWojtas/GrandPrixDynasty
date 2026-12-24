const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');

const { DRIVER_STORIES } = loadTs('src/app/domain/driver-stories.ts');
const person = { name: 'Max Example', team: 'Williams', teammate: 'Tom Mate', personality: 'The Perfectionist', matePersonality: 'The Perfectionist', loyalty: 50, morale: 50, motivation: 50, ambition: 'stability', keptYear: 0, brokenYear: 0, kept: 0, broken: 0, age: 37, lead: 30, wins: 6, duels: 8, lastYear: 2028 };
const every = [...Array(100).keys()];
const endings = (kind, answers, extra = {}, cause = Object.keys(DRIVER_STORIES[kind].causes)[0]) => new Set(every.map(roll => DRIVER_STORIES[kind].ending(cause, answers, { ...person, ...extra }, roll)));
const share = (kind, answer, ending, extra = {}) => every.filter(roll => DRIVER_STORIES[kind].ending(Object.keys(DRIVER_STORIES[kind].causes)[0], [answer], { ...person, ...extra }, roll) === ending).length;

test('there are six driver stories, each with two to four endings', () => {
  assert.deepEqual(Object.keys(DRIVER_STORIES).sort(), ['car-say', 'comeback', 'confidence', 'fallout', 'number-one', 'veteran']);
  for (const [kind, story] of Object.entries(DRIVER_STORIES)) {
    const seen = new Set();
    for (const cause of Object.keys(story.causes)) for (const option of story.options(cause, person)) for (const ending of endings(kind, [option.key], {}, cause)) seen.add(ending);
    for (const ending of Object.keys(story.endings)) assert.ok(seen.has(ending), `${kind} can end as ${ending}`);
    assert.equal(seen.size, Object.keys(story.endings).length, kind);
    assert.ok(seen.size >= 2 && seen.size <= 4, kind);
    for (const ending of endings(kind, ['silence'])) assert.ok(ending in story.endings, `${kind} after silence`);
  }
});

test('every mail has three versions with a subject and no gaps in the text', () => {
  const people = [person, { ...person, lead: 0 }, { ...person, keptYear: 2027, kept: 1 }, { ...person, brokenYear: 2027, broken: 1 }];
  for (const [kind, story] of Object.entries(DRIVER_STORIES)) for (const cause of Object.keys(story.causes)) for (const facts of people) {
    const letters = [story.opening(cause, facts), ...Object.keys(story.endings).map(ending => story.letter(cause, ending, facts))];
    if (story.reply) letters.push(story.reply(cause, ['ask'], facts).letter);
    for (const parts of letters) for (const [index, part] of parts.entries()) {
      assert.equal(part.versions.length, 3, `${kind} ${part.key}`);
      assert.equal(new Set(part.versions.map(item => item.body)).size, 3, `${kind} ${part.key}`);
      for (const version of part.versions) {
        if (!index) assert.ok(version.subject, `${kind} ${part.key}`);
        assert.doesNotMatch(`${version.subject ?? ''} ${version.body}`, /undefined|NaN|null|\bshe\b|—/, `${kind} ${part.key}`);
      }
    }
  }
});

test('no single answer is best for every driver who lost his confidence', () => {
  const best = personality => ['time', 'calm', 'push', 'simulator'].sort((a, b) => share('confidence', b, 'back', { personality }) - share('confidence', a, 'back', { personality }))[0];
  assert.ok(new Set(['The Hothead', 'The Team Player', 'The Perfectionist', 'The Veteran'].map(best)).size >= 3);
  assert.ok(share('confidence', 'calm', 'worse', { personality: 'The Hothead' }) > share('confidence', 'calm', 'worse', { personality: 'The Team Player' }));
});

test('trust and character count in the other stories', () => {
  assert.ok(share('number-one', 'equal', 'accepts', { loyalty: 80 }) > share('number-one', 'equal', 'accepts', { loyalty: 30 }));
  assert.ok(share('number-one', 'equal', 'accepts') > share('number-one', 'no', 'accepts'));
  assert.ok(share('fallout', 'together', 'peace', { personality: 'The Team Player' }) > share('fallout', 'together', 'peace', { personality: 'The Hothead' }));
  assert.ok(share('veteran', 'stay', 'stays', { motivation: 80 }) > share('veteran', 'stay', 'stays', { motivation: 20 }));
  assert.ok(share('veteran', 'lighter', 'stays', { ambition: 'life-outside-racing' }) > share('veteran', 'lighter', 'stays', { ambition: 'championship' }));
  assert.deepEqual([...endings('number-one', ['now'])], ['status']);
  assert.deepEqual([...endings('number-one', ['promise'])], ['promise']);
  assert.deepEqual([...endings('car-say', ['promise'])], ['promise']);
  assert.ok(!endings('veteran', ['decide']).has('later'), 'he decides now');
});

test('a former driver answers your question first, and waiting is a risk', () => {
  const { reply, options } = DRIVER_STORIES.comeback;
  assert.ok(options('seat', person).some(option => option.key === 'ask'));
  assert.deepEqual([...reply('seat', ['ask'], person).options].map(option => option.key), ['invite', 'wait', 'decline']);
  assert.equal(reply('seat', ['invite'], person), null);
  assert.equal(reply('seat', ['ask', 'silence'], person), null);
  assert.deepEqual([...endings('comeback', ['ask', 'invite'])], ['open']);
  assert.deepEqual([...endings('comeback', ['wait'])].sort(), ['elsewhere', 'open']);
  assert.deepEqual([...endings('comeback', ['decline'])], ['understands']);
});

test('simulator work is only offered when the team can pay for it', () => {
  const keys = extra => DRIVER_STORIES.confidence.options('crash', { ...person, ...extra }).map(option => option.key);
  assert.ok(keys({ budget: 5_000_000 }).includes('simulator'));
  assert.ok(!keys({ budget: 100_000 }).includes('simulator'));
});

test('silence or a rebuff never leads to a mail that thanks you', () => {
  const good = { confidence: 'back', fallout: 'peace', veteran: 'stays', 'car-say': 'heard', 'number-one': 'accepts', comeback: 'open' };
  for (const [kind, ending] of Object.entries(good)) assert.ok(!endings(kind, ['silence'], { loyalty: 100, motivation: 100 }).has(ending), kind);
  assert.ok(!endings('car-say', ['drive'], { loyalty: 100 }).has('heard'));
});
