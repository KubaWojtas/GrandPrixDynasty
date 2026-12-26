# Draft Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A draft season on the home screen: five picks, one simulated season, one score to beat.

**Architecture:** Pure logic in `src/app/domain/` (cards, season, storage), one page component that shows the picks, the ready screen and the result, and a generated card file that loads only when the draft opens. The career code and save are not touched.

**Tech Stack:** Angular 19, TypeScript, `node --test`, Jolpica F1 API (only in the build script).

**Spec:** `docs/superpowers/specs/2026-12-26-draft-mode-design.md`. Look: Penpot page "GPD-61 Draft mode".

## Global Constraints

- One branch per ticket: `features/GPD-62` from develop, `features/GPD-63` and `features/GPD-64` on top. Every commit starts with `GPD-<n>: `. Push and merge only after the user agrees.
- LF line endings. No "Stage N" labels. No coloured line on the left of a box. Text 13px or larger. Plain, calm English.
- `app.component.html` stays under 20 KB. The page uses an attribute selector and `@Input({ required: true }) g!: AppComponent`.
- Draft data lives only under the storage key `gpd-draft-season-v1`. No draft code calls `save()`.
- Check every screen at 1440px and 390px wide.

## Review Focus

1. Browser storage is full or blocked: the draft still plays, only the best score is lost (Task 2).
2. The stored draft is damaged or from another version: start a fresh draft, no crash (Task 2).
3. The card file does not load (offline, first visit): a message with "Try again", not an empty page (Task 3).
4. The team name is empty, very long, or the name of a real team: the season still shows one own team (Tasks 3 and 5).
5. A player with a running career opens the draft: the stored career is the same text before and after (Task 6).

---

## GPD-62: The draft

### Task 1: The cards

**Files:** Create `scripts/build-draft-catalogue.cjs`, `src/app/domain/draft-catalogue.ts` (generated), `src/app/domain/draft-picks.ts`. Test `tests/draft-picks.test.cjs`.

**Interfaces, produces:**

```ts
export type DraftRole = 'driver1' | 'driver2' | 'reserve' | 'engine' | 'principal';
export const DRAFT_ROLES: readonly DraftRole[]; // in pick order
export type DraftCard = { name: string; team: string; season: number; rating: number; color: string };
export type DraftCatalogue = { drivers: DraftCard[]; engines: DraftCard[]; principals: DraftCard[] };
export type DraftPicks = Partial<Record<DraftRole, DraftCard>>;
export function draftRandom(seed: string): () => number;
export function draftOptions(catalogue: DraftCatalogue, picks: DraftPicks, role: DraftRole, random: () => number, not?: readonly DraftCard[]): DraftCard[];
```

`draft-catalogue.ts` exports `DRAFT_CATALOGUE: DraftCatalogue`.

- [ ] **Step 1: Write the failing tests**
  - Every role gets three cards with three different names.
  - With Schumacher 2004 as `driver1`, 200 seeds never offer a Michael Schumacher for `driver2` or `reserve`.
  - `not` (the cards of the first set) never come back after a reroll.
  - The same seed gives the same cards.
  - Catalogue: every season 2000 to 2026 has drivers, engines and principals; every rating is 70 to 99; no name matches `/Team Principal/`; Ferrari 2004 engine is 98; Brawn 2009 has principal Ross Brawn and a Mercedes engine.
- [ ] **Step 2:** Run `node --test tests/draft-picks.test.cjs`. Expected: FAIL, module not found.
- [ ] **Step 3: Write the script.** Per season: round 1 results for the first two drivers of each team, and `constructorStandings.json` for the team's place. Wait between requests. Stop with an error if a season is missing, so a half file is never written. Reuse `historicalDriverRating`, `engineSupplierFor`, `engineVersionName`, `principalFor` and `historicalTeamColor` from `HistoricalDataFeature.prototype` through `tests/helpers/load-ts.cjs`. The script corrects what those get wrong: Brawn (Ross Brawn, Mercedes, `#d6e264`) and Renault up to 2011 (`#ffd800`). Rating by place: `Math.round(98 - 20 * (place - 1) / (teams - 1))`. An engine that several teams used in one season becomes one card, from the best-placed team.
- [ ] **Step 4:** Run the script. Read through the printed list of team, season and principal, and correct wrong names in the script.
- [ ] **Step 5:** Implement `draft-picks.ts`. `draftRandom` uses the same hash and generator as `hash` and `hashRandom` in the game.
- [ ] **Step 6:** Run the test file. Expected: PASS. Commit `GPD-62: Cards for the draft, from the seasons 2000 to 2026`.

