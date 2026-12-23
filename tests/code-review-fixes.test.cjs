const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const read = path => fs.readFileSync(path, 'utf8');
const html = appTemplate();
const app = read('src/app/app.component.ts');
const contracts = read('src/app/features/contracts-and-finance.feature.ts');

test('a paid release is final and the leaving card offers no way back', () => {
  assert.match(contracts, /driverReleased\(this: AppComponent, driver: FantasyAsset\): boolean \{ return this\.contractState\(driver\)\.releasedYear === this\.seasonYear; \}/);
  assert.match(contracts, /contract\.departureAcceptedYear = this\.seasonYear; contract\.releasedYear = this\.seasonYear;/);
  assert.match(contracts, /if \(!this\.canManageTeamOrders \|\| this\.driverReleased\(driver\)\) return;/);
  assert.match(html, /<button type="button" class="ui-btn" \*ngIf="!driverReleased\(driver\)" \(click\)="toggleDriverDeparture\(driver\)"/);
});

test('a driver you let go raises no renewal alerts', () => {
  assert.match(app, /contract\.racesRemaining<=this\.seasonRaceCount && !this\.departureAccepted\(driver\)\) items\.push\(\{id:`contract-/);
  assert.match(app, /get hasExpiringDriverContracts\(\): boolean \{ return this\.fantasyDriverAssets\.some\(driver => this\.contractState\(driver\)\.racesRemaining <= this\.seasonRaceCount && !this\.departureAccepted\(driver\)\); \}/);
  assert.match(read('src/app/features/career-mail.feature.ts'), /if \(this\.departureAccepted\(driver\)\) return 'LEAVING';/);
});

test('walking away from a rejected sponsor bid is saved', () => {
  assert.match(read('src/app/features/driver-relations.feature.ts'), /this\.sponsorBidRejected=false;this\.save\(\);return;\}return;\}/);
});

test('a live race without a lap count is not over at lap 0', () => {
  assert.match(app, /const totalLaps = this\.pendingRace\.totalLaps \|\| this\.circuitRaceLaps\(this\.pendingRace\.name\);\n    return totalLaps > 0 && this\.liveRaceLap >= totalLaps;/);
});

test('contract talks in the inbox stay open while a stand-in covers the driver', () => {
  assert.match(read('src/app/features/career-mail.feature.ts'), /const cover = this\.raceDaySubstitution\?\.unavailableDriverName === action\.targetId \? this\.raceDaySubstitution\?\.originalAsset : undefined;/);
});

test('the circuit card asks what matters at the track', () => {
  assert.match(html, /<h2 id="circuit-profile-title">What matters at \{\{ nextCircuitProfile\.shortName \}\}<\/h2>/);
});
