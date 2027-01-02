# Draft driver ratings Implementation Plan (GPD-156)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A draft driver is as good as he was in that season, has the ten skills of the career, and counts for more on the track.

**Architecture:** The script that makes the cards works out a rating per season from real results. Skills are not stored: they follow from the name and the rating. Drafts carry a version, so old ones are recognised.

**Tech Stack:** Angular 19, TypeScript, Firestore rules, `node --test`.

**Spec:** `docs/superpowers/specs/2027-01-02-draft-ratings-and-chemistry-design.md`

## Global Constraints

- The lower leagues of the career also use `draftPace`, `quickRace` and `raceFromGrid`. Their results must not change.
- A casual draft shows one rating per driver. The skills are never on screen.
- No existing seed string changes.
- The cards keep their order in the catalogue, because drafts with friends are drawn from it.
- The rules of the database and the site are published together.

## Review Focus

- A draft with friends from before this change: same teams on screen, no result, no error (task 4).
- A draft on your own that was going on: same picks, with the new ratings (task 4).
- An old page that starts a draft with friends: refused by the rules (task 4).
- A driver who only raced a few times that year: his rating stays close to his usual level (task 1).
- A career in a lower league: the same races as before (task 3).

### Task 1: A rating per season

**Files:** create `scripts/season-rating.cjs`; modify `scripts/build-draft-catalogue.cjs`, `src/app/domain/draft-catalogue.ts` (made by the script), `src/app/domain/draft-picks.ts`; test `tests/draft-ratings.test.cjs`.

**Produces:** `seasonRating({ level, duels, points, top }): number`, where a duel is `{ level, grid: [won, lost], race: [won, lost] }` against one team-mate; `DraftCard.before?: number`, the rating a driver card had before.

The rule, per duel: what was seen is the mean for grid and race of `5 * ln((won + 1.5) / (lost + 1.5))`; what was expected is the difference in level, at most 8 either way. The weighted mean of seen minus expected counts for half, and for less below 12 comparisons. Results add `2 * points / top - 0.5`. Together at most 7 either way, and the rating stays between 68 and 99.

- [ ] Test: an even fight between equals with no points gives the level, 0 or 1 lower; beating an equal 15 to 3 raises it by at least 3; 18 to 0 against a much weaker team-mate does not lower it; one single duel moves it by at most 1.
- [ ] Test on the catalogue: Massa 2008 is above Massa 2012; Alonso 2012 is at least 95; at least 60% of the drivers with five or more seasons have three or more different ratings; names, teams and order equal those of `before`.
- [ ] Implement, with the downloads kept in a folder so a stopped run goes on. The season 2026 keeps the ratings of the 2027 grid. Check the ten largest changes by hand.
- [ ] Run `node --test tests/draft-ratings.test.cjs`: all pass. Commit.

### Task 2: Ten skills

**Files:** create `src/app/domain/draft-skills.ts`; modify `src/app/domain/driver-types.ts` (the weights move here from `app.component.ts`, which keeps its field); test `tests/draft-ratings.test.cjs`.

**Produces:** `DRIVER_SKILL_WEIGHTS: Record<DriverSkill, number>`; `draftSkills(name: string, rating: number): DriverSkills`; `draftForm(name: string, rating: number): { oneLap: number; race: number; rain: number }`.

One lap is `qualifying`, Rain is `wetWeather`, and Race is the weighted mean of the other skills except `feedback`. Well-known retired drivers get a fitting type in a table; others get one from their name.

- [ ] Test: for every driver card the weighted skills are within 1 of the rating; the same card always gives the same skills; Jarno Trulli has a higher One lap than Race.
- [ ] Implement, run, commit.

### Task 3: The driver counts for more

**Files:** modify `src/app/domain/draft-season.ts`; test `tests/draft-season.test.cjs`.

**Consumes:** `draftForm`. **Produces:** `draftSeasonPace(driver, car, reliability)` with weights 0.65, 0.58 and 0.06; `quickRace` takes an optional `oneLap`, the pace in qualifying.

- [ ] Test: in one car the weaker driver finishes ahead in 28 to 38% of the races at 99 and 92, 14 to 24% at 99 and 85, and under 8% at 99 and 70.
- [ ] Test: a league season with a fixed seed has the same results as before the change (recorded first).
- [ ] Implement for drafted and real teams, run `tests/draft-season.test.cjs`, `tests/draft-groups.test.cjs` and the league tests, commit.

### Task 4: Drafts from before this change

**Files:** modify `src/app/domain/draft-memory.ts` (`DRAFT_VERSION = 2`), `draft-groups.ts`, `draft-state.ts`, `src/app/account/firebase-groups.ts`, `src/app/pages/draft-friends.component.ts` and `.html`, `firestore.rules`; tests `tests/draft-groups.test.cjs`, `tests/draft-page.test.cjs`, `tests/emulators/groups.test.cjs`.

**Produces:** `GroupDraft.version?: number`; `DraftState.version: number`; `playable(draft: GroupDraft): boolean`.

- [ ] Test: an old draft with friends gives the same teams as before, in `phase` "result" without a season, under "From an earlier version" and "The ratings have changed since, so this draft has no result." Wins are counted over playable drafts only, and the next draft can start.
- [ ] Test: an old draft on your own keeps its picks with the ratings of the catalogue, and goes back to before the season.
- [ ] Test on the emulators: a draft without `version: 2` is refused.
- [ ] Implement, run, commit. Then the full suite, the type check, the build, and a look in the browser at 1440 and 390 wide.
