#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const exists = (name) => fs.existsSync(path.join(root, name));
const pkg = JSON.parse(read('package.json'));
const angular = JSON.parse(read('angular.json'));
const pom = read('backend/pom.xml');
const properties = read('backend/src/main/resources/application.properties');
const compose = read('docker-compose.yml');
const findings = [];
const add = (status, id, title, detail) => findings.push({ status, id, title, detail });

const buildDefault = angular.projects?.['f1-draft-race']?.architect?.build?.defaultConfiguration;
if (buildDefault === 'production') add('pass', 'REL-001', 'Production build is the default', 'npm run build selects the production configuration and its bundle budgets.');
else add('blocker', 'REL-001', 'Production build is not the default', `Angular build defaultConfiguration is ${String(buildDefault)}; release builds should default to production.`);

if (exists('package-lock.json')) add('pass', 'REL-002', 'Dependency lockfile present', 'npm ci can use the committed lockfile for reproducible frontend dependency installation.');
else add('blocker', 'REL-002', 'Dependency lockfile missing', 'Generate package-lock.json using a network-enabled, supported Node.js/npm environment and commit it before creating a release artifact.');

if (pkg.engines?.node && Number.parseInt(pkg.engines.node.match(/\d+/)?.[0] || '0', 10) >= 20) add('pass', 'REL-003', 'Node.js engine requirement declared', `package.json requires Node.js ${pkg.engines.node}.`);
else add('warning', 'REL-003', 'Node.js engine requirement missing or old', 'Declare the supported Node.js runtime in package.json.');

if (exists('.env.example')) add('pass', 'REL-004', 'Environment variable template present', '.env.example documents the database connection variables without real credentials.');
else add('warning', 'REL-004', 'Environment variable template missing', 'Provide a safe template for required deployment configuration.');

if (/spring-boot-starter-security/.test(pom) && exists('backend/src/main/java/com/f1draft/security/SecurityConfiguration.java') && exists('backend/src/main/java/com/f1draft/account/AuthController.java') && exists('backend/src/main/resources/db/migration/V3__player_accounts_and_auth.sql')) add('pass', 'REL-005', 'Backend authentication/security foundation present', 'Registration/login, short-lived JWTs, stateless authorization, CORS configuration and account schema are present; Java/PostgreSQL integration testing, rate limits and account recovery still remain.');
else add('blocker', 'REL-005', 'Backend authentication/security not implemented', 'Do not expose the backend publicly until authentication, authorization, CORS, rate limits and secret handling are implemented and tested.');

if (/f1draft_dev_password/.test(properties) || /f1draft_dev_password/.test(compose)) add('blocker', 'REL-006', 'Development database credentials remain in defaults', 'The local compose/application defaults contain a known development password. Override credentials through environment variables and do not expose this compose setup to the public internet.');
else add('pass', 'REL-006', 'No known development database password in defaults', 'No known development password string was found in the checked configuration.');

if (/localStorage\.setItem\('f1-draft-race-v2'/.test(require('../tests/helpers/component-source.cjs').readComponentSource(path.join(root, 'src/app/app.component.ts'))) && exists('backend/src/main/java/com/f1draft/career/CareerSaveController.java') && /saveCareerToCloud\(\)/.test(require('../tests/helpers/component-source.cjs').readComponentSource(path.join(root, 'src/app/app.component.ts')))) add('warning', 'REL-007', 'Local autosave with explicit authenticated cloud sync', 'Browser autosave remains the immediate working copy. Signed-in users can explicitly create, update, list, load and delete PostgreSQL cloud snapshots; seamless automatic cloud autosave and production API integration testing remain future work.');
else if (/localStorage\.setItem\('f1-draft-race-v2'/.test(require('../tests/helpers/component-source.cjs').readComponentSource(path.join(root, 'src/app/app.component.ts')))) add('blocker', 'REL-007', 'Career saves remain browser-local', 'Cross-device cloud persistence and authenticated career storage are not implemented; do not describe this build as an online persistent service.');
else add('warning', 'REL-007', 'Local career persistence pattern not detected', 'Confirm the persistence architecture manually before release.');

if (exists('node_modules')) add('pass', 'REL-008', 'Frontend dependencies installed', 'A local node_modules directory exists; still run the production build in CI or a clean environment.');
else add('warning', 'REL-008', 'Frontend dependencies not installed', 'Angular production compilation and browser smoke tests cannot be verified in this checkout until dependencies are installed.');

const report = {
  audit: 'F1 Career Manager release readiness',
  generatedAt: new Date().toISOString(),
  summary: {
    pass: findings.filter((f) => f.status === 'pass').length,
    warning: findings.filter((f) => f.status === 'warning').length,
    blocker: findings.filter((f) => f.status === 'blocker').length,
    releaseReady: !findings.some((f) => f.status === 'blocker' || f.status === 'warning'),
  },
  findings,
  nextActions: [
    'Generate and commit package-lock.json from a supported Node/npm environment.',
    'Complete Java/PostgreSQL integration tests, abuse/rate limiting, account recovery and email verification before public deployment.',
    'Replace development database credentials with deployment secrets.',
    'Finish Java/PostgreSQL integration tests and browser testing for authenticated cloud saves; automatic cloud autosave remains future work.',
    'Run npm ci, npm run build, API integration tests and real-browser smoke tests in CI.',
  ],
};
if (process.argv.includes('--json')) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
else {
  console.log(report.audit);
  console.log(`Summary: ${report.summary.pass} pass, ${report.summary.warning} warning, ${report.summary.blocker} blocker.`);
  for (const f of findings) console.log(`[${f.status.toUpperCase()}] ${f.id} — ${f.title}\n  ${f.detail}`);
  console.log(`\nRelease ready: ${report.summary.releaseReady ? 'YES' : 'NO — review blockers and warnings first'}`);
  console.log('This is a diagnostic audit; it does not replace production compilation or browser testing.');
}
