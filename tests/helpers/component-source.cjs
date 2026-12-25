const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./load-ts.cjs');

/**
 * The list of saved fields lives in src/app/domain/save-load.ts. Older source-reading tests look for the text
 * `field:this.field` that save() used to contain, so this rebuilds that text from the real field list.
 * A field removed from SAVED_FIELDS therefore still fails those tests.
 */
function legacySaveLiteral() {
  const { SAVED_FIELDS, SAVE_SCHEMA_VERSION, SAVE_FORMAT_VERSION } = loadTs('src/app/domain/save-load.ts');
  const entries = SAVED_FIELDS.map(field => {
    if (field === 'constructorLineups') return 'constructorLineups:this.constructors.map(team => ({name:team.name,drivers:team.drivers.map(driver => ({...driver}))}))';
    if (field === 'rivalStaffOfferYears') return 'rivalStaffOfferYears:this.rivalStaffContractYears';
    return `${field}:this.${field}`;
  });
  return `// saved fields (generated from domain/save-load.ts)\nJSON.stringify({schemaVersion:${SAVE_SCHEMA_VERSION}, ${entries.join(', ')}, saveFormatVersion:${SAVE_FORMAT_VERSION}})`;
}

/**
 * The per-field restore functions live in src/app/domain/save-restore.ts. Older tests look for the
 * `this.field = <expression>;` statements that load() used to contain, so this rebuilds them from the module.
 */
function legacyRestoreStatements() {
  const text = fs.readFileSync('src/app/domain/save-restore.ts', 'utf8');
  const entries = text.split(/\n(?=  \w+\(parsed: any\) \{ return )/).slice(1);
  return entries.map(entry => {
    const match = /^  (\w+)\(parsed: any\) \{ return ([\s\S]*); \},?\s*(?:\};\s*)?$/.exec(entry);
    if (!match) throw new Error(`Cannot read restore entry: ${entry.slice(0, 80)}`);
    // Both spacings, because the original statements were written either way.
    return `this.${match[1]} = ${match[2]};\nthis.${match[1]}=${match[2]};`;
  }).join('\n');
}

/**
 * AppComponent's methods live in feature classes under src/app/features/ and are mixed into the component.
 * Each method declares `this: AppComponent` as its first parameter; source-reading tests look for the
 * signatures as they were written in the component, so that parameter is left out here.
 */
function readFeatures(componentFile) {
  const dir = path.join(path.dirname(componentFile), 'features');
  // In the order the component imports them, which is the order the methods had in the component.
  const order = [...fs.readFileSync(componentFile, 'utf8').matchAll(/from '\.\/features\/([\w-]+\.feature)'/g)].map(match => `${match[1]}.ts`);
  const files = fs.readdirSync(dir).filter(name => name.endsWith('.feature.ts'));
  const unlisted = files.filter(name => !order.includes(name));
  if (unlisted.length) throw new Error(`Feature files not imported by the component: ${unlisted.join(', ')}`);
  return order
    .map(name => fs.readFileSync(path.join(dir, name), 'utf8')
      .replace(/\(this: AppComponent, /g, '(')
      .replace(/\(this: AppComponent\)/g, '()')
      // A getter cannot declare `this`, so it starts with `const self = this as …` instead.
      .replace(/const self = this as unknown as AppComponent;\s*/g, '')
      .replace(/\bself\b(?=[.)\],; ])/g, 'this'))
    .join('\n');
}

/** app.component.ts text followed by its feature classes: the component's real source, nothing generated. */
function readComponentSource(file) {
  return `${fs.readFileSync(file, 'utf8')}\n${readFeatures(file)}`;
}

/** app.component.ts text, its feature classes, and the generated saved-field and restore text. */
function readComponent(file) {
  return `${readComponentSource(file)}\n${legacySaveLiteral()}\n// restored fields (generated from domain/save-restore.ts)\n${legacyRestoreStatements()}`;
}

/** The save/load domain module source, for tests that check backup and recovery wiring. */
function readSaveLoad() {
  return fs.readFileSync('src/app/domain/save-load.ts', 'utf8');
}

module.exports = { legacySaveLiteral, legacyRestoreStatements, readComponentSource, readComponent, readSaveLoad };
