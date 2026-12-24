# Storylines with memory, and the driver who does not want to renew (GPD-45)

## Why

After GPD-44 the inbox has 26 to 34 mails a season, all about the team. What is missing is mail worth opening: stories that follow from your own career, take several steps and end differently. A career must still bring new ones after ten seasons.

## Goals

- One system that every later storyline ticket (GPD-46 to GPD-52) can use without new machinery.
- One complete story on it: a driver of yours does not want to renew, and you try to change his mind.
- People remember what you promised and how earlier stories ended, also years later.
- A script that plays ten seasons and counts repeats.

**Not in this ticket:** other stories, stories about staff, sponsors or the owner, and a new inbox layout.

**What would make it a failure:** a best answer that always works, a driver whose reason does not match the season you just played, or the same text twice for people who play on.

## How a storyline works

- After each race the game looks for a story that fits what happened. It must have a real cause in the game's own numbers.
- A story has two or three mails. You answer with one of up to four buttons. The reply comes two to four days later, and Continue stops for it.
- Every reply shows the earlier messages of the conversation under it, so you can see what you said.
- At most two stories run at once, one per person, and a new one starts at most every three races.
- The same story never returns for the same person. For anyone else it rests three seasons.
- If you do not answer within two races, he takes that as an answer, and it counts against you.
- A story ends quietly when its person leaves the team or can no longer be part of it.
- Each step has several texts. The one with the fewest earlier uses in this career is taken first.
- Storylines use their own random seeds, so race results do not change.

## Memory

Every finished story keeps its year, person, cause, your answers and its ending for the whole career. A later mail may refer to one earlier moment that really happened with that person, for example "You promised me this in 2028 too". The memory also counts: a kept promise makes him easier to convince, a broken one harder. The driver page shows finished stories with his other memories.

## The first story: he does not want to renew

**When.** He is one of your two race drivers, his contract ends this season, and no new deal, agreed departure or running talks exist. It starts between one third of the season and eight races before the end, so it is over before the game asks about expiring contracts. He must have a reason:

| Reason | True when |
| --- | --- |
| The car is too slow | He wants titles, and the car is well below his level |
| Money | His salary is clearly under what the market pays for his rating |
| His place in the team | He is number two, or you favour his teammate, while he matches him on points |
| A broken promise | You broke one in this or the last season |
| He does not feel valued | His loyalty or morale is low |

If several are true, the strongest is used. With none, he is simply open to talks and there is no story.

**First mail.** He says that he does not plan to renew, and why.

> "I've decided not to renew. We were promised a faster car and we're still P9."

- Ask what would change his mind
- Make an offer that fits a reason: promise an upgrade, better pay, or number one status (two of these, not always the right one)
- Accept it

**Second mail.** He has warmed up, is unsure, or is annoyed, depending on your answer, his character and your history. If you asked, he tells you what he needs. You can commit to it, offer something smaller, tell him the team comes first, or let him go.

**Last mail.** His answer, with one of four endings:

1. **He is open again.** Contract talks open and he asks for a normal deal.
2. **He is open, on one condition.** The same, but your promise is now tracked.
3. **He leaves on good terms.** He finishes the season, and may be willing to come back one day.
4. **He leaves angry.** As 3, but morale drops and he says so to the press.

An answer that fits his reason works best. It never makes it certain: his character, loyalty and your record with promises also count. The game shows his mood in words, never as a number.

Changing his mind does not sign anything. You still agree the contract in the existing talks. After ending 3 or 4 those talks stay closed, and the seat is open for next season.

**Promises are checked by the game**, not by a button:

- **Upgrade:** a new part reaches the car within eight races, counted on into the next season.
- **Number one status:** it is in the contract you sign with him.
- **Pay:** the contract you sign pays at least what you offered.

Kept or broken, he remembers it, and a broken one hurts his loyalty.

**Old mails it replaces.** While this story runs, and for the rest of that season, the same driver does not send the standard "renewal decision requested", "personal contract request" or review mails.

## Approaches

1. **A fixed list of events.** Simple, but a list of 100 comes round several times in ten seasons.
2. **Loose building blocks.** Much variety, but stories feel random.
3. **Storylines with memory, made from building blocks.** Chosen on 2026-12-24. More work, but the history of each career makes it different.

For the build I choose one shared engine with each story written as data (when it fits, its steps, texts, answers and effects) in its own file. Coding every story separately would be quicker for the first one, and slower and less even for the thirty after it.

## Checking ten seasons

`scripts/play-seasons.cjs` plays ten seasons for a team and seed, answers like a player, and reports per season: the number of mails, the stories with cause and ending, texts that were used twice, and stories that broke a rule. It should finish in about a minute per team, and three teams can run side by side.

For this ticket: no rule broken, no text used twice while an unused one was left, and all four endings seen across the runs.

## Left to the builder

The exact limits for each reason, the wording of the texts (three versions per step and reason to start with), and where the new files go. Old saves load with no stories and an empty memory.
