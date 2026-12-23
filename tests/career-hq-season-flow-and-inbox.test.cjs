const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const html = appTemplate();
const css = fs.readFileSync('src/styles.css', 'utf8');

test('season rollover is initiated from Career HQ, not the race weekend', () => {
  assert.match(html, /home-season-end" \*ngIf="activeTab === 'career' && seasonComplete"/);
  assert.match(html, /season-awards-btn/);
  assert.equal(html.match(/openSeasonAwardsBeforeRollover\(\)/g).length, 1, 'one season-awards button');
  assert.match(html, /careerDismissed \? continueSeasonFromCareerHq\(\) : openSeasonAwardsBeforeRollover\(\)/);
  assert.match(ts, /continueSeasonFromCareerHq\(\): void/);
  assert.doesNotMatch(html, /season-complete-card/);
});

test('normal race finish opens the podium over the Inbox, where the debrief is delivered', () => {
  const finish = ts.match(/finishRace\(\): void \{([\s\S]*?)\n  \}/);
  assert.ok(finish);
  assert.match(finish[1], /this\.showRaceSummary = true/);
  assert.match(finish[1], /this\.activeTab = 'inbox'/);
  assert.doesNotMatch(finish[1], /this\.mailFilter = 'race'/, 'the inbox opens unfiltered so open decisions stay visible');
  assert.match(finish[1], /expandedCareerMailId = report\.id/);
});

test('full-season simulation also finishes in the Inbox with the latest race report selected', () => {
  const sim = ts.match(/simulateFullSeason\(\): void \{([\s\S]*?)\n  \}/);
  assert.ok(sim);
  assert.match(sim[1], /this\.showRaceSummary = false/, 'simulated races skip the podium');
  assert.match(sim[1], /this\.activeTab = 'inbox'/);
  assert.doesNotMatch(sim[1], /this\.mailFilter = 'race'/, 'the inbox opens unfiltered so open decisions stay visible');
  assert.match(sim[1], /latestReport/);
  assert.match(sim[1], /this\.showSeasonSummary = false/);
});

test('legacy saves cannot reopen the blocking race or season summary overlays', () => {
  assert.match(ts, /this\.showSeasonSummary = false; this\.showRaceSummary = false;/);
});

test('Inbox is compact and readable on desktop and mobile', () => {
  assert.match(html, /<h2 class="inbox-group">Needs your decision<\/h2>/);
  assert.match(css, /\.inbox-split\{display:grid;grid-template-columns:minmax\(0,2fr\) minmax\(0,3fr\)/);
  assert.match(css, /@media\(max-width:760px\)\{\.inbox\{gap:12px\}\.inbox-split\{grid-template-columns:1fr/);
});
