const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');

const { CAR_STORIES, STORY_COSTS } = loadTs('src/app/domain/car-stories.ts');
const engine = loadTs('src/app/domain/storylines.ts');
const facts = { part: 'High-downforce floor', area: 'aerodynamics', otherArea: 'chassis', rival: 'Haas', drivers: ['Max Example', 'Tom Mate'], gain: 1.2, failures: 3, failure: 25, director: 70, holder: 'Max Example', leader: 'Max Example', withPart: { name: 'Max Example', place: 7 }, without: { name: 'Tom Mate', place: 12 } };
const every = [...Array(100).keys()];
const endings = (kind, answers, extra = {}, cause = Object.keys(CAR_STORIES[kind].causes)[0]) => every.map(roll => CAR_STORIES[kind].ending(cause, answers, { ...facts, ...extra }, roll));
const share = (kind, answer, ending, extra) => endings(kind, [answer], extra).filter(item => item === ending).length;

test('there are six car stories, and every ending can happen', () => {
  assert.deepEqual(Object.keys(CAR_STORIES).sort(), ['copycat', 'directions', 'fia', 'flaw', 'new-part', 'shortcut']);
  const races = [{}, { withPart: { name: 'Max Example', place: 12 }, without: { name: 'Tom Mate', place: 7 } }, { withPart: { name: 'Max Example', place: 0 } }, { withPart: null }, { holder: '', withPart: null, without: null }];
  for (const [kind, story] of Object.entries(CAR_STORIES)) {
    const seen = new Set();
    for (const cause of Object.keys(story.causes)) for (const extra of races) {
      const first = story.options(cause, facts), second = story.reply?.(cause, ['investigate'], facts)?.options ?? [];
      for (const { key } of first) if (!story.reply?.(cause, [key], facts)) for (const ending of endings(kind, [key], extra, cause)) seen.add(ending);
      for (const { key } of second) for (const ending of endings(kind, ['investigate', key], extra, cause)) seen.add(ending);
      for (const ending of endings(kind, ['silence'], extra, cause)) seen.add(ending);
    }
    assert.deepEqual([...seen].sort(), Object.keys(story.endings).sort(), kind);
  }
});

test('every car mail has three versions with a subject and no gaps', () => {
  const people = [facts, { ...facts, withPart: { name: 'Max Example', place: 0 }, without: { name: 'Tom Mate', place: 0 } }, { ...facts, withPart: null, without: null, failures: 2 }];
  for (const [kind, story] of Object.entries(CAR_STORIES)) for (const cause of Object.keys(story.causes)) for (const known of people) {
    const letters = [story.opening(cause, known), ...Object.keys(story.endings).map(ending => story.letter(cause, ending, known))];
    const reply = story.reply?.(cause, ['investigate'], known);
    if (reply) letters.push(reply.letter);
    for (const parts of letters) for (const [index, part] of parts.entries()) {
      assert.equal(new Set(part.versions.map(item => item.body)).size, 3, `${kind} ${part.key}`);
      for (const version of part.versions) {
        if (!index) assert.ok(version.subject, `${kind} ${part.key}`);
        assert.doesNotMatch(`${version.subject ?? ''} ${version.body}`, /undefined|NaN|null|\bhe\b|\bshe\b|—/i, `${kind} ${part.key}`);
      }
    }
  }
});

test('an option that costs money says so', () => {
  for (const [kind, story] of Object.entries(CAR_STORIES)) for (const cause of Object.keys(story.causes))
    for (const option of [...story.options(cause, facts), ...(story.reply?.(cause, ['investigate'], facts)?.options ?? [])])
      assert.equal(/€/.test(option.label), option.key in STORY_COSTS, `${kind}: ${option.label}`);
});

test('the choices are real choices', () => {
  assert.ok(share('flaw', 'repair', 'solved') > share('flaw', 'patch', 'solved'));
  assert.equal(share('flaw', 'drive', 'back'), 100);
  assert.ok(endings('flaw', ['investigate', 'repair-known']).filter(item => item === 'solved').length > share('flaw', 'repair', 'solved'));
  assert.ok(share('shortcut', 'skip', 'failed', { failure: 34 }) > share('shortcut', 'skip', 'failed', { failure: 6 }));
  assert.ok(share('shortcut', 'skip', 'fragile') > 0);
  assert.ok(share('copycat', 'protest', 'upheld') > 20 && share('copycat', 'protest', 'upheld') < 70);
  assert.ok(share('fia', 'fight', 'legal') > share('fia', 'explain', 'legal') && share('fia', 'fight', 'removed') > share('fia', 'explain', 'removed'));
  assert.equal(share('fia', 'change', 'changed'), 100);
});

test('a car story may come back for the same person after its rest, a driver story may not', () => {
  const state = { ...engine.emptyStorylines(), past: [{ kind: 'flaw', person: 'A', cause: 'x', year: 2027, answers: [], ending: 'back' }] };
  const wish = { kind: 'flaw', person: 'A', year: 2031 };
  assert.ok(!engine.canStart(state, wish));
  assert.ok(engine.canStart(state, { ...wish, repeats: true }));
  assert.ok(!engine.canStart(state, { ...wish, year: 2030, repeats: true }));
});

test('temporary effects survive saving, and broken ones are dropped', () => {
  const good = { type: 'reliability', amount: -3, untilRace: 12, year: 2027, text: 'a design flaw' };
  const head = { type: 'head-start', amount: 25, untilRace: 12, year: 2027, area: 'aero' };
  const back = engine.restoreStorylines({ ...engine.emptyStorylines(), effects: [good, head, null, { type: 'speed', amount: 9 }, { ...good, amount: 900 }] });
  assert.deepEqual(JSON.parse(JSON.stringify(back.effects)), [good, head]);
  assert.deepEqual(JSON.parse(JSON.stringify(engine.restoreStorylines({}).effects)), []);
});
