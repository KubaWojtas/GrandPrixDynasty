const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Introduces persistent bounded sponsor brand image and campaign history', () => { assert.match(app, /careerSponsorBrandImage = 50/); assert.match(app, /sponsorBrandActionsUsed: string\[\] = \[\]/); assert.match(app, /sponsorBrandNews: string\[\] = \[\]/); assert.match(app, /careerSponsorBrandImage:this\.careerSponsorBrandImage/); });
test('brand activations are between-weekend actions with real costs and per-round limits', () => { assert.match(app, /canRunSponsorBrandAction\(action:'briefing'\|'showcase'\|'response'\)/); assert.match(app, /this\.canManageTeamOrders&&this\.careerBudget>=costs\[action\]/); assert.match(app, /this\.recordFinance\(label,cost,'expense'\)/); assert.match(app, /\$\{this\.seasonYear\}:\$\{this\.nextRound\}:\$\{action\}/); });
test('transparent briefing improves partner satisfaction and commercial reputation', () => { assert.match(app, /Transparent partner briefing/); assert.match(app, /this\.sponsorReputation=Math\.min\(100,this\.sponsorReputation\+2\)/); assert.match(app, /satisfaction:Math\.min\(100,\(deal\.satisfaction\?\?75\)\+4\)/); });
test('driver-led showcase links brand activation to team and driver confidence', () => { assert.match(app, /Driver and sponsor showcase/); assert.match(app, /this\.teamReputation=Math\.min\(100,this\.teamReputation\+1\)/); assert.match(app, /Number\(value\)\+1/); });
test('media answers have commercial consequences depending on credibility and tone', () => { assert.match(app, /response==='confident'.*careerSponsorBrandImage/); assert.match(app, /response==='measured'.*satisfaction:Math\.min/); assert.match(app, /response==='protect-driver'.*careerSponsorBrandImage/); });
test('commercial activation UI exposes image meters, costs and campaign reports', () => { assert.match(app, /<h2>Brand image<\/h2>/); assert.match(app, /sponsorBrandActionLabel\('showcase'\)/); assert.match(app, /let item of sponsorBrandNews\.slice\(0,3\)/); });
test('save loading is bounded, backwards compatible and new careers reset brand state', () => { assert.match(app, /this\.careerSponsorBrandImage=Number\.isFinite\(parsed\.careerSponsorBrandImage\)/); assert.match(app, /this\.sponsorBrandActionsUsed=Array\.isArray\(parsed\.sponsorBrandActionsUsed\)/); assert.match(app, /this\.careerSponsorBrandImage=50; this\.sponsorBrandActionsUsed=\[\]; this\.sponsorBrandNews=\[\]/); });
test('sponsor brand styles are responsive', () => { assert.match(css, /Sponsor relations, brand image and commercial consequences/); assert.match(css, /@media\(max-width:800px\)\{\.sponsor-brand-actions/); });
