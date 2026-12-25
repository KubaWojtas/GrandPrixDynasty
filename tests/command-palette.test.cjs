const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer } = require('./helpers/real-game.cjs');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Exposes a global command palette and Ctrl/Cmd+K shortcut', () => {
  assert.match(app, /commandPaletteOpen/);
  assert.match(app, /HostListener\('window:keydown'/);
  assert.match(app, /event\.ctrlKey \|\| event\.metaKey/);
  assert.match(app, /event\.key\.toLowerCase\(\) === 'k'/);
});

test('command palette searches screens and dynamic driver, staff and development entities', () => {
  assert.match(app, /get commandPaletteItems\(\): CommandPaletteItem\[\]/);
  assert.match(app, /for \(const driver of this\.fantasyDriverAssets\)/);
  assert.match(app, /for \(const role of \['technicalDirector','raceEngineer','sportingDirector'\]/);
  assert.match(app, /for \(const project of this\.developmentProjects\)/);
  assert.match(app, /filteredCommandItems/);
});

test('command palette supports keyboard selection, navigation and contextual actions', () => {
  assert.match(app, /moveCommandSelection\(delta:number/);
  assert.match(app, /runSelectedCommand\(\)/);
  assert.match(app, /this\.runFullQualifying\(\)/);
  assert.match(app, /this\.openStrategyScreen\(\)/);
  assert.match(app, /this\.simulateFullSeason\(\)/);
});

test('command palette has responsive animated styling and reduced-motion support', () => {
  assert.match(css, /\.command-palette-backdrop/);
  assert.match(css, /@keyframes command-panel-in/);
  assert.match(css, /prefers-reduced-motion:reduce\).*command-palette-backdrop/);
});

test('searching for Drivers opens the Drivers page', () => {
  const game = newCareer('Williams', 1);
  game.executeCommand(game.commandPaletteItems.find(item => item.id === 'drivers'));
  assert.deepEqual([game.activeDockSection, game.activeTab, game.careerHqTab], ['team', 'drivers', 'drivers']);
});
