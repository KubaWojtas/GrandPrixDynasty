const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Exposes reactive career events based on rivalry, sponsor satisfaction and active R&D', () => {
  assert.match(app, /get activeCalendarDecisionEvent\(\):CalendarDecisionEvent\|null/);
  assert.match(app, /this\.nextRound%3===1&&this\.driverRivalry>=45/);
  assert.match(app, /this\.sponsorContracts\.length>0&&Math\.min\(\.\.\.this\.sponsorContracts\.map\(deal=>deal\.satisfaction\?\?75\)\)<70/);
  assert.match(app, /this\.developmentProjects\.some\(project=>!project\.tested\)/);
  assert.match(app, /\*ngIf="activeCalendarDecisionEvent as event"/);
});

test('Decision choices produce distinct driver, sponsor and engineering outcomes', () => {
  for (const choice of ['back-lead', 'equal-status', 'invest-partner', 'defer-partner', 'deep-review', 'defer-review']) {
    assert.ok(app.includes(`'${choice}'`), `missing choice ${choice}`);
  }
  assert.match(app, /this\.driverRivalry=Math\.min\(100,this\.driverRivalry\+5\)/);
  assert.match(app, /this\.sponsorContracts=this\.sponsorContracts\.map\(deal=>\(\{\.\.\.deal,satisfaction:Math\.min\(100,\(deal\.satisfaction\?\?75\)\+8\)\}\)\)/);
  assert.match(app, /project\.qualityEstimate=Math\.min\(1\.1,project\.qualityEstimate\+0\.025\)/);
  assert.match(app, /this\.recordFinance\('Technical correlation review',300_000,'expense'\)/);
});

test('Choices are saved, loaded and written to the Inbox', () => {
  assert.match(app, /calendarEventDecisions:this\.calendarEventDecisions/);
  assert.match(app, /parsed\.calendarEventDecisions/);
  assert.match(app, /this\.calendarEventDecisions\[this\.calendarDecisionKey\(\)\]=\{type:event\.type,choice,result\}/);
  assert.match(app, /this\.addCareerMail\('management','Team operations',`Decision · \$\{event\.title\}`/);
  assert.match(styles, /\.calendar-decision-panel/);
});
