# Car development and facilities in lap time (GPD-85)

Look: Penpot page "GPD-79 Car", the row of boards that start with "GPD-85". Rules, Staff and "Your job" are drawn too (boards 8 to 13) and approved.

## What it is

You develop the car part by part, and everything is shown in seconds a lap. Every month you divide the engineers and the wind tunnel time between this year's car and next year's car. Seven buildings make the work better. This replaces the upgrade levels, the named packages and the car rating on the screens.

## Why

Measured in a new 2027 career with Williams:

- One upgrade level gives 0.016 to 0.022 s a lap. All 15 engine, aero and chassis levels together give 0.28 s.
- A named package gives less than half of its listed gain: the high-downforce floor lists 0.075 s and gives 0.032 s.
- The best and the worst car are 0.41 s apart. In real 2026 qualifying the midfield started at +1.25 s and the last team was at +3.55 s.
- A full simulator gives 0.024 s.

So the player pays millions for something nobody can see, and the screens show rating points that mean nothing on track.

## Lap time

- The game keeps the hidden car rating, because winters, rule changes and rivals are balanced on it. Only its worth changes: one car point is 0.07 s a lap instead of 0.020 s. In 2027 the best and the worst car are then about 1.3 s apart. (The design started at 0.075 s; see the results under the balance check.)
- Drivers keep what they are worth today: 0.0126 s a lap for a point of driver rating.
- Screens never show car rating points. They show a gain ("−0.12 s a lap") or a gap ("0.45 s behind Ferrari"). Reliability stays a number out of 100, because it is not lap time.
- Draft mode keeps its own formula and does not change.

## The ten parts

Numbers are for one normal part, the first of its kind in a season. Money counts towards the €40M cost cap. A full set costs €41.7M and gives 0.65 s, so nobody can build everything.

| Part | Gain | Cost | Tunnel runs | Weeks | Area | Works best |
| --- | --- | --- | --- | --- | --- | --- |
| Floor and diffuser | 0.12 s | €7.4M | 60 | 8 | Aero | Corners |
| Front wing | 0.07 s | €4.4M | 40 | 6 | Aero | Corners |
| Rear wing and active aero | 0.07 s | €4.4M | 35 | 6 | Aero | Straights |
| Sidepods and cooling | 0.05 s | €3.6M | 30 | 6 | Aero | Everywhere |
| Suspension | 0.06 s | €3.8M | 0 | 7 | Chassis | Everywhere, 3% less tyre wear |
| Weight saving | 0.06 s | €3.6M | 0 | 5 | Chassis | Everywhere, 2 kg a step |
| Brakes | 0.03 s | €2.0M | 0 | 5 | Chassis | Everywhere |
| Combustion engine | 0.10 s | €6.6M | 0 | 9 | Engine | Straights |
| Battery and software | 0.06 s | €3.9M | 0 | 6 | Engine | Straights |
| Gearbox | 0.03 s | €2.0M | 0 | 7 | Engine | Everywhere |

Rules:

- **Repeats.** Each further part of the same kind in a season gives 15% less. The price stays the same.
- **Weight.** A car starts the season 0 to 8 kg too heavy. At the minimum weight there is nothing left to save.
- **Track.** A part for corners gives `1 + (downforce − 60) × 0.008` of its gain, with the downforce number the circuit already has: 1.32 in Monaco, 0.56 in Monza. A part for straights uses the power number in the same way. The car's own character, which the game uses today for track fit, comes from the design at the start of the season, so a part does not count twice.
- **Pace or reliability.** Sidepods, combustion, battery and gearbox can be made for reliability instead: 3 points of reliability and no lap time.
- **Three groups.** At most three parts are in the works, each of another kind. The way a part goes through analysis, factory and test stays as it is.

### Safe, normal or bold (GPD-87)

| Choice | Gain | Chance to fail the test | Cost |
| --- | --- | --- | --- |
| Safe | 75% | Half | Same |
| Normal | 100% | About 26% for an average team | Same |
| Bold | 140% | 1.6 times | 25% more |

A failed part goes back to the factory for two weeks, as now. A part that passes gives between 90% and 110% of what was promised.

## Dividing the work (GPD-86)

