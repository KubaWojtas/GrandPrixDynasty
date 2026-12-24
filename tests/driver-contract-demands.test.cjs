const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('drivers can personally request contract clarity and player choices are consequential', () => {
  assert.match(app, /kind:'driver-demand'/);
  assert.match(app, /Driver representative/);
  assert.match(app, /respondToDriverDemand\(mailId:string,choice:'talks'\|'promise'\|'defer'\)/);
  assert.match(app, /relation\.loyalty=Math\.max\(0,relation\.loyalty-6\)/);
  assert.match(app, /Promise a car-development review/);
  assert.match(app, /createDriverCommitment\(name,'future'\)/);
});

test('star retention competes directly with car development for the same strategic budget', () => {
  assert.match(app, /kind:'star-retention-choice'/);
  assert.match(app, /resolveStarRetentionChoice\(mailId:string,choice:'retain'\|'car'\)/);
  assert.match(app, /Star-driver retention package/);
  assert.match(app, /Car development priority instead of star retention/);
  assert.match(app, /contract\.annualSalary=Math\.round\(contract\.annualSalary\*1\.08/);
  assert.match(app, /this\.careerUpgrades\[key\]\+\+/);
  assert.match(app, /Keep the star, €1\.5m/);
  assert.match(app, /Put €1\.5m into the car/);
});

test('new market decisions persist through the existing inbox action schema', () => {
  assert.match(app, /'driver-demand','star-retention-choice','agent-media-response','driver-media-response','driver-discipline','driver-release-request','required-briefing','story'\].includes\(mail\.action\.kind\)/);
  assert.match(app, /eventKey===`driver-demand-\$\{this\.seasonYear\}-\$\{name\}`/);
  assert.match(app, /eventKey===`star-retention-choice-\$\{this\.seasonYear\}-\$\{asset\.displayName\|\|asset\.name\}`/);
});
