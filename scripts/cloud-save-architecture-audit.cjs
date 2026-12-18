const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const required = [
  'backend/src/main/resources/db/migration/V2__career_cloud_save_storage.sql',
  'backend/src/main/java/com/f1draft/career/CareerSave.java',
  'backend/src/main/java/com/f1draft/career/CareerSaveRepository.java',
  'backend/src/main/java/com/f1draft/career/CareerSaveService.java'
];
const checks = required.map(file => ({ name: `exists: ${file}`, pass: fs.existsSync(path.join(root, file)) }));
const servicePath = path.join(root, required[3]);
if (fs.existsSync(servicePath)) {
  const service = fs.readFileSync(servicePath, 'utf8');
  checks.push({ name: 'payload size limit', pass: service.includes('MAX_PAYLOAD_CHARACTERS = 10_000_000') });
  checks.push({ name: 'optimistic concurrency guard', pass: service.includes('expectedRevision') && service.includes('HttpStatus.CONFLICT') });
  checks.push({ name: 'authenticated owner required by domain service', pass: service.includes('Authenticated player identity is required') });
}
const result = { stage: 236, audit: 'cloud-save-architecture', passed: checks.filter(c => c.pass).length, total: checks.length, checks };
if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 2));
else {
  console.log(`Cloud Save Architecture: ${result.passed}/${result.total} checks passed`);
  for (const check of checks) console.log(`${check.pass ? 'PASS' : 'FAIL'} ${check.name}`);
}
if (checks.some(c => !c.pass)) process.exitCode = 1;
