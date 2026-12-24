# Six driver storylines (GPD-46)

## Why

GPD-45 brought storylines with one story, which a career sees two or three times in ten seasons. Six more stories about drivers make the inbox different from year to year.

## Goals

- Six stories, each started by something that happened in your career, each with two to four endings.
- What you choose has an effect you notice later in the game.
- No new machinery for the player: the same mails, answers, replies and memory as in GPD-45.

**Not in this ticket:** stories about the car's parts (GPD-47), retired drivers coming back to race (GPD-25) or as staff (GPD-26), a new inbox layout.

**What would make it a failure:** a story that contradicts the standings or the garage, one answer that is always right, or so many stories that they become routine.

## The rules stay

All rules from GPD-45 count for these stories too: at most two at once and one per person, three races between starts, never the same story twice for one person, three seasons of rest for others, two races to answer, replies after two to four days. If several stories fit after a race, the one that was used least in this career goes first.

## The stories

**1. He wants to be number one.**
- *Starts when* he is not number one, has at least 20 points more than his teammate after a third of the season, and is not in the last year of his contract (then the story from GPD-45 covers it).
- *You can* give him the status now, promise it if he is still ahead in six races, keep both equal, or tell him his teammate stays first.
- *Endings:* he has the status (his contract changes, and his teammate's morale drops); he waits for your promise; he accepts it; he is angry and rival teams hear about it.

**2. He has lost his confidence.**
- *Starts when* he retired from two of the last four races through a crash or contact, and his morale is under 45.
- *You can* give him time, ask him to drive calmly for a few races, push him, or give him extra simulator work for €250,000.
- *Endings:* he is back (morale up); it takes time (small rise); it gets worse (morale down, trust down).
- What helps depends on his character. A proud driver hates being told to be calm; a team player likes the support.

**3. The teammates fall out.**
- *Starts when* the friction between your two drivers is 60 or higher and they touched on track or fought for the same place in the last three races.
- One of them writes. You can take his side, defend his teammate, bring both together, or set a rule: no fighting between teammates.
- *Endings:* they make peace (friction falls a lot); a cold truce (it falls a little); it gets worse (it rises, and the other driver's trust drops too).

**4. A veteran thinks about stopping.**
- *Starts when* he is 36 or older, or 33 or older with low motivation, in the second half of the season.
- *You can* ask him to stay one more year, offer him a lighter programme, tell him to follow his heart, or ask him to decide now.
- *Endings:* he goes on (he does not retire this winter); he decides after the season (the game's normal odds); this is his last season (he retires in the winter, and you know it in time to find someone).

**5. He wants a say in the car.**
- *Starts when* he has been with you for at least a full season, his loyalty is 60 or higher, and one area of the car (engine, aerodynamics or chassis) is clearly behind the others.
- He asks for the next upgrade in that area. You can promise it, let him work with the engineers, explain your own plan, or say that drivers drive.
- *Endings:* promise tracked (that area gets an upgrade within eight races); he feels heard (motivation up); he is disappointed (motivation down).

**6. A former driver wants to come back.**
- *Starts when* someone who drove for you in this career has no seat or a contract that ends this season, and one of your seats is free or ends this season.
- How he left counts. If he left angry, he does not write. If you kept your promises, he asks for less.
- *You can* invite him for talks, ask why he wants to return, keep him waiting, or decline.
- *Endings:* he is open to an offer, at a lower salary than the market asks; he signs elsewhere; he understands. He never signs by himself: you still make the offer on the driver market.

## Promises

The game checks these itself, as in GPD-45: number one status if he is still ahead after six races (you have until the race after that to give it), and an upgrade in the area he asked for. Kept or broken, he remembers it.

## Approaches

1. **One general conversation with six reasons.** Least work, but all six would read and play the same.
2. **Each story in its own file on the shared engine.** Chosen. The engine from GPD-45 now knows only one story in a few places; it first gets a list of stories, and each story says when it fits, what it writes and what each ending does. GPD-47 to GPD-52 then only add files.
3. **A writing tool with stories outside the code.** Useful with hundreds of stories, too heavy for about thirty.

## Checking

- Tests for each story: it starts from the right numbers and not without them, each ending can be reached and has its effect, and it survives saving.
- `scripts/play-seasons.cjs` for ten seasons with five teams: no rule broken, every one of the seven stories seen across the runs, and on average no more than four stories a season.
- A browser check of each story's first mail at 1440 and 390 px, and an independent review at the end.

## Left to the builder

Exact limits where the numbers above turn out too strict or too loose in the ten-season check, the wording (three versions of each text), and how the six stories are split into commits. Changed limits are named in the final report.

## Changed while building

- **Number one** also starts when he finished ahead of his teammate in at least 70% of the races, because a small team rarely scores 20 points. With equal points the finishing order decides whether he is still ahead.
- **Lost confidence** starts after one crash or contact in the last four races with morale under 50. Two in four races almost never happened. An injured driver does not write it.
- **A former driver** who stops waiting does not talk to you for the rest of the season; the game does not move him to another team. He does not write if he drove for you this season or his trust is under 35.
- Silence never leads to a good ending.
- Taking back number one status counts as a broken promise.
