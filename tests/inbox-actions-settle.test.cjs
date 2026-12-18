const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const mail = fs.readFileSync('src/app/features/career-mail.feature.ts', 'utf8');
const persistence = fs.readFileSync('src/app/features/persistence.feature.ts', 'utf8');
const sweep = mail.slice(mail.indexOf('settleCareerMailActions(this'), mail.indexOf('executeCareerMailAction(this'));

test('inbox decisions settled elsewhere lose their button on the next save', () => {
  assert.match(persistence, /this\.resolveOverdueSponsorActivations\(\); this\.settleCareerMailActions\(\);/);
  for (const kind of ['sponsor-sign', 'sponsor-renewal', 'driver-contract-counteroffer', 'scout-driver', 'academy-recruit']) assert.ok(sweep.includes(`action.kind === '${kind}'`), kind);
  assert.match(sweep, /action\.resolved = true; action\.result = result;/);
});

test('a decision whose talks are open shows what the next click does', () => {
  assert.match(mail, /action\.label='Sign the revised offer';/);
  assert.match(mail, /action\.label='Continue contract talks';/);
  assert.match(mail, /action\.label='Continue renewal talks';/);
});
