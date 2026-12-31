# Race highlights after the flag (GPD-117)

Approved on 2026-12-31. The goal: after the flag you see why you won or lost, in a few key moments that you can replay on the track map.

## What you see

- A third tab, Highlights, between Podium and Debrief: the track map, and next to it the key moments in race order. The archive of the last race shows the same block, so simulated races have it too.
- A line per driver: where he started and finished, and which moment won and cost him the most places.
- A click on a moment replays the lap before, the lap itself and the lap after, two seconds a lap. "Play all" runs through every moment. With reduced motion the cars jump to their place.

## Rules

- At most eight moments. The start and the finish are always there. The others are ranked: your cars first (places won or lost on track, stops, contact, damage, penalties, retirement), then red flags, Safety Cars, rain and a new leader.
- Places on track count only cars that were passed or got past. A rival who stops or retires is not a place won.
- A stop is judged against the rivals who made the same stop within ten laps: who was ahead before the first of the two stops, and who after the second.
- F1 and the lower leagues, the last race only. No sprints and no older races.

## Approaches

1. **Only the laps around the moments** (chosen): a few kilobytes in the save, played by the existing map.
2. Every lap of the last race: replays everything, but makes the save much bigger.
3. A text timeline without a replay: drops what the ticket asks for.

## Parts

- `src/app/domain/race-highlights.ts`: picks the moments and packs the laps, from the lap snapshots and race events. Pure.
- `RaceHighlightsFeature.keepRaceHighlights(race)`: runs at the start of `commitRace`, puts `highlights` on the finished race and takes it off the one before.
- `RaceHighlightsComponent` (in `src/app/pit-wall/`, because two pages use it): the map, the list and the playback.
- Tests: `tests/race-highlights.test.cjs`.
