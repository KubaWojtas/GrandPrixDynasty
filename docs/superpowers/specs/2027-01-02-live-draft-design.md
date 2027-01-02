# A live draft with friends (GPD-137)

Replaces the separate drafts of GPD-73. The screens follow the Penpot boards "GPD-137" on the page "GPD-72 Multiplayer".

## How it plays

- Two to eight players in a group, joined with a link or a code. Nobody needs an account. The player who has been in the group longest starts each draft; if that player leaves, the next one does.
- The order is drawn by lot and turns around each round: 1-2-3, then 3-2-1. The rounds are first driver, second driver, reserve, engine and team principal.
- Each round shows four cards more than there are players. Everyone sees the same cards, and a picked card is gone. They lie in a random order that is the same for everyone, and are shuffled and dealt at the start of a round (GPD-155). "Show three others" does not exist here.
- A turn lasts 60 seconds. After that the best card left is picked. For someone who left the group that happens at once.
- Once all teams are picked and until the season starts, players choose which of their three drivers is the reserve (GPD-139). A draft on your own has the same choice.
- All drafted teams race in one season. Up to four join the 11 real teams; from the fifth on each replaces the weakest real team, so there are never more than 15 teams.
- The season is the same for everyone. The player who starts the drafts also starts each race, or finishes the season at once, and every screen goes along (GPD-138). Someone who opens the group later comes in at the same race. The result appears when the season is finished.
- Someone who joins during a draft watches it and plays in the next one.

## How it works

- `groups/{code}` holds `name`, `order`, `players` (names only), `past`, `draft` and `at`. A draft is `{ seed, seats, picks }`; a pick is the number of a card in the round, sorted from best to worst. Once the season runs it also has `round`: 1 to 24, and 25 when it is finished. `bench` holds, for players who changed it, which of their picks is the reserve.
- Cards, turns, teams and the season all follow from the seed and the picks (`src/app/domain/draft-groups.ts`), so no results are stored online.
- `firestore.rules` lets a player pick only in turn, one card at a time, and never a taken one. After 60 seconds, or for someone who left, any other player may pick, but only the best card left. `at` is the time of the server. Only the first player in the group can raise `round`.
- There is no server code: a turn that runs out is finished by the page of a player who is watching. With nobody watching, the draft waits.
- A page that is older than the site works out other races. So a page in a group compares its main script with the one online after every change, and asks the player to reload when they differ (GPD-154).

## Known limits

- The page does not know who is online. The lobby says who joined, not who is there, and an absent player costs 60 seconds per turn. When the player who starts the races is away, the season waits until they come back or leave the group.
- The seed is in the group, so someone who reads the code could work out later cards and the season.
- Results of the old separate drafts are no longer shown. They are removed when their player leaves the group.
- The rules and the site must be published together: the old site cannot play with the new rules.
