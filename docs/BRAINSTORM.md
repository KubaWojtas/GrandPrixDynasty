# Brainstorm

The place to think out loud about what Grand Prix Dynasty does next. Ideas start here, get a GPD number once we agree on them, and move to "Done" when they are merged into develop.

## Open tickets

Agreed earlier, not built yet. Roughly in the order we planned them.

| Ticket | Idea | Notes |
| --- | --- | --- |
| GPD-55 | Login and cloud saves with Firebase | Own login design in Penpot first. Firebase Authentication and Firestore replace the Spring Boot backend for players. Automatic sync between devices is a later ticket. |
| GPD-25 | Drivers retire and can come back years later | For example retiring at 28 for family reasons, returning at 32. |
| GPD-26 | Retired drivers return as staff | Links to GPD-25. |
| GPD-20 | Sprint weekends like real F1 | 6 weekends in 2026 and 10 in 2027 (Bahrain, Australia, Japan, Monaco, Canada, Great Britain, Italy, Brazil, Qatar, Abu Dhabi), sprint qualifying, points for the top 8. |
| GPD-21 | Season-end overview in the new look | |
| GPD-22 | Balance | Board too lenient, McLaren wins about 9 of 10 seasons. Agree a direction first. Claude's top pick: a dynasty needs rivals that catch up through rule changes and spending, and a board whose patience can run out. |
| GPD-76 | Create your character | Before a career starts you make a manager with a style and ten stats: Negotiating, Sponsors, Engineering, Setup work, Race calls, Driver coaching, Youth, Scouting, People and Board. Each stat changes something in the game. Penpot design first. |
| GPD-77 | Your own new team in the career | Start with a team you make yourself instead of an existing one. Penpot design first. |
| GPD-78 | Start a career unemployed | Begin without a team and wait for job offers. Best after GPD-65, when small teams can hire you. Penpot design first. |
| GPD-79 | Car pages in the pit wall style | Penpot design approved on 2026-12-26. The Development and Rules tabs change with GPD-84, so build those after GPD-85. Five tabs instead of six: Car, Development, Rivals, Rules, Facilities. Evolution becomes "Fitted this season" on the Car tab. |
| GPD-80 | Finances pages in the pit wall style | Penpot design approved on 2026-12-26. Three tabs instead of five: Overview, Sponsors, Transactions. Cash flow and Commitments repeat the Overview. |
| GPD-81 | Season pages in the pit wall style | Penpot design approved on 2026-12-26. Two tabs instead of six: Calendar and Standings (with the statistics). Board and Career move to Team (GPD-92). Regulations is only under Car. |
| GPD-82 | The next race estimate leaves out costs | The estimate counts running the race and salaries, but not the factory staff and the buildings (about €454k a race for Williams), so it looks too good. |
| GPD-83 | A career that starts in 2027 has a manager contract from 2026 | The contract shows 2026 to 2028. It should start in the season the career starts: 2027 to 2029. |

## Epics: new ways to play

Agreed on 2026-12-26. First designs are in Penpot (one page per ticket: GPD-61, GPD-66, GPD-72, GPD-76, GPD-77, GPD-78). Draft mode (GPD-60) is built; the others wait for approval. Every epic starts with its Penpot design, and nothing is built before that design is approved. How each part plays is a proposal until then. Suggested order: character, own team, lower leagues, start unemployed, multiplayer.

### GPD-65: Lower leagues (epic)

Start as team manager in a lower league and earn a move up to F1.

| Ticket | Idea | Notes |
| --- | --- | --- |
| GPD-66 | Penpot design | Choosing a league at the start, how a lower league looks, the move up. |
| GPD-67 | F2 as a playable league | Teams, drivers, calendar, budgets and race rules. Built so that F3 and F4 can use the same system. |
| GPD-68 | Moving between leagues | Job offers from other leagues, building on the job offers and manager reputation the career already has. |
| GPD-69 | F3 | On the system from GPD-67. |
| GPD-70 | F4 | On the system from GPD-67. |

