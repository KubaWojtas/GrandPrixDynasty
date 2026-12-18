const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Career HQ uses a fixed compact dashboard rather than a separate focus toggle', () => {
  assert.match(app, /careerFocusMode = true/);
  assert.doesNotMatch(app, /career-focus-toolbar|career-focus-hint/);
  assert.doesNotMatch(app, /careerFocusMode = !careerFocusMode/);
});

test('Focus mode is scoped to the Career HQ overview and preserves the primary briefing surfaces', () => {
  assert.match(app, /\[class\.career-focus-mode\]="careerFocusMode && activeTab === 'career' && careerHqTab === 'overview'"/);
  assert.match(css, /\.main\.career-focus-mode \.team-principal-briefings/);
  assert.match(css, /\.main\.career-focus-mode \.board-contract-panel/);
  assert.match(css, /\.main\.career-focus-mode \.rival-intelligence-panel/);
  assert.match(css, /\.main\.career-focus-mode \.manager-employer-panel/);
});

test('Focus control includes responsive and reduced-motion styling', () => {
  assert.match(css, /@media\(max-width:720px\)\{\.career-focus-control/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
});
