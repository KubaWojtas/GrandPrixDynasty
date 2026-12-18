const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), 'utf8') : '';
const controllerPath = 'backend/src/main/java/com/f1draft/career/CareerSaveController.java';
const controller = read(controllerPath), service = read('backend/src/main/java/com/f1draft/career/CareerSaveService.java');
const component = require('../tests/helpers/component-source.cjs').readComponentSource(path.join(root, 'src/app/app.component.ts')), template = read('src/app/app.component.html'), styles = read('src/styles.css');
const checks = [
  ['authenticated cloud save controller exists', fs.existsSync(path.join(root, controllerPath))],
  ['list endpoint returns owner-scoped metadata', controller.includes('@GetMapping') && controller.includes('saves.listForOwner(owner)') && controller.includes('UUID owner = ownerId(jwt)')],
  ['create and update use verified JWT subject for ownership', controller.includes('saves.create(ownerId(jwt)') && controller.includes('saves.update(ownerId(jwt)')],
  ['request DTOs do not accept owner/player identity', controller.includes('record SaveRequest') && !controller.includes('ownerPlayerId') && !controller.includes('ownerId,')],
  ['optimistic revision is passed through update endpoint', controller.includes('request.expectedRevision()') && service.includes('current.getRevision() != expectedRevision')],
  ['payload must be a JSON object', controller.includes('!payload.isObject()') && service.includes('Save payload must be a JSON object')],
  ['Angular login/register calls authenticated API', component.includes('/auth/${endpoint}') && component.includes('sessionStorage.setItem(\'f1cm-access-token\'')],
  ['cloud save list/create/update/load/delete controls wired', ['refreshCloudSaves()', 'saveCareerToCloud()', 'loadSelectedCloudSave()', 'deleteSelectedCloudSave()'].every(x => component.includes(x))],
  ['cloud load backs up local career before replacing it', component.includes("saveLoad.replaceSave(localStorage, payload, 'The loaded career could not be verified") && /storage\.setItem\(SAVE_BACKUP_KEY, current\)/.test(read('src/app/domain/save-load.ts'))],
  ['explicit local-to-cloud upload is documented in UI', template.includes('UPLOAD LOCAL CAREER AS NEW SAVE') && template.includes('never silently overwrites')],
  ['cloud save controls are styled responsively', styles.includes('.cloud-account-panel') && styles.includes('@media(max-width:700px)')]
];
const result = { stage: 238, audit: 'authenticated-cloud-sync', passed: checks.filter(x => x[1]).length, total: checks.length, checks: checks.map(([name, pass]) => ({name, pass})) };
if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 2));
else { console.log(`Authenticated Cloud Sync Audit: ${result.passed}/${result.total} checks passed`); for (const c of result.checks) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.name}`); }
if (result.checks.some(c => !c.pass)) process.exitCode = 1;
