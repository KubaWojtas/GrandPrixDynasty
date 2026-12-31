# Team radio with character (GPD-120)

Approved on 2026-12-31 from the Penpot page "GPD-120 Team radio". The goal: your drivers talk during the race in their own voice, and only about things that really happen.

## What you see

A card in the header of the live race, below the chips and level with the close-up under the map: who talks, on which lap and why, and what he says. It stays for two laps. It has no buttons and no sound. On a phone it sits above the map.

| He talks when | It uses |
| --- | --- |
| He is close to his first podium for you (3 to 8 laps to go) | Place, laps left, your past races |
| It starts to rain | Weather, the trait "Reads the rain" |
| His rival is within 1.5 s, ahead or behind | Rivalries, gap, tyre age |
| The same car is within 1.5 s behind him for five laps | Gaps |
| He is catching his teammate for three laps | Gaps, the bond between the two |
| He did not finish here last year | Your past races |

## Rules

- One message at a time, the most special first (the order of the table). A driver is silent for five laps after he spoke or asked you something, and speaks once a race about the same thing.
- Nobody talks in the first two laps, under a Safety Car, on the last lap or when he is out.
- The voice (fiery, ice cool, technical, upbeat) follows from the personality he already has.
- No home race: the game does not know where a driver comes from (see GPD-123).

## Approaches

1. **Worked out from the laps driven so far** (chosen): nothing in the save, and the race cannot change.
2. Keep each message in the race: needs a place in the save, for a line that is gone after two laps.

## Parts

- `src/app/domain/driver-radio.ts`: the moments, the lines and the rules. Pure.
- `driverRadio()` in `src/app/features/race-commentary.feature.ts`: gives it the facts, once a lap.
- The card in `src/app/pages/page-header.component.html`, `.pw-radio` in `src/styles.css`.
- `tests/driver-radio.test.cjs`.
