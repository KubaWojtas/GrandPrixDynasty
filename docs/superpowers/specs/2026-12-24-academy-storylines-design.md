# Academy storylines (GPD-51)

Three stories about your juniors, on the same engine as the other storylines. The user accepted this design in advance on 2026-12-24.

## What there is now

An academy has up to five juniors with a rating, motivation, an agent with a mood, and a road from academy to reserve driver to race seat. Yearly reviews change numbers, but nobody ever tells you what he wants.

## The three stories

| Story | Starts when | Your answers | Endings |
|---|---|---|---|
| A junior demands a seat | he is 18 or older with a rating of 60, and is close to your slower race driver or has been in the academy for two seasons | promise a race seat within two years; make him reserve driver now; promise a Friday practice; ask for patience (he answers: promise the seat after all, or no) | seat promised, reserve driver, practice promised, waits, leaves |
| His agent pushes | the contract is almost over or the agent is unhappy | pay more; promise the next step; talk to the junior yourself; refuse (the agent answers with an offer from another team: accept the money or keep him) | paid, promised, calmed, angry, sold, stays, leaves |
| Two juniors, one place | two juniors within eight rating points of each other | choose one; choose the other; a test day; leave it to them | chosen, decided by the test, at peace, a feud |

- When exactly one of the two reserve places is free, nobody else was promised it and both can take it, the third story is about that place, and the winner gets it. Otherwise it is about the best mechanics and the most time in the simulator.
- **Promises** count: a race seat by the start of the season after next, a reserve place or a Friday practice within eight races. Only promises that can be kept are offered. After a broken seat promise he leaves. A promise is remembered, also when he races for you later.
- **Market page:** each junior shows what you promised him.
- A story does not start for a junior who is on loan, has a planned promotion or an open offer from another team.

## Limits

No story may start for somebody who has left. The average budget may not move by more than €1m a season, and the points may not clearly change.

## Checks

Tests first, ten seasons with six careers in which the player runs an academy, twenty careers with and without the stories, a browser check at 1440 and 390 px, one independent review.

## Changed while building

- A promise counts from the moment you answer, not from his reply. You can keep it in between, and the end of the season does not wipe it out.
- What another team pays for a junior and who wins the test day are fixed when the mail is sent or answered, so training in between changes nothing.
- His agent is paid when the deal is done. If the story stops before that, you pay nothing.
- No story starts for a junior who is in another story or in a dispute with another team, and no dispute starts about a junior who is in a story.
- His agent does not write when the contract has already ended, because the game has its own mail for that, or when you agreed on new terms this season.
- Promises to juniors stay when you change teams, because the juniors come with you.
- A junior does not leave while his promotion to a race seat is planned.
- The save file now keeps agent contracts of up to nine years. The limit was four, which could take away a season that you had paid for.

## Measured

- Six careers of ten seasons, after the review fixes: no rule broken, 3.6 to 4.0 stories a season. All three stories came up.
- Twenty careers of five seasons with and without these stories, before the review fixes: car +0.01 ± 0.08, points -2.12 ± 2.28, budget -€0.31m ± 0.29 a season, no dismissals. Many of these careers have little money and run a small academy, so the effect in a career with a full academy can be larger.
- Browser at 1440 and 390 px, before the review fixes: the three mails, an answer and the promise on the market page, without overflow or page errors.
