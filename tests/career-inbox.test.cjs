const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');
const { readComponentSource } = require('./helpers/component-source.cjs');
const inbox = loadTs('src/app/domain/career-inbox.ts');
const html = fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8');
const source = readComponentSource(path.join(__dirname, '../src/app/app.component.ts'));
const mailFeature = fs.readFileSync(path.join(__dirname, '../src/app/features/career-mail.feature.ts'), 'utf8');

test('messages are filed under meaningful categories instead of a single management bucket', () => {
  assert.equal(inbox.classifyCareerMail('race', 'Race engineering', 'Monaco debrief'), 'race');
  assert.equal(inbox.classifyCareerMail('medical', 'Team doctor', 'Injury update'), 'medical');
  assert.equal(inbox.classifyCareerMail('management', 'Commercial director', 'Sponsor bonus'), 'commercial');
  assert.equal(inbox.classifyCareerMail('management', 'Board of directors', 'Mid-season review'), 'board');
  assert.equal(inbox.classifyCareerMail('training', 'Academy director', 'Youth intake'), 'drivers');
  assert.equal(inbox.classifyCareerMail('management', 'Technical director', 'Upgrade delivered'), 'technical');
  assert.equal(inbox.classifyCareerMail('management', 'Sporting director', 'Staff appraisal'), 'staff');
  assert.equal(inbox.classifyCareerMail('management', 'Paddock intelligence', 'McLaren: development watch'), 'paddock');
  assert.equal(inbox.classifyCareerMail('management', 'Rival team principal', 'Approach', 'rival-driver-approach'), 'drivers');
  assert.equal(inbox.classifyCareerMail('management', 'Commercial director', 'Proposal', 'sponsor-sign'), 'commercial');
});

test('decisions get a deadline two race weekends out, capped at the final round', () => {
  assert.equal(inbox.respondByRound(3, 23), 5);
  assert.equal(inbox.respondByRound(22, 23), 23);
  assert.equal(inbox.decisionExpires('required-briefing'), false);
  assert.equal(inbox.decisionExpires('rival-driver-offer', 'waiting'), false);
  assert.equal(inbox.decisionExpires('driver-demand'), true);
  assert.ok(inbox.ignoredDecisionOutcome('driver-demand').loyalty < 0);
  assert.match(inbox.ignoredDecisionOutcome('scout-driver').text, /lapsed/);
});

test('trimming never drops an open decision and keeps a limited archive per earlier season', () => {
  const mails = [];
  for (let i = 0; i < 200; i++) mails.push({ id: `c${i}`, seasonYear: 2028 });
  mails.push({ id: 'open', seasonYear: 2026, action: { resolved: false } });
  for (let i = 0; i < 100; i++) mails.push({ id: `p${i}`, seasonYear: 2027 });
  for (let i = 0; i < 10; i++) mails.push({ id: `old${i}`, seasonYear: 2020 });
  const kept = inbox.trimCareerMail(mails, 2028);
  assert.equal(kept.filter(m => m.seasonYear === 2028).length, inbox.INBOX_SEASON_LIMIT);
  assert.equal(kept.filter(m => m.seasonYear === 2027).length, inbox.INBOX_ARCHIVE_PER_SEASON);
  assert.ok(kept.some(m => m.id === 'open'));
  assert.equal(kept.filter(m => m.seasonYear === 2020).length, 0);
});

test('race debrief subjects describe your own drivers instead of the winner', () => {
  const subject = inbox.raceDebriefSubject('Abu Dhabi Grand Prix', [{ name: 'Carlos Sainz', position: 7, status: 'Finished' }, { name: 'Alex Albon', position: 13, status: 'DNF' }], 6);
  assert.equal(subject, 'Abu Dhabi Grand Prix: Sainz P7, Albon DNF · +6 pts');
  assert.match(inbox.raceDebriefSubject('Monaco Grand Prix', [], 0), /no pts/);
});

test('mail is dated with the in-game calendar, not the computer clock', () => {
  assert.equal(inbox.careerMailDateLabel('2026-03-08'), '8 Mar 2026');
  assert.match(mailFeature, /careerMailDateLabel\(this\.careerCalendarDateIso\)/);
  assert.doesNotMatch(mailFeature, /dateLabel:new Date\(\)/);
});

test('overdue decisions lapse after each race and at season rollover', () => {
  const finish = fs.readFileSync(path.join(__dirname, '../src/app/features/race-finish.feature.ts'), 'utf8');
  const rollover = fs.readFileSync(path.join(__dirname, '../src/app/features/season-rollover.feature.ts'), 'utf8');
  assert.match(finish, /this\.expireOverdueCareerDecisions\(completed\.round\)/);
  assert.match(rollover, /this\.expireOverdueCareerDecisions\(this\.seasonRaceCount, true\)/);
  assert.match(mailFeature, /action\.expired=true/);
});

test('the inbox pins decisions above updates and shows the deadline and the cost of ignoring it', () => {
  assert.ok(html.indexOf('>Needs your decision<') < html.indexOf('>Updates<'));
  assert.match(html, /careerMailDeadlineLabel\(mail\)/);
  assert.match(html, /If you ignore it: \{\{ ignore \}\}/);
  assert.match(html, /Lapsed, no answer given/);
  assert.match(html, /\[count\]="actionableMailCount"/);
});

test('paddock news is bundled into one digest per race weekend', () => {
  assert.match(mailFeature, /appendToPaddockDigest\(sender,subject,body,round\)/);
  assert.match(html, /let item of \(mail\.digestItems && mail\.digestItems\.length > 1 \? mail\.digestItems : \[\]\)/);
});

test('the inbox has a season archive, a filter notice and a per-mail read toggle', () => {
  assert.match(html, /\[\(ngModel\)\]="mailSeasonFilter"/);
  assert.match(html, /toggleCareerMailRead\(mail\.id\)/);
  assert.match(html, /acknowledgeAllRequiredBriefings\(\)/);
  assert.match(source, /get inboxFilterSummary\(\): string/);
});
