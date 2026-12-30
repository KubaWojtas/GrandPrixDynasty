# Sprint weekends (GPD-20)

Approved on 30 December 2026, with the Penpot page "GPD-20 Sprint weekends".

## The weekend

- Friday: one practice session, then sprint qualifying (SQ1, SQ2 and SQ3). Medium tyres in SQ1 and SQ2, soft tyres in SQ3. It sets the grid for the sprint only.
- Saturday: the sprint, then normal qualifying for Sunday.
- Sunday: the Grand Prix, as on any other weekend.

## The sprint

- About 100 km, live on the race screen or as a result only. No pit stop is needed.
- Before the start each car gets a tyre (Soft, Medium or Hard) and an approach (Attack or Look after the car).
- The first eight score 8, 7, 6, 5, 4, 3, 2 and 1 points, for the drivers and for the teams.
- A sprint win is not a Grand Prix win, and the sprint does not change Sunday's grid. Grid penalties wait for the Grand Prix.
- Afterwards the setup can be changed once more, with what the drivers felt. Damage is repaired at a cost. Engine and gearbox wear carry over.

## Which rounds

- 2026: Chinese, Miami, Canadian, British, Dutch and Singapore.
- 2027 and later: Bahrain, Australian, Japanese, Canadian, Monaco, British, Italian, São Paulo, Qatar and Abu Dhabi.
- A career that already exists gets sprints from its next season.

## How it is built

- The sprint uses the same qualifying and the same race engine, with its own random seeds, so other races do not change.
- The saved `sprintWeekend` holds the plan and the result until Sunday. The Grand Prix record then keeps the sprint, and each driver's points for the weekend include it.
- Casual careers and a simulated season play the sprint with the rest of the weekend.
- With 22 cars, six drop out in Q1 and six in Q2.

## Wear in the sprint

Engines and gearboxes wear at half the normal rate per lap in a sprint. At the full rate ten sprints doubled or tripled the grid penalties of the other teams (27 to 41 in a season, against 10 to 17 without sprints). At half the rate it is 22 to 30.
