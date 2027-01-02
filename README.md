# Grand Prix Dynasty

A multi-season motorsport career management and race simulation game. Take over a constructor, manage drivers, staff, sponsors, facilities and car development, and turn race results into a championship campaign. A casual mode with a historical fantasy draft is also included.

## Run locally

Requirements: Node.js 20.11 or newer, and npm.

```bash
npm install
npm start
```

Open the local URL printed by the Angular CLI (by default `http://localhost:4200`).

`npm run build` makes a production build with the configured bundle-size budgets.

## Put it online

The public site runs on Firebase Hosting (project `grandprixdynasty`). `firebase deploy --only hosting` makes a new production build and publishes it. In PowerShell, use `firebase.cmd`.

## Accounts

Players can play without an account. With one (Google, or an email address and password) they save a career to their account and open it on another device. Saving is a button on the career card: the game does not sync by itself. Firebase is only loaded for players who sign in.

- `src/app/account/`: the sign-in and the storage. `firebase-config.ts` holds the web app of the Firebase project and the address for privacy questions. While that address is empty, accounts are hidden on the public site.
- `firestore.rules`: each player reaches only their own careers, and two devices cannot overwrite each other unseen. Publish them with `firebase deploy --only firestore:rules`.
- `src/app/account/firebase-groups.ts`, `firebase-live.ts` and `draft-group-state.ts`: the live draft with friends. It needs no account: a player without one gets an anonymous sign-in, apart from any account. The project needs "Anonymous" switched on under the sign-in methods.
- On your own computer the game always uses the Firebase emulators, never real accounts. Start them with `npm run accounts` (needs Java 21) next to `npm start`. Everything in them is gone when they stop.
- `npm run test:accounts` checks the accounts, the draft groups and the rules against the emulators.

## Backend (optional: historical data)

The game runs entirely in the browser and autosaves to local storage. The Spring Boot backend in `backend/` serves historical data to a developer's own game. It also holds an older form of accounts and cloud saves that the game no longer uses.

1. Start PostgreSQL, for example with `docker compose up -d`.
2. Set these environment variables for the backend process: `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` and `JWT_SECRET` (at least 32 bytes; generate one with `openssl rand -base64 48` and never commit it). Optionally set `JWT_ISSUER`, `JWT_TTL_SECONDS` and `CORS_ALLOWED_ORIGIN=http://localhost:4200`.
3. Start the backend from `backend/` with Maven on Java 21. Flyway applies the database migrations. The backend refuses to start without a valid `JWT_SECRET`.

The frontend expects the backend at `http://localhost:8080`.

## Cars, cost cap and rule changes

Every car has an engine, an aero and a chassis strength. Together they make the car rating, and the difference between them decides which circuits suit the car. The player and the rivals follow the same rules, in `src/app/domain/car-design.ts`:

