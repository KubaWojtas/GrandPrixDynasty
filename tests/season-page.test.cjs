const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = appTemplate();
const css = fs.readFileSync('src/styles.css', 'utf8');
const component = require('./helpers/component-source.cjs').readComponentSource('src/app/app.component.ts');
const feature = fs.readFileSync('src/app/features/season-page.feature.ts', 'utf8');

function section(name) {
  const dock = css.indexOf('\n/* Dock: readable labels');
  const start = css.lastIndexOf(`/* ${name} */`, dock);
  assert.ok(start > 0, `${name} styles exist`);
  const next = css.indexOf('\n/* ', start + 4);
  return css.slice(start, next > 0 && next < dock ? next : dock);
}

test('every Season tab is built from calm cards', () => {
  for (const label of ['Calendar', 'Standings', 'Statistics', 'Career history', 'Regulations', 'Board and your job']) {
    assert.match(html, new RegExp(`<section class="season [^"]*"[^>]*aria-label="${label}"`), label);
  }
  for (const old of ['SEASON CALENDAR', 'PERFORMANCE INTELLIGENCE', 'HALL OF FAME ·', 'BOARDROOM ·', 'FIA · TECHNICAL WORKING GROUP']) assert.ok(!html.includes(old), old);
});

test('standings use one readable table style and mark your rows', () => {
  assert.match(html, /<table class="ui-table">/);
  assert.match(html, /\[class\.you\]="row\.fantasy"/);
  assert.match(section('Season'), /\.ui-table tr\.you td/);
});

test('career history splits into reputation, story and records', () => {
  assert.match(component, /historyTab: HistoryTab = 'reputation'/);
  for (const tab of ['reputation', 'story', 'records']) assert.match(html, new RegExp(`\\*ngIf="historyTab === '${tab}'"`));
});

test('board decisions come first and every board action is kept', () => {
  const board = html.slice(html.indexOf('class="season board-page"'));
  assert.ok(board.indexOf('aria-label="Decisions"') < board.indexOf('aria-label="The board"'));
  for (const call of ["resolveBoardGovernance('request-review')", "resolveInvestorOffer('accept')", 'holdInvestorBriefing()', "setInvestorMandate('rebuild')", 'negotiateManagerContract()', 'submitManagerJobCounteroffer()', 'waitForManagerJobOffers()', "setCareerRebuildPhilosophy('performance')"]) assert.ok(board.includes(call), call);
});

test('season labels are plain words', () => {
  assert.match(feature, /return 'Not enough money'/);
  assert.match(feature, /return 'first look'/);
  assert.doesNotMatch(html, /COMMIT TO PROGRAMME|NO ADAPTATION NEEDED|ACTIVE THIS SEASON/);
});

test('season text is readable on phones', () => {
  const part = section('Season');
  for (const m of part.matchAll(/font:[^;}]*?(?<!\d)(\d+)px/g)) assert.ok(Number(m[1]) >= 13, m[0]);
  assert.match(part, /\.season\[hidden\]\{display:none\}/);
  assert.match(part, /@media\(max-width:760px\)/);
});
