const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Calendar agenda cards can be selected by click and keyboard', () => {
  assert.match(app, /selectAgendaEvent\(day\)"/);
  assert.match(app, /<button type="button" class="ui-row calendar-day"/);
  assert.match(app, /\*ngIf="selectedAgendaAction\?\.dateIso === day\.dateIso"/);
  assert.match(styles, /\.five-day-card\.agenda-selected/);
});

test('Offers direct driver, rivalry, sponsor and engineering actions', () => {
  for (const action of ['driver-meeting', 'resolve-dispute', 'sponsor-event', 'engineering-briefing']) {
    assert.ok(app.includes(`runAgendaAction('${action}')`), `missing action ${action}`);
    assert.ok(app.includes(`'${action}'`), `missing action key ${action}`);
  }
  assert.match(app, /respondToRivalOfferFromAgenda\(\)/);
  assert.match(app, /this\.driverRivalry=Math\.max\(0,this\.driverRivalry-15\)/);
  assert.match(app, /this\.sponsorReputation=Math\.min\(100,this\.sponsorReputation\+6\)/);
});

test('Agenda actions enforce once-per-window and save completion history', () => {
  assert.match(app, /agendaActionUsed\(action:string\):boolean/);
  assert.match(app, /this\.calendarAgendaActions\[this\.agendaActionKey\(action\)\]=result/);
  assert.match(app, /calendarAgendaActions:this\.calendarAgendaActions/);
  assert.match(app, /parsed\.calendarAgendaActions/);
  assert.match(app, /this\.addCareerMail\('management','Team operations',`Calendar action completed/);
});
