# Fans (GPD-124)

**Why.** Every team had a fan score, but only campaigns and sponsor work moved it. Now results, loyalty and drivers move it too. Source: the Penpot board "GPD-124".

## How it works

- "Fans" is a page under Finances: the score, what moved it this season, whom the fans come for, and what letting the favourite go would do.
- Win +4, podium +3. When the car should finish there anyway: +2 and +1. Three races in a row without points: −3.
- Extending the favourite +3, the other driver +1, once a season each. A well-known new driver: up to +5.
- Campaigns and sponsor work count as before. All gains get smaller above 50.
- A driver's share follows his rating, his results for you and how often you extended him.
- When a driver leaves, 40% of the fans who came for him go too. It is half of that when a rival takes him or he chooses to leave.
- A release or a move to a rival counts at once. A contract that runs out counts after the season, because you can still change your mind.
- Letting the favourite go also brings an angry letter and costs 5 satisfaction with every sponsor.
- Sponsors: 30 extra fans make a new offer about 8% better. At 50 nothing changes.
- The fans belong to the team: in a new job you start at 50.
- The home race page shows which part of your fans come for the home driver.

`checkFans` compares the drivers with what the fans last knew. It runs every day, after a race, after a release and around the start of a season, so every contract route is covered in one place.

## Approaches

1. **One score, with shares worked out from existing data (chosen).** Only the score, this season's list and what the fans last knew of each driver are saved.
2. A separate fan base for each driver. More precise, but much more to keep in balance.

## Left out

Fans of rival teams, ticket sales and the lower leagues. Penpot says "sell"; the game cannot sell drivers, so the page says "let go".
