const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('driver development dashboard is integrated into the existing Team HQ tab', () => {
  assert.match(app, /driversTab === 'training'/);
  assert.match(app, /driverCareerProfile\(name\)\.age/);
  assert.match(app, /driverDevelopmentOutlook\(name\)/);
});

test('career profiles track age, potential, experience, seasons and retirement', () => {
  assert.match(app, /type DriverCareerProfile = \{ name:string; age:number; potential:number; experience:number; seasons:number; retired:boolean/);
  assert.match(app, /driverCareerProfiles: Record<string, DriverCareerProfile>/);
  assert.match(app, /driverCareerStage\(name:string\)/);
});

test('race development can raise ratings toward potential and late-career decline is applied', () => {
  assert.match(app, /progressDriverDevelopmentAfterRace\(completed\)/);
  assert.match(app, /changeDriverAttribute\(name,attribute,1,/);
  assert.match(app, /driverOverallFromAttributes\(profile\.attributes\)/);
});

test('season transition processes ageing and retirement once per season', () => {
  assert.match(app, /processDriverCareerYear\(\);\s*this\.processStaffAnnualReview\(\);\s*this\.processPaddockStaffMarket\(\);\s*this\.processFormerDriverJobs\(\);\s*this\.reviewManagedContractPerformance\(\);\s*this\.reviewDriverSpecificContractClauses\(\);\s*this\.resolveExpiredManagedContracts\(\);\s*this\.seasonYear \+= 1/);
  assert.match(app, /driverCareerLastProcessedYear===this\.seasonYear/);
  assert.doesNotMatch(app, /profile\.age>=42/);
  assert.match(app, /career-ending-injury/);
});

test('career profiles and news persist in local save data', () => {
  assert.match(app, /driverCareerProfiles:this\.driverCareerProfiles/);
  assert.match(app, /driverDevelopmentNews:this\.driverDevelopmentNews/);
  assert.match(app, /parsed\.driverCareerProfiles/);
  assert.match(app, /parsed\.driverDevelopmentNews/);
});

test('dashboard is responsive on smaller screens', () => {
  assert.match(css, /\.driver-development-panel \.driver-development-grid/);
  assert.match(css, /@media\(max-width:700px\).*?\.driver-development-panel/s);
});
