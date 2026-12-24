# Rare events (GPD-52)

Four events that a player sees about once in ten seasons, on the same engine as the storylines. The user accepted this design in advance on 2026-12-24.

## The four events

| Event | Can happen when | Your answers | Endings |
|---|---|---|---|
| A fire at the factory | you have a building of level 1 or higher that is not being built | rebuild, together with the insurance; rebuild in half the time for twice the money; ask the owner to pay (if they refuse, you choose again); take the insurance money | rebuilt, rebuilt fast, owner pays, insurance money |
| The engine supplier quits | your team buys its engines from another team | the strongest other engine; the cheapest one; ask them to stay for more money (if they refuse, you choose again) | new strong engine, new cheap engine, they stay, a late and expensive deal |
| A takeover bid | you won a title last season, or the team is nearly broke | support the buyer; support them if they put €8m in the team; ask the owner to say no | sold, sold with money, sold against your advice, owner refuses, buyer withdraws |
| A star offers himself | you won a title last season, or you have been with this team for ten seasons, and a seat is open for next season | sign him; ask for a lower salary (he answers yes or no); say no | signed, signed for less, declined, ignored |

- **The effects are real.** The building loses a level at once. A new engine changes the engine strength of next year's car and shows on the race week page. A takeover brings a new owner, just like a sale. The star gets a contract for next season in the seat that is open.
- **How rare:** every season has a fixed chance per event, one in six for the fire and the engine, one in three for a takeover and one in two for the star, and the last two also need their reason. The same event rests for at least five seasons, and there is one rare event a season at most.
- When the season ends before you answered, you get the insurance money after a fire, or the engine that is left.

## Limits

Over twenty careers of five seasons the average budget may not move by more than €1m a season, and the points may not clearly change.

## Checks

Tests first, ten seasons with six careers, twenty careers with and without the events, a browser check at 1440 and 390 px, one independent review.

## Changed while building

- You pay with your answer, so the same money cannot be spent twice. When the engine supplier refuses your offer, the money comes back.
- The star signs with your answer. Nobody can take him or the seat while his reply is on its way.
- A new engine moves the engine strength of next year's car by three quarters of a point for each point of difference between the two suppliers. That is at most about two points of car rating.
- No event starts when you already agreed to move to another team.
- No takeover bid follows in a season in which the team was sold, and an owner who refused a bid does not talk about a sale for three seasons.
- The star never drove for you before, because former drivers have their own story, and he has no feud with your other driver. His story does not run next to a wish of the owner or a partner for a driver.
- You cannot ask for a new building in the place of the burned one before you decided about the fire.

## Measured

- Before the review fixes, twenty careers of five seasons with and without the events: car +0.01 ± 0.03, points -0.22 ± 0.33, budget -€0.19m ± 0.06 a season, no dismissals.
- Browser at 1440 and 390 px, before the review fixes: the four mails, an answer and the engine line on the race week page, without overflow or page errors.
