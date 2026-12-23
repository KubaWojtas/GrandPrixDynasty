const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));

test('AI silly season reacts to contract status, age, driver rating and previous team standings', () => {
  assert.match(app, /processAiDriverMarket\(\): void/);
  assert.match(app, /const teamPosition = new Map\(standings\.map/);
  assert.match(app, /const movementChance=Math\.max\(2/);
  assert.match(app, /age>=35\?25:age>=32\?12:0/);
  assert.match(app, /position>=7\?15:position>=5\?7:0/);
});

test('AI transfers preserve team line-ups, update contracts and release the outgoing driver to free agency', () => {
  assert.match(app, /const updateMarketSeat=/);
  assert.match(app, /team\.drivers = teamDrivers/);
  assert.match(app, /outgoingMarket\.currentTeam='Free Agent'/);
  assert.match(app, /this\.driverContracts\[incoming\.name\]=/);
  assert.match(app, /delete this\.driverContracts\[outgoing\.name\]/);
});

test('AI silly season limits churn and records major moves in news, inbox and paddock chronicle', () => {
  assert.match(app, /const movedTeams=new Set<string>\(\)/);
  assert.match(app, /if\(proactiveMoves>=1\|\|choiceLeft<=0\)break/);
  assert.match(app, /this\.addCareerMail\('management','Paddock desk',`\$\{year\} driver-market shake-up`/);
  assert.match(app, /this\.addCareerChronicle\(year,'market','Silly season: driver movement'/);
});

test('new rookies enter the market before AI teams make off-season recruitment decisions', () => {
  const seasonStart = app.indexOf('startNewYear(): void');
  const rookies = app.indexOf('const seasonRookies=this.generateSeasonRookies(this.seasonYear);', seasonStart);
  const aiMarket = app.indexOf('this.processAiDriverMarket();', seasonStart);
  assert.ok(rookies > seasonStart && aiMarket > rookies, 'rookies should be eligible for the same off-season market');
});