- On the first day of each month you set two sliders in steps of 10%: engineers and wind tunnel. If you do nothing, last month's choice stays.
- **Engineers on this year's car** decide how fast the analysis goes. At 60% it takes the normal time. The weeks are multiplied by 60 divided by the percentage, but never by less than 0.7 or more than 2. At 0% no new part can start.
- **Tunnel runs** are needed for the four aero parts and are used when a part starts. Runs you do not use are lost at the end of the month.
- A choice starts on the first day of the next month.
- **Next year's car** gains about 0.13 s for the first month in which everything goes to it. The two sliders each count for half, and the tunnel half grows with the team's tunnel time. The more is found, the harder the next tenth is: 30% all season gives about 0.25 s, everything about 0.38 s. Without this limit, giving up every season was the best choice.
- **The real car** turns out between 40% and 160% of what was promised. For your team the technical director and the wind tunnel improve the odds, as they did for the old rebuild.
- In the season before a big rule change, work on next year's car counts one and a half times for the area that changes.
- Work already done on next year's car stays with the team when you change jobs.

### The winter

Today 60% of a season's work flows into the next car. That becomes 40%, and the work on next year's car comes on top. The effect of a big rule change stays as it is. Designs age more slowly (13% instead of 22% towards the average) and every car loses two points of design, because otherwise the field shrank to 0.4 s in eight seasons. The rebuild after a rule change disappears: preparing next year's car takes its place.

## Wind tunnel time (GPD-88)

- A normal team has 160 runs a month. The champion gets 70% of that, every place lower gets 5% more, and tenth place or lower gets 115%.
- The place is taken again for the new season and on 1 July.
- In real life seventh place is 100%, with 320 runs in two months, so these are the real numbers.

## Engines

