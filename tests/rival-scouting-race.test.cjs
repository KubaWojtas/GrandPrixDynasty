const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Runs rival scouting before the wider AI driver-market process', () => {
  assert.match(source, /Rival scouting departments compete for promising free agents before the user's team can act/);
  assert.match(source, /rivalSignings>=1\|\|choiceLeft<=0/);
  assert.match(source, /this\.processAiDriverMarket\(\)/);
  assert.match(source, /rivalScoutingProcessedYears\.includes\(year\)/);
});

test('Rival recruitment uses uncertain potential estimates and current sporting needs', () => {
  assert.match(source, /const noisyEstimate=Math\.max\(candidate\.rating,Math\.min\(99,profile\.potential/);
  assert.match(source, /const signingThreshold=position>=8\?1\.5:position>=6\?3:5/);
  assert.match(source, /const chance=Math\.min\(90,24\+Math\.round\(\(best\.scoutQuality-65\)\*1\.7\)/);
  assert.match(source, /updateMarketSeat\(team,seat\.index,best\.candidate,reason\)/);
});

test('Rival signings are reported in the Inbox, chronicle and scouting panel', () => {
  assert.match(source, /What rivals are scouting/);
  assert.match(source, /this\.addCareerMail\('management','Rival scouting network'/);
  assert.match(source, /this\.addCareerChronicle\(year,'market','Rival scouts win the race for talent'/);
  assert.match(source, /rivalScoutingNews:this\.rivalScoutingNews/);
  assert.match(source, /rivalScoutingProcessedYears:this\.rivalScoutingProcessedYears/);
  assert.match(styles, /\.rival-scouting-intel/);
});
