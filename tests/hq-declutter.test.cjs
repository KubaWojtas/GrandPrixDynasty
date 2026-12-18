const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8');

test('the weekend briefing card with the forecast sits at the top of the race tab, above qualifying', () => {
  const raceTab = html.indexOf(`<ng-container *ngIf="activeTab === 'race'">`);
  const card = html.indexOf('<section class="ui-card race-hero"');
  const qualifying = html.indexOf('qualifying-session-panel');
  const grid = html.indexOf('final-grid-panel');
  assert.ok(raceTab > 0 && card > raceTab && card < qualifying && card < grid);
  assert.match(html, /Qualifying is done\. Check the grid, the weather and your plan before the race\./);
});

test('race preparation has one entry point on Career HQ', () => {
  assert.doesNotMatch(html, /PREPARE WEEKEND/);
  assert.match(html, /\*ngIf="careerPhaseKey === 'off-season'" \(click\)="openCareerPhasePrimary\(\)"|^(?![\s\S]*openCareerPhasePrimary)/);
});

test('long Season lists start short and rarely used panels start collapsed', () => {
  assert.match(html, /openSections\['contractCalendar'\] \? contractCalendarEntries : contractCalendarEntries\.slice\(0,4\)/);
  assert.match(html, /openSections\['paddockWatch'\] \? paddockWatchItems : paddockWatchItems\.slice\(0,3\)/);
  assert.match(html, /<ng-container \*ngIf="openSections\['nextSeasonDates'\]">/);
  assert.match(html, /<ng-container \*ngIf="openSections\['calendarReference'\]">/);
});
