# Memory and anniversaries (GPD-119)

Approved on 2026-12-31. The goal: the game remembers what you did, and says so at the right moment.

## What you see

| When | Example |
| --- | --- |
| Before a race: a "Remember" line on Home, with the next Grand Prix | "Last year here: Oliver Bearman P3. It was your first podium." |
| His 25th, 50th, 100th race for you, and every fifty after that | "Oliver Bearman starts his 50th race for you." |
| After the flag: "To remember" in the Championship panel of the Podium tab | "Oliver Bearman wins for you for the first time." or "Your best result here since 2027." |
| Team record | "5 races in a row in the points: a new record for you." |
| Winter: one mail | The best day, the worst day, first wins and milestone races of the season |

## Rules

- At most one memory before and one after a race; the rarest wins. No memory means no line.
- Before: a milestone race, a win here, a driver's first race for you, then your last visit. After: a first win, a first podium, a points record, then the best result here.
- A first win or a milestone race lifts that driver's morale by 3. Nothing else changes.
- Counted from your career only. A race belongs to its league: Monaco in F2 is not a memory for Monaco in F1. Races for you count over all leagues.
- The game does not keep why a car retired, so a memory says "did not finish", never "crashed".

## Approaches

1. **Worked out from the saved races** (chosen): works in running careers at once, and the save hardly grows.
2. A separate log of memories: could keep reasons such as crashes, but starts empty and makes the save bigger.

## Parts

- `src/app/domain/race-memories.ts`: picks the memory from a list of your races. Pure.
- `RaceMemoriesFeature`: builds that list, gives Home and the Podium tab their line, lifts morale and sends the winter mail.
- `CareerSeasonRecord.raceResults[].own`: who drove for you, kept from now on. Older seasons use the line-up at the end of that year, so those counts can be slightly off.
- Tests: `tests/race-memories.test.cjs`.
