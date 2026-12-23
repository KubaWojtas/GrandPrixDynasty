# Brainstorm

The place to think out loud about what Grand Prix Dynasty does next. Ideas start here, get a GPD number once we agree on them, and move to "Done" when they are merged into develop.

## Open tickets

Agreed earlier, not built yet. Roughly in the order we planned them.

| Ticket | Idea | Notes |
| --- | --- | --- |
| GPD-37 | Staff profile | A popup for everyone with a name who is not a driver: your staff, people to hire, rival staff and scouts. Tabs: Overview (short biography), Contract and History (jobs before and with you). |
| GPD-31 | Compare a driver's profile with your own drivers | From the driver profile, side by side. |
| GPD-24 | Team profile | A popup like the driver profile. Tabs: Overview, Drivers and staff, Money and sponsors, History and you. Includes real team history (titles, wins). |
| GPD-38 | Friday practice with a choice | See the brainstorm below. |
| GPD-39 | Relationships only from real stories | A relationship with a driver of another team only shows when there is a story: former teammates, touching on track twice, four fights for points in one season, a title fight late in the season, or a known real friendship or rivalry. A single close finish or a single touch no longer shows. Everything fades back to neutral in about two seasons. |
| GPD-18 | Media and news panel | Transfer news moves out of the inbox. |
| GPD-23 | Agents ask for a few days to review an offer | Drivers and staff, like real negotiations. |
| GPD-25 | Drivers retire and can come back years later | For example retiring at 28 for family reasons, returning at 32. |
| GPD-26 | Retired drivers return as staff | Links to GPD-25. |
| GPD-19 | Monaco needs two stops | Mandatory two-stop rule. |
| GPD-20 | Sprint weekends like real F1 | 6 weekends, sprint qualifying, points for the top 8. |
| GPD-21 | Season-end overview in the new look | |
| GPD-22 | Balance | Board too lenient, McLaren wins about 9 of 10 seasons. Agree a direction first. Claude's top pick: a dynasty needs rivals that catch up through rule changes and spending, and a board whose patience can run out. |

## Ideas without a ticket yet

- **Driver traits.** A driver can have several traits and learn new ones over a few months. Drivers whose stats suit a trait learn it faster. (From Ideas.md.) Traits such as rain master, tyre whisperer, first-lap hero or cracks under pressure show on the profile and come back in team radio and race events, so you see them at work.
- **Friday practice with a choice.** Before qualifying, pick a programme per car: setup work, tyre long runs or rain data. Setup work gives a small pace gain, long runs make the strategy estimates more accurate. One real decision per weekend that feeds the race plan.
- **Rivalries that grow over a season.** Two drivers who keep meeting on track or collide build a rivalry. It changes morale, press questions and how hard they fight each other. Rivalries between teammates make team orders matter more. Builds on the relationships from GPD-33.
- **Race highlights after the flag.** A short timeline of the key moments (start, passes, stops, incidents) that you can replay on the live track map from GPD-36, so you see why you won or lost.

## Done

GPD-1 to GPD-17, GPD-27 (live race map, built in GPD-36), GPD-28 to GPD-30, GPD-32 (2027 start season), GPD-33 to GPD-36.

## Current brainstorm

_Topic:_ Friday practice with a choice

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
- Only the engineer's report for now, no practice times table.
- Rival teams run programmes too, and they work for them the same way: setup work makes them quicker, qualifying runs only on Saturday.
- The engineer's report says in words what the rivals seemed to do ("Ferrari looked very quick, but they were on low fuel"). That read can be wrong: a team on qualifying runs looks faster on Friday than it will be on Sunday.

_Later:_

- A practice times table, where the rivals' programmes show in their Friday times.
