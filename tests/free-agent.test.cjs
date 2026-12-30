// The rules for a career without a team: reputation, job offers, waiting, sitting out a season and taking over a team during one.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadDomain } = require('./helpers/real-game.cjs');
const free = loadDomain('free-agent');
const seasons = loadDomain('league-seasons');
const { spreadPoints, MANAGER_STATS, totalPoints } = loadDomain('manager');
const { LADDER } = loadDomain('leagues');

const start = (points, seed = 'career-x', style = 'allrounder') => {
  const stats = spreadPoints(style, points), agent = free.newFreeAgent(stats, 2027, seed), ctx = { year: 2027, today: free.marketOpens(2027), seed, stats };
  free.openMarket(agent, ctx);
  return { agent, ctx, stats };
};
/** Lives through the days until `today`, and gives back all the news. */
const waitUntil = ({ agent, ctx }, today, each = () => {}) => {
  const news = [];
  while (ctx.today < today) { news.push(...free.nextDay(agent, ctx)); each(ctx.today); }
  return news;
};
const leaguesOf = agent => new Set(agent.offers.map(offer => offer.league));

test('your reputation starts at 10 plus half of your stat points', () => {
  assert.deepEqual([0, 20, 50, 60, 75].map(points => free.reputationFrom(spreadPoints('allrounder', points))), [10, 20, 35, 40, 48]);
});

test('better known managers get offers from higher leagues', () => {
  for (let i = 0; i < 20; i++) {
    const none = start(0, `seed-${i}`).agent, average = start(50, `seed-${i}`).agent, best = start(75, `seed-${i}`).agent;
    assert.deepEqual([...leaguesOf(none)], ['F4']);
    assert.ok(!leaguesOf(average).has('F1') && !leaguesOf(average).has('F2') && leaguesOf(average).has('F3'));
    assert.ok(leaguesOf(best).has('F1'));
    for (const agent of [none, average, best]) assert.ok(agent.offers.length >= 1 && agent.offers.length <= 3);
  }
});

test('a stronger team asks for a better known manager, and a stat it looks for counts as five reputation', () => {
  const { agent, ctx } = start(50), need = team => free.neededReputation(agent.world, 'F3', team);
  assert.equal(need('LN4 Fusion'), 32);
  assert.ok(need('Campos Racing') > need('DAMS'));
  const stat = free.wantedStat('F3', 'DAMS', ctx), flat = Object.fromEntries(MANAGER_STATS.map(({ key }) => [key, 5]));
  assert.equal(free.knownAs(agent, 'F3', 'DAMS', { ...ctx, stats: flat }), 35);
  assert.equal(free.knownAs(agent, 'F3', 'DAMS', { ...ctx, stats: { ...flat, [stat]: 6 } }), 40);
});

test('a team name is never in two offers at once', () => {
  for (let i = 0; i < 150; i++) {
    const run = start(50, `twice-${i}`), check = () => assert.equal(new Set(run.agent.offers.map(offer => offer.team)).size, run.agent.offers.length, `twice-${i} on ${run.ctx.today}`);
    check();
    waitUntil(run, '2027-02-20', check);
  }
});

test('there is always a job in F4 until its season starts', () => {
  for (const points of [0, 50]) for (let i = 0; i < 6; i++) {
    const run = start(points, `always-${i}`);
    waitUntil(run, '2027-05-05', () => assert.ok(run.agent.offers.some(offer => offer.league === 'F4'), `${points} points on ${run.ctx.today}`));
  }
});

test('an offer has a last day, new ones arrive, and a league stops looking when its season starts', () => {
  const run = start(50, 'days'), first = run.agent.offers.map(offer => offer.team);
  const news = waitUntil(run, '2027-03-01', today => assert.ok(run.agent.offers.every(offer => offer.until >= today)));
  assert.ok(news.some(item => item.kind === 'offer'));
  assert.ok(news.some(item => item.kind === 'gone' && first.includes(item.team)));
  waitUntil(run, '2027-03-12');
  assert.deepEqual([...leaguesOf(run.agent)], ['F4']);
});

