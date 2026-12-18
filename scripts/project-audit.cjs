#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
const exists = (relative) => fs.existsSync(path.join(root, relative));
const testFiles = fs.readdirSync(path.join(root, 'tests')).filter((name) => name.endsWith('.test.cjs'));
const javaFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.java')) javaFiles.push(path.relative(root, full));
  }
}
walk(path.join(root, 'backend', 'src', 'main', 'java'));

const app = read('src/app/app.component.ts');
const controller = read('backend/src/main/java/com/f1draft/historical/HistoricalAssetController.java');
const pom = read('backend/pom.xml');
const findings = [];
const add = (severity, id, title, detail) => findings.push({ severity, id, title, detail });

if (!exists('package-lock.json')) {
  add('high', 'AUDIT-001', 'Frontend dependency versions are not locked', 'package.json uses semver ranges but package-lock.json is absent. Generate and commit a lockfile from a network-enabled environment before release builds.');
}
if (app.split(/\r?\n/).length > 5000) {
  add('high', 'AUDIT-002', 'Angular root component is a monolith', `src/app/app.component.ts contains ${app.split(/\r?\n/).length} lines. Split domain state, simulation services and views incrementally behind regression tests.`);
}
const saveModule = exists('src/app/domain/save-load.ts') ? read('src/app/domain/save-load.ts') : '';
if ((/localStorage\.setItem\('f1-draft-race-v2'/.test(app) || /storage\.setItem\(SAVE_KEY/.test(saveModule)) && !/RequestMapping\("\/api\/(?:career|saves)/.test(controller)) {
  add('critical', 'AUDIT-003', 'Career saves are browser-local only', 'Career persistence currently writes to localStorage. The backend exposes historical asset endpoints but no authenticated cloud-save API; browser data will not sync between devices.');
}
if (!/spring-boot-starter-security/.test(pom) || !exists('backend/src/main/java/com/f1draft/security/SecurityConfiguration.java') || !exists('backend/src/main/java/com/f1draft/account/AuthController.java')) {
  add('critical', 'AUDIT-004', 'Backend authentication/security is not configured', 'Do not expose the API publicly until authentication, authorization, CORS policy, secret management and rate limits are implemented and tested.');
}
if (!/\/api\/historical/.test(controller) || /\/api\/(?:career|saves|auth)/.test(controller)) {
  add('medium', 'AUDIT-005', 'Backend API scope needs review', 'Confirm backend endpoints match the intended production product scope.');
} else if (!exists('backend/src/main/java/com/f1draft/account/AuthController.java')) {
  add('high', 'AUDIT-005', 'Backend API scope needs review', 'Historical asset routes exist, but account and career APIs need to be implemented.');
} else {
  add('high', 'AUDIT-005', 'Cloud-save API and frontend integration remain incomplete', 'Account authentication exists, but authenticated career-save HTTP CRUD endpoints and Angular cloud-sync are still pending.');
}
if (!exists('package-lock.json') || !exists('node_modules')) {
  add('medium', 'AUDIT-006', 'Production build cannot be reproduced in this checkout', 'Dependencies are not installed and/or the lockfile is absent. Source-contract tests can run with Node, but an Angular production build and browser smoke test require dependency installation.');
}
if (testFiles.length > 100) {
  add('medium', 'AUDIT-007', 'Regression suite is broad but primarily source-contract based', `${testFiles.length} Node test files exist. Keep them, but add service-level, API integration and browser end-to-end tests as the app is modularized.`);
}

const report = {
  audit: 'F1 Career Manager project audit',
  generatedAt: new Date().toISOString(),
  counts: {
    testFiles: testFiles.length,
    backendJavaFiles: javaFiles.length,
    appComponentLines: app.split(/\r?\n/).length,
    packageLockPresent: exists('package-lock.json'),
    nodeModulesPresent: exists('node_modules'),
  },
  findings,
  recommendedOrder: [
    '227: Establish and repeat the baseline audit; preserve the current regression suite.',
    '228: Integrate and validate career subsystems and save/load boundaries.',
    '229: Introduce explicit save schema/versioning, integrity checks and recovery/export paths.',
    '230: Add integration/regression coverage for full-season and multi-season workflows.',
    '231-235: Balance, UX and release-candidate hardening.',
    '236-240: Production architecture: API persistence, accounts/security, deployment, domain and multiplayer foundations.',
  ],
};

if (process.argv.includes('--json')) {
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} else {
  console.log(`${report.audit}`);
  console.log(`Inventory: ${report.counts.testFiles} test files, ${report.counts.backendJavaFiles} backend Java files, ${report.counts.appComponentLines} lines in the root Angular component.`);
  console.log(`Package lock: ${report.counts.packageLockPresent ? 'present' : 'MISSING'}; node_modules: ${report.counts.nodeModulesPresent ? 'present' : 'not installed'}.`);
  for (const finding of findings) {
    console.log(`[${finding.severity.toUpperCase()}] ${finding.id} — ${finding.title}\n  ${finding.detail}`);
  }
  console.log(`\n${findings.length} findings recorded. Run npm run audit -- --json for machine-readable output.`);
}