- **Cost cap:** a team can spend at most €40M a season on new parts. Wages, drivers and facilities do not count.
- **New parts:** ten kinds of part (`src/app/domain/car-parts.ts`), each with its gain in seconds a lap. You choose a safe, normal or bold version, and four kinds can be made for reliability instead. A further part of the same kind in a season gives 15% less, and corner and straight parts work better at some tracks than at others. Every part goes through analysis, the factory and a test (`src/app/domain/part-development.ts`). Three engineering groups each make one part, never two of the same kind, and the test rig takes one part at a time. So does the factory, until you build it up. About one in three parts fails its first test and goes back for repairs. Rivals have setbacks too.
- **Buildings:** seven buildings with three levels each (`src/app/domain/buildings.ts`): a wind tunnel, CFD computers, a factory, a suspension rig, a simulator, an engine test bench for teams that build their own engine, and a pit crew centre. The owner has to agree in a meeting (`src/app/domain/owner-talks.ts`). Trust, the right argument, the cash and earlier projects decide. At most two a season, and four weeks of silence after a no.
- **Drivers:** a driver only joins a team whose car is close enough to the best one, and two stars do not share a team (`src/app/domain/driver-market.ts`). Rivals follow the same rule.
- **Driver types:** every driver is a type (qualifying specialist, tyre whisperer, rain master, street fighter, the wall, the professor, raw talent or all-rounder) with clear strengths and weaknesses at the same rating (`src/app/domain/driver-types.ts`). Known drivers always keep their own type. All ten skills count for every car: racecraft and defending decide passes, rain skill counts on any wet lap, and the best feedback in a team helps its setup and its part tests.
- **Driver traits:** on top of his type a driver has up to three traits (first-lap hero, reads the rain, tyre saver, hard to pass, cool head, cracks under pressure). He learns them from what he does in races, faster when his skills suit the trait, and can unlearn cracking under pressure. A trait only counts in its own moment; the race wire names it then, and the profile shows what is changing for your own drivers (`src/app/domain/driver-traits.ts`).
- **Rivalries:** a driver with a serious rival in another team is happier when he finishes ahead of him and unhappier behind him. The press asks about the strongest rivalry: backing your driver lifts his morale and raises the tension, asking for calm does the opposite. Friction between teammates decides whether a team order is followed and how much morale it costs.
- **Passing and qualifying:** a car that catches a queue has to pass the cars in it one by one (`settleRunningOrder` in `src/app/domain/race-risk.ts`). In every part of qualifying each driver gets two fast laps and the better one counts. Teams answer a Safety Car once, on the lap it comes out, and fit a tyre for the laps it really has to last.
- **Hidden scores:** professionalism, ambition, pressure, temperament and teamwork, each from 1 to 20 (`src/app/domain/driver-character.ts`). You see only the personality that fits them best, but on track a driver is a mix. A professional driver reaches more of their potential, and good mentoring raises professionalism. A full scouting report mentions what stands out.
- **Awards evening:** after the last race your team gets its prizes (driver of the year, best weekend, pass of the year with a replay, best comeback) and you give one speech (`src/app/domain/awards-evening.ts`). A promised win has to come next season. Only the best pass so far is kept, so saves stay small.
- **Home crowd:** a race in a driver's own country adds half of the full title pressure, so it lifts a cool head and weighs on a nervous one (`src/app/domain/home-crowd.ts`). A podium there is worth extra mood, and the grandstand is louder. The page "His home race" shows what the crowd does to him and why, and you choose how to handle it until qualifying starts.
- **Race week places:** every Grand Prix has an evening of its own, such as the yacht in Monaco or the tifosi at Monza, with a drawing and one small choice: for the fans, the sponsors, your drivers or the crew (`src/app/domain/race-evenings.ts`). It counts when qualifying starts, and every choice also costs something.
- **Personality and mood:** every driver, rivals included, has a character that shows on track (`src/app/domain/driver-mindset.ts`): a hothead goes for more gaps but hits more cars, a future champion is at their best in a title fight, a team player lets a faster teammate through. Mood follows what the car could do and is worth up to about a tenth of a second a lap either way. Teammates in a tense garage fight each other; team orders decide who gives way, unless a proud driver refuses.
- **Damage:** contact comes from real fights for position, running wide or debris, and no two hits are the same (`src/app/domain/car-damage.ts`). A damaged front wing, floor, sidepod, suspension, rear wing or tyre each has its own severity, time loss and side effects. A stop fits a new nose or tyre; the rest stays damaged until the flag. The stewards can punish the driver who caused it.
- **Driver careers:** every winter young drivers grow towards their potential and drivers from 32 decline, faster each year (`src/app/domain/driver-ageing.ts`). Each driver also has a hidden career path: about 15% peak early, and about 10% are late bloomers who keep improving until about 33 and decline later. A full scouting report can hint at it. Three rookies arrive per season; one in eight can become one of the very best. New drivers always get an unused name (`src/app/domain/driver-names.ts`).
- **Winter:** the new car starts without parts. Part of last season's work is in its design, the work on next year's car comes on top, and every car loses some ground, so a team has to keep developing.
- **Two cars at once:** every month you divide the engineers and the wind tunnel time between this year's and next year's car (`src/app/domain/next-car.ts`). Few engineers make new parts slower, and aero parts need tunnel runs. As in real F1, a lower place in the championship gives more tunnel time: 70% for the champion, 115% from tenth place, counted again on 1 July and for the new season. The new car can turn out better or worse than promised.
- **Major rule changes:** up to 2030 the game follows the real plans: small engine changes in 2027 and 2028, and new V8 engines with a new car for everyone in 2030. After that a big change comes every four or five years, announced at least a year ahead. It throws away part of two or three areas of every car. Strong areas lose the most, and teams with the same engine supplier share an engine change. Work on next year's car counts one and a half times in those areas.
- **Eight staff jobs:** a technical director, a head of aerodynamics, a chief designer, a head of power unit, a factory manager, a race engineer, a sporting director and a head of strategy. An empty job counts as a rating of 60, and every point above that helps.
- **Your own team:** instead of an existing team you can build a twelfth one (`src/app/domain/own-team.ts`). You have €40.0M for an engine and two free drivers, and what is left is your budget. The new car is the slowest on the grid, and a stronger engine makes it a little faster.
- **The board:** every winter it sets a goal that fits your new car and last season's result (`src/app/domain/board-goals.ts`). You can aim higher, not lower. After two missed goals in a row you get a final warning, and the next miss costs you the job. A patient board (the one every career starts with) and the board of a team you built each wait a year longer.
- **Managers:** you and every rival team principal have ten stats from 0 to 10 (`src/app/domain/manager.ts`). Five is average and changes nothing. You start with up to 75 points, and each season pays more for finishing, meeting or beating the board's target, winning a race and winning a championship. For rivals, Engineering, Race calls, Driver coaching and People affect their team.
- **Money:** at the end of a season the owners take 70% of the cash above €60M.

