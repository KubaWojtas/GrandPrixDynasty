const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../..');
const pagesDir = path.join(root, 'src/app/pages');

/**
 * The main template is split into page components under src/app/pages. Each page sits on its own element in the
 * parent template, marked ` gpdName [g]="this"` (or `[g]="g"` inside another page), and its template reads the game
 * through `g.`. Source-reading tests look for the markup as it was written in one file, so this puts every page back
 * on its element and drops the `g.`: the result is the real templates, nothing generated.
 */
function pageTemplates() {
  const pages = new Map();
  for (const file of fs.readdirSync(pagesDir).filter(name => name.endsWith('.component.ts'))) {
    const source = fs.readFileSync(path.join(pagesDir, file), 'utf8');
    const selector = /selector: '\[(gpd\w+)\]'/.exec(source)?.[1];
    const template = /templateUrl: '\.\/([\w.-]+)'/.exec(source)?.[1];
    if (selector && template) pages.set(selector, fs.readFileSync(path.join(pagesDir, template), 'utf8'));
  }
  return pages;
}

function withoutGame(html) {
  return html.replace(/(?<![\w$.])g\./g, '').replace(/\[g\]="g"/g, '[g]="this"');
}

function expand(html, pages) {
  return html.replace(/ (gpd[A-Z]\w*) \[g\]="(?:this|g)"((?: \[\w+\]="[\w.]+")*)>/g, (match, selector) => {
    const page = pages.get(selector);
    if (page === undefined) throw new Error(`No page component for ${selector}`);
    return '>' + expand(withoutGame(page), pages);
  });
}

/** The screen the browser loads first. It holds the home screen, and reads the game through `game`. */
const startTemplate = () => fs.readFileSync(path.join(root, 'src/app/start/start.component.html'), 'utf8')
  .replace(/ gpdHomeScreen \[g\]="game"[^>]*>/, ' gpdHomeScreen [g]="this">').replace(/(?<![\w$.])game\./g, '');

/** The start screen and app.component.html with every page component's template in place, as one text. */
function appTemplate() {
  // @defer only says when a page is fetched, so its markup is kept without it.
  const frame = fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8').replace(/@defer \(on immediate\) \{ (.*) \}$/gm, '$1');
  return expand(startTemplate() + frame, pageTemplates());
}

module.exports = { appTemplate, startTemplate };