### Task 2: A draft that survives a reload

**Files:** Create `src/app/domain/draft-state.ts`. Test `tests/draft-state.test.cjs`.

**Interfaces, consumes:** Task 1. **Produces:**

```ts
export const DRAFT_KEY = 'gpd-draft-season-v1';
export type DraftState = { seed: string; picks: DraftPicks; options: DraftCard[]; rerolled: boolean; teamName: string; seasons: number; best: number | null };
export function newDraft(catalogue: DraftCatalogue, seed: string, best: number | null): DraftState;
export function nextRole(state: DraftState): DraftRole | null; // null: all five picked
export function pickCard(state: DraftState, catalogue: DraftCatalogue, card: DraftCard): DraftState;
export function rerollCards(state: DraftState, catalogue: DraftCatalogue): DraftState;
export function readDraft(storage: Pick<Storage, 'getItem'>): DraftState | null;
export function writeDraft(storage: Pick<Storage, 'setItem'>, state: DraftState): boolean;
```

`seasons` counts seasons run with these picks. Random numbers come from `seed`, the role and whether the set was rerolled.

- [ ] **Step 1: Write the failing tests**
  - Five picks go through the roles in order, then `nextRole` is `null`.
  - A second reroll for the same pick changes nothing; the next pick can reroll again.
  - `pickCard` with a card that is not in `options` changes nothing.
  - Write and read gives the same state with the same three cards.
  - `readDraft` gives `null` for no text, `'{'`, `'[]'` and a state without `options`.
  - `writeDraft` gives `false` when `setItem` throws.
- [ ] **Step 2:** Run it. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement. **Step 4:** Run it. Expected: PASS.
- [ ] **Step 5:** Commit `GPD-62: A draft keeps its picks and cards after a reload`.

### Task 3: The draft page and the home screen button

**Files:** Create `src/app/pages/draft-season.component.ts` and `.html`. Modify `src/app/app.component.ts` (field `draftOpen = false`), `src/app/app.component.html`, `src/app/pages/home-screen.component.ts` and `.html`, `src/styles.css`. Test `tests/draft-page.test.cjs`.

**Interfaces, consumes:** Tasks 1 and 2. **Produces:** `DraftSeasonComponent`, selector `[gpdDraftSeason]`, with `state: DraftState | null`, `loadFailed: boolean`, `load(): Promise<void>`, `choose(card)`, `confirm()`, `reroll()`, `startOver()`, `close()`.

In the main template the home screen shows on `homeScreenOpen && !draftOpen`, and the draft on `draftOpen`. `homeScreenOpen` stays true, so the career shell and its keyboard shortcuts stay off.

- [ ] **Step 1: Write the failing tests**, on the templates and on the component class:
  - The home screen has "Start a draft" in both states (with and without a career), and shows "Your best so far: 531 points" when `best` is 531.
  - After a failed `load()`, `loadFailed` is true; a second `load()` that works clears it. The template then shows "The draft could not load. Check your connection and try again." with a "Try again" button.
  - An empty team name becomes "Draft Racing"; the field has `maxlength="24"`.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Build boards 1, 2, 3 and 5. The card file loads with `import('../domain/draft-catalogue')`. The three cards are buttons with `aria-pressed`. Each light has text ("Picked", "Picking now", "Not picked yet"), so colour is not the only sign. Reuse `ui-btn`, `gpdTopCar` and the road drawing of the team picker. "Start over" asks for no confirmation: a draft is short.
- [ ] **Step 4:** Run `node --test tests/*.test.cjs`, the type check and the build. Expected: all pass, and the card file is its own chunk. Update tests that match the old home screen condition.
- [ ] **Step 5:** Check boards 1, 2, 3 and 5 in the browser at 1440px and 390px, also by keyboard only.
- [ ] **Step 6:** Commit `GPD-62: Draft page with five start lights, opened from the home screen`.

## GPD-63: The season

### Task 4: Simulate a season

