# Race week places (GPD-125)

**Why.** Every Grand Prix felt the same between two races. Source: the Penpot page "GPD-125 Race week places" and the board "GPD-125 Race week places" on "Open tickets".

## How it works

- In the week before a race Home has a row "Your evening" with "Look around". During the weekend the race screen has a button for it until qualifying starts. The page never opens by itself and never blocks anything.
- Each of the 27 Grands Prix of the 2026 and 2027 calendars has a title, a text, a drawing and three choices. The places are in `src/app/domain/race-evenings.ts`, by the key of the circuit profile.
- There are four kinds of choice; a place uses three of them in its own words:
  - Fans: fans +2, and your pit stops are 0.1 s slower on Sunday.
  - Sponsors: satisfaction of every sponsor +2, and your drivers are 0.02 s a lap slower in qualifying.
  - Drivers: morale +2 for both, and the same 0.02 s a lap in qualifying.
  - Crew: pit stops 0.1 s faster on Sunday, and fans -1 or sponsor satisfaction -2. Without sponsors it is always the fans.
- The gain in fans follows the rule for every gain: the more fans you have, the less it is worth. The page shows the real number.
- You can change or take back the choice until qualifying starts. On a sprint weekend that is sprint qualifying on Friday. Pit stops in the sprint are not touched.
- Six drawings (harbour, city, grandstand, forest, desert, coast) take their colours and flags from the place. Countries whose flag is not three plain bands get pennants in their colours.

## Approaches

1. **One table of places with four kinds of effect (chosen).** A new circuit is one more entry, and the page and the race use the same numbers.
2. Own effects per place. More variety, but 27 balances to keep.
3. A mail with a choice. Race week already has enough mail, and it would have no room for a drawing.

## Left out

- The rumour on the first Monaco board: the game has no real rumour to tell there.
- Lower leagues and rival teams have no evenings.
