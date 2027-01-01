# A fast start (GPD-134)

**Why.** The browser loaded 3.55 MB before it showed anything, and the build stops at 3.6 MB.

## How it works

1. **Start screen (0.70 MB).** `StartComponent` shows the home screen without the game. After every save the game also keeps a short summary next to it (`gpd-home-summary-v1`), and the home screen reads that. The length of the save ties the summary to it; if they do not match, the screen says "Loading your career…" until the game is there.
2. **Game (2.02 MB).** `AppComponent` with all features loads right away as one file. A button pressed before that says "Loading…", and the last press happens once the game is ready.
3. **Pages.** The pages behind `@defer` in `app.component.html` are files of their own. `start/load-pages.ts` fetches them all after the game, so they also open without a connection.

If a part does not load, a bar says so and has a Reload button.

The build stops when the start passes 900 kB or any single file passes 2.4 MB.

## Adding a page

Import it in `app.component.ts`, put it behind `@defer (on immediate)` in `app.component.html` and add it to `start/load-pages.ts`. `tests/start-screen.test.cjs` checks that the lists match, and that no game logic gets into the start.

## Approaches

1. **All game logic as one block behind the start screen (chosen).** One race weekend uses 62 of the 84 feature files, so they are needed together.
2. Only the pages later: 2.95 MB at the start.
3. Game logic per page: little gain, and a large rebuild with a risk of bugs.
