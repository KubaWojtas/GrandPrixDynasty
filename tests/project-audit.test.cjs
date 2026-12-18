const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');

test('project audit is exposed as a dependency-free npm command', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts.audit, 'node scripts/project-audit.cjs');
  assert.match(pkg.engines.node, />=20/);
});

test('project audit reports real production-readiness gaps without modifying the project', () => {
  const run = spawnSync(process.execPath, ['scripts/project-audit.cjs', '--json'], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const report = JSON.parse(run.stdout);
  assert.equal(report.audit, 'F1 Career Manager project audit');
  assert.ok(report.counts.testFiles >= 100);
  // AUDIT-002 must track reality too: reported only while app.component.ts is over 5000 lines.
  assert.ok(report.counts.appComponentLines > 0);
  assert.equal(report.findings.some((finding) => finding.id === 'AUDIT-002'), report.counts.appComponentLines > 5000);
  assert.ok(report.findings.some((finding) => finding.id === 'AUDIT-003' && /localStorage/.test(finding.detail)));
  assert.ok(!report.findings.some((finding) => finding.id === 'AUDIT-004'), 'Should have implemented the backend security baseline');
  assert.ok(report.findings.some((finding) => finding.id === 'AUDIT-005' && /cloud-save API/i.test(finding.title)));
  // AUDIT-001 must track reality: reported only while package-lock.json is absent.
  const hasLockfile = fs.existsSync(path.join(root, 'package-lock.json'));
  assert.equal(report.findings.some((finding) => finding.id === 'AUDIT-001'), !hasLockfile);
});
