const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = appTemplate();
const css = fs.readFileSync('src/styles.css', 'utf8');
const feature = fs.readFileSync('src/app/features/sponsors-page.feature.ts', 'utf8');
const component = require('./helpers/component-source.cjs').readComponentSource('src/app/app.component.ts');

function section(name) {
  const dock = css.indexOf('\n/* Dock: readable labels');
  const start = css.lastIndexOf(`/* ${name} */`, dock);
  assert.ok(start > 0, `${name} styles exist`);
  const next = css.indexOf('\n/* ', start + 4);
  return css.slice(start, next > 0 && next < dock ? next : dock);
}

test('the money tabs use calm cards with plain amounts', () => {
  for (const tab of ['finances', 'cashFlow', 'commitments', 'transactions']) {
    assert.match(html, new RegExp(`<section class="money hq-finance-panel[^"]*" \\[hidden\\]="careerHqTab !== '${tab}'"`));
  }
  assert.doesNotMatch(html, /class="panel hq-finance-panel/);
  assert.match(html, /<h2>Your money<\/h2>/);
  assert.match(html, /<h2>The next race<\/h2>/);
  assert.match(html, /shortMoney\(careerBudget\)/);
  assert.doesNotMatch(html, /RESERVE HEALTHY|OUTLOOK DEFICIT|CASH PRESSURE/);
});

test('sponsors split into partners, offers and fans & brand with every action kept', () => {
  assert.match(component, /sponsorTab: SponsorTab = 'partners'/);
  assert.match(component, /SponsorsPageFeature,\n  SeasonPageFeature,\n  YourJobFeature,\n  DriverProfileFeature,\n  StaffProfileFeature,\n  TeamProfileFeature,\n  DriverRelationshipsFeature,\n\]\);/);
  for (const tab of ['partners', 'offers', 'business']) assert.match(html, new RegExp(`\\*ngIf="sponsorTab === '${tab}'"`));
  for (const call of ['signSponsor(offer)', 'negotiateSponsor(offer)', "resolveSponsorRenewal(deal, 'walk-away')", "attachSponsorClause(deal,'top5')", 'reviewSponsorPerformance(deal)', "deliverSponsorActivation(deal,'appearance')", "planSponsorActivation(deal,'hospitality')", 'delegateSponsorActivation(plan)', 'trainSponsorCommercialStaff()', 'negotiateSponsorExclusivity(deal)', 'removeSponsorExclusivity(deal)', 'endConflictingSponsor(deal, conflict)', "runCommercialAction('bids')", "runSponsorBrandAction('response')", "runSponsorMarketAction('exclusive')", 'generateRivalSponsorApproaches()', "respondToRivalSponsor(approach,'release')"]) {
    assert.ok(html.includes(call), call);
  }
});

test('rival approaches come first as a decision', () => {
  assert.match(html, /class="ui-card staff-decisions" \*ngIf="activeRivalSponsorApproaches\.length"[^>]*><div class="ui-head"><h2>Rivals want your sponsors<\/h2>/);
});

test('sponsor buttons speak plainly', () => {
  assert.match(feature, /return 'Negotiate first'/);
  assert.match(feature, /return 'Not enough money'/);
  const start = html.indexOf('class="money sponsors hq-sponsorship-panel"');
  const money = html.slice(start, html.indexOf('class="car-page career-management-panel"', start));
  assert.ok(start > 0 && money.length > 1000);
  assert.doesNotMatch(money, /INSUFFICIENT FUNDS|DISCUSS & NEGOTIATE|PARTNER SLOTS FULL|[A-Z]{5,} [A-Z]{4,}/);
});

test('finance and sponsor text is readable on phones', () => {
  for (const name of ['Finances', 'Sponsors']) {
    const part = section(name);
    for (const m of part.matchAll(/font:[^;}]*?(?<!\d)(\d+)px/g)) assert.ok(Number(m[1]) >= 13, `${name}: ${m[0]}`);
    assert.match(part, /@media\(max-width:760px\)/);
  }
  assert.match(section('Finances'), /\.money\[hidden\]\{display:none\}/);
});
