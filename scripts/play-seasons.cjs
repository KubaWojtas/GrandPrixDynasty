/**
 * Plays seasons of a career by itself and checks the storylines: node scripts/play-seasons.cjs <team> <seed> [seasons]
 * It answers mail like a player who does not always choose the same, and keeps the job whatever the results.
 */
const { newCareer, startNextRace } = require('../tests/helpers/real-game.cjs');
const [team = 'Williams', seed = '11', seasons = '10'] = process.argv.slice(2);
const started = Date.now();
const game = newCareer(team, Number(seed), 2027);
const lastYear = game.seasonYear + Number(seasons) - 1;
const nameOf = asset => asset.displayName || asset.name;
const dice = (text, sides) => game.hash(`player|${seed}|${text}`) % sides;
const mails = {}, seen = new Set(), problems = [], starts = [], known = new Set();

function readMail() {
  for (const mail of game.careerMail) if (!mail.arrivesIso && !seen.has(mail.id)) { seen.add(mail.id); if (game.inboxMail.includes(mail)) mails[game.seasonYear] = (mails[game.seasonYear] ?? 0) + 1; }
  for (const mail of game.inboxMail.filter(item => item.action && !item.action.resolved)) {
    if (mail.action.kind === 'story') { const options = mail.action.options; const pick = dice(mail.id, options.length * 2 + 1); if (pick < options.length * 2) game.answerStory(mail.id, options[pick % options.length].key); }
    else if (mail.action.kind === 'driver-demand') game.respondToDriverDemand(mail.id, dice(mail.id, 2) ? 'promise' : 'defer');
    else if (mail.action.kind === 'driver-media-response') game.respondToDriverMedia(mail.id, 'balanced');
    else if (game.canDeclineCareerMail(mail)) game.declineCareerMail(mail.id);
  }
}
/** A story may not contradict the garage at the moment it starts. */
function checkFacts(story) {
  const here = game.storyDrivers().map(nameOf);
  if (story.kind === 'comeback' ? here.includes(story.person) : !here.includes(story.person)) problems.push(`${story.kind} from ${story.person}, who is ${here.includes(story.person) ? '' : 'not '}in the team`);
  if (story.kind === 'number-one' && !game.storyIsAhead(story.person)) problems.push(`${story.person} is not ahead of ${story.other}`);
}
/** Whoever announced his last season is gone, and whoever goes on has not retired. */
function checkWinter(year) {
  for (const story of game.storylines.past.filter(item => item.kind === 'veteran' && item.year === year)) {
    const retired = !!game.driverCareerProfile(story.person).retired;
    if (story.ending === 'last' && (!retired || game.fantasyDriverAssets.some(asset => nameOf(asset) === story.person))) problems.push(`${story.person} still races after his last season`);
    if (story.ending === 'stays' && retired) problems.push(`${story.person} retired after saying he goes on`);
  }
}
/** Gives number one status two times out of three when it is owed. */
function keepLeadPromises() {
  for (const promise of game.storylines.promises) if (promise.type === 'lead' && promise.status === 'open' && game.storylines.races === promise.dueRace && dice(`${promise.person}|${game.seasonYear}|lead`, 3)) game.giveNumberOne(promise.person);
}
function checkRules() {
  const { running, past, races } = game.storylines;
  if (running.length > 2) problems.push(`${running.length} stories at once`);
  if (new Set(running.map(story => story.person)).size !== running.length) problems.push('two stories for one person');
  for (const story of running) if (!known.has(story.id)) {
    known.add(story.id);
    if (starts.length && races - starts.at(-1) < 3) problems.push(`started ${races - starts.at(-1)} races after the last one`);
    if (past.some(item => item.kind === story.kind && (item.person === story.person || story.year - item.year <= 3))) problems.push(`${story.kind} came back too soon in ${story.year}`);
    starts.push(races); checkFacts(story);
  }
}
/** A contract for every driver who can still sign; now and then a driver goes. */
function signContracts() {
  if (game.racesLeftThisSeason() > 2) return;
  for (const driver of game.undecidedDriverContracts()) {
    const name = nameOf(driver);
    if (game.agentTalkBlock(name) || !dice(`${name}|${game.seasonYear}|sign`, 5)) { game.toggleDriverDeparture(driver); continue; }
    const promise = game.storyPromisesFor(name).find(item => item.status === 'open');
    const keeps = dice(`${name}|${game.seasonYear}|keep`, 3) > 0;
    game.negotiationFlow = { kind: 'driver-contract', phase: 'opening', target: name };
    game.marketNegotiationRole = keeps && promise?.type === 'number-one' ? 'number-one' : 'equal';
    game.finishContractNegotiation({ salary: Math.max(1_000_000, Math.round(driver.rating * 90_000), keeps && promise?.type === 'pay' ? promise.amount : 0), years: 2 + dice(`${name}|${game.seasonYear}|years`, 2) });
    game.negotiationFlow = null;
  }
}

