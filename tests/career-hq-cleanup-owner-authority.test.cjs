const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Career HQ focus view hides secondary briefings, board detail and rival dossier by default', () => {
  assert.match(html, /career-focus-mode/);
  assert.doesNotMatch(html, /career-focus-toolbar|career-focus-hint/);
  assert.match(css, /career-focus-mode \.team-principal-briefings/);
  assert.match(css, /career-focus-mode \.board-contract-panel\{display:none!important\}/);
  assert.match(css, /career-focus-mode \.rival-intelligence-panel/);
});

test('Team sale controls are not exposed to the team principal', () => {
  assert.match(html, /<h3 class="drivers-sub">Could the team be sold\?<\/h3>/);
  assert.match(html, /Only the owner decides on a sale/);
  assert.doesNotMatch(html, /EXPLORE TEAM SALE|ACCEPT SALE|REJECT OFFER/);
  assert.match(html, /The owner is looking at an offer from/);
});
