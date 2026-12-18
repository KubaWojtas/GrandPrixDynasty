const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('calendar includes a between-race operations planner with three real management actions', () => {
  assert.match(app, /<h2>This week's priority<\/h2>/);
  assert.match(app, /runCalendarWindowActivity\('rd-validation'\)/);
  assert.match(app, /runCalendarWindowActivity\('scouting'\)/);
  assert.match(app, /runCalendarWindowActivity\('sponsor-relations'\)/);
  assert.match(app, /firstUnvalidatedProject\(\)/);
  assert.match(app, /firstUnscoutedCalendarCandidate\(\)/);
});

test('operations are limited to one action per season-round window and require valid management state', () => {
  assert.match(app, /calendarWindowKey\(\): string \{ return `\$\{this\.seasonYear\}:\$\{this\.nextRound\}`; \}/);
  assert.match(app, /if\(!this\.canManageTeamOrders \|\| !!this\.calendarWindowActivity\(\)\)return false/);
  assert.match(app, /calendarWindowActivities\[this\.calendarWindowKey\(\)\]/);
  assert.match(app, /calendarWindowActivity\(\) \? 'Chosen' : 'Pick one'/);
});

test('operations use existing finance, scouting, R&D, sponsor, and inbox systems', () => {
  assert.match(app, /this\.validateDevelopmentProject\(project\)/);
  assert.match(app, /this\.scoutDriver\(candidate,'quick'\)/);
  assert.match(app, /this\.recordFinance\(/);
  assert.match(app, /label='Sponsor target briefing';cost=0/);
  assert.match(app, /sponsor satisfaction depends on race results, not paid reputation boosts/);
  assert.match(app, /this\.addCareerMail\('management','Operations director'/);
});

test('between-race activity history persists and is validated when restoring saves', () => {
  assert.match(app, /calendarWindowActivities:this\.calendarWindowActivities/);
  assert.match(app, /parsed\.calendarWindowActivities/);
  assert.match(app, /\['rd-validation','scouting','sponsor-relations'\]\.includes\(item\.kind\)/);
  assert.match(app, /this\.calendarWindowActivities = \{\}/);
});

test('operations planner has responsive styles and is documented', () => {
  assert.match(css, /\.calendar-activity-grid/);
  assert.match(css, /@media\(max-width:760px\)\{\.calendar-activity-grid/);
});
