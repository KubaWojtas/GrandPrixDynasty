const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadTs } = require('./helpers/load-ts.cjs');
const { appTemplate } = require('./helpers/app-template.cjs');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');
const inbox = loadTs('src/app/domain/career-inbox.ts');

test('paddock stories are news; own business and decisions are not', () => {
  const news = (sender, category = 'paddock', action) => inbox.isNewsMail({ sender, category, action });
  for (const sender of ['Paddock digest', 'Paddock intelligence', 'Paddock desk', 'Paddock historian', 'Rival scouting network', 'Haas team principal']) assert.equal(news(sender), true, sender);
  assert.equal(news('The Paddock Insider', 'drivers'), true);
  for (const sender of ['Paddock press office', 'Press office', 'Paddock office', 'Paddock contacts']) assert.equal(news(sender), false, sender);
  assert.equal(news('Team principal office', 'board'), false);
  assert.equal(news('Paddock intelligence', 'paddock', { kind: 'rival-review' }), false);
});

test('news is on its own page and never counts as unread mail', () => {
  const game = newCareer('Williams', 11);
  const unread = game.unreadMailCount;
  game.addCareerMail('management', 'Paddock intelligence', 'Test story', 'Body');
  assert.equal(game.unreadMailCount, unread);
  assert.ok(!game.filteredCareerMail.some(mail => mail.subject === 'Test story'));
  assert.equal(game.paddockNews().filter(item => item.title === 'Test story').length, 1);
  assert.equal(game.hasFreshNews, true);
  game.openNews();
  assert.equal(game.inboxView, 'news');
  assert.equal(game.hasFreshNews, false);
  game.clearInboxFilters();
  assert.equal(game.inboxView, 'inbox');
});

test('press office mail about the own team stays in the inbox', () => {
  const game = newCareer('Williams', 11);
  game.addCareerMail('management', 'Paddock press office', 'Talks leak', 'Body');
  assert.ok(game.filteredCareerMail.some(mail => mail.subject === 'Talks leak'));
  assert.ok(!game.paddockNews().some(item => item.title === 'Talks leak'));
});

test('an old digest shows its stories as news', () => {
  const game = newCareer('Williams', 11);
  game.careerMail.unshift({ id: 'old', seasonYear: game.seasonYear, round: 1, dateLabel: '8 Mar 2026', category: 'paddock', sender: 'Paddock digest', subject: 'Paddock digest · 2 updates', body: '', read: false, digestItems: [{ sender: 'A', subject: 'One', body: 'x' }, { sender: 'B', subject: 'Two', body: 'y' }] });
  const items = game.paddockNews();
  assert.ok(items.some(item => item.title === 'One' && item.source === 'A' && item.dateIso === '2026-03-08'));
  assert.ok(items.some(item => item.title === 'Two'));
});

test('news joins mail and the weekly calendar stories, newest first and without repeats', () => {
  const game = newCareer('Williams', 11);
  game.careerMail = []; game.careerCalendarNews = [];
  const mail = (id, dateLabel, subject) => ({ id, seasonYear: 2026, round: 1, dateLabel, category: 'paddock', sender: 'Paddock desk', subject, body: '', read: false });
  game.careerMail = [mail('a', 'Round 3', 'No date'), mail('b', '8 Mar 2026', 'Same')];
  const story = (date, title, kind) => ({ date, title, detail: 'd', kind });
  game.careerCalendarNews = [story('2026-03-10', 'Market story', 'market'), story('2026-03-08', 'Same', 'news'), story('2026-03-09', 'Paddock briefing', 'news'), story('2026-03-09', 'Factory work', 'development'), story('2026-03-09', 'Own event', 'event')];
  assert.deepEqual(game.paddockNews().map(item => item.title), ['Market story', 'Same', 'No date']);
});

test('news you have seen stays seen after a reload', () => {
  const game = newCareer('Williams', 11);
  game.addCareerMail('management', 'Paddock desk', 'Seen story', 'Body');
  game.openNews();
  saveForReal(game);
  assert.equal(reopen(game).hasFreshNews, false);
});

test('the inbox page has an Inbox and a News view, with a dot and no number on News', () => {
  const html = appTemplate();
  assert.match(html, /\[attr\.aria-selected\]="inboxView === 'inbox'"/);
  assert.match(html, /\(click\)="openNews\(\)">News <i class="news-dot" \*ngIf="hasFreshNews"[^>]*aria-label="New stories"/);
  assert.match(html, /No paddock news yet\. Stories arrive as the season goes on\./);
});

test('news about the own organisation is not paddock news', () => {
  const game = newCareer('Williams', 11);
  game.teamOrganisationRating = 99;
  game.resizeOrganisationForNewSeason();
  assert.match(game.careerCalendarNews[0].title, /^The organisation/);
  assert.ok(!game.paddockNews().some(item => /^The organisation/.test(item.title)));
});

test('a rival driver who retires is news; your own driver who retires is mail', () => {
  const game = newCareer('Williams', 11);
  const own = game.fantasyDriverAssets[0].displayName || game.fantasyDriverAssets[0].name;
  const rival = game.careerDriverMarket.find(driver => driver.currentTeam === 'Ferrari').name;
  // The luck of a career-ending injury, for these two only.
  const hash = game.hash.bind(game);
  game.hash = text => text.endsWith('|career-ending-injury') ? ([own, rival].some(name => text.includes(`|${name}|`)) ? 0 : 99999) : hash(text);
  game.processDriverCareerYear();
  const subjects = game.inboxMail.map(mail => mail.subject), stories = game.paddockNews().map(item => item.title);
  assert.ok(subjects.includes(`${own} announces retirement`));
  assert.ok(!subjects.includes(`${rival} announces retirement`));
  assert.ok(stories.includes(`${rival} announces retirement`));
});

test('the inbox never gets wider than a phone screen', () => {
  const css = fs.readFileSync('src/styles.css', 'utf8');
  assert.match(css, /\n\.inbox\{display:grid;grid-template-columns:minmax\(0,1fr\);gap:16px\}/);
});
