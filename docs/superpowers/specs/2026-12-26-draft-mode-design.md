# Draft mode (GPD-60)

Look: Penpot page "GPD-61 Draft mode" (six boards, approved 2026-12-26).

## What it is

A short second way to play, next to the career. You pick two drivers, a reserve driver, an engine and a team principal from the seasons 2000 to 2026. Your team joins the 2027 F1 grid as the twelfth team, a whole season runs in one go, and you try to beat your best score. It is for a quick game with legends, without money, mail or a board.

## Rules

- Pick order: driver 1, driver 2, reserve, engine, principal. Each pick offers three random cards. You can ask for three others once per pick.
- A driver can be in the team only once, also in a different season.
- Each pick lights one of five start lights. With all five on you can name the team and press "Lights out: run the season".
- Engine and principal make the car: car rating is 70% engine and 30% principal, and the principal's rating is the reliability.
- An injured driver misses one to three races and the reserve drives. Only one driver can be injured at a time.
- The score is the team's constructors' points. The best score is kept.
- After the season: "Draft again" starts five new picks, "Same team, new season" runs the same team again with new luck.
- A draft in progress survives a page reload with the same cards, so reloading does not give new ones.
- The draft never reads or writes the career save.

## Data

One generated file holds all cards, so the draft works offline and does not wait for 27 downloads. Line-ups and constructors' standings come from Jolpica F1. Driver ratings use the game's own table. Engine and principal ratings follow the team's place in that year's constructors' championship: 98 for the champion down to 78 for last place. Today those two are random numbers.

## Approaches considered

1. **Run the career engine behind the scenes.** Real lap-by-lap races, but it needs money, staff, mail and a save, and could touch the player's career. Slow for 24 races.
2. **A small separate season simulator (chosen).** One pure file that uses the game's own pace formula and points table. Quick, easy to test and cannot touch the career. Races have a result, not laps.
3. **Finish the old draft code.** It is tied to the career save, has no reserve and downloads its data while you wait.

## Not included

Watching a draft race live, sharing drafts with friends (GPD-73), older seasons than 2000, and removing the old draft code from the career save.
