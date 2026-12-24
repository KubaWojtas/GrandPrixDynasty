# Continue Button, Spread Mail and News Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One Continue button (and Space) that moves time to the next thing that needs the player, mail that arrives over the days after a race, and paddock news on its own page.

**Architecture:** All mail stays in `careerMail`. News is recognised by a pure rule, so old saves need no conversion. A mail that has not arrived carries `arrivesIso`; delivering it removes that field. Everything the player sees reads `inboxMail`; checks against sending a mail twice keep reading `careerMail`. Continue is `advanceCareerDays` with an extra stop rule.

**Tech Stack:** Angular 19, TypeScript, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-24-continue-button-and-mail-design.md`

## Global Constraints

- Branch `features/GPD-43`. Every commit starts with `GPD-43: `. No push or merge until the user says so.
- Never commit `.gitignore`, `.claude/`, `skills-lock.json`; stage files by name.
- LF line endings. No "Stage N" or "Build N" labels. No coloured line down the left edge of a box. Text 13px or larger. Drivers are "he", staff neutral.
- New UI goes into a page component; `app.component.html` stays under 20 KB, each page under 60 KB.
- At most 2 spread mails a day; if the gap is too short, shared evenly. Race report and medical mail arrive on race day.
- Space never starts practice, qualifying or a race.
- Race results for a fixed seed stay the same.
- After each task: `node --test tests/*.test.cjs` (5 TODO tests expected), `npx tsc -p tsconfig.app.json --noEmit`, `graphify update`.

## Decisions added while planning

- Agents' answers and transfer choices made around a race are not held back. They run on a clock of days, so arriving late would shorten the time to answer.
- News is not held back and does not use up the 2 a day.
- The paddock digest is no longer made: each story is its own News item. Digests in old saves still show, in News.
- Press office mail is about the player's own team, so it stays in the inbox.

## Review Focus

1. Races one week apart: all mail still arrives before race week (Task 2).
2. Save and reload with mail on its way: it still arrives, once, on its day (Task 2).
3. "Mark all read" while mail is on its way: that mail arrives unread (Task 2).
4. The player clicks Continue into race week and presses Space again: no session starts (Task 4).
5. "Go to race week" on Home past several arrival days: every mail is in the inbox (Task 3).

---

### Task 1: News page

**Files:**
- Modify: `src/app/domain/career-inbox.ts`, `src/app/features/career-mail.feature.ts`, `src/app/features/calendar.feature.ts` (`clearInboxFilters`), `src/app/features/pit-wall.feature.ts:862`, `src/app/app.component.ts` (334, 343, 1051, 1066-1069, 1147), `src/app/domain/save-load.ts`, `src/app/domain/save-restore.ts`, `src/app/features/persistence.feature.ts`, `src/app/pages/inbox-page.component.html`, `src/app/pages/inbox-page.component.ts`, `src/styles.css`
- Create: `src/app/features/news.feature.ts` (mixed in like the other features), `src/app/pages/news-page.component.ts` and `.html` (selector `[gpdNewsPage]`)
- Test: create `tests/news-page.test.cjs`; update `tests/career-inbox.test.cjs:77`, `tests/weekend-goals.test.cjs:61`, `tests/fixtures/save-field-order.json`

**Interfaces:**
- Produces: `isNewsMail(mail: { category: string; sender: string; action?: unknown }): boolean` in `career-inbox.ts`
- Produces on AppComponent: `get inboxMail(): CareerMail[]` (all mail that is not news), `inboxView: 'inbox' | 'news' = 'inbox'`, `newsSeenKey = ''` (saved), `paddockNews(): PaddockNewsItem[]`, `get hasFreshNews(): boolean`, `openNews(): void`
- Type: `PaddockNewsItem = { key: string; dateIso: string; when: string; source: string; title: string; detail: string }`

- [ ] **Step 1: Write the failing tests** in `tests/news-page.test.cjs`

```js
test('paddock stories are news; own business and decisions are not', () => {
  const news = (sender, category = 'paddock', action) => inbox.isNewsMail({ sender, category, action });
  for (const sender of ['Paddock digest', 'Paddock intelligence', 'Paddock desk', 'Paddock historian', 'Rival scouting network', 'Haas team principal']) assert.equal(news(sender), true, sender);
  assert.equal(news('The Paddock Insider', 'drivers'), true);
  for (const sender of ['Paddock press office', 'Press office']) assert.equal(news(sender), false, sender);
  assert.equal(news('Team principal office', 'board'), false);
  assert.equal(news('Paddock intelligence', 'paddock', { kind: 'rival-review' }), false);
});
test('news is on its own page and never counts as unread mail', () => {
  const game = newCareer('Williams', 11);
  const unread = game.unreadMailCount;
  game.addCareerMail('management', 'Paddock intelligence', 'Test story', 'Body');
  assert.equal(game.unreadMailCount, unread);
  assert.ok(!game.filteredCareerMail.some(mail => mail.subject === 'Test story'));
  assert.equal(game.paddockNews().filter(item => item.title === 'Test story').length, 1);
  assert.equal(game.hasFreshNews, true);
  game.openNews();
  assert.equal(game.inboxView, 'news');
  assert.equal(game.hasFreshNews, false);
  game.clearInboxFilters();
  assert.equal(game.inboxView, 'inbox');
});
test('an old digest shows its stories as news', () => {
  const game = newCareer('Williams', 11);
  game.careerMail.unshift({ id: 'old', seasonYear: game.seasonYear, round: 1, dateLabel: '8 Mar 2026', category: 'paddock', sender: 'Paddock digest', subject: 'Paddock digest · 2 updates', body: '', read: false, digestItems: [{ sender: 'A', subject: 'One', body: 'x' }, { sender: 'B', subject: 'Two', body: 'y' }] });
  const titles = game.paddockNews().map(item => item.title);
  assert.ok(titles.includes('One') && titles.includes('Two'));
});
```

- [ ] **Step 2:** Run `node --test tests/news-page.test.cjs`. Expected: FAIL, `isNewsMail is not a function`.
- [ ] **Step 3: Implement `isNewsMail`.** No action, and either sender `The Paddock Insider`, or category `paddock` with a sender that does not match `/press office/i`. Remove `isDigestMail` and `appendToPaddockDigest`; `addCareerMail` always files its own mail.
- [ ] **Step 4: Add `inboxMail`** and read it instead of `careerMail` at the lines listed above, so counts, filters, the notification centre and the desk skip news. `clearInboxFilters` also sets `inboxView = 'inbox'`.
- [ ] **Step 5: Implement `news.feature.ts`.** `paddockNews()` joins news mail (one item per digest story) and `careerCalendarNews` of kind `news` or `market`, without "Paddock briefing". Newest first, one item per title and date. A mail's date comes from its `dateLabel` ("8 Mar 2026"); an unreadable label counts as 1 January of its season. `openNews()` sets the view, stores the newest key in `newsSeenKey` and saves. `hasFreshNews` is true when the newest key differs from `newsSeenKey`.
- [ ] **Step 6: Save `newsSeenKey`** through save-load, save-restore and persistence. Missing or not a string becomes `''`.
- [ ] **Step 7: Build the view.** Two `ui-tabs` buttons, "Inbox" and "News", at the top of the inbox page. News has a dot with `aria-label="New stories"` when `hasFreshNews`, and no number. The page lists title, detail, source and date in a `ui-card`. Empty text: "No paddock news yet. Stories arrive as the season goes on." Load the UI skills and check the Penpot pit wall style first.
- [ ] **Step 8:** Update the two old digest tests and the save fixture. Run the full checks. Expected: PASS.
- [ ] **Step 9: Commit:** `GPD-43: Paddock and transfer news has its own News page next to the inbox and no longer counts as unread mail`

---

### Task 2: Mail spread over the days

**Files:**
- Modify: `src/app/app.models.ts:87` (`arrivesIso?: string` on `CareerMail`), `src/app/domain/career-inbox.ts`, `src/app/features/career-mail.feature.ts`, `src/app/features/race-finish.feature.ts` (`commitRace`), `src/app/features/calendar.feature.ts` (`processCareerCalendarDay`, `beginCareerOffseason`, line 227), `src/app/domain/save-restore.ts:337`, `src/app/app.component.ts` (`inboxMail`)
- Test: create `tests/mail-arrival.test.cjs`

**Interfaces:**
- Consumes: `isNewsMail`, `inboxMail` from Task 1
- Produces: `spreadArrivalDays(count: number, days: number, perDay = 2): number[]` in `career-inbox.ts` (day 1 is the day after the race)
- Produces: `spreadRaceMail(earlierIds: Set<string>, round: number): void` and `deliverDueMail(): void` in `career-mail.feature.ts`
- `inboxMail` now also leaves out mail with `arrivesIso`

- [ ] **Step 1: Write the failing tests**

```js
test('two a day, or shared evenly when the gap is short', () => {
  assert.deepEqual(inbox.spreadArrivalDays(5, 10), [1, 1, 2, 2, 3]);
  assert.deepEqual(inbox.spreadArrivalDays(6, 2), [1, 1, 1, 2, 2, 2]);
  assert.deepEqual(inbox.spreadArrivalDays(3, 0), [0, 0, 0]);
  assert.deepEqual(inbox.spreadArrivalDays(0, 5), []);
});
```

Then, with `newCareer('Williams', 11, 2027)` and `startNextRace(game, true)` for a whole season:

- `'all race mail arrives before race week, and never twice'`: after each race the report is in `inboxMail`; when `calendarDaysUntilRaceWeekend` reaches 1, no mail has `arrivesIso`; ids and `eventKey`s are unique.
- `'waiting mail is hidden'`: a mail with `arrivesIso` tomorrow is absent from `inboxMail`, `unreadMailCount`, `actionableMailCount`, `filteredCareerMail` and `notificationCenterItems`. After `simulateCalendarDaysTo(tomorrow)` it is first in `inboxMail`, unread, with tomorrow's `dateLabel`.
- `'mark all read leaves waiting mail unread'`: `markInboxRead()`, then deliver; `read` is `false`.
- `'waiting mail survives a reload'`: `saveForReal`, `reopen`, advance; it arrives once. A broken `arrivesIso` in a save counts as arrived.
- `'answers with their own clock are not held back'`: mail with action `agent-reply`, `transfer-choice` or `required-briefing` made in `commitRace` has no `arrivesIso`.
- `'the last race spreads into the off-season'`: after the final race and `beginCareerOffseason()`, 27 days later nothing is waiting.
- `'race results do not change'`: before editing, record the winners of a full season for seed 11 on this branch and assert that list.

- [ ] **Step 2:** Run `node --test tests/mail-arrival.test.cjs`. Expected: FAIL, `spreadArrivalDays is not a function`.
- [ ] **Step 3: Implement `spreadArrivalDays`.** All 0 when `days <= 0`. When `count <= perDay * days`: `floor(i / perDay) + 1`. Otherwise `floor(i * days / count) + 1`.
- [ ] **Step 4: Implement `spreadRaceMail`.** `commitRace` takes the mail ids after its early returns and calls it just before the final `save()`. It takes mail not in `earlierIds`, leaves out news, categories `race` and `medical`, and the three action kinds above, and puts open decisions first. The first day is the later of the race date and `careerCalendarDateIso`; the last is the day before `nextCalendarRaceStartIso`, or 27 days after the last race of the season.
- [ ] **Step 5: Implement `deliverDueMail`.** For each mail with `arrivesIso <= careerCalendarDateIso`: remove `arrivesIso`, set `dateLabel` to that day, move it to the front. Call it first in `processCareerCalendarDay` and at the end of `beginCareerOffseason`.
- [ ] **Step 6:** `markInboxRead` skips waiting mail; `respondToRivalOfferFromAgenda` reads `inboxMail`; save-restore keeps `arrivesIso` only when it matches `^\d{4}-\d{2}-\d{2}$`.
- [ ] **Step 7:** Run the full checks. Expected: PASS.
- [ ] **Step 8: Commit:** `GPD-43: Mail after a race arrives over the following days, at most two a day, and always before the next race week`

---

### Task 3: The Continue button

**Files:**
- Modify: `src/app/features/calendar.feature.ts` (`advanceCareerDays`), `src/app/features/dock.feature.ts:164,207,221,237`, `src/app/app.component.ts`, `src/app/pages/home.component.html:17`
- Test: create `tests/continue-button.test.cjs`; update `tests/career-calendar-time-advancement.test.cjs:12,31,32` and `tests/season-and-calendar-flow.test.cjs:22`

**Interfaces:**
- Consumes: `inboxMail`, delivery by day from Task 2
- Produces: `advanceCareerDays(days:number=1, stopForDecisions=false): void`
- Produces: `calendarStop: { kind: 'dispute' } | { kind: 'mail'; mailId: string } | { kind: 'arrived' } | null` (not saved)
- Produces: `continueCareer(): void` in `dock.feature.ts`
- Dock step keys stay `travel` and `offseason`; both have the label `Continue`

- [ ] **Step 1: Write the failing tests**

- `'Continue stops on the day a decision arrives and opens it'`: put a decision mail with `arrivesIso` in 3 days in `careerMail`; `continueCareer()`; the date moved 3 days, `activeTab` is `inbox`, `expandedCareerMailId` is that mail.
- `'it stops once for each mail'`: leave it open, `continueCareer()` again; the date moved on.
- `'plain mail and news do not stop it'`: the same with a mail without an action; it reaches race week with `calendarStop.kind === 'arrived'` and `activeTab === 'calendar'`.
- `'a dispute stops it and opens the staff page'`: call `game.maybeGenerateDepartmentDispute` through a stub that adds a dispute on day 2; `calendarStop.kind === 'dispute'`.
- `'an agent answer stops it and opens the mail'`: `talkMail(null, ...)` through a stubbed `processAgentReplies` on day 2.
- `'an answer that came with the race does not stop the first day'`: set `agentReplyArrived = true`, call `continueCareer()`; it moves more than one day.
- `'the winter uses the same button'`: in the off-season the label is `Continue`, the hint contains `days to the new season`, and repeated presses reach the next season.
- `'Go to race week goes past decisions'`: three decision mails on different days, `advanceToNextCalendarEvent()`; race week is reached and all three are in `inboxMail`.
- `'the small steps are gone'`: the Home template has no `+1 day` or `+1 week` and still has `Go to race week` and `Go to the new season`.

- [ ] **Step 2:** Run `node --test tests/continue-button.test.cjs`. Expected: FAIL, `continueCareer is not a function`.
- [ ] **Step 3: Extend `advanceCareerDays`.** Clear `calendarStop` at the start. With `stopForDecisions`, also clear `agentReplyArrived`, note the ids of open decisions in `inboxMail` before each day, and stop when a new one is there after it. Order within a day: dispute, new decision, agent's answer (its `mailId` is the newest mail), race week or new season. Without the flag it stops as it does now. The off-season day count must still go down on a day that stops for mail or an answer.
- [ ] **Step 4: Implement `continueCareer()`.** Call `advanceCareerDays` with the flag and the days to race week, or `offseasonDaysRemaining` in the winter. Then: `mail` opens the inbox, clears filters and opens that mail; `dispute` does what the `dispute` step does; anything else opens the calendar. `runDockNextStep` uses it for `travel` and `offseason`.
- [ ] **Step 5:** Set both labels to `Continue`, keep the hints, remove the two Home buttons, update the old tests.
- [ ] **Step 6:** Run the full checks. Expected: PASS.
- [ ] **Step 7: Commit:** `GPD-43: The dock button is now Continue: it moves day by day and stops when a decision, a dispute, an agent's answer or race week arrives; +1 day and +1 week are gone`

---

### Task 4: Space

**Files:**
- Modify: `src/app/app.component.ts:274` (key handler, plus a `window:keyup` listener), `src/app/features/dock.feature.ts`, `src/app/pages/dock.component.html:9`, `src/app/app.component.html:12`, `src/styles.css`
- Test: create `tests/continue-with-space.test.cjs`

**Interfaces:**
- Consumes: `continueCareer()` from Task 3
- Produces: `handleContinueKey(event: KeyboardEvent): boolean` (true when it dealt with the key), `canContinueWithSpace(): boolean`

- [ ] **Step 1: Write the failing tests** with a fake event `{ key: ' ', repeat, target, preventDefault }`, where `target.closest(selector)` is stubbed

- `'Space continues when nothing has focus'`: the date moves and `preventDefault` was called.
- `'holding Space counts once'`: `repeat: true` does not move the date.
- `'Space is left alone while typing or on another button'`: targets matching `input`, `textarea`, `select`, `a`, `button`; the date does not move and `preventDefault` is not called.
- `'Space does nothing with a window or menu open'`: for each of `commandPaletteOpen`, `notificationCenterOpen`, `profilePanelOpen`, `settingsPanelOpen`, `dockFlyoutSection = 'team'`, and an element with `aria-modal="true"`.
- `'Space on the dock button never starts a session'`: in race week the step is `practice`, `q-session`, `qualifying`, `casual-race` or `start-race`; with the dock button as target, `preventDefault` is called on keydown and keyup and no session starts.

- [ ] **Step 2:** Run `node --test tests/continue-with-space.test.cjs`. Expected: FAIL, `handleContinueKey is not a function`.
- [ ] **Step 3: Implement.** The dock button counts as "no other focus" (`closest('.dock-next-step')`). On it, Space is always taken over: it continues if allowed and otherwise does nothing. Stop the default on keyup too, because some browsers click a button on keyup. `canContinueWithSpace()` needs step key `travel` or `offseason` and no open window, menu or search.
- [ ] **Step 4:** Add `<kbd>Space</kbd>` to both dock buttons, only for the two Continue steps, `aria-hidden="true"`, 13px, hidden under `@media (hover: none)`. Set `aria-keyshortcuts="Space"` on the button for those steps.
- [ ] **Step 5:** Run the full checks. Expected: PASS.
- [ ] **Step 6: Commit:** `GPD-43: Space presses Continue, and never starts a session or a race`

---

### Task 5: Say no to a sponsor

**Files:**
- Modify: `src/app/features/career-mail.feature.ts`, `src/app/pages/inbox-page.component.html:78`
- Test: create `tests/decline-sponsor-mail.test.cjs`

**Interfaces:**
- Produces: `canDeclineCareerMail(mail: CareerMail): boolean`, `declineCareerMail(id: string): void`

- [ ] **Step 1: Write the failing tests**

- `'a sponsor proposal can be declined'`: a `sponsor-sign` mail for the first `sponsorOffers` entry; `declineCareerMail(id)`; the action is resolved with result `You turned down <name>.`, the offer is gone from `sponsorOffers`, no contract was added and the budget is the same.
- `'a renewal can be declined and the running deal stays'`: a `sponsor-renewal` mail; after declining, the contract is still there with the same `remainingRaces`; result `You will not renew with <name>. The current deal runs out as planned.`
- `'a declined proposal is not sent again'`: `generateManagementInboxEvents()` makes no new mail for the same sponsor offer or renewal.
- `'only open sponsor mail can be declined'`: false for other kinds and for a resolved mail; `declineCareerMail` then changes nothing.

- [ ] **Step 2:** Run `node --test tests/decline-sponsor-mail.test.cjs`. Expected: FAIL, `declineCareerMail is not a function`.
- [ ] **Step 3: Implement.** A declined offer goes through `withdrawSponsorOffer`. Mark the mail read and save.
- [ ] **Step 4:** Add a `ui-btn` "Decline" next to the action button when `g.canDeclineCareerMail(mail)`.
- [ ] **Step 5:** Run the full checks. Expected: PASS.
- [ ] **Step 6: Commit:** `GPD-43: Sponsor proposals and renewals in the inbox can be declined`

---

### Task 6: Play several seasons, browser check and ticket

**Files:**
- Modify: `docs/BRAINSTORM.md` only if the check changes the scope

- [ ] **Step 0:** Play three seasons with three teams through `continueCareer()` in a throwaway script outside the project, answering mail as a player would. Look for: mail twice, mail about someone who left, decisions that cannot be answered, news in the inbox or own business in News, repeated texts, empty or overfull days, and stops without a reason. Fix what is wrong in this ticket's area with a test for each fix; list the rest for the user.
- [ ] **Step 1:** Build with `npx ng build` through Git Bash and serve it as `CLAUDE.md` describes.
- [ ] **Step 2:** At 1440 and 390 pixels wide: play one race, then press Continue until race week. Check that mail comes in over several days, the opened mail is the one that stopped time, News shows its stories and dot, and nothing is cut off or overlaps the dock.
- [ ] **Step 3:** Press Space on Home, in the search field, with settings open, held down, and right after arriving in race week. Expected: only the first moves time.
- [ ] **Step 4:** Load a save from before this ticket. Expected: all inbox mail is there and its paddock news is under News.
- [ ] **Step 5:** Fix what was found, with a test for each fix, and commit. Delete `tmp-save.json` and `.playwright-cli/`, and stop the server.
- [ ] **Step 6:** Report to the user. GPD-43 moves to Done when it is merged.
