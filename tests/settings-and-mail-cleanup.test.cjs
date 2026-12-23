const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = appTemplate();
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Removes the redundant Career HQ and alert launchers from the top bar', () => {
  const topbar = html.slice(html.indexOf('<header class="topbar"'), html.indexOf('</header>', html.indexOf('<header class="topbar"')));
  assert.doesNotMatch(topbar, /CAREER HQ/);
  assert.doesNotMatch(topbar, /Alerts/);
  assert.doesNotMatch(topbar, /SIMULATE FULL SEASON/);
  assert.match(topbar, /settings-launcher[^>]*openSettingsPanel/);
  assert.match(topbar, /profile-launcher[^>]*openProfilePanel/);
  assert.match(html, /settings-launcher settings-launcher-start[^>]*openSettingsPanel/);
});

test('Provides a settings panel with Casual and Realistic career depth presets', () => {
  assert.match(html, /class="settings-overlay" \*ngIf="settingsPanelOpen"/);
  assert.match(html, /setCareerDifficulty\('casual'\)/);
  assert.match(html, /setCareerDifficulty\('realistic'\)/);
  assert.match(html, /Race reports/);
  assert.match(html, /Season review/);
  assert.match(ts, /openSettingsPanel\(\): void/);
  assert.match(ts, /setCareerDifficulty\(mode: 'casual' \| 'realistic'\): void/);
  assert.match(css, /\.settings-mode-card\.selected/);
});

test('Places full-season simulation in settings and guards it during active race phases', () => {
  assert.match(html, /SIMULATE FULL SEASON ⏭/);
  assert.match(html, /closeSettingsPanel\(\); simulateFullSeason\(\)/);
  assert.match(html, /!seasonComplete && !liveRaceActive && qualifyingRound !== nextRound && !qualifyingStage/);
});

test('Persists difficulty and summary preferences without immediately simulating a race', () => {
  const method = ts.slice(ts.indexOf('setCareerDifficulty(mode:'), ts.indexOf('toggleConstructorPreview(', ts.indexOf('setCareerDifficulty(mode:')));
  assert.match(method, /this\.gameMode = mode/);
  assert.match(method, /this\.gameModeChosen = true/);
  assert.match(method, /this\.save\(\)/);
  assert.doesNotMatch(method, /playCasualRace/);
  assert.doesNotMatch(ts.slice(ts.indexOf('startCareer(team: Constructor)'), ts.indexOf('chooseGameMode(', ts.indexOf('startCareer(team: Constructor'))), /this\.gameMode = 'realistic'/);
});
