// Runs the real AppComponent in Node, so tests can play races and seasons with the real engine.
// Only Angular and the browser (storage, timers, network) are replaced; every project file is the real one.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.join(__dirname, '..', '..');
const stream = { subscribe: () => ({ unsubscribe() {} }), pipe: () => stream };
const http = new Proxy({}, { get: (_, name) => name === 'nativeElement' ? element : () => stream });
const offline = () => { const failed = Promise.reject(new Error('offline')); failed.catch(() => {}); return failed; };
const decorator = () => () => {};
const angular = new Proxy({}, { get: (_, name) => name === '__esModule' ? true
  : /^(Component|Directive|HostListener|Injectable|Input|Output|ViewChild)$/.test(String(name)) ? decorator
  : name === 'inject' ? () => http
  : name === 'firstValueFrom' || name === 'lastValueFrom' ? offline
  : /^[a-z]/.test(String(name)) ? () => stream : class {} });

const store = new Map();
const element = { style: {}, classList: { add() {}, remove() {} }, querySelector: () => null, querySelectorAll: () => [] };
// Repeating timers only run when a test calls `tick`, so playback can be tested without waiting.
const timers = new Map();
let lastTimer = 0;
/** Browsers allow about five million characters per site, and refuse anything that does not fit. */
const STORAGE_LIMIT = 5 * 1024 * 1024;
function storeItem(key, value) {
  const others = [...store].reduce((sum, [name, text]) => sum + (name === key ? 0 : name.length + text.length), 0);
  if (others + key.length + String(value).length > STORAGE_LIMIT) throw new Error('QuotaExceededError');
  store.set(key, String(value));
}
const browser = {
  localStorage: { getItem: key => store.get(key) ?? null, setItem: storeItem, removeItem: key => void store.delete(key) },
  document: { getElementById: () => null, querySelector: () => null, addEventListener() {}, documentElement: element, body: element },
  setTimeout: () => 0, clearTimeout() {},
  setInterval: (run, ms) => { timers.set(++lastTimer, { run, ms }); return lastTimer; }, clearInterval: id => void timers.delete(id), confirm: () => true, fetch: offline,
};
browser.window = { ...browser, location: { reload() {}, href: '' }, addEventListener() {}, scrollTo() {}, matchMedia: () => ({ matches: true }) };

const modules = {};
function load(file) {
  if (modules[file]) return modules[file].exports;
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, experimentalDecorators: true, useDefineForClassFields: true } });
  const module = modules[file] = { exports: {} };
  const localRequire = id => {
    if (/^(@angular|rxjs)/.test(id)) return angular;
    if (!id.startsWith('.')) return require(id);
    const target = path.resolve(path.dirname(file), id);
    return load(fs.existsSync(target + '.ts') ? target + '.ts' : path.join(target, 'index.ts'));
  };
  new Function('module', 'exports', 'require', ...Object.keys(browser), outputText)(module, module.exports, localRequire, ...Object.values(browser));
  return module.exports;
}

/**
 * A new career with the given team. `seed` fixes its luck, so a test always plays the same career.
 * Careers start in 2026 unless `startSeason` says otherwise, and have no sprint weekends unless `sprints` is true,
 * so tests keep the numbers they were written for.
 */
function newCareer(teamName, seed, startSeason = 2026, sprints = false) {
  store.clear();
  timers.clear();
  const { AppComponent } = load(path.join(root, 'src', 'app', 'app.component.ts'));
  const game = new AppComponent();
  const realRandom = Math.random;
  let state = seed;
  Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  game.chooseStartSeason(startSeason);
  try { game.startCareer(game.constructors.find(team => team.name === teamName)); }
  finally { Math.random = realRandom; }
  if (!sprints) game.sprintsFrom = 9999;
  game.save = () => {};
  return game;
}

/** A new career in a lower league with the given team. */
function newLeagueCareer(teamName, seed, league = 'F2') {
  const game = freshGame();
  const realRandom = Math.random;
  let state = seed;
  Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  game.save = () => {};
  game.chooseStartLeague(league);
  try { game.startCareer(game.constructors.find(team => team.name === teamName)); }
  finally { Math.random = realRandom; }
  return game;
}

/** The game as a first-time player opens it: no save yet, on the start screen. */
function freshGame() {
  store.clear();
  timers.clear();
  const { AppComponent } = load(path.join(root, 'src', 'app', 'app.component.ts'));
  return new AppComponent();
}

/** Moves the date to the next race day without playing the days before it. */
function onRaceDay(game) {
  game.careerCalendarDateIso = game.calendarDateIsoForRound(game.nextRound);
  return game;
}

/** Gets the next race ready and starts it: briefings, parts, calendar and qualifying. */
function startNextRace(game, simulated) {
  for (const asset of game.fantasyDriverAssets) {
    if (game.powerUnitState(asset).engineBroken || game.engineChangeAdvised(asset)) game.replaceEngineForSeasonSimulation(asset);
    if (game.gearboxChangeAdvised(asset)) game.replaceGearboxForSeasonSimulation(asset);
  }
  const date = game.calendarDateIsoForRound(game.nextRound);
  if (date) game.simulateCalendarDaysTo(date);
  for (let session = 0; game.qualifyingRound !== game.nextRound && session < 6; session++) game.runQualifying();
  if (game.qualifyingRound !== game.nextRound) throw new Error(`qualifying did not finish: ${game.toast}`);
  game.simulateRace(simulated);
}

/** Plays the next race lap by lap, staying out at every decision, and returns the race with all its laps. */
function playLiveRace(game) {
  startNextRace(game, false);
  const race = game.pendingRace;
  while (game.liveRaceLap < race.totalLaps) {
    if (game.pendingRaceDecision) { game.handledRaceDecisionKeys.push(`${game.pendingRaceDecision.kind}:${game.pendingRaceDecision.lap}`); game.pendingRaceDecision = null; }
    game.nextRaceLap();
  }
  const laps = race.liveSnapshots.map(lap => ({ lap: lap.lap, entries: lap.entries.map(entry => ({ ...entry })), events: [...lap.events] }));
  game.pendingRaceDecision = null;
  game.finishRace();
  return { name: race.name, weather: race.weather, totalLaps: race.totalLaps, laps };
}

/** Runs every repeating timer once and returns how many there were. */
function tick() {
  const running = [...timers.values()];
  for (const timer of running) timer.run();
  return running.length;
}
const timerDelays = () => [...timers.values()].map(timer => timer.ms);

/** Saves with the game's real save code and returns the size of the career in characters, without its backups. */
function saveForReal(game) {
  Object.getPrototypeOf(game).save.call(game);
  return Math.max(0, ...[...store.values()].map(text => text.length));
}
/** Opens the game again from what `saveForReal` stored, as reloading the page does. */
const reopen = game => new game.constructor();

/** The real component module of a page, and the text the browser keeps, by key. */
const loadPage = file => load(path.join(root, 'src', 'app', 'pages', file));

const loadDomain = name => load(path.join(root, 'src', 'app', 'domain', `${name}.ts`));

module.exports = { loadPage, loadDomain, newLeagueCareer, browserStore: store, saveForReal, reopen, newCareer, freshGame, onRaceDay, startNextRace, playLiveRace, tick, timerDelays };