### GPD-71: Multiplayer (epic)

Play the career with other people. Needs accounts and cloud saves first (GPD-55).

| Ticket | Idea | Notes |
| --- | --- | --- |
| GPD-72 | Penpot design | Inviting friends, the lobby, waiting for other players. Time moves when everyone is ready. An assistant takes over for a player who is away; the host sets after how long (24 hours to start with, or never) and the other league rules. |
| GPD-73 | Compare draft seasons with friends | A small first step. Needs GPD-60. |
| GPD-74 | A shared career online | One world for several players, each with their own team. |
| GPD-75 | Race weekends together | Everyone is ready before the race runs, and all players see the same race. |

### GPD-84: Two cars, one team (epic)

Agreed on 2026-12-26: a new way to develop the car. Each month you divide the engineers and the wind tunnel time between this year's car and next year's car. This replaces buying levels and packages. The numbers below are proposals until the design (GPD-85) is approved.

| Ticket | Idea | Notes |
| --- | --- | --- |
| GPD-85 | Design | A written design with the numbers, and new Penpot screens for Development, Rules, Staff and "Your job". Also decides how old saves move to the new system. Nothing else in this epic starts before it is approved. Written and approved on 2026-12-30: `docs/superpowers/specs/2026-12-30-car-development-design.md`. All screens are drawn. Rules, Staff and "Your job" (boards 8 to 13 on the Penpot page "GPD-79 Car") were approved on 2026-12-30. |
| GPD-105 | Seconds instead of points, and a wider field | One car point is worth 0.07 s a lap, so the best and the worst car start about 1.3 s apart. Every screen and mail shows seconds. The Car and Rivals tabs follow the new Penpot screens, and Evolution became "Fitted this season". Built on `features/GPD-105`, not merged. Open: Mercedes wins 84% of the titles in the first three seasons; measure again with GPD-88. |
| GPD-86 | Divide the work between two cars | Two sliders under Car, Development: engineers and tunnel runs for this year's and next year's car. A choice starts on the first day of the next month. Next year's car gets the work over the winter and can turn out better or worse. The rebuild after a big rule change is gone. Rivals follow the same rules. Built on `features/GPD-86` (on top of GPD-87), not merged. |
| GPD-87 | Ten parts: safe, normal or bold | Ten kinds of part with a gain in seconds replace the levels and packages. Per part you choose the risk, and four can be made for reliability. Corner and straight parts depend on the track, weight saving stops at the minimum, and rivals follow the same rules. The Development tab and the risk window follow the Penpot screens. Older careers keep their car, and unfinished work is paid back. Built on `features/GPD-87` (on top of GPD-105), not merged. Open: Mercedes still wins 85% of the titles; GPD-88 has to bring the field together. |
| GPD-88 | Wind tunnel time by championship place | As in real F1: 70% for the champion, 5% more for each place, up to 115% from tenth place, counted again on 1 July and for the new season. Built together with GPD-86. Mercedes now wins 74% of the titles in the first three seasons (85% before) and 42% in the fourth. |
| GPD-89 | Four new technical roles | Head of aerodynamics (aero parts, use of tunnel time), chief designer (chassis parts, next year's car), head of power unit (engine parts, reliability), factory manager (build speed, failed tests). Hiring, contracts, salaries and old saves included. Needs GPD-86. **Built on `features/GPD-89`, not merged.** A rating of 60, or an empty job, changes nothing. Above that every point helps a little. For a team that buys its engine, the head of power unit only improves the gearbox and reliability. |
| GPD-90 | Head of strategy | A fifth new role, for race calls and pit stops. Does not need the other tickets of this epic except GPD-85. **Built together with GPD-89 on `features/GPD-89`, not merged.** It makes pit stops shorter and lowers the time lost in traffic after a stop. |
| GPD-91 | The real rule changes up to 2030 | 2027 and 2028: small engine changes (combustion and electric about 58/42, then 60/40). 2030: a 2.1-litre turbo V8 with much less electric power, and lighter cars, so engine, aero and chassis change together. After 2030 the game makes up a big change every four to five years. Replaces the random big change every two to four years. The FIA wants the 2030 chassis rules ready by the end of 2027, so those details are still unknown. Best after GPD-86, so you can start early on the 2030 car. **Built on `features/GPD-91`, not merged.** The Season page keeps a short list of the rules with a link to Car, Rules. A change that an older save already announced still comes. In 55 test careers the field stays about 1.2 s wide in 2030, and Mercedes wins that title in 29% of them. |
| GPD-92 | "Your job" tab in Team | Four views: The board, Reputation, The story and Records. The board view follows Penpot board 10: the places that meet the target, four season plans, your contract with job offers, and the owner. Season keeps Calendar, Standings, Statistics and Regulations. A new career now also starts with a new contract from its first season. Built on `features/GPD-92` (on top of GPD-86), not merged. |

Suggested order: GPD-85, 105, 87, 86, 88, 89, 91. GPD-90 and GPD-92 can go at any time after GPD-85.

## How the templates are organised (GPD-40)

One template of about 400 KB was too large for Angular to type-check. Every page now has its own component in `src/app/pages`, and `app.component.html` is only the frame (dock, header and one element per page).

- A page component sits on its existing element through an attribute selector, for example `<section class="home" *ngIf="…" gpdHome [g]="this">`, so the page keeps the same elements and CSS.
- The page reads the game through `g` (`g.seasonYear`, `g.navigateDock(…)`). A value the parent narrowed or named, such as `profile` or `flow`, comes in as an input.
- New UI goes into a page component, or a new one, never back into `app.component.html`. `tests/app-template-split.test.cjs` keeps the main template under 20 KB and every page under 60 KB.
- Source-reading tests use `appTemplate()` from `tests/helpers/app-template.cjs`, which puts every page back on its element.

## Ideas without a ticket yet

- **Agents as people with several clients.** One agent represents a few drivers. Treat him well and all of them answer faster and give way more; push, decline or let offers lapse and it costs you with all of them. (Follow-up to GPD-23.)
- **Form counts while you wait.** A podium during the waiting days raises what he asks, a crash lowers it. (Follow-up to GPD-23.)
- **Free agents in mid-season through talks too.** Today they sign at once at their listed price; they would answer within a day or two, like everyone else. (Follow-up to GPD-23.)

- **Driver traits.** A driver can have several traits and learn new ones over a few months. Drivers whose stats suit a trait learn it faster. (From Ideas.md.) Traits such as rain master, tyre whisperer, first-lap hero or cracks under pressure show on the profile and come back in team radio and race events, so you see them at work.
- **Friday practice with a choice.** Before qualifying, pick a programme per car: setup work, tyre long runs or rain data. Setup work gives a small pace gain, long runs make the strategy estimates more accurate. One real decision per weekend that feeds the race plan.
- **Rivalries that grow over a season.** Two drivers who keep meeting on track or collide build a rivalry. It changes morale, press questions and how hard they fight each other. Rivalries between teammates make team orders matter more. Builds on the relationships from GPD-33.
- **Race highlights after the flag.** A short timeline of the key moments (start, passes, stops, incidents) that you can replay on the live track map from GPD-36, so you see why you won or lost.
- Multiple saves: keep more than one career and choose which to continue on the home screen. Today a browser keeps one career, and the home screen warns before a new one replaces it. Settle this before the save layout in Firestore (GPD-55), so an account can hold several careers from the start.

## Done

GPD-1 to GPD-17, GPD-27 (live race map, built in GPD-36), GPD-24 (team profile), GPD-31 (compare a driver with your own drivers), GPD-28 to GPD-30, GPD-32 (2027 start season), GPD-23 (agents take time to answer, real transfer rules, a calmer rival grid), GPD-33 to GPD-37 (GPD-37: staff profile), GPD-39 (relationships only from real stories), GPD-40 (the main template split into page components), GPD-38 (the race weekend: FP1 to FP3 with a blind setup, Q1 to Q3, weekend mode, weather per session, the race plan card, two-stop strategies), GPD-43 with GPD-18 (the Continue button and Space, mail spread over the days, the News page, Decline on offers), GPD-44 (only mail that matters), GPD-45 (storylines with memory, the driver who does not want to renew), GPD-46 (six driver storylines), GPD-47 (six car storylines), GPD-48 (five owner storylines), GPD-49 (four staff storylines), GPD-50 (four sponsor storylines), GPD-51 (three academy storylines), GPD-52 (four rare events), GPD-53 (fixes from the review of all mail storylines together), GPD-54 (the game online on Firebase Hosting with a home screen, a calmer start of a career, Continue moves one day), GPD-56 (a new team picker with the real starting budget and sponsor target), GPD-57 (start lights, the reason for every retirement in the race wire, fewer buttons after the race, no Race weekend page outside race week), GPD-58 (the next step only in the dock, retirements as boxes in the race wire, race controls after lights out, a live race that fits a phone), GPD-19 (Qatar tyre limit, shorter races from 2027, heat hazard; Monaco's two-stop rule was real only in 2025 and is left out), GPD-59 (starting mails that explain the pages, Continue passes quiet days, search opens the keyboard on phones), GPD-41 (a smaller AppComponent: unused code and hidden panels gone, getters in their features, agent talks split, no duplicate Finances Reports page; the unused draft mode code stays for later). GPD-60 to GPD-64 and GPD-93 (draft mode: five picks from 2000 to 2026, a season race by race or in one go, and a best score to beat) GPD-94 (website icon), GPD-95 (the draft season in the career look, with the track map after each race), GPD-96 (drivers' standings, the top 10 of every round, and the draft in the middle of a wide screen), GPD-97 (the buttons in the pit pop-up work again), GPD-98 (the pit pop-up in the pit wall style, with a choice of tyres), GPD-99 (driver, staff and team profiles in the pit wall style, and search results that can be clicked), GPD-100 (car packages change the tyre wear of your cars in the race), GPD-101 (drizzle, rain and heavy rain, and a track that dries) and GPD-102 (calm, breezy or strong wind), GPD-103 (scouts only learn about rain from wet races).

## Current brainstorm

_Topic:_ GPD-23, agents ask for a few days to review an offer

_The problem:_ every offer gets an answer the moment you send it. Real talks take time: an agent goes away, compares offers and comes back. Waiting makes an offer a real decision, because something can happen in between.

_What already exists to build on:_

- Contract talks for drivers (market and renewals), staff (hiring and renewals) and sponsors in `contract-talks.feature.ts`. You make an offer, and the reply comes at once: accepted, a counter-offer, or they walk away. The other side has patience, gives way a little each round and can give a final warning.
- Driver agents (`DriverAgentProfile`): a style (relationship, hard bargain, pragmatic, ambition first), competing teams, a risk that talks leak to the press, and a memory of rejected offers and broken promises.
- Continue passes up to seven quiet days (`advanceCareerDays`) and stops for mail and decisions. Inbox mail can carry action buttons.

_First draft:_

- After you send an offer the reply is no longer instant: "Their agent will come back to you in about 3 days." The talk shows as waiting, also on the calendar.
- The reply arrives as an inbox mail on that day, with the same choices as now: sign, answer a counter-offer, or accept that they walked away. Time stops for it, like other decisions.
- How long it takes, in words, never as an exact promise:
  - a generous offer (at or above what they ask) gets an answer the next day;
  - a hard-bargain agent or a star driver takes longer, 3 to 5 days;
  - staff are quicker than drivers, 1 to 2 days.
- While you wait, nothing else can be offered to the same person, but you can withdraw the offer.
- While you wait, the world keeps moving: a rival team can make its own offer, and a driver with competing teams may sign elsewhere. A leak can become a news story.
- "Push for an answer": you get a reply tomorrow, but the agent gives way less and remembers the pressure.
- A race weekend does not stop the clock: a reply can arrive on a Friday.

_Smallest version worth playing:_ the waiting time and the reply by mail for drivers and staff. Rival offers while you wait come in a second step.

_Decided (Kuba):_

- Only drivers and staff take time to answer. Sponsors stay as they are.
- Rival teams can sign a driver or staff member while you wait.
- You can have talks open with several drivers at the same time.
- When a driver is ready to sign, you get a mail. You can accept, decline, or ask him to wait a week.
- A driver or staff member thinks about an offer. If there are rumours that a bigger team wants him (you are Williams, Ferrari is interested), he can wait to see what Ferrari does.
- Later: a contract clause that says he must accept or counter before a date, so he cannot keep you waiting while he talks to another team.
- A young driver can have a preference or an idol, like Verstappen. The chance to drive alongside his idol can win him over from a better team. This could be a clause in the contract talks.

_Claude's proposals, to agree:_

- Asking him to wait a week costs something: his patience drops, and a rival can strike in that week. Otherwise waiting is always the safe choice.
- The rumour is visible in the talk ("Ferrari are said to be interested"), so you can raise the offer or move fast. A hard-bargain agent can make a rumour up to push the price; scouts or press contacts can tell whether it is real.
- The answer-by date is a trade-off: 3 days, a week, or no date. A short date stops him shopping around, but a star driver asks a little more or says no sooner. When the date passes, the offer expires.
- Idols are part of a wider "what he wants" for every driver: money, car strength, the number-one role, and a personal wish (an idol teammate or a dream team). The wish is hidden until a scout report or the first talk reveals it, and counts by itself when he compares offers.
- As a clause, only a promise you control: "you race alongside Verstappen until 2029". It pulls harder, but breaks if Verstappen leaves, and the agent remembers broken promises (`brokenPromises`).

_How it was built:_

- Offers to drivers (market and renewals) and staff are sent; the answer arrives by inbox mail. Sponsors still answer at once.
- Ready to sign: accept, decline, or ask him to wait a week (once). A counter-offer: accept it, make a new offer, or decline. An answered offer stays open for a week, then lapses.
- While you wait: push for an answer (tomorrow, but the agent gives way less) or withdraw. Open talks show on the market page.
- A real rival bid from a bigger team shows as a rumour, and without an answer-by date the driver waits five to nine days for that team. If its package beats yours, he signs there: a new contract with his own team, or a move for next season. A hard-bargain agent can make a rumour up; a scout tells you which it is.
- Answer-by clause: no date, within a week or within 3 days. A date stops him waiting for other teams, but he asks 1 to 3% more.
- Wishes: most young drivers have an idol on the grid, some drivers a dream team. It shows after your first offer or a scout report, and pulls him towards that team. When his idol drives for you, you can promise they race together for the whole contract: a stronger pull, and a broken promise if the idol leaves.
- Rivals also go after your drivers: when a driver's contract runs out this season, a rival can offer him a contract for next season. His agent asks you to match it within a week; if you do not, he signs there and leaves at the end of the season.
- Talks with a replacement can leak to the press. The driver whose seat it is loses morale and trust (less when he is leaving anyway). An answer-by date makes a leak less likely.
- Answer dates and lapse dates show in the calendar, and an answer waiting in the inbox is the next step on Home.
- Code: `domain/agent-talks.ts`, `features/agent-talks.feature.ts`, `talks/agent-talks.component.*`, tests in `tests/agent-talks.test.cjs`.

_The real rules, and the paddock around them (asked for: "very fleshed out"):_

- **Gardening leave.** Staff signed from a rival sit out first: a race engineer about two to four months, a sporting director four to seven, a technical director six months to a year, longer for the best. The signing bonus is paid on signing, the old person in the role stays until the new one starts. You can pay the old team to end the leave early. In real F1 the length is set in each contract, not by one rule.
- **Options, performance clauses and buyouts.** In the offer panel: a team option (he likes it less), a driver option (he likes it), or an automatic extension when he meets his target. Three races from the end the options are decided: a team option comes as a mail, a driver option he decides himself (morale, loyalty, car), the automatic one follows the target. A performance clause lets you end the deal at the season's end when he has less than half his teammate's points at mid-season. A buyout price makes him like the deal more, but a bigger team can pay it and take him next season; the money is yours.
- **Super licence.** A driver who never raced in Formula 1 needs one for a race seat: age 18 and 40 points. Checked for talks and for the quick signing of free agents.
- **Contract Recognition Board.** Only race and reserve contracts are registered. Once a season a rival can claim a high-potential academy junior: sign him to a reserve contract now, go to a hearing (better odds the longer he has been with you), or take €200k and let him go.
- **Rookie Friday practice.** Each car gives its seat to a rookie in two Friday practice sessions a season; a reserve in practice counts. A reminder near the end, and a €250k fine for each session not given. Saves from before this rule are not fined for the season they are in.
- **Agents and personal sponsors.** The agent takes 5 to 10% of the first year's salary on signing, depending on his style. Some drivers below the top bring a personal sponsor that pays each season he races for you.
- **When to announce.** A pre-contract for next season asks: now, at the summer break, or after the last race. Waiting risks a leak each race weekend, which hurts the driver who loses his seat more than an announcement would.
- **Where you meet.** Your motorhome (free, leaks easily), his hotel (€50k), or a private meeting away from the track (€150k, rarely leaks, he feels taken seriously).
- **Journalists.** Three fictional reporters: one usually right, one in between, one who prints anything. True stories come from real talks and deals, the rest is gossip. At the end of the season each story is marked right or wrong, and each reporter gets a record.
- **Press conference.** Sometimes a journalist asks whether you are talking to a driver you are linked with: deny it (if you then sign him this season you are caught out), confirm it (your drivers are not pleased, his camp is), or dodge it.
- **Next season's grid.** A board on the market page with every seat for next season: confirmed, option, new, leaving or open, and the latest rumour per team.
- Code: `domain/transfer-rules.ts`, `features/transfer-rules.feature.ts`, `talks/transfer-board.component.*`, tests in `tests/transfer-rules.test.cjs`.

_After playing five seasons with Williams, Mercedes and Haas:_

- **Paid at signing.** A deal for next season pays the signing bonus (and the release fee for a driver still under contract) when it is signed, so a low budget in January no longer cancels it. Old deals whose bonus is unpaid get a warning two races from the end when the money is short. A paid deal that falls through returns the bonus.
- **No mid-season swaps.** During the season a driver under contract at another team can only join next season. Free agents can still join at once.
- **Signed means signed.** Rival teams leave a driver who signed with you alone in the winter window, and a driver released by his old team in the meantime still joins.
- **Rookie for hire.** A team without a reserve can hire a rookie from the feeder series for Friday practice (€150k a session, once a weekend), so the rookie rule is never a fine you cannot avoid.
- **Rival teams move during the season.** From a third of the season, rival teams agree deals for next season among themselves. Some are announced at once, the rest are kept quiet for a few weeks: those are what the reliable journalists find first. All are out by the last race.
- **Believable gossip.** Made-up stories link a driver with teams near his level, and nobody gossips about a signing that is already public.
- **Silly season.** From the summer break, one mail a week from The Paddock Insider: confirmed moves, the week's rumours, and how many seats are still open.
- **The driver who loses his seat speaks.** When a signing is announced or leaks, the driver losing his seat reacts in the press: gracious (loyal drivers), bitter, or defiant. Bitterness lowers his morale, defiance raises it, and morale moves his pace.
- **A calmer inbox.** An unresolved teammate dispute updates one unread mail instead of sending one every race, and a rival team mocks your form at three races in a row and then every fifth.

_A calmer rival grid, as in real F1 (two or three drivers change team in a winter; none before 2024, about ten before 2025):_

- **Leaders stay.** The stronger driver of a rival team signs for three to five seasons, the second driver for one or two. The leader of a top-four team does not move; another team's leader only moves to a clearly faster car.
- **A number of changes per winter.** Each winter has a number of seat changes by choice: usually two or three, sometimes none, sometimes five. Deals made during the season count towards it. Filling the seat of a driver who retires does not.
- **During the season.** At most two rival deals, never one involving a team leader.
- **No free promotion.** When a driver leaves for another team, his old team signs the best free driver instead of handing the seat to the driver he replaced.
- Measured over five seasons (four careers): on average 1 to 3 drivers change team per winter, before 3 to 9; 0 to 2 of the 10 first team leaders changed team, before 8 or 9.

_Build order:_

- **Step A:** waiting time, several talks at once, the ready-to-sign mail with accept, decline or wait a week, and rivals signing while you wait.
- **Step B:** rumours of rival interest, waiting for a bigger team, and the answer-by date clause.
- **Step C:** what each driver wants, idols, and the teammate promise as a clause.

## Agreed plan: Friday practice with a choice (GPD-38)

_What the player decides:_ how each car spends Friday. Today the weekend goes from briefings straight to qualifying; the only Friday choice is lending a seat to the reserve driver.

_What already exists to build on:_

- Reserve driver outings in practice (`academy-and-reserves.feature.ts`): the race driver loses some confidence.
- Wing level choice and the setup gain from team feedback (`circuit-setup.feature.ts`, `lapPace.setupGain`).
- Wet setup factor, tyre wear setup, the weather forecast and the strategy estimates on the race plan.
- Engine and gearbox wear (GPD-10).

_First draft:_

- A Practice step in the race weekend, before qualifying, with one card per car.
- Pick one programme per car:
  - **Setup work**: a small lap time gain for qualifying and the race, bigger with a driver who gives good feedback.
  - **Long runs**: learn how the tyres really wear here, so the pit windows and strategy estimates on the race plan are more accurate.
  - **Qualifying runs**: a gain for qualifying only.
  - **Wet running** (only when rain is forecast): a better wet setup.
  - **Reserve driver**: the existing reserve outing moves here.
- More laps mean a little more engine wear and a small chance of a spin or a failure that cuts the session short.
- A short engineer's report afterwards: what you learned and how the car feels.
- "Let the engineer decide" for players who want to skip it.

_Smallest version worth playing:_ setup work, long runs and qualifying runs, one report card, effects fed into the setup gain and strategy estimates that already exist.

_Decision:_

- One programme per car for the whole Friday, not one per session.
- The effect is told in words ("the car feels good in the fast corners"), never as a number.
- The engineer's report in words, plus a practice times table where the rivals' fuel loads show in their times.
- A setup finder per driver: front wing, ride height, suspension and brake bias. Practice laps show the window as a green zone, and every driver has his own taste in a car (Verstappen wants a sharp front end and a car that sits low).
- Rival teams run programmes too, and they work for them the same way: setup work makes them quicker, qualifying runs only on Saturday.
- The engineer's report says in words what the rivals seemed to do ("Ferrari looked very quick, but they were on low fuel"). That read can be wrong: a team on qualifying runs looks faster on Friday than it will be on Sunday.

_Later:_

- The reserve driver's outing as a programme in the practice step.

## Agreed plan: mail storylines (GPD-44 to GPD-52)

Agreed 2026-12-24. The goal: mail worth opening, and a career that still brings new stories after ten seasons. Without race reports there are about 40 mails a season, so 400 in ten seasons; a fixed list of events would repeat too soon.

- A story follows from what happened in your career. It has several steps and two to four endings.
- Each mail is put together from a cause, a person and a situation, so the same story reads differently.
- The same story does not return for the same person, and rests for a few seasons for everyone else.
- People remember earlier promises and answers, also from years ago.
- With your own race drivers it is a short back-and-forth of two or three mails, in which he can warm up or get annoyed. An answer that fits his real reason works better, and he can still say no.
- Continue stops for a story that needs an answer. Mail keeps to the two-a-day rule from GPD-43.
- Every storyline ticket is checked by playing ten seasons and counting repeats.

_Order:_ GPD-44, then GPD-45, then drivers and car. The other areas can follow in any order, with the rare events last.
