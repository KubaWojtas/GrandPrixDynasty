const { appTemplate, startTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// One template of about 400 KB was too large for Angular to type-check: past that point *ngIf and *ngFor
// stopped working, with only a warning (the toast never showed). Every page now has its own small template.
const root = path.join(__dirname, '..');
const pagesDir = path.join(root, 'src/app/pages');
const shell = fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8');
const pages = fs.readdirSync(pagesDir).filter(name => name.endsWith('.component.ts')).map(name => {
  const source = fs.readFileSync(path.join(pagesDir, name), 'utf8');
  return { name, source, selector: /selector: '\[(gpd\w+)\]'/.exec(source)?.[1], html: fs.readFileSync(path.join(pagesDir, name.replace(/\.ts$/, '.html')), 'utf8') };
});

test('the main template is only the frame: dock, header and one element per page', () => {
  assert.ok(shell.length < 20_000, `app.component.html is ${shell.length} bytes`);
  assert.ok(shell.split('\n').length < 120);
});

test('no page template comes near the size Angular can check', () => {
  for (const page of pages) assert.ok(page.html.length < 60_000, `${page.name}: ${page.html.length} bytes, split it further`);
});

test('every page sits on an element of exactly one parent template, and reads the game through g', () => {
  // Without a team you have a shell of your own, which shows the League page and the search a second time.
  const templates = [startTemplate(), shell, ...pages.filter(page => page.selector !== 'gpdFreeAgent').map(page => page.html)].join('\n');
  for (const page of pages) {
    assert.ok(page.selector, `${page.name} has an attribute selector`);
    assert.equal(templates.split(` ${page.selector} [g]=`).length - 1, 1, `${page.selector} is used once`);
    assert.match(page.source, /@Input\(\{ required: true \}\) g!: AppComponent( \| null)?;/);
  }
  assert.ok(!/(?<![\w$.])g\./.test(shell), 'the main template reads its own members directly');
});

test('put back together, the pages give one complete template', () => {
  const whole = appTemplate();
  assert.ok(whole.length > 300_000);
  assert.ok(!/ gpd[A-Z]\w* \[g\]=/.test(whole), 'every page was filled in');
});
