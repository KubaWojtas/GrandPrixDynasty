const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('official final timing tower uses the classified race result and post-penalty gap', () => {
  assert.match(app, /const finalResultByKey = new Map\(allResults\.map\(result => \[`\$\{result\.fantasy \? 'F' : 'R'\}:\$\{result\.name\}`, result\]\)\)/);
  assert.match(app, /entry\.gap = official\?\.status === 'DNF' \|\| !official \? 'DNF' : official\.position === 1 \? 'LEADER' : official\.gap/);
  assert.match(app, /Time penalties are applied after the chequered flag, so they can change the final order/);
});

test('grid penalties are applied after qualifying and consumed only for the race they affect', () => {
  assert.match(app, /Keep qualifying classification untouched\. Component penalties apply only now, after qualifying/);
  assert.match(app, /state\.gridPenaltyNextRace = 0/);
  assert.match(app, /startingGridPosition:entry\.gridPosition/);
});

test('sponsors have explicit target satisfaction, consecutive misses, and persistent state', () => {
  assert.match(app, /satisfaction\?: number; consecutiveMisses\?: number; lastTargetMet\?: boolean/);
  assert.match(app, /sponsorSatisfactionLabel\(deal: SponsorDeal\)/);
  assert.match(app, /deal\.satisfaction = Math\.min\(100, \(deal\.satisfaction \?\? 75\) \+ 8\)/);
  assert.match(app, /deal\.satisfaction = Math\.max\(0, \(deal\.satisfaction \?\? 75\) - 15\)/);
  assert.match(app, /terminated its partnership after repeated missed targets/);
  assert.match(app, /satisfaction:Math\.max\(0,Math\.min\(100,Math\.round\(Number\.isFinite\(deal\.satisfaction\)\?deal\.satisfaction:75\)\)\)/);
});

test('sponsor targets are clearly shown and free briefings replace paid reputation purchases', () => {
  assert.match(app, /<small>Satisfaction · /);
  assert.match(app, /Sponsor target briefing/);
  assert.match(app, /<h3>Review sponsor targets<\/h3>/);
  assert.doesNotMatch(app, /sponsorReputation=Math\.min\(100,this\.sponsorReputation\+5\)/);
  assert.match(css, /\.sponsor-satisfaction-track/);
});