while (game.seasonYear <= lastYear) {
  game.careerBudget = Math.max(game.careerBudget, 200_000_000); game.boardConfidence = 80; game.boardPoorSeasons = 0;
  if (game.careerDismissed) { problems.push(`dismissed in ${game.seasonYear}`); break; }
  if (game.pendingDepartmentDispute) game.resolveDepartmentDispute('balanced');
  if (game.seasonComplete) {
    if (game.seasonYear === lastYear) break;
    const year = game.seasonYear;
    if (!game.offseasonActive) game.beginCareerOffseason();
    game.startNewYear(); game.offseasonActive = false;
    checkWinter(year);
    if (game.seasonYear === year) { problems.push(`stuck in the winter of ${year}: ${game.toast}`); break; }
    continue;
  }
  signContracts(); readMail();
  // An injury does not matter here: he is fit again for the next race.
  for (const driver of game.fantasyDriverAssets) delete game.driverHealthStatuses[nameOf(driver)];
  const done = game.completedRaces.length;
  startNextRace(game, true);
  if (game.completedRaces.length === done) { problems.push(`race ${done + 1} of ${game.seasonYear} was not run: ${game.toast}`); break; }
  readMail(); checkRules(); keepLeadPromises();
}

const texts = {};
for (const [key, used] of Object.entries(game.storylines.uses)) { const [part, version] = key.split('#'); (texts[part] ??= [0, 0, 0])[version] = used; }
for (const [part, used] of Object.entries(texts)) if (Math.max(...used) - Math.min(...used) > 1) problems.push(`${part} repeated while another version was unused: ${used}`);
console.log(`${team} ${seed}: ${Object.keys(mails).length} seasons in ${Math.round((Date.now() - started) / 1000)} s`);
console.log(`  mails per season: ${Object.entries(mails).map(([year, count]) => `${year} ${count}`).join(', ')}`);
for (const story of game.storylines.past) console.log(`  ${story.year} ${story.kind} · ${story.person}: ${story.cause}, answered ${story.answers.join(' then ')}, ended ${story.ending}`);
const kinds = {}; for (const story of game.storylines.past) kinds[story.kind] = (kinds[story.kind] ?? 0) + 1;
console.log(`  stories per season: ${(game.storylines.past.length / Object.keys(mails).length).toFixed(1)} · ${Object.entries(kinds).map(([kind, times]) => `${kind} ${times}`).join(', ')}`);
console.log(`  promises: ${game.storylines.promises.map(item => `${item.person} ${item.type} ${item.status}`).join(', ') || 'none'}`);
console.log(`  texts used twice: ${Object.entries(texts).filter(([, used]) => Math.max(...used) > 1).map(([part, used]) => `${part} (${used})`).join(', ') || 'none'}`);
console.log(problems.length ? `  PROBLEMS: ${[...new Set(problems)].join('; ')}` : '  no rule broken');
process.exitCode = problems.length ? 1 : 0;
