# Draft with friends (GPD-73)

Replaced by the live draft of GPD-137: see `2027-01-02-live-draft-design.md`.

**Why.** The first small step of multiplayer: compare draft seasons with friends. Source: the GPD-73 boards on the Penpot page "GPD-72 Multiplayer". Signing in is an option, never a requirement.

## How it works

- The home screen has "Draft with friends" next to the draft season. You fill in a name, and start a group (2 to 8 players) or join one with its code.
- In a round everyone drafts from the same cards and runs one season. Your own picks can change what you are offered later, because a driver you have is never offered again. "Show three others" works once per pick, as always.
- Until your own season is done you only see how far the others are. After that you see their picks and points, and a press on a name opens that season.
- The first player of the group starts the rounds. When they leave, the next one who joined takes over. An earlier round can still be finished, and counts on your screen once you have.
- Most points wins a round, and a round counts as won when a new one has started. Level on points, both win it.
- The draft in a group does not touch your own draft or your best score.

## Where it is kept

- `groups/{code}`: the name, the players in the order they joined, how far each is in the current round, and a seed per round.
- `groups/{code}/rounds/{round}/results/{player}`: the moves (0, 1, 2 for a card, 3 for three others), whether the season has run, and the team name. Picks and points are not stored: every screen works them out from the seed and the moves.
- The rules in `firestore.rules` only let a move be added, let others read results when their own season is done, and remove results only together with leaving.
- Without an account the player signs in anonymously, in a Firebase app of its own. So signing in or out of an account leaves those groups alone, but they can only be opened in that browser.

## Approaches

1. **Firestore with anonymous sign-in (chosen).** The results stay hidden, and no account is needed.
2. Require an account. Simpler, but a barrier for friends who only want to draft.
3. A link with the seed, and a result code to send back. No storage, but no group, no table, and nothing stays hidden.

## Known limits

- Someone who wants to can join again as a new player and play the same round twice. They then show up as another player.
- A new version of the cards or of the season would change the points of earlier rounds.
- The page does not update by itself: there is a Refresh button, and no notifications.
