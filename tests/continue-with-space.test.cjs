const test = require('node:test');
const assert = require('node:assert/strict');
const { appTemplate } = require('./helpers/app-template.cjs');
const { newCareer } = require('./helpers/real-game.cjs');

/** A career in which the dock button shows Continue, ten days before race week. */
function game10() {
  const game = newCareer('Williams', 11);
  game.acknowledgeAllRequiredBriefings();
  for (const asset of game.fantasyDriverAssets) game.contractState(asset).racesRemaining = 90;
  for (const task of ['processAgentReplies', 'processTransferRules', 'maybeGenerateDepartmentDispute']) game[task] = () => {};
  const date = new Date(`${game.nextCalendarRaceStartIso}T12:00:00Z`); date.setUTCDate(date.getUTCDate() - 10);
  game.careerCalendarDateIso = date.toISOString().slice(0, 10);
  assert.equal(game.dockNextStep().label, 'Continue');
  return game;
}
/** A key press on an element that sits inside the given kinds of element. */
function press(inside = [], extra = {}) {
  const event = { key: ' ', repeat: false, prevented: 0, preventDefault() { this.prevented++; }, ...extra };
  event.target = { tagName: 'BODY', closest: selector => selector.split(',').some(part => inside.includes(part.trim())) ? {} : null };
  return event;
}

test('Space continues when nothing has focus', () => {
  const game = game10(), start = game.careerCalendarDateIso, event = press();
  game.handleCommandPaletteShortcut(event);
  assert.notEqual(game.careerCalendarDateIso, start);
  assert.equal(event.prevented, 1);
});

test('holding Space counts once, and shortcuts with Space are left alone', () => {
  const game = game10(), start = game.careerCalendarDateIso;
  for (const extra of [{ repeat: true }, { ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }]) game.handleCommandPaletteShortcut(press([], extra));
  assert.equal(game.careerCalendarDateIso, start);
});

test('Space is left alone while typing or on another button', () => {
  const game = game10(), start = game.careerCalendarDateIso;
  for (const kind of ['input', 'textarea', 'select', 'a', 'button', 'summary']) {
    const event = press([kind]);
    game.handleCommandPaletteShortcut(event);
    assert.equal(event.prevented, 0, kind);
  }
  assert.equal(game.careerCalendarDateIso, start);
});

test('Space does nothing with a window or menu open', () => {
  for (const open of [{ commandPaletteOpen: true }, { notificationCenterOpen: true }, { profilePanelOpen: true }, { settingsPanelOpen: true }, { dockFlyoutSection: 'team' }, { showRaceSummary: true }]) {
    const game = game10(), start = game.careerCalendarDateIso;
    Object.assign(game, open);
    game.handleCommandPaletteShortcut(press());
    assert.equal(game.careerCalendarDateIso, start, Object.keys(open)[0]);
  }
  const game = game10();
  game.dialogOpen = () => true;
  assert.equal(game.canContinueWithSpace(), false);
});

test('Space on the dock button never starts a session or a race', () => {
  for (const key of ['practice', 'q-session', 'qualifying', 'casual-race', 'start-race', 'strategy']) {
    const game = game10(), start = game.careerCalendarDateIso;
    game.dockNextStep = () => ({ key, label: key, hint: '', icon: '', urgent: false });
    game.runDockNextStep = () => assert.fail(`${key} started`);
    for (const handler of ['handleCommandPaletteShortcut', 'handleContinueKeyUp']) {
      const event = press(['button', '.dock-next-step']);
      game[handler](event);
      assert.equal(event.prevented, 1, `${handler} ${key}`);
    }
    assert.equal(game.careerCalendarDateIso, start);
  }
});

test('Space on the dock button continues once', () => {
  const game = game10();
  let runs = 0; game.continueCareer = () => { runs++; };
  game.handleCommandPaletteShortcut(press(['button', '.dock-next-step']));
  game.handleContinueKeyUp(press(['button', '.dock-next-step']));
  assert.equal(runs, 1);
});

test('both dock buttons show the Space key for Continue only', () => {
  assert.equal(appTemplate().match(/<kbd class="dock-next-key" \*ngIf="continuesTime\(step\)" aria-hidden="true">Space<\/kbd>/g)?.length, 2);
  assert.equal(appTemplate().match(/\[attr\.aria-keyshortcuts\]="continuesTime\(step\) \? 'Space' : null"/g)?.length, 2);
});
