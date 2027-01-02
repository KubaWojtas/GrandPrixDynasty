# Several player teams in one world (GPD-136)

**Why.** A shared career (GPD-74) needs one world in which two to eight teams belong to a player. Today the whole game assumes there is exactly one. This ticket changes that underneath. Nobody sees a difference yet: there is no new screen and nothing goes online.

## What is there now

- A career saves 435 fields. They belong to your team (budget, staff, sponsors, mail), to the world (calendar, results, rules), or hold something of both (the driver market, the contracts).
- 60 files ask for the name of your team, and 83 use your own two cars, which run apart from the other cars in qualifying and the race.
- A day, the end of a race and the new year each do your team and the world in one go. Running them twice would also run the world twice.
- Luck comes from the seed of the career. In an experiment the same world with the same team gave exactly the same career after 45 days. With another team in that world 35 fields differed after 45 days, about 29 KB. The grid of drivers was not part of that comparison, and no race was run. 45 days took 9 milliseconds for one team.

## Approaches

1. **Seats (chosen).** Everything that belongs to one team goes together in a "seat". The game sits down in one seat at a time: it puts that team's fields in place, runs the code that exists now, and puts them away again. Pages and rules keep working as they are, and a career on your own is a world with one seat.
2. Give every field a team name, such as `budgets[team]`. Cleaner in the end, but it touches nearly every file at once, and a mistake can break careers that exist now.
3. Let each player keep a whole career and exchange only results. Quick, but two players could sign the same driver, and the worlds drift apart.

## Steps

Each step is a commit of its own, and a career on your own must play exactly as before after every one.

1. **A yardstick.** Before anything changes: record full seasons with fixed seeds (Formula 1, a lower league, a season with a change of team) and compare them after every step.
2. **Sort the fields.** One table says for every field whether it is of the team, of the world, of both, or only of the screen. A test fails when a new field is not in it.
3. **Seats.** Take a team's fields out and put them back. Test: from A to B and back to A changes nothing.
4. **The day.** Split into the world once, then every seat in a fixed order.
5. **What teams share.** The driver market, contracts, staff, sponsors and lineups. The code for rival teams leaves every player team alone. When two players want the same driver, he compares both offers on the same day, so being first in the order gives no advantage.
6. **Qualifying and the race.** Player cars of several teams in one race, each with its own tyres, plan and modes. One result, then the consequences per seat.
7. **The end of the season.** Prize money, board, contracts and the new cars per seat; rules, rookies and the calendar once.

Steps 5 and 6 are the largest and hold the most risk.

## Done when

- The recorded seasons are the same as before, and saves from before this change open.
- A test plays two whole seasons with two player teams, and one with eight. No driver has two teams, every car scores once, the money of each team adds up, and no mail of one team reaches another.
- Changing the order of the seats does not favour a team.

## Left out

- Everything a player sees: lobby, waiting for each other, the online save (GPD-74) and racing together (GPD-75).
- Shared worlds in the lower leagues, changing teams and being without a team. A shared career starts in Formula 1 in 2027, and a dismissed player needs an answer in GPD-74.
- Whether every browser works out a race to exactly the same number. Until that is tested, GPD-74 should let one device work it out and share the result.
