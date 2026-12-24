const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');

const { OWNER_STORIES, agreementLetter } = loadTs('src/app/domain/owner-stories.ts');
const engine = loadTs('src/app/domain/storylines.ts');
const facts = { position: 7, target: 6, easyTarget: 7, amount: 4_000_000, easyAmount: 2_400_000, softens: true, confidence: 60, onCourse: true, years: 5, buyer: 'Northstar Racing Partners', driver: 'Max Example', seatDriver: 'Tom Mate', building: 'wind tunnel', canSave: true, payable: 3_000_000 };
const every = [...Array(100).keys()];
const paths = (story, cause, f) => {
  const first = [...story.options(cause, f).map(item => item.key), 'silence'];
  return first.flatMap(key => { const reply = story.reply?.(cause, [key], f); return reply ? [...reply.options.map(item => [key, item.key]), [key, 'silence']] : [[key]]; });
};
const share = (kind, answers, ending, extra = {}) => every.filter(roll => OWNER_STORIES[kind].ending(Object.keys(OWNER_STORIES[kind].causes)[0], answers, { ...facts, ...extra }, roll) === ending).length;

test('there are five owner stories, and every ending can happen', () => {
  assert.deepEqual(Object.keys(OWNER_STORIES).sort(), ['owner-cut', 'owner-driver', 'owner-money', 'owner-plan', 'owner-sale']);
  for (const [kind, story] of Object.entries(OWNER_STORIES)) {
    const seen = new Set();
    for (const cause of Object.keys(story.causes)) for (const f of [facts, { ...facts, softens: false }, { ...facts, payable: 0 }]) for (const answers of paths(story, cause, f)) for (const roll of every) seen.add(story.ending(cause, answers, f, roll));
    assert.deepEqual([...seen].sort(), Object.keys(story.endings).sort(), kind);
  }
});

test('every owner mail has three versions with a subject and no gaps', () => {
  const check = (parts, where) => { for (const [index, part] of parts.entries()) {
    assert.equal(new Set(part.versions.map(item => item.body)).size, 3, `${where} ${part.key}`);
    for (const version of part.versions) { if (!index) assert.ok(version.subject, part.key); assert.doesNotMatch(`${version.subject ?? ''} ${version.body}`, /undefined|NaN|null|\bshe\b|—|€0/i, part.key); }
  } };
  for (const [kind, story] of Object.entries(OWNER_STORIES)) for (const cause of Object.keys(story.causes)) for (const softens of [true, false]) {
    const f = { ...facts, softens };
    check(story.opening(cause, f), kind);
    for (const ending of Object.keys(story.endings)) check(story.letter(cause, ending, f), kind);
    for (const { key } of story.options(cause, f)) { const reply = story.reply?.(cause, [key], f); if (reply) check(reply.letter, kind); }
  }
  const agreed = { type: 'target', year: 2027, untilYear: 2029, position: 6, amount: 4_000_000, met: 1, person: 'Max Example' };
  for (const outcome of ['target-kept', 'target-broken', 'plan-status', 'plan-kept', 'plan-broken', 'wish-kept', 'wish-broken', 'wish-gone', 'wish-tried', 'new-owner']) check(agreementLetter(outcome, agreed, { position: 6, paid: 2_000_000, left: 2 }), outcome);
});

test('the choices are real choices', () => {
  assert.match(OWNER_STORIES['owner-cut'].letter('results', 'cut', facts)[0].versions[0].body, /€3\.0m/);
  for (const version of OWNER_STORIES['owner-money'].opening('short', { ...facts, target: 1 })[0].versions) assert.doesNotMatch(version.body, /P1 or (better|higher)/);
  for (const version of agreementLetter('plan-status', { type: 'plan', year: 2027, untilYear: 2029, position: 3, amount: 0, met: 0, person: '' }, { position: 6, paid: 0, left: 2 })[0].versions) assert.doesNotMatch(version.body, /is 2 seasons/);
  assert.ok(share('owner-sale', ['stay'], 'stays', { confidence: 90 }) > share('owner-sale', ['stay'], 'stays', { confidence: 40 }));
  assert.ok(share('owner-sale', ['help'], 'offer') > share('owner-sale', ['out'], 'offer'));
  assert.ok(share('owner-driver', ['explain'], 'convinced') > share('owner-driver', ['explain'], 'convinced', { onCourse: false }));
  assert.ok(share('owner-cut', ['fight'], 'off') > 0 && share('owner-cut', ['fight'], 'off') < 80);
  assert.equal(share('owner-cut', ['silence'], 'cut'), 100);
  assert.equal(share('owner-money', ['silence'], 'declined'), 100);
  assert.ok(!OWNER_STORIES['owner-cut'].options('results', { ...facts, canSave: false }).some(item => item.key === 'save'));
  assert.ok(!OWNER_STORIES['owner-plan'].options('title', { ...facts, building: '' }).some(item => item.key === 'building'));
});

test('agreements survive saving, and broken ones are dropped', () => {
  const good = { type: 'plan', year: 2027, untilYear: 2029, position: 3, amount: 0, met: 1, person: '' }, limit = { type: 'car-limit', amount: 4, untilRace: 20, year: 2027 };
  const back = engine.restoreStorylines({ ...engine.emptyStorylines(), effects: [limit], agreements: [good, null, { ...good, type: 'gift' }, { ...good, untilYear: 'x' }] });
  assert.deepEqual(JSON.parse(JSON.stringify(back.agreements)), [good]);
  assert.deepEqual(JSON.parse(JSON.stringify(back.effects)), [limit]);
  assert.deepEqual(JSON.parse(JSON.stringify(engine.restoreStorylines({ running: [] }).agreements)), []);
});
