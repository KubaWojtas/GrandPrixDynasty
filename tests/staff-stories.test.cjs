const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');

const { STAFF_STORIES, brokenStaffPromise } = loadTs('src/app/domain/staff-stories.ts');
const engine = loadTs('src/app/domain/storylines.ts');
const facts = {
  name: 'Alex Example', job: 'race engineer', boss: 'Robin Boss', rating: 70, bossRating: 75, other: 'Kim Colleague', otherJob: 'technical director', rival: 'Ferrari', salary: 3_000_000, bonus: 300_000,
  trust: 62, otherTrust: 62, friction: 20, broken: 0, brokenYear: 0, keptYear: 0, assistant: 'Sam Junior', canTrain: true, canTrial: true, canRest: true, promoteCost: 500_000, colleague: '',
};
const every = [...Array(100).keys()];
const paths = (story, cause, f) => {
  const first = [...story.options(cause, f).map(item => item.key), 'silence'];
  return first.flatMap(key => { const reply = story.reply?.(cause, [key], f); return reply ? [...reply.options.map(item => [key, item.key]), [key, 'silence']] : [[key]]; });
};
const share = (kind, answers, ending, extra = {}) => every.filter(roll => STAFF_STORIES[kind].ending(Object.keys(STAFF_STORIES[kind].causes)[0], answers, { ...facts, ...extra }, roll) === ending).length;

test('there are four staff stories, and every ending can happen', () => {
  assert.deepEqual(Object.keys(STAFF_STORIES).sort(), ['staff-burnout', 'staff-clash', 'staff-offer', 'staff-talent']);
  for (const [kind, story] of Object.entries(STAFF_STORIES)) {
    const seen = new Set();
    for (const cause of Object.keys(story.causes)) for (const answers of paths(story, cause, facts)) for (const roll of every) seen.add(story.ending(cause, answers, facts, roll));
    assert.deepEqual([...seen].sort(), Object.keys(story.endings).sort(), kind);
  }
});

test('every staff mail has three versions with a subject, in neutral words', () => {
  const check = (parts, where) => { for (const [index, part] of parts.entries()) {
    assert.equal(new Set(part.versions.map(item => item.body)).size, 3, `${where} ${part.key}`);
    for (const version of part.versions) { if (!index) assert.ok(version.subject, part.key); assert.doesNotMatch(`${version.subject ?? ''} ${version.body}`, /undefined|NaN|null|\b(she|he|her|his|him)\b|—|€0/i, part.key); }
  } };
  for (const [kind, story] of Object.entries(STAFF_STORIES)) for (const cause of Object.keys(story.causes)) for (const extra of [{}, { brokenYear: 2027, broken: 1 }, { keptYear: 2027 }, { colleague: 'Kim Colleague' }, { canTrain: false }, { rating: 60 }]) {
    const f = { ...facts, ...extra };
    check(story.opening(cause, f), kind);
    for (const ending of Object.keys(story.endings)) check(story.letter(cause, ending, f), kind);
    for (const { key } of story.options(cause, f)) { const reply = story.reply?.(cause, [key], f); if (reply) check(reply.letter, kind); }
  }
  check(brokenStaffPromise('training'), 'training'); check(brokenStaffPromise('say'), 'say');
});

test('the choices are real choices', () => {
  assert.ok(share('staff-offer', ['ask', 'refuse'], 'loyal', { trust: 90 }) > share('staff-offer', ['ask', 'refuse'], 'loyal', { trust: 50 }));
  assert.ok(share('staff-offer', ['ask', 'promise-say'], 'promised') > share('staff-offer', ['ask', 'promise-say'], 'promised', { broken: 1 }));
  assert.equal(share('staff-offer', ['silence'], 'leaves'), 100);
  assert.ok(!STAFF_STORIES['staff-offer'].reply('money', ['ask'], facts).options.some(item => item.key.startsWith('promise')), 'money is the only wish');
  assert.ok(share('staff-clash', ['table'], 'peace', { trust: 90, otherTrust: 90 }) > share('staff-clash', ['table'], 'peace', { otherTrust: 20 }));
  assert.ok(share('staff-talent', ['silence'], 'gone') > share('staff-talent', ['patience'], 'gone'));
  assert.equal(share('staff-talent', ['trial', 'silence'], 'back'), 100);
  assert.ok(share('staff-burnout', ['go-on'], 'collapse') > 40 && share('staff-burnout', ['go-on'], 'collapse') < 90);
  const keys = (kind, extra) => STAFF_STORIES[kind].options(Object.keys(STAFF_STORIES[kind].causes)[0], { ...facts, ...extra }).map(item => item.key);
  assert.ok(!keys('staff-talent', { canTrial: false }).includes('trial')); assert.ok(!keys('staff-talent', { canTrain: false }).includes('training')); assert.ok(!keys('staff-burnout', { canRest: false }).includes('rest'));
});

test('stand-ins, ratings and staff promises survive saving', () => {
  const effects = [{ type: 'stand-in', amount: 0, untilRace: 9, year: 2027, area: 'raceEngineer', text: 'a trial', person: 'p1' }, { type: 'staff-rating', amount: -6, untilRace: 30, year: 2027, area: 'raceEngineer', text: 'worn out', person: 's1' }];
  const promises = ['training', 'say'].map(type => ({ person: 'Alex Example', type, text: 'x', year: 2027, dueRace: 9, amount: 0, status: 'open' }));
  const back = JSON.parse(JSON.stringify(engine.restoreStorylines({ ...engine.emptyStorylines(), effects, promises })));
  assert.deepEqual(back.effects, effects); assert.deepEqual(back.promises, promises);
});