- Only teams that build their own engine can develop combustion and battery: Mercedes, Ferrari, Red Bull Racing, Aston Martin (as Honda's works team) and Audi.
- Teams that buy their engine get what their supplier makes, at the same race and for free. Their screen says when the next one is expected. They can make their own gearbox.
- A works team may bring one new combustion engine a season.
- **Catching up.** After rounds 6, 12 and 18 the FIA compares the engines. A maker that is 2% to 4% behind the best may bring one more, and a maker that is at least 4% behind two more. One that already got its extra parts gets no more in that season.

## The seven buildings

Each has three levels. The owner still decides, with at most two buildings a season, and buildings still age. Price and building time are for levels 1, 2 and 3.

| Building | Price | Days | What a level gives |
| --- | --- | --- | --- |
| Wind tunnel | €2.8M, €4.2M, €5.8M | 56, 70, 84 | 4% more gain from aero parts, 3 points less chance to fail |
| CFD computer centre (new) | €1.8M, €2.8M, €4.0M | 28, 42, 56 | 8% more tunnel runs. From level 2: a week less analysis for aero parts |
| Factory (new) | €3.0M, €4.6M, €6.5M | 56, 70, 84 | Level 1: two parts in the factory at once. Level 2: a week less in the factory. Level 3: 3 kg a step instead of 2 |
| Suspension rig (new) | €1.6M, €2.6M, €3.8M | 28, 42, 56 | 5% more gain from suspension and brakes, 2% less tyre wear, 3 points less chance to fail |
| Simulator | €2.2M, €3.4M, €4.8M | 35, 49, 63 | 10% more from Friday practice, 2 points less chance to fail for every part. No free lap time any more |
| Engine test bench (new) | €3.2M, €4.8M, €6.6M | 56, 70, 84 | 5% more gain from combustion, battery and gearbox, 3 points less chance to fail. Works teams only |
| Pit crew centre | €1.4M, €2.4M, €3.8M | 28, 42, 56 | 4% faster stops, as now |

Decided while building (GPD-106):

- Weeks are whole, so an analysis that is 8% shorter would do nothing at level 1. The week now comes in one step at level 2.
- That week, and a smaller spread in the quality of new parts, used to come from the wind tunnel. The wind tunnel now gives what the table says. It still helps next year's car a little.
- The wind tunnel, the suspension rig and the engine test bench only help the tests of their own parts. The simulator helps every part.
- An old building helps a little less with everything that is a percentage. What the factory gives does not depend on its condition.
- One season of steady development with every building at the highest level brings 0.56 s instead of 0.42 s for Haas, and 0.60 s instead of 0.50 s for Ferrari (five careers each). With every building at level 1 it is 0.52 s and 0.55 s.

## Rivals

- Rivals follow the same rules: the same parts, prices, cost cap, tunnel time and risks. Their choices follow the philosophy they already have. An aggressive team takes bold parts, a regulation specialist starts early on next year's car.
- Rivals get no buildings of their own. Their normal parts already stand for an average factory, as today.
- The paddock news names the part: "Ferrari brings a new floor".

## Old careers

- The hidden rating moves along unchanged, so the order of the cars stays the same. Gaps on track grow at once.
- Levels and packages that are on the car become part of its design. The game already does this for older saves.
- Parts that are not finished are paid back, to the budget and to the cost cap.
- Buildings keep their level. New buildings start at level 0.
- Promises to drivers about aero, chassis or engine count from the next part in that area.

## How we know it is right

Play at least 50 careers of three seasons and compare them with today's game. All must be true:

- The best and the worst car start 1.3 to 1.7 s apart, and stay between 1.0 and 2.0 s in later seasons.
- An average team gains 0.4 to 0.7 s in a season.
- The team that starts last scores points in at least a third of its seasons.
- No team wins the championship more than 60% of the time.
- Neither "everything on this year's car" nor "everything on next year's car" is the best choice in every season.

If a check fails, we change the 0.075 s first, then the gains.

Results for the wider field (GPD-105), 55 careers of three seasons that start in 2027:

| Check | Before | 0.075 s | 0.07 s and a setup worth more (chosen) |
| --- | --- | --- | --- |
| Best to worst car, start of season 1 | 0.39 s | 1.42 s | 1.33 s |
| Best to worst car, start of season 3 | 0.31 s | 1.15 s | 1.06 s, in single careers as low as 0.69 s |
| A rival gains in a season | 0.11 s | 0.42 s | 0.39 s |
| The slowest car at the start scores points | 85% of seasons | 21% | 35% |
| Titles for the best team (Mercedes) | 62% | 90% | 84% |

A perfect weekend setup is now worth 0.28 s a lap instead of 0.08 s, so a slow team can have a good weekend. The title check fails: Mercedes has the best car and two of the best drivers. A smaller step does not solve it (75% at 0.05 s). Ten parts, tunnel time by championship place and the choice for next year's car have to bring the field together, so this check is measured again with GPD-88.

Results for the ten parts (GPD-87), again 55 careers of three seasons that start in 2027:

| Check | Result |
| --- | --- |
| Best to worst car, start of season 1 | 1.36 s |
| Best to worst car, start of season 3 | 1.02 s, in single careers as low as 0.66 s |
| A rival gains in a season | 0.38 s, just under the goal of 0.4 s |
| A player who develops all year gains | 0.45 s |
| The slowest car at the start scores points | 35% of seasons |
| Titles for the best team (Mercedes) | 85% |

The ten parts change how you develop, not how the field is spread. The title check still fails and waits for GPD-88.

Results with the divided work and the tunnel time (GPD-86 and GPD-88), 55 careers of four seasons that start in 2027:

| Check | Result |
| --- | --- |
| Best to worst car, start of seasons 1 to 4 | 1.36, 1.25, 1.23 and 1.21 s, in single careers as low as 0.63 s |
| A rival gains in a season | 0.36 s, just under the goal of 0.4 s |
| The slowest car at the start scores points | 30% of seasons, just under the goal of a third |
| Titles for Mercedes, seasons 1 to 4 | 95%, 71%, 56% and 42% |

Over the first three seasons Mercedes wins 74% instead of 85%. The goal of 60% is reached from the third season on. The first season follows from the real strength of the cars and drivers in 2027. On a simulated grid, a team that puts everything into one of the two cars always falls back; between 20% and 60% on this year's car does best.

## Approaches considered

1. **Only show seconds, change nothing else.** Quick, but a €5M part would show 0.02 s. That makes the problem visible instead of solving it.
2. **A completely new model in seconds, without a rating.** Clean, but winters, rule changes, rivals, stories and the market all use the rating, so all of them would need new balance at once.
3. **Keep the hidden rating and change what a point is worth (chosen).** One number makes the field wider, and the seasons stay balanced as they are.

## Order of work

1. Seconds on every car screen, and the wider field with the balance test. This can go live on its own.
2. The ten parts with safe, normal and bold (GPD-87), and the old careers.
3. Dividing the work and the tunnel time (GPD-86 and GPD-88).
4. The four new buildings.
5. The engine rules.

## Not included

The new staff roles (GPD-89 and GPD-90), the real rule changes up to 2030 (GPD-91), buildings for rivals, and better starting buildings for top teams.
