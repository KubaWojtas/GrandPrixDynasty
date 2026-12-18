'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

test('Npm build defaults to production configuration', () => {
  const angular = JSON.parse(fs.readFileSync(path.join(root, 'angular.json'), 'utf8'));
  assert.equal(angular.projects['f1-draft-race'].architect.build.defaultConfiguration, 'production');
  assert.ok(angular.projects['f1-draft-race'].architect.build.configurations.production.budgets.length > 0);
});

test('Release audit emits structured results and identifies actual blockers', () => {
  const result = spawnSync(process.execPath, ['scripts/release-readiness-audit.cjs', '--json'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.match(report.audit, /release readiness/);
  assert.ok(report.findings.some((f) => f.id === 'REL-002'));
  assert.ok(report.findings.some((f) => f.id === 'REL-005'));
  assert.ok(report.findings.some((f) => f.id === 'REL-007'));
  assert.equal(report.summary.blocker, report.findings.filter((f) => f.status === 'blocker').length);
});

test('Release audit documents production follow-up actions', () => {
  const result = spawnSync(process.execPath, ['scripts/release-readiness-audit.cjs', '--json'], { cwd: root, encoding: 'utf8' });
  const report = JSON.parse(result.stdout);
  assert.ok(report.nextActions.some((a) => a.includes('package-lock.json')));
  assert.ok(report.nextActions.some((a) => a.includes('browser smoke tests')));
  assert.ok(fs.existsSync(path.join(root, '.env.example')));
});
