const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = appTemplate();
const ts = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');

test('the staff hire list can be filtered by role and is sorted by rating', () => {
  assert.match(html, /<div class="ui-switch" role="group" aria-label="Filter specialists by role">/);
  assert.match(html, /\*ngFor="let role of staffRoleCards" \[attr\.aria-pressed\]="staffHireRoleFilter === role\.key" \(click\)="staffHireRoleFilter = role\.key">\{\{ role\.title \}\} \{\{ staffOfferCount\(role\.key\) \}\}<\/button>/);
  assert.match(html, /<div class="market-junior" \*ngFor="let candidate of filteredStaffOffers">/);
  assert.match(ts, /offer\.role === this\.staffHireRoleFilter\)\.sort\(\(a, b\) => b\.rating - a\.rating/);
});
