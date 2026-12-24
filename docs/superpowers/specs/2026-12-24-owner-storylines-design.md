# Five owner storylines (GPD-48)

## Why

The owner decides about money and about your job, but today speaks in short notices: a profit share at the end of the year, a building approved or refused. The bigger decisions, a takeover or a sale, only appear after you ask for an investor briefing on the Board page. The owner should come to you, want something, and remember the answer.

## Goals

- Five stories that start from the real situation: the budget, the results, the drivers and how long the owner has been there.
- Money always has a price: a target, a limit or trust.
- An agreement can last longer than one season, and the owner comes back to it.

**Not in this ticket:** the takeover bid for a champion or a broke team (GPD-52), new owners as characters with their own page, changes to how the board judges or dismisses you.

**What would make it a failure:** two offers to buy the team at the same time, free money without a condition, or a story that ends your job without warning.

## The rules stay

At most two stories at once, three races between starts, two races to answer, three seasons of rest for a story. As with the car, the same owner may bring a story again after that rest. Mails carry the name of the ownership group that the Board page shows, and the text says "we".

## What exists already, and how the stories use it

- **Investment offers and the team sale** on the Board page stay. The story about selling uses that same sale: the same buyers, the same price rule and the same result. While one offer is open, the other cannot start.
- **The profit share, building talks and mandate** do not change.
- **Board confidence and investor pressure** are the owner's mood. The stories change those two and add no new score.

## The stories

**1. Money with a condition.**
- *Starts when* the budget is tight, or the team is just short of its season objective.
- *You can* accept, ask for easier terms, or decline. The condition is a place in the championship at the end of the season.
- *Asking for easier terms* gives a second mail: less money for an easier target, or the first offer again as the last word.
- *At the end of the season:* target met, the money is yours and confidence rises. Target missed, the owner takes half of it back, never more than there is in the budget, and confidence falls.

**2. The owner thinks about selling.**
- *Starts when* the same owner has been there for years and the pressure is high.
- *You can* ask them to stay, help to find a good buyer, or stay out of it.
- *Endings:* they stay for at least three seasons; the known sale offer appears on the Board page and you decide there; or they wait a year.

**3. The owner wants a driver you do not.**
- *Starts when* one of your seats is free next season and there is a driver on the market who fits an owner's wish: a famous name, or somebody cheaper.
- *You can* promise to sign that driver, promise to talk to the driver, or explain your own choice.
- *Endings:* a promise is kept when the driver has signed for next season, and otherwise broken. A good explanation can convince the owner, more easily when your results are good.

**4. The owner cuts the budget.**
- *Starts when* results are clearly below the objective, or the owner's own business has a bad year.
- *You can* accept the cut, offer to save on development instead, or fight it with your results.
- *Endings:* an amount leaves the budget now; or you keep the money, but may spend less on the car until the winter; or the cut is off the table. The amount never makes the budget negative, and never takes money that is already promised to parts in the queue.

**5. A plan after a title.**
- *Starts when* you won a championship last season, for teams or drivers.
- *You can* choose what the owner pays for: a better building or a reward for the staff. Or you can ask for no plan at all.
- *The deal:* for three seasons the owner expects a place in the top three in at least two of them. There is a short mail every winter, and a final one after the third season.

## New in the game

- **Agreements with the owner:** what you agreed, the target and the year. They are part of the save, last through the winter, and end when you move to another team or when the team is sold. The new owner mentions it in that case.
- **A lower spending limit for the car** for the rest of one season. The Car page shows the reason next to the limit.
- **The Board page** gets one card, "Agreements with the owner", with the target and how it stands. It only shows when there is one.

## Approaches

1. **Move the existing investor offers into mails only.** Little work, but still the same two events.
2. **Stories on the shared engine that reuse the existing sale and moods, plus agreements.** Chosen.
3. **A full owner character with goals, wealth and a page of their own.** Richer, but a system of its own. The staff and sponsor stories do not need it.

## Checking

- Tests for each story: right start, every ending and its effect, agreements over the winter, saving, a sale or a new employer in the middle, and money that never goes below zero.
- Never two offers to buy the team at once, whichever came first.
- Ten seasons with five teams: no rule broken and every owner story seen across the runs. The same careers with and without the owner stories: the car's rating lead may not move by more than about 0.3 points. The points are reported too, but they vary too much between careers to be a limit.
- How often you are dismissed may not rise clearly because of these stories.
- A browser check of the mails, the Board page and the Car page at 1440 and 390 px, and one independent review at the end.

## Left to the builder

Exact amounts, chances and starting limits, tuned with the checks above and named in the final report; the wording, three versions of each text; the split into commits.

## Changed while building

- **Only the owner decides a sale.** The design said you decide on the Board page, but that page already says that only the owner does, and no code ever ended a pending sale. The owner now decides within some weeks and writes about it, also in older saves.
- **The mails come from the Office of the Owner,** the sender of the profit share and the building talks. The Board page shows no name for the ownership group.
- **All owner stories wait while an offer for the team is open,** and an investor offer that was not answered in its own season lapses.
- **Amounts:** €6m when the budget is tight, €4m just short of the objective, 60 percent of that for the easier target. A cut is 10 percent of the free budget, between €1m and €8m.
- **After the review:** a cut leaves the money for queued parts alone and names what it took. Saving on the car needs money left under the limit and counts from your answer on. A driver who refuses or signs elsewhere ends the question, trying counts, and an automatic replacement does not. The owner offers no money in a year they are short of it. An investor who takes over counts as a new owner.
- **Balance:** nineteen careers of five seasons with the team's own money, each with and without the owner stories. The car was 0.15 stronger in the first nine (uncertainty 0.11) and 0.13 weaker in the ten after the review fixes (uncertainty 0.29, because of one career in which the test player let his best driver go). Nobody was dismissed in either version, but these teams were not in danger, so that says little about a team that is.
