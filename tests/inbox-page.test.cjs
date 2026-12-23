const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = appTemplate();
const css = fs.readFileSync('src/styles.css', 'utf8');
const start = html.indexOf('<section class="inbox inbox-hero"');
const inbox = html.slice(start, html.indexOf('</ng-container>\n', html.indexOf('#inboxNoMessages><section', start)));

test('the inbox is a list and a reading pane in calm cards', () => {
  assert.ok(start > 0);
  assert.match(inbox, /class="ui-card inbox-list"/);
  assert.match(inbox, /class="ui-card inbox-mail"/);
  assert.doesNotMatch(inbox, /class="panel|TEAM COMMUNICATIONS|ACKNOWLEDGE &amp; FILE/);
});

test('every mail decision is still reachable', () => {
  for (const call of ['acknowledgeAllRequiredBriefings()', 'acknowledgeRequiredBriefing(mail.id)', "respondToRivalDriverApproach(mail.id,false)", 'respondPubliclyToRivalApproach(mail.id)', "resolveRivalDriverOffer(mail.id,'counter')", 'waitForTransferRace(mail.id)', "resolveRivalTransferDriverTerms(mail.id,'walk')", 'counterRivalTransferDriverTerms(mail.id)', "respondToDriverMedia(mail.id,'criticise')", "resolveDriverDiscipline(mail.id,'drop')", "respondToAgentMedia(mail.id,'deny')", "respondToDriverDemand(mail.id,'defer')", "resolveDriverReleaseRequest(mail.id,'retain')", "resolveStarRetentionChoice(mail.id,'car')", 'executeCareerMailAction(mail.id)', "applyCareerDebriefChoice(reportRace,'reliability')", 'toggleCareerMailRead(mail.id)', 'markInboxRead()', 'clearInboxFilters()']) {
    assert.ok(inbox.includes(call), call);
  }
});

test('on phones the open message comes before the list', () => {
  const dock = css.indexOf('\n/* Dock: readable labels');
  const part = css.slice(css.lastIndexOf('/* Inbox */', dock), dock);
  assert.match(part, /\.inbox-read\{position:static;order:-1\}/);
  for (const m of part.matchAll(/font:[^;}]*?(?<!\d)(\d+)px/g)) assert.ok(Number(m[1]) >= 13, m[0]);
});
