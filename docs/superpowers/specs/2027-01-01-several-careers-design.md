# Several careers next to each other (GPD-111)

**Why.** A browser kept one career, and a new one replaced it. Source: the Penpot page "Home screen", the boards that start with "GPD-111". This comes before login (GPD-55), so each career already has its own ID, name and last-played date.

## What the player sees

- The home screen still opens on the career you played last. "Your careers" shows a card for each career.
- On a card you continue, rename, export or delete a career. Deleting asks first.
- A new career and an imported save are added. Nothing is replaced.
- "Start over" in Settings is now "New career".

## Where careers are kept

A simulated career took about 1.6 million characters after four seasons. With its two backups it nearly fills `localStorage`, which holds about 5 million.

1. **The career you play stays in `localStorage`, the others wait in IndexedDB (chosen).** Saving during play works as before, and there is no small limit.
2. Everything in `localStorage`, compressed. It still has a hard limit and changes every save.
3. Everything in IndexedDB. All saving and loading would have to wait for the browser, so it has to be rebuilt.

## Rules that keep careers safe

- Before another career takes its place, the open one is stored in IndexedDB and read back. If that fails, nothing changes.
- Backups belong to one career, so they are cleared when another one takes its place.
- A tab that still shows another career stops saving and says so.
- If the old career was played in another tab while you picked a team, the new career does not start.
- Deleting works without IndexedDB, so there is always a way to make room.

## For GPD-55

A Firestore document holds about 1 MB, so a long career has to be compressed or split there. Compressed with gzip, the same career was about 0.2 MB.
