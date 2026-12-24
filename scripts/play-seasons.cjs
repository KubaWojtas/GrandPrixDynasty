/**
 * Plays seasons of a career by itself and checks the storylines: node scripts/play-seasons.cjs <team> <seed> [seasons]
 * It answers mail like a player who does not always choose the same, and keeps the job whatever the results.
 * Add `without` to play the same career without the car stories, to compare the points, or `without-owner` without the
 * owner stories. Add `real` too (`real`, `real,without-owner`) to play with the team's own money and a board that can dismiss you,
 * and `champion` to count every season as a title. `without-staff` leaves out the staff stories, `without-sponsors` the sponsor stories,
 * `without-academy` the stories about juniors, `without-rare` the rare events.
 */
const { newCareer, startNextRace } = require('../tests/helpers/real-game.cjs');
const [team = 'Williams', seed = '11', seasons = '10', mode = ''] = process.argv.slice(2);
const started = Date.now();
const game = newCareer(team, Number(seed), 2027);
const modes = mode.split(','), real = modes.includes('real');
if (modes.includes('without')) game.startCarStory = () => false;
if (modes.includes('without-owner')) game.startOwnerStory = () => false;
if (modes.includes('without-staff')) game.startStaffStory = () => false;
if (modes.includes('without-sponsors')) game.startSponsorStory = () => false;
if (modes.includes('without-rare')) game.startRareStory = () => false;
if (modes.includes('without-academy')) game.startAcademyStory = () => false;
const RARE_KINDS = ['rare-fire', 'rare-engine', 'rare-takeover', 'rare-star'];
const ACADEMY_KINDS = ['academy-seat', 'academy-agent', 'academy-rivals'];
const SPONSOR_KINDS = ['sponsor-results', 'sponsor-driver', 'sponsor-scandal', 'sponsor-race'];
const STAFF_KINDS = ['staff-offer', 'staff-clash', 'staff-talent', 'staff-burnout'], STAFF_ROLES = ['technicalDirector', 'raceEngineer', 'sportingDirector'], staffRatings = [];
const OWNER_KINDS = ['owner-money', 'owner-sale', 'owner-driver', 'owner-cut', 'owner-plan'];
let dismissed = 0;
const CAR_KINDS = ['new-part', 'directions', 'flaw', 'shortcut', 'copycat', 'fia'], points = {}, leads = [];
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
  if (OWNER_KINDS.includes(story.kind) && [game.investorOfferStatus, game.ownershipSaleStatus].includes('pending')) problems.push(`${story.kind} while an offer for the team is open`);
  if (STAFF_KINDS.includes(story.kind) && ![...Object.values(game.staffRoster), ...game.staffProteges].some(person => person?.name === story.person)) problems.push(`${story.kind} from ${story.person}, who does not work here`);
  if (story.kind === 'staff-offer' && game.staffCareerMoves.some(move => move.role === story.about)) problems.push('two versions of one offer');
  if (SPONSOR_KINDS.includes(story.kind) && !game.sponsorDealOf(story.person)) problems.push(`${story.kind} from ${story.person}, who is no partner`);
  if (ACADEMY_KINDS.includes(story.kind) && !game.juniorByName(story.person)) problems.push(`${story.kind} from ${story.person}, who is no junior`);
  if ([...CAR_KINDS, ...OWNER_KINDS, ...STAFF_KINDS, ...SPONSOR_KINDS, ...ACADEMY_KINDS, ...RARE_KINDS].includes(story.kind)) return;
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
    if (past.some(item => item.kind === story.kind && ((item.person === story.person && ![...CAR_KINDS, ...OWNER_KINDS, ...RARE_KINDS].includes(item.kind)) || story.year - item.year <= 3))) problems.push(`${story.kind} came back too soon in ${story.year}`);
    starts.push(races); checkFacts(story);
  }
}
/** Fills empty jobs, matches two offers out of three and trains now and then, which keeps some promises and breaks others. */
function manageStaff() {
  for (const move of [...game.staffCareerMoves]) if (dice(move.id, 3)) game.respondToStaffCareerMove(move.id, 'match');
  for (const role of STAFF_ROLES) {
    const best = game.staffOffers.filter(offer => offer.role === role).sort((a, b) => b.rating - a.rating)[0];
    if (!game.staffRoster[role] && best) game.hireStaff(best);
    if (game.nextRound === 3 && dice(`${role}|${game.seasonYear}|train`, 2)) { game.trainStaff(role); const young = game.staffProteges.find(item => item.role === role); if (young && dice(`${role}|${game.seasonYear}|young`, 3) === 0) game.trainStaffProtege(young.id); }
    if (game.staffRoster[role] && game.openStaffPromises(game.staffRoster[role].name).length && dice(`${role}|${game.seasonYear}|promise`, 2)) game.resolveStaffPolitics(role, 'back');
  }
}
/** Keeps the engineers at work: the lowest level first, and now and then a named package. */
function developCar() {
  // With real money something has to be left for contracts.
  if (real && game.careerBudget < 12_000_000) return;
  const packages = game.developmentPackages.filter(item => game.canStartDevelopmentProject(item));
  if (packages.length && !dice(`${game.seasonYear}|${game.nextRound}|package`, 4)) game.startDevelopmentProject(packages[dice(`${game.seasonYear}|${game.nextRound}|which`, packages.length)]);
  for (const key of ['engine', 'aero', 'chassis', 'reliability'].sort((a, b) => game.careerUpgrades[a] - game.careerUpgrades[b])) if (game.canStartUpgrade(key)) game.buyUpgrade(key);
}
/** Signs juniors, trains them, and keeps two promises out of three. */
function manageAcademy() {
  if (game.nextRound === 2 && game.academyRoster.length < 4 && (!real || game.careerBudget > 12_000_000)) { game.scoutAcademyProspects(); for (const prospect of [...game.academyProspects].sort((a, b) => b.potential - a.potential).slice(0, 2)) game.recruitAcademyProspect(prospect); }
  for (const junior of [...game.academyRoster]) {
    if (!real || game.careerBudget > 12_000_000) game.runAcademyTraining(junior);
    for (const promise of game.openJuniorPromises(junior.name)) if (dice(`${junior.name}|${promise.type}|${promise.year}`, 3)) {
      if (promise.type === 'junior-reserve') game.promoteAcademyToReserve(junior);
      if (promise.type === 'junior-seat') game.promoteAcademyDriver(junior, game.fantasyDriverAssets[0].rating < game.fantasyDriverAssets[1].rating ? 0 : 1);
      if (promise.type === 'junior-practice') { game.selectedReserveDriverId = junior.id; practice = true; }
    }
  }
}
let practice = false;
/** Every partner it can get. */
function signSponsors() { for (const offer of [...game.sponsorOffers]) if (game.canSignSponsor(offer)) { offer.negotiated = true; game.signSponsor(offer); } }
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
    if (game.undecidedDriverContracts().includes(driver)) game.toggleDriverDeparture(driver);
  }
}

