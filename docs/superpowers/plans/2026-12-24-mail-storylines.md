# GPD-45 build plan: storylines with memory, first story

**Goal:** a storyline engine for GPD-46 to GPD-52, plus one full story on it: your driver does not want to renew.
**Design:** `docs/superpowers/specs/2026-12-24-mail-storylines-design.md` (approved 2026-12-24).
**How:** I build it myself in this session, tests first, on `features/GPD-45`, with one commit per step. When you say start, I first save this plan in `docs/superpowers/plans/`. No push or merge without your OK.

## Rules for every step

- Pure rules go in `src/app/domain/`, game wiring in `src/app/features/`. No stage or build labels.
- Stories use only `this.hash('story|…')` for chance. The existing race seeds stay untouched.
- Text: plain, calm English, 13px or larger, drivers are "he", only data the game has.
- Each step: write the test, see it fail, build, run the full suite and type check, commit as `GPD-45: …`.

## 1. The engine

- New `domain/storylines.ts`: the types `Story`, `RunningStory`, `PastStory` and `StorylineState`, and the functions `canStart`, `pickText`, `restoreStorylines`.
- The state holds running stories, finished stories (never trimmed), text use, promises and a race counter that runs on across seasons.
- Tests: at most two running, one per person; three races between starts; never the same story twice for one person; three seasons of rest for others; least-used text first; a broken or old save gives an empty state.

## 2. The story as data

- New `domain/story-no-renewal.ts`: reasons, steps, texts (three versions each), answers and endings.
- Reasons:
  - **Car:** he wants titles and the car is more than 10 points below his rating.
  - **Money:** he earns under 75% of the market salary.
  - **Place:** he is number two or you favour his teammate, and he has at least as many points.
  - **Broken promise:** in this or the last season.
  - **Not valued:** loyalty under 45 or morale under 43.
- What he needs: an upgrade (car, broken promise), better pay (money, not valued) or number one status (place).
- Tests: every reason starts from real numbers; no reason means no story; the fitting answer works best but can fail; all four endings can be reached; kept and broken promises shift the result.

## 3. Into the game

- New `features/storylines.feature.ts`: `startStoriesAfterRace`, `answerStory`, `processStoryReplies`, `storyIgnored`, `endStoriesFor`.
- Hooks: after a race (`race-finish.feature.ts`, before the mail is spread), each calendar day (`calendar.feature.ts:76`) and the deadline check (`career-mail.feature.ts:58`).
- The first mail comes after one third of the season and with at least 8 races left. Replies take 2 to 4 days, and Continue stops for them. Replies that are due also arrive when you simulate races.
- Saved as `storylines`. A new career clears it. A new job ends running stories and open promises, but keeps the memory.
- Tests with a real career: full story from first mail to ending, save and reload halfway, no answer, driver leaves halfway, new job, old save.

## 4. Contract talks and promises

- While the story runs, he does not open talks: "Answer his mail first." After he decides to leave, talks stay closed and he is marked as leaving, so the last race is not blocked.
- Block every way in: `beginDriverContractNegotiation`, `renewDriverContract`, `agentTalkBlock` and the undo in `toggleDriverDeparture`.
- An upgrade promise counts as kept when a part reaches the car (`car-development.feature.ts:239`) within eight races, also into the next season.
- Pay and number one promises are checked when you sign (`finishContractNegotiation`). The talks screen shows what you promised, so you cannot break it by accident.
- He sends no standard renewal, contract request or review mail for the rest of that season. I also stop the "keep him or invest in the car" mail for him, because it would contradict the story.
- Tests: each promise kept and broken, every way in blocked, no old contract mails.

## 5. Inbox and driver page

- `inbox-page.component.html`: one block for all stories, with up to four answers and the earlier messages below the mail.
- The driver page shows open story promises and finished stories. An angry exit also becomes a News item.
- Tests, then a build and a browser check at 1440 and 390 px.

## 6. Ten seasons

- New `scripts/play-seasons.cjs <team> <seed>`: reports mails per season, stories with cause and ending, repeated texts and broken rules. Three teams run side by side.
- Done when: no rule broken, no text repeated while an unused one was left, and all four endings seen.
- Then one independent review of the whole branch, fixes, and my report to you.

## Extra checks

- **Both drivers' contracts end in the same year:** two stories may run, but not start in the same race.
- **You answer on the last possible day, or simulate to the end of the season:** the story still ends properly.
- **A rival makes an offer for him while the story runs:** the offer waits until the story ends.
- **He is injured or replaced for a race:** the story goes on.
- **Race results:** starting a story must change nothing on track. Your answers can change morale, and through that later results, as morale already does today.
