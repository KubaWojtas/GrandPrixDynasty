# Six car storylines (GPD-47)

## Why

The driver stories (GPD-45, GPD-46) give the inbox people with memory. Mail about the car is still one line: a test failed, rivals brought parts. The car is where most of the money goes, so its choices deserve stories too.

## Goals

- Six stories that start from the real car: its parts, its weak areas, its failures and its rivals.
- Every answer has a price or a risk, in money, time, car levels or reliability, that you can see back in the car and the results.
- A follow-up mail that says honestly what it brought.

**Not in this ticket:** a new development system, two different cars all season, staff who leave or clash as people (GPD-49), changes to the car page's layout.

**What would make it a failure:** a mail about a part that is not on the car, a promised gain the game does not give, or a story that makes one way of developing always the best.

## The rules stay

The rules of GPD-45 count: at most two stories at once, three races between starts, two races to answer, three seasons of rest for a story. One rule differs: a driver tells his story once, but the same technical director may bring a car story again after that rest, about another part of the car.

Mails come from the technical director by name, or from "Technical department" when the post is empty. Staff are described in neutral words.

## The stories

**1. One new part, two drivers.**
- *Starts when* a new part has passed its test. For the first race there is only one of it.
- *You can* give it to either driver, let the points decide, or wait until there are two.
- *What happens:* the chosen car is slightly faster for one race, and after that both cars have the part. The other driver may be annoyed, more so if he is ahead on points. Waiting costs both cars the part for that race.
- *Follow-up* after the race: what the part should bring, and where the car with it and the car without it finished.

**2. Two engineers, two directions.**
- *Starts when* two areas of the car are equally weak and you are not working on either.
- *You can* choose one direction, choose the other, split the work, or let the technical director decide.
- *Endings:* the next part in the chosen area is a week faster and tests better; splitting is safe and brings less. The follow-up says whether the choice paid off.

**3. A flaw in the design.**
- *Starts when* the car had two or more technical failures in the last five races.
- *You can* repair it properly (money under the cost cap), fix the worst of it (cheaper), drive with it, or ask for an investigation first, which gives a second mail with the cause.
- *Endings:* solved (better reliability for the rest of the season), half solved, or it comes back. Driving with the flaw raises the chance of a failure a little until the winter.

**4. A shortcut with a risk.**
- *Starts when* a part is in the factory and you are behind a rival you were ahead of, or close to one in the standings.
- *You can* skip the last checks, run extra tests, or keep to the plan.
- *Endings:* the part is on the car sooner; it is sooner but costs reliability for a few races; or it fails and goes back to the factory.

**5. A rival copies your idea.**
- *Starts when* one of your areas is among the three best on the grid and a rival close to you is weaker there.
- *You can* protest to the FIA (money, may fail), develop further (a faster next part), let it go, or tell the press.
- *Endings:* the protest wins and the rival loses the gain; it fails; or the rival closes part of the gap. The press answer changes reputation, not the car.

**6. The FIA has questions about a part.**
- *Starts when* a named package is on your car and you are in the top five, or after a rival's protest.
- *You can* explain the part, change it yourself, or fight for it.
- *Endings:* it is legal; it is legal after a change that costs a little of its gain; or it must come off the car. No points are taken away afterwards.

## New in the game

- **One car with the new part:** a small lap time gain for one driver in one race weekend, in practice, qualifying and the race. It is part of the save and ends after that race.
- **Temporary reliability:** a small plus or minus with an end date, shown on the car page in the existing reliability line.
- Everything else uses what exists: parts and their stages, car levels, packages, the cost cap, rival cars and reputation.

## Approaches

1. **Only text, no effect on the car.** Quick, but the mails would soon be ignored.
2. **Stories on the shared engine, with two small additions to the car.** Chosen.
3. **Two separate cars all season.** More realistic, but it changes every race, the car page and all rival rules. If you want it one day, it is a ticket of its own.

## Checking

- Tests for each story: right start, every ending and its effect, the end date of temporary effects, saving, and what happens at the season change or with a new employer.
- The cost cap and the budget are never passed.
- Race balance: the same seasons with and without the stories. The team's average points may not move by more than about five percent, so that the stories add choices and not free pace.
- `scripts/play-seasons.cjs` for ten seasons with five teams: no rule broken, all thirteen stories seen across the runs, at most four a season on average.
- A browser check at 1440 and 390 px, and one independent review at the end.

## Left to the builder

The exact amounts, chances and starting limits, tuned with the checks above and named in the final report; the wording, three versions of each text; the split into commits.

## Changed while building

- **One new part** does not wait for the three-race moment after a race: the mail comes on the day the part passes its test, when the race weekend is 1 to 14 days away and the part brings at least 0.3 points of car rating. The answer is due before that race. Until the race is over the part stays in "Parts in the works", so nobody can start the same work twice.
- **Extra preparation** (two directions, or developing further after a copy) counts for the next part of that area within eight races. A clear choice saves a week and lowers the chance of a failed test by 25 percent, the technical department's own choice lowers it by 20 percent, and splitting lowers it by 10 percent for both areas.
- **Reliability:** a repaired flaw brings 4 points until the winter, a partly repaired one 2, and a flaw that stays costs 2. A part without its last checks can cost 4 points for three races.
- **A copy** brings the rival at most one point in that area. This was 1.5, and the flaw cost 3, until the comparison below showed that the stories made the car a little weaker.
- **The FIA** can take the package off the car or let it stay with 5 percent less of its gain. A protest of your own can lead to questions about your car later that season.
- **Race balance:** twenty careers of five seasons, each with and without the car stories: the car was 0.10 points of rating weaker with them (uncertainty 0.05). After the review fixes ten of those careers were played again: 0.18 weaker (uncertainty 0.07). The team's points went up by 7 and 9 percent, most of it from one career, so points vary too much between careers to prove the limit of five percent.
- **After the review:** an open mail says what silence does for its own story; silence towards the FIA changes the part and never removes it. A failed shortcut always costs two weeks. Extra tests are paid once and count at once. Money for an answer that no longer matters comes back with a mail. The one-part story does not start before the last race, with an injured driver or for software, and without a leader there is no choice by results. A head start always saves its week and lasts over the winter. A package that the FIA took off cannot be built again that season.