while (game.seasonYear <= lastYear) {
  if (!real) { game.careerBudget = Math.max(game.careerBudget, 200_000_000); game.boardConfidence = 80; game.boardPoorSeasons = Math.min(1, game.boardPoorSeasons); }
  if (game.careerDismissed && real) { dismissed = game.seasonYear; break; }
  if (game.careerDismissed) { problems.push(`dismissed in ${game.seasonYear}`); break; }
  if (game.pendingDepartmentDispute) game.resolveDepartmentDispute('balanced');
  if (game.seasonComplete) {
    points[game.seasonYear] = game.fantasyTotal;
    const rivals = game.rivalPaddockCards;
    if (leads.length < Object.keys(points).length) leads.push(game.effectiveConstructorRating - rivals.reduce((sum, team) => sum + team.rating, 0) / rivals.length);
    if (game.seasonYear === lastYear) break;
    const year = game.seasonYear;
    if (!game.offseasonActive) game.beginCareerOffseason();
    game.startNewYear(); game.offseasonActive = false;
    if (modes.includes('champion')) game.careerSeasonHistory.at(-1).finalPosition = 1;
    checkWinter(year);
    if (game.careerDismissed) continue;
    if (game.seasonYear === year) { problems.push(`stuck in the winter of ${year}: ${game.toast}`); break; }
    continue;
  }
  signSponsors();
  signContracts(); readMail(); developCar(); manageStaff(); manageAcademy();
  // An injury does not matter here: he is fit again for the next race.
  for (const driver of game.fantasyDriverAssets) delete game.driverHealthStatuses[nameOf(driver)];
  const done = game.completedRaces.length;
  // Day by day to the race weekend, because some mail has to be answered before it.
  for (let day = 0; game.calendarDaysUntilRaceWeekend > 0 && day < 200; day++) {
    const date = new Date(`${game.careerCalendarDateIso}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + 1);
    game.simulateCalendarDaysTo(date.toISOString().slice(0, 10)); readMail();
  }
  staffRatings.push(STAFF_ROLES.reduce((sum, role) => sum + game.staffEffectiveRating(role), 0) / 3);
  if (practice) game.runReservePractice();
  practice = false;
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
console.log(`  points per season: ${(Object.values(points).reduce((sum, value) => sum + value, 0) / Object.keys(points).length).toFixed(1)} · car rating against the average rival: ${(leads.reduce((sum, value) => sum + value, 0) / leads.length).toFixed(2)} · reliability at the end ${game.effectiveReliability.toFixed(0)} · staff rating ${(staffRatings.reduce((sum, value) => sum + value, 0) / staffRatings.length).toFixed(2)}`);
console.log(`  promises: ${game.storylines.promises.map(item => `${item.person} ${item.type} ${item.status}`).join(', ') || 'none'}`);
console.log(`  texts used twice: ${Object.entries(texts).filter(([, used]) => Math.max(...used) > 1).map(([part, used]) => `${part} (${used})`).join(', ') || 'none'}`);
console.log(`  budget at the end: ${(game.careerBudget / 1e6).toFixed(1)}m · board confidence ${Math.round(game.boardConfidence)} · dismissed: ${dismissed || 'no'} · open agreements ${game.storylines.agreements.length}`);
console.log(problems.length ? `  PROBLEMS: ${[...new Set(problems)].join('; ')}` : '  no rule broken');
process.exitCode = problems.length ? 1 : 0;
