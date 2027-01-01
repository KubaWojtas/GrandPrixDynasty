# Grand Prix Dynasty

An Angular 19 Formula 1 team manager game. The app shell (`src/app/app.component.ts`) mixes in feature classes from `src/app/features/` (methods take `this: AppComponent`); pure game logic lives in `src/app/domain/`; pages are components in `src/app/pages/`, `src/app/pit-wall/`, `src/app/profiles/` and `src/app/talks/` that read the game through `g.`.

## Commands

- Tests: `node --test tests/*.test.cjs` (about 1630 tests; 5 TODO tests are expected).
- Accounts and their security rules: `npm run test:accounts` (Firebase emulators, about 20 seconds). To use accounts in the browser, run `npm run accounts` in a background session.
- Type check: `npx tsc -p tsconfig.app.json --noEmit`.
- Build: `npx ng build`, run through Git Bash (add `# allow-shell`). The NG8107 warnings, the bundle budget warning and the CSS syntax warning are known.
- A test that needs a saved game can use `tests/helpers/real-game.cjs` (`newCareer`, `startNextRace`, `saveForReal`, `reopen`).

## Checking a change in the browser (playwright-cli)

1. Build, then serve `dist/f1-draft-race/browser` with `python -m http.server 4300` in a background session.
2. To start from a saved game, copy a save to `dist/f1-draft-race/browser/tmp-save.json` and load it in the page script.
3. In one Git Bash call: `playwright-cli open http://localhost:4300/`, `playwright-cli resize 1440 1000`, `playwright-cli --raw run-code --filename=<script>.js`, `playwright-cli close`. Check 390px wide too for layout work.
4. Afterwards delete `tmp-save.json` and `.playwright-cli/`, and stop the server.

## Design source (Penpot)

The approved "pit wall" designs are in Penpot (file "Nieuw bestand 1": Home concept, Race weekend concept, Team concept). Start UI work from them through the penpot MCP. The style: a dark hero per page (red caps kicker, large Barlow Condensed headline, chips, outlined extra actions, key facts or the track on the right), then a section bar or the weekend flow, then dark rounded panels with small caps headings, and the bottom dock, which always stays and holds the only next-step button. Build from the shared `ui-` classes and `--ui-` tokens in `src/styles.css`, text 13px or larger.

## Working rules

- Branches: `features/GPD-<n>` cut from an up-to-date `develop`, one per ticket. Every commit starts with `GPD-<n>: ` and says what changed. Push, and merge into `develop`, only after the user says so; update `main` only when asked. Tickets and ideas are tracked in `docs/BRAINSTORM.md`; a ticket moves to Done when it is merged.
- Never commit `.gitignore`, `.claude/`, `skills-lock.json` or secrets.
- Line endings are LF everywhere. Python text-mode writes CRLF on this machine: use `open(p, 'w', encoding='utf-8', newline='')`. Many tests match source text exactly.
- No "Stage N" or "Build N" labels in code, comments, UI text, test names or the README; name things after the feature. The internal random-seed strings such as `stage22-live-` stay, because changing them changes race outcomes.
- No coloured line down the left edge of a box, row or card. Show state with a tint, a full border, a pill or a dot.
- Show only data the game actually has. Staff are described in neutral words; drivers are "he".
- Write user-facing text in plain, calm English.

## Tools that are not installed

- `gh` (GitHub CLI) is missing: pushing works, opening pull requests from here does not.
- graphify wants the real `ripgrep` binary for the `callers` cross-check; without it the check is skipped.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update` (no path: the graph covers src/, saved in graphify-out/.graphify_root) to keep the graph current (AST-only, no API cost). `graphify-out/` is a junction to `src/graphify-out/`, where graphify writes for that scan root. The post-commit hook does the same after every commit. Template (.html) changes need `/graphify --update`.
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
