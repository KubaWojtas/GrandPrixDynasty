const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Inbox exposes correspondence search across subject, sender, body and report text', () => {
  assert.match(app, /mailSearchQuery = ''/);
  assert.match(app, /placeholder="Search messages"/);
  assert.match(app, /mail\.sender,mail\.subject,mail\.body,mail\.category,mail\.action\?\.label,mail\.action\?\.result,mail\.reportText/);
});

test('Inbox keeps category filtering and quick filters without a bulky sender selector', () => {
  assert.match(app, /mailCategoryFilter: 'all'\|'race'\|'medical'\|'training'\|'management'/);
  assert.match(app, /Filter inbox by type/);
  assert.doesNotMatch(app, /Filter inbox by sender/);
  assert.match(app, /mailFilter==='unread'/);
  assert.match(app, /!!mail\.action&&!mail\.action\.resolved/);
});

test('Inbox has a clear-filters action and shows filtered result counts', () => {
  assert.match(app, /clearInboxFilters\(\): void/);
  assert.match(app, />Clear filters</);
  assert.match(app, /\*ngIf="inboxFilterSummary" \(click\)="clearInboxFilters\(\)"/);
  assert.match(app, /inboxFilterSummary \? ' · ' \+ inboxFilterSummary : ''/);
  assert.match(app, /Show all messages/);
});

test('Deep links into Inbox reset search filters so target mail remains visible', () => {
  assert.match(app, /openHistoryMail\(mailId:string\):void \{[^}]*clearInboxFilters\(\)/);
  assert.match(app, /openNotification\([^]*?clearInboxFilters\(\)/);
  assert.match(app, /openRaceReportInInbox\(\): void \{[^}]*clearInboxFilters\(\);/);
  assert.doesNotMatch(app, /openRaceReportInInbox\(\): void \{[^}]*this\.mailFilter='race'/);
});

test('Search controls have responsive styling', () => {
  assert.match(css, /Searchable, filterable inbox/);
  assert.match(css, /@media\(max-width:480px\)\{\.inbox-search-row/);
});