test('your contacts can be asked once a week, and sometimes bring an offer', () => {
  let brought = 0;
  for (let i = 0; i < 40; i++) {
    const run = start(50, `contacts-${i}`), before = run.agent.offers.length;
    const offer = free.askContacts(run.agent, run.ctx);
    assert.equal(run.agent.offers.length, before + (offer ? 1 : 0));
    if (offer) brought++;
    assert.equal(free.canAskContacts(run.agent, run.ctx.today), false);
    waitUntil(run, '2027-02-08');
    assert.equal(free.canAskContacts(run.agent, run.ctx.today), true);
  }
  assert.ok(brought > 15 && brought < 35, `${brought} of 40`);
});

test('a team far below its goal lets its manager go during the season, and that job is open for two weeks', () => {
  let jobs = 0;
  for (let i = 0; i < 8; i++) {
    const run = start(75, `sacked-${i}`);
    for (const { league, team, ...item } of waitUntil(run, '2027-12-20', () => {
      for (const offer of run.agent.offers.filter(row => row.open)) {
        const { raced, total } = free.seasonOf(run.agent.world, offer.league, 2027);
        assert.ok(raced >= 2 && total - raced >= 2, `${offer.league} ${raced} of ${total}`);
      }
    }).filter(row => row.kind === 'sacked')) {
      jobs++;
      assert.ok(item.place - item.goal >= 3, `${team} in ${league}`);
    }
    assert.equal(run.agent.offers.length, 0, 'nobody changes manager after the season');
  }
  assert.ok(jobs >= 8, `${jobs} jobs in eight seasons`);
});

test('a team in trouble asks for a little less', () => {
  const { agent } = start(50);
  assert.equal(free.neededReputation(agent.world, 'F3', 'DAMS', true), free.neededReputation(agent.world, 'F3', 'DAMS') - 3);
});

test('sitting out a season gives every league its winter and costs three reputation', () => {
  const run = start(50, 'sit'), before = new Set(run.agent.world.f1.teams.flatMap(team => team.drivers.map(driver => driver.name)));
  waitUntil(run, '2027-03-20');
  free.sitOut(run.agent, run.ctx);
  assert.equal(run.ctx.year, 2028);
  assert.equal(run.ctx.today, free.marketOpens(2028));
  const { world } = run.agent;
  assert.equal(world.reputation, 32);
  assert.equal(world.f1.year, 2028);
  assert.equal(world.f1.history.length, 1);
  assert.deepEqual([world.f1, ...world.others].map(league => league.races.length), [0, 0, 0, 0]);
  assert.deepEqual(world.tables.map(table => table.id), LADDER);
  assert.ok(world.f1.teams.some(team => team.drivers.some(driver => !before.has(driver.name))), 'somebody from F2 has a seat in F1');
  assert.ok(run.agent.offers.length > 0);
  const names = [...world.f1.teams.flatMap(team => team.drivers), ...world.f1.reserves, ...world.others.flatMap(league => league.drivers)].map(driver => driver.name);
  assert.equal(new Set(names).size, names.length, 'nobody is in two places');
  for (let i = 0; i < 9; i++) { free.sitOut(run.agent, run.ctx); assert.ok(run.agent.offers.some(offer => offer.league === 'F4'), `season ${run.ctx.year}`); }
});

test('the rounds so far come back in full, with the points of the short version', () => {
  const run = start(50, 'rounds');
  waitUntil(run, '2027-07-01');
  for (const league of run.agent.world.others) {
    const full = seasons.fullRounds(league, 2027, 'rounds');
    assert.equal(full.length, league.races.length);
    assert.equal(full[0].results.length, league.teams.length * 2);
    assert.deepEqual(seasons.quickTable({ ...league, races: full }), seasons.quickTable(league));
  }
});

test('a saved search for a team comes back the same, and nonsense does not', () => {
  const run = start(60, 'saved');
  free.askContacts(run.agent, run.ctx);
  waitUntil(run, '2027-06-20');
  assert.deepEqual(free.restoreFreeAgent(JSON.parse(JSON.stringify(run.agent))), run.agent);
  for (const raw of [null, undefined, {}, { world: { id: 'F9' } }, 'text']) assert.equal(free.restoreFreeAgent(raw), null);
  assert.equal(totalPoints(run.stats), 60);
});
