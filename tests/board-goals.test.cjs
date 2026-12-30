const test = require('node:test');
const assert = require('node:assert/strict');
const { appTemplate } = require('./helpers/app-template.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');
const goals = loadTs('src/app/domain/board-goals.ts');

/** Lets the board judge a season that ended in this place. */
function endSeason(game, place) {
  game.seasonYear++;
  Object.defineProperty(game, 'seasonComplete', { configurable: true, value: true });
  Object.defineProperty(game, 'finalFantasyStanding', { configurable: true, get: () => ({ position: place }) });
  game.careerBudget = 30_000_000;
  game.reviewBoardContract();
  delete game.seasonComplete;
}

test('the goal follows the place of the car and of last season', () => {
  assert.deepEqual([1, 2, 3, 4, 6, 7, 8, 9, 12].map(place => goals.goalForPlace(place)),
    ['title', 'top3', 'top3', 'top6', 'top6', 'top8', 'top8', 'top10', 'top10']);
  assert.equal(goals.nextGoal('top10', 3, 3), 'top3', 'success raises it at once');
  assert.equal(goals.nextGoal('top3', 11, 11), 'top6', 'a bad year lowers it one step');
  assert.equal(goals.nextGoal('top10', 11, 11), 'top10');
  assert.equal(goals.nextGoal('top6', 4, null), 'top6', 'without a result only the car counts');
});

test('a fast team starts with a harder goal than a slow one', () => {
  assert.equal(newCareer('Mercedes', 5, 2027).boardSeasonGoal, 'title');
  assert.equal(newCareer('Cadillac', 5, 2027).boardSeasonGoal, 'top10');
});

test('you can aim higher than the board asks, but not lower', () => {
  const game = newCareer('Ferrari', 5, 2027), asked = game.boardMinimumGoal;
  assert.equal(asked, 'top3');
  game.setBoardSeasonGoal('top10');
  assert.equal(game.boardSeasonGoal, 'top3');
  game.setBoardSeasonGoal('title');
  assert.equal(game.boardSeasonGoal, 'title');
  game.setBoardSeasonGoal('top3');
  assert.equal(game.boardSeasonGoal, 'top3', 'you can take your own choice back');
  assert.match(appTemplate(), /\[disabled\]="!canAimFor\('top10'\)"/);
});

test('two misses bring a final warning and the third costs you the job', () => {
  const game = newCareer('Ferrari', 5, 2027);
  game.managerBoardPersonality = 'demanding';
  const keepTrust = () => { game.boardConfidence = 90; };
  keepTrust(); endSeason(game, 9);
  assert.equal(game.onFinalWarning, false);
  keepTrust(); endSeason(game, 9);
  assert.equal(game.onFinalWarning, true);
  assert.equal(game.careerDismissed, false);
  assert.equal(game.careerMail.filter(mail => mail.subject === 'Final warning').length, 1);
  assert.equal(game.boardHeadline().title, 'Your job is at risk');
  assert.match(game.managerJobSecurityLabel, /Critical/);
  keepTrust(); endSeason(game, 9);
  assert.equal(game.careerDismissed, true);
});

test('a patient board, and the board of a team you built, wait a year longer', () => {
  assert.deepEqual([goals.missesAllowed('commercial', false), goals.missesAllowed('demanding', false), goals.missesAllowed('patient', false), goals.missesAllowed('patient', true)], [2, 2, 3, 4]);
});

test('one good season clears the warning', () => {
  const game = newCareer('Ferrari', 5, 2027);
  game.managerBoardPersonality = 'demanding';
  endSeason(game, 9); game.boardConfidence = 90; endSeason(game, 9);
  assert.equal(game.onFinalWarning, true);
  endSeason(game, 2);
  assert.equal(game.onFinalWarning, false);
  assert.equal(game.careerDismissed, false);
});

test('the board tells you when the goal changes', () => {
  const game = newCareer('Cadillac', 5, 2027);
  game.boardMinimumGoal = 'title'; game.boardSeasonGoal = 'title';
  game.setNewSeasonGoal(11);
  assert.equal(game.boardSeasonGoal, 'top3');
  const mail = () => game.careerMail.filter(item => item.subject.startsWith('Your target for'));
  assert.equal(mail().length, 1);
  game.boardMinimumGoal = 'top10'; game.setNewSeasonGoal(11);
  assert.equal(mail().length, 1, 'no mail when it stays the same');
});

test('the goal survives a save, and an old save is not sacked without a warning', () => {
  const game = newCareer('Ferrari', 5, 2027);
  game.setBoardSeasonGoal('title');
  const again = (saveForReal(game), reopen(game));
  assert.deepEqual([again.boardMinimumGoal, again.boardSeasonGoal], ['top3', 'title']);
  const { restoreSaved } = loadTs('src/app/domain/save-restore.ts');
  assert.equal(restoreSaved.boardMinimumGoal({}), 'top10');
  assert.equal(restoreSaved.boardPoorSeasons({ boardPoorSeasons: 6 }), 1);
  assert.equal(restoreSaved.boardPoorSeasons({ boardPoorSeasons: 3, boardMinimumGoal: 'top6' }), 3);
});

test('a job offer asks what fits the car of that team', () => {
  const game = newCareer('Cadillac', 5, 2027);
  game.careerDismissed = true; game.generateManagerJobOffers(true);
  assert.ok(game.managerJobOffers.length);
  for (const offer of game.managerJobOffers.filter(row => !row.league)) assert.equal(offer.objective, goals.goalForPlace(game.carPlace(offer.team)));
});

test('a board without trust also warns before it sacks you', () => {
  const game = newCareer('Ferrari', 5, 2027);
  game.boardConfidence = 15;
  endSeason(game, 9);
  assert.equal(game.careerDismissed, false);
  assert.equal(game.onFinalWarning, true);
  assert.match(game.careerMail.find(mail => mail.subject === 'Final warning').body, /missed the board's target this season/);
  endSeason(game, 9);
  assert.equal(game.careerDismissed, true);
});
