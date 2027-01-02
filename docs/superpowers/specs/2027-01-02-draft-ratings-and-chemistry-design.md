# Driver ratings and chemistry in the draft (GPD-156, GPD-153)

**Why.** Everyone takes the highest rating, so there is nothing to think about. And a weak driver often beats a strong one: in the same car an 85 finishes ahead of a 99 in 31% of the races. Most drivers also have the same rating in every season. The screens follow the clickable design "Draft chemistry design" that was approved on 2027-01-02.

## What the player notices

- A driver is as good as he was in that season. Cards of the same driver from different years have different ratings.
- The better driver finishes ahead clearly more often, but not always.
- People who worked together make the team stronger. Every card shows its effect before you pick, and a line lights up in your team when a link is made.
- In a casual draft a driver card shows one rating and the chemistry. The skills behind it count in the races but are not shown. In a Real draft, which comes later, the card shows One lap, Race and Rain, and a press opens all ten skills.

## The rules

**Rating per season.** It comes from the real results of that season: mostly how he did against his team-mate in qualifying and in the race, and a little from the results themselves. Outliers are checked by hand. `scripts/build-draft-catalogue.cjs` makes the cards, as it does now.

**Skills.** Every driver card gets the ten skills of the career, for both kinds of draft. They average out to his rating with the weights of the career, so the type of a driver never makes him better or worse overall. One lap, Race and Rain are read from those skills.

**Races.** In a casual race qualifying uses One lap and the race uses Race. The driver counts for about 0.65 instead of 0.36 per rating point. Measured in the same car, this is how often the weaker driver finishes ahead:

| Ratings | Now | At 0.65 |
|---|---|---|
| 99 and 92 | 41% | 33% |
| 99 and 85 | 31% | 19% |
| 99 and 78 | 22% | 9% |
| 99 and 70 | 15% | 3% |

**Chemistry**, in rating points for the whole team, so 6 at most:

| Link | Points |
|---|---|
| The two drivers were really team-mates | +2 |
| A driver with his engine or principal from the same year | +2 each |
| An engine or principal from a team he drove for in another year | +1 each |
| Two drivers of 94 or higher who were never team-mates | -2 |

An engine or principal who fits both drivers counts once, for the best link. The reserve makes no links.

Every real team has +2. Without that, chemistry would only make the season easier: measured over 1200 drafts, taking the highest rating every time then wins 59% of the titles, against 43% before chemistry. With it:

| Way to draft | Average place | Titles |
|---|---|---|
| Any card | 4.4 | 9% |
| Always the highest rating | 2.2 | 47% |
| Rating and links together | 2.0 | 52% |

## Approaches

1. **Skills on the card, one rating on a casual screen (chosen).** The Real draft can use the same cards, and a casual draft stays quick to read.
2. Skills only for the Real draft. Less work now, but the cards would have to be made twice and the two drafts would rate a driver differently.
3. The three numbers on every card. Rejected for casual: more to read than a quick draft needs.

## Calls made here, to check while reading

- Rain is not in a casual race, because those races have no weather. The skill is there, and counts in the Real draft.
- Drafts from before this change cannot be worked out again with the new ratings. They keep their teams on screen, without a result. The draft stores which version of the game it was played with, so the rules of the database and the site are published together.
- Who drove where, and who were team-mates, comes from the race results of 2000 to 2026: the same team in the same race. `scripts/build-draft-catalogue.cjs` writes it into the catalogue. An engine that several teams used that year links the drivers of all of them.
- Team-mates count in any year, also when the two cards are from other seasons.
- The values for the driver weight and chemistry were a start. They were tuned until always taking the highest rating wins less often than looking for links, and until the real teams are still worth racing.

## Not in this design

- The Real draft, with qualifying and a race lap by lap (GPD-158).
- Own profiles for the well-known drivers of the career (GPD-157).

## Order

Ratings, skills and driver weight first (GPD-156), then chemistry (GPD-153), because chemistry is tuned on the new ratings.