`npm run audit:balance` shows in seconds how these numbers shape the grid; `npm run test:giant` checks them in whole careers.

## Tests and audits

| Command | What it does |
| --- | --- |
| `npm test` | Node regression suite in `tests/` |
| `npm run test:career` | Deterministic long-career, multi-season and economy simulation labs |
| `Giant Test.bat` (double-click, Windows) | The same giant test with a menu: quick, normal, big, continue, or open the last report. Every run gets its own folder in `giant-test-results` |
| `npm run test:giant -- --careers 100` | Plays complete ten-season careers with the real game code and reports balance and broken states. 1,000 careers take well over an hour; a stopped run continues where it left off, so use a new `--out <folder>` after changing the game |
| `npm run audit` | Project audit (`-- --json` for machine-readable output) |
| `npm run audit:integration` | Cross-system checks: finance, ownership, season archive, persistence |
| `npm run audit:balance` | 100-seed, 10-season rival and balance diagnostics |
| `npm run audit:release` | Release-readiness checks |
| `npm run audit:cloud-save`, `audit:security`, `audit:cloud-sync` | Backend checks |
| `npm run test:accounts` | Accounts, draft groups and their security rules, in the Firebase emulators |
| `npm run check:release` | All of the above in sequence |

On Windows, if `npm test` reports that it cannot find `tests/*.test.cjs`, run `node --test tests/*.test.cjs` from Git Bash instead.

## Project layout

- `src/app/app.component.ts`: the root component's state (fields) and computed values (getters).
- `src/app/features/`: the component's methods, one file per area of the game (driver market, sponsors, live race, persistence and so on). Each file is mixed into `AppComponent`, and each method runs with `this` bound to the component.
- `src/app/domain/`: pure game rules with no Angular dependencies (classification, finance, pricing, save and load, and more). Tests load these directly.
- `tests/helpers/real-game.cjs`: runs the real game in Node, so a test can play whole races (see `tests/race-engine-behaviour.test.cjs`).
- `src/app/dock/`: the navigation dock components.
- `src/app/app.models.ts`: shared types.
- `scripts/`: simulation labs and audits.
- `backend/`: Spring Boot API for historical data.

## Ideas and next features

Ideas, open tickets and the current brainstorm are in [docs/BRAINSTORM.md](docs/BRAINSTORM.md).

## Known limitations

- Career data lives in the browser's local storage, so clearing browser storage removes the local career. Export a backup, or save the career to an account.
- Accounts have no email verification, and a career does not sync between devices by itself.
- Much of the test suite checks source text rather than behaviour. New logic should go in `src/app/domain/` with behavioural tests.
