const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const save = loadTs('src/app/domain/save-load.ts');
const pack = loadTs('src/app/domain/race-snapshot-pack.ts');

const LIMIT = 5 * 1024 * 1024;
function limitedStorage(entries = {}, limit = LIMIT) {
  const map = new Map(Object.entries(entries));
  return {
    map,
    getItem: key => map.has(key) ? map.get(key) : null,
    removeItem: key => { map.delete(key); },
    setItem(key, value) {
      const others = [...map].reduce((sum, [k, v]) => sum + (k === key ? 0 : k.length + v.length), 0);
      if (others + key.length + value.length > limit) throw new Error('QuotaExceededError');
      map.set(key, value);
    },
  };
}
const career = (round, size = 0) => JSON.stringify({ careerStarted: true, completedRaces: [], round, pad: 'x'.repeat(size) });
const roundOf = text => JSON.parse(text).round;

function race(laps = 58, cars = 22) {
  const events = [];
  const liveSnapshots = Array.from({ length: laps }, (_, lap) => {
    for (let i = 0; i < 4; i++) events.push(`Driver ${i} attacks Driver ${i + 1} on lap ${lap + 1}, but cannot complete the pass.`);
    return { lap: lap + 1, events: [...events], entries: Array.from({ length: cars }, (_, car) => ({ name: `Driver ${car}`, team: `Team ${car >> 1}`, position: car + 1, gap: car ? `P${car + 1}` : 'LEADER', tyre: 'Hard', tyreAge: lap, status: 'Running', fantasy: car < 2, elapsedSeconds: (lap + 1) * 80.123456789 + car, lapSeconds: car === 5 ? undefined : 80.123456789})) };
  });
  return { round: 5, name: 'Canadian Grand Prix', totalLaps: laps, liveSnapshots };
}

test('a race in progress survives packing unchanged and takes far less room', () => {
  const original = race();
  // A decision rewrites the log of later laps, so a lap is not always the previous one plus extra lines.
  original.liveSnapshots[30].events.splice(3, 1, 'PENALTY: changed afterwards');
  original.liveSnapshots[31].events = [];
  const plain = JSON.stringify(original);
  const packed = JSON.stringify(pack.packRace(original));
  assert.deepEqual(pack.unpackRace(JSON.parse(packed)), JSON.parse(plain));
  assert.ok(packed.length < plain.length / 4, `${packed.length} of ${plain.length}`);
});

test('saves from before packing, and saves without a race, still load', () => {
  const old = JSON.parse(JSON.stringify(race(3)));
  assert.deepEqual(pack.unpackRace(old), old);
  assert.equal(pack.unpackRace(null), null);
  assert.equal(pack.unpackRace(undefined), null);
});

test('buildSavePayload packs the race without touching the one being played', () => {
  const pendingRace = race(3);
  const payload = JSON.parse(save.buildSavePayload({ constructors: [], pendingRace }));
  assert.equal(payload.pendingRace.liveSnapshots.packed, 1);
  assert.ok(Array.isArray(pendingRace.liveSnapshots));
});

test('storage already jammed by three large copies accepts the next save', () => {
  const size = 1_747_000;
  const storage = limitedStorage({ [save.SAVE_PREVIOUS_BACKUP_KEY]: career(3, size - 2000), [save.SAVE_BACKUP_KEY]: career(4, size), [save.SAVE_KEY]: career(5, size) });
  for (const round of [6, 7, 8]) {
    save.writeSave(storage, career(round, 300_000));
    assert.equal(roundOf(storage.getItem(save.SAVE_KEY)), round);
  }
  assert.equal(roundOf(storage.getItem(save.SAVE_BACKUP_KEY)), 7);
  assert.equal(roundOf(storage.getItem(save.SAVE_PREVIOUS_BACKUP_KEY)), 6);
});

test('a career that keeps growing is saved until it fills the storage on its own', () => {
  const storage = limitedStorage();
  for (let round = 1, size = 1_000_000; size < 5_200_000; round++, size += 200_000) {
    save.writeSave(storage, career(round, size));
    assert.equal(roundOf(storage.getItem(save.SAVE_KEY)), round);
  }
  const last = storage.getItem(save.SAVE_KEY);
  assert.throws(() => save.writeSave(storage, career(99, LIMIT)), /full or unavailable/);
  assert.equal(storage.getItem(save.SAVE_KEY), last, 'a failed save keeps the stored career');
});

test('the only valid career is never dropped to make room', () => {
  const backup = career(4, 3_000_000);
  const storage = limitedStorage({ [save.SAVE_KEY]: 'damaged', [save.SAVE_BACKUP_KEY]: backup });
  assert.throws(() => save.writeSave(storage, career(5, 3_000_000)));
  assert.equal(storage.getItem(save.SAVE_BACKUP_KEY), backup);
});

test('importing a career keeps the replaced one as backup, or refuses', () => {
  const full = { [save.SAVE_PREVIOUS_BACKUP_KEY]: career(1, 1_700_000), [save.SAVE_BACKUP_KEY]: career(2, 1_700_000), [save.SAVE_KEY]: career(3, 1_700_000) };
  const storage = limitedStorage(full);
  save.replaceSave(storage, career(50, 2_500_000), 'x');
  assert.equal(roundOf(storage.getItem(save.SAVE_KEY)), 50);
  assert.equal(roundOf(storage.getItem(save.SAVE_BACKUP_KEY)), 3);
  const tooBig = limitedStorage(full);
  assert.throws(() => save.replaceSave(tooBig, career(50, 4_500_000), 'x'));
  assert.equal(roundOf(tooBig.getItem(save.SAVE_KEY)), 3);
});

test('a damaged save is recovered even when there is no room to keep the damaged copy', () => {
  const storage = limitedStorage({ [save.SAVE_KEY]: '{'.repeat(2_400_000), [save.SAVE_BACKUP_KEY]: career(7, 2_000_000) });
  assert.equal(roundOf(save.recoverSave(storage).value), 7);
  assert.equal(roundOf(storage.getItem(save.SAVE_KEY)), 7);
});
