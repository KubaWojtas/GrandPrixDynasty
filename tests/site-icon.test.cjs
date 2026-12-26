// The browser tab shows the game's own icon.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('the page links its icons, and the files are there', () => {
  const src = path.join(__dirname, '..', 'src'), html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
  for (const rel of ['icon', 'apple-touch-icon']) {
    const [, file] = html.match(new RegExp(`<link rel="${rel}"[^>]* href="([^"]+)"`));
    assert.ok(fs.statSync(path.join(src, file)).size > 0, file);
  }
});