**Files:** Create `src/app/domain/draft-season.ts`. Test `tests/draft-season.test.cjs`.

**Interfaces, consumes:** Task 1, `startSeason(2027)`, `paceRating`, `pointsForPosition`. **Produces:**

```ts
export type DraftTeam = { name: string; picks: Required<DraftPicks> };
export type DraftStanding = { name: string; color: string; points: number; wins: number; own: boolean };
export type DraftDriverResult = { name: string; points: number; wins: number; races: number; missed: number[]; place: number };
export type DraftRound = { round: number; race: string; best: number | null; grid: number; reserveFor: string | null }; // best null: both cars out
export type DraftSeasonResult = { place: number; points: number; gap: number; constructors: DraftStanding[]; drivers: DraftDriverResult[]; rounds: DraftRound[] };
export function draftCar(picks: Required<DraftPicks>): { rating: number; reliability: number };
export function simulateDraftSeason(team: DraftTeam, seed: string): DraftSeasonResult;
```

`gap` is the distance to the champion, or for a champion the lead over second. `grid` is the start place of the car with the best finish.

- [ ] **Step 1: Write the failing tests**
  - 24 rounds, 12 teams, and all points together are 24 x 101 = 2424.
  - The same team and seed give the same season; another seed gives another one.
  - The own points equal the points of the two drivers and the reserve together.
  - The reserve has races only in rounds where a driver is in `missed`, and never two drivers miss the same round.
  - A team called "Ferrari" still gives twelve teams and exactly one with `own`.
  - Balance over 300 seeds: a team of five cards rated 98 wins the title in 60% to 95% of seasons; five cards rated 80 never average better than sixth place; 300 random drafts average a place between 3 and 7.
- [ ] **Step 2:** Run it. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement. A car's score is `paceRating(driver, car, reliability)` plus a bell-shaped roll (sum of three, as in `getaway`); the start place comes from its own smaller roll and counts for a small part in the race. A retirement chance follows from reliability. Tune the named constants until the balance test passes; do not change `paceRating`.
- [ ] **Step 4:** Run it. Expected: PASS. Commit `GPD-63: Simulate a draft season against the 2027 grid`.

### Task 5: Lights out

**Files:** Modify `src/app/pages/draft-season.component.ts` and `.html`. Test `tests/draft-page.test.cjs`.

**Interfaces, consumes:** Task 4. **Produces:** `run(): void` and `result: DraftSeasonResult | null` on the component.

- [ ] **Step 1: Write the failing tests:** `run()` does nothing with four picks; with five it sets `result`, adds one to `seasons`, and keeps the highest `best`. The season seed is the draft seed plus `seasons`. After a reload with `seasons` above 0 the same result comes back.
- [ ] **Step 2:** Run it (FAIL), implement, run it again (PASS). The lights go out in one short step, and not at all with reduced motion.
- [ ] **Step 3:** Commit `GPD-63: Lights out runs the season`.

## GPD-64: The result

### Task 6: The result screen

**Files:** Modify `src/app/domain/draft-season.ts`, the draft page and `src/styles.css`. Test `tests/draft-season.test.cjs`, `tests/draft-page.test.cjs`.

**Interfaces, produces:** `draftHeadline(result: DraftSeasonResult): string` and `draftMoments(result: DraftSeasonResult): { round: number; text: string }[]`.

- [ ] **Step 1: Write the failing tests**
  - Headlines: "Champions. 21 points clear.", "Second. 14 points short.", "Second. 1 point short.", and "Champions on wins." when the points are level.
  - Moments: at most three, in round order, chosen in this order: the win from the lowest start place, the first race of the reserve, the first round with both cars out, and the best finish when there was no win.
  - "Same team, new season" keeps the picks and gives another result. "Draft again" gives five empty lights and keeps `best`.
  - With a saved career, a whole draft leaves the text under `SAVE_KEY` exactly the same.
- [ ] **Step 2:** Run it (FAIL), then build boards 4 and 6. On a phone the standings show the five teams around your own, with "Show all 12 teams".
- [ ] **Step 3:** Run all tests, the type check and the build. Check at 1440px and 390px.
- [ ] **Step 4:** Move GPD-61 to GPD-64 to Done in `docs/BRAINSTORM.md` when merged. Commit `GPD-64: Draft season result with standings, rounds and moments`.
