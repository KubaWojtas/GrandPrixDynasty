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

test('Space does nothing with a window open', () => {
  for (const open of [{ commandPaletteOpen: true }, { notificationCenterOpen: true }, { profilePanelOpen: true }, { settingsPanelOpen: true }, { showRaceSummary: true }]) {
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

test('Space continues after a mouse click on a button, and with the dock menu open', () => {
  const game = game10(), start = game.careerCalendarDateIso, event = press(['button']);
  const button = {};
  event.target.closest = selector => selector.split(',').includes('button') ? button : null;
  game.rememberMousePress(event);
  game.dockFlyoutSection = 'team';
  game.handleCommandPaletteShortcut(event);
  assert.notEqual(game.careerCalendarDateIso, start);
  assert.equal(game.dockFlyoutSection, '');
  game.handleContinueKeyUp(event);
  assert.equal(event.prevented, 2, 'the browser does not press the button when the key is let go');
  const day = game.careerCalendarDateIso;
  game.handleCommandPaletteShortcut({ ...press(), key: 'Tab' });
  game.handleCommandPaletteShortcut(event);
  assert.equal(game.careerCalendarDateIso, day, 'a button reached with the keyboard keeps Space');
});

test('the dock buttons tell screen readers about Space, without a label on screen', () => {
  assert.doesNotMatch(appTemplate(), />Space</);
  assert.equal(appTemplate().match(/\[attr\.aria-keyshortcuts\]="continuesTime\(step\) \? 'Space' : null"/g)?.length, 2);
});
