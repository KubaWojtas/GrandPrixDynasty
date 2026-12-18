/**
 * Weekend goals and the season rival.
 * Each Grand Prix sets one goal that fits the team's level, with a reward when it is met.
 * One rival team is named per season; every race counts towards a head-to-head score.
 */

export type WeekendGoalKind = 'win' | 'podium' | 'both-top-eight' | 'both-points' | 'top-six' | 'score-points' | 'beat-rival' | 'gain-places' | 'both-finish';
export type GoalDifficulty = 'easy' | 'medium' | 'hard';
export type WeekendGoal = { kind: WeekendGoalKind; title: string; detail: string; difficulty: GoalDifficulty; rewardBudget: number; rewardBoard: number; missBoard: number };
export type WeekendGoalRecord = { year: number; round: number; kind: WeekendGoalKind; title: string; met: boolean; summary: string; rewardBudget: number; boardChange: number };
export type GoalCar = { name: string; team: string; position: number; status: string; fantasy: boolean; grid?: number };
export type HeadToHead = { wins: number; losses: number; streak: number; streakOwner: 'you' | 'rival' | 'none'; lastWinner: 'you' | 'rival' | 'none' };

const REWARDS: Record<GoalDifficulty, { budget: number; board: number; miss: number }> = {
  easy: { budget: 200_000, board: 1, miss: -1 },
  medium: { budget: 450_000, board: 2, miss: 0 },
  hard: { budget: 800_000, board: 3, miss: 0 },
};

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

/** The team whose car strength is closest to yours, preferring one just ahead: the benchmark for the season. */
export function chooseSeasonRival(teams: { name: string; rating: number }[], playerTeam: string): string {
  const player = teams.find(team => team.name === playerTeam);
  const others = teams.filter(team => team.name !== playerTeam);
  if (!player || !others.length) return others[0]?.name ?? '';
  return [...others].sort((a, b) => {
    const score = (team: { rating: number }) => Math.abs(team.rating - player.rating) - (team.rating >= player.rating ? 0.5 : 0);
    return score(a) - score(b) || a.name.localeCompare(b.name);
  })[0].name;
}

/** Strength rank of a team in the field, 1 being the fastest car. */
export function teamStrengthRank(teams: { name: string; rating: number }[], playerTeam: string): number {
  const sorted = [...teams].sort((a, b) => b.rating - a.rating);
  const index = sorted.findIndex(team => team.name === playerTeam);
  return index < 0 ? sorted.length : index + 1;
}

function goal(kind: WeekendGoalKind, title: string, detail: string, difficulty: GoalDifficulty): WeekendGoal {
  const reward = REWARDS[difficulty];
  return { kind, title, detail, difficulty, rewardBudget: reward.budget, rewardBoard: reward.board, missBoard: reward.miss };
}

/** The goal for a race weekend: fits the car's strength, puts the rival in focus every fourth round and asks for reliability after a retirement. */
export function weekendGoalFor(input: { year: number; round: number; strengthRank: number; fieldSize: number; rival: string; lastRaceHadRetirement: boolean }): WeekendGoal {
  const { round, strengthRank: rank, rival } = input;
  const beatRival = goal('beat-rival', `Beat ${rival}`, `Your best car must finish ahead of both ${rival} cars.`, 'medium');
  if (rival && round % 4 === 0) return beatRival;
  if (input.lastRaceHadRetirement && rank > 3 && round % 2 === 0) return goal('both-finish', 'Bring both cars home', 'After last weekend\'s retirement, the board wants both cars to see the chequered flag.', 'easy');
  const options: WeekendGoal[] = rank <= 2
    ? [goal('win', 'Win the Grand Prix', 'Nothing less than victory: one of your cars must win.', 'hard'), goal('podium', 'Get a car on the podium', 'Finish in the top three with at least one car.', 'medium'), goal('both-top-eight', 'Both cars in the top eight', 'A strong team result: both drivers finish P8 or better.', 'medium')]
    : rank <= 4
      ? [goal('podium', 'Get a car on the podium', 'Finish in the top three with at least one car.', 'hard'), goal('both-points', 'Both cars in the points', 'Both drivers finish in the top ten.', 'medium'), goal('top-six', 'Best car in the top six', 'Your lead driver finishes P6 or better.', 'medium')]
      : rank <= 7
        ? [goal('both-points', 'Both cars in the points', 'Both drivers finish in the top ten.', 'hard'), goal('top-six', 'Best car in the top six', 'Your lead driver finishes P6 or better.', 'hard'), goal('score-points', 'Score points', 'At least one car finishes in the top ten.', 'medium'), goal('gain-places', 'Gain five places', 'Your two cars gain at least five places combined from the starting grid.', 'medium')]
        : [goal('score-points', 'Score a point', 'At least one car finishes in the top ten. Every point counts at the back.', 'hard'), goal('gain-places', 'Gain five places', 'Your two cars gain at least five places combined from the starting grid.', 'medium'), goal('both-finish', 'Bring both cars home', 'Both drivers see the chequered flag.', 'easy')];
  return options[hash(`${input.year}-${round}-${rank}`) % options.length];
}

const running = (car: GoalCar) => !/dnf|retired|dsq/i.test(car.status);

/** Whether a goal is met by the given classification (live or final), with a one-line explanation. */
export function evaluateWeekendGoal(goalToCheck: WeekendGoal, cars: GoalCar[], rival: string): { met: boolean; summary: string } {
  const own = cars.filter(car => car.fantasy);
  const finishers = own.filter(running).sort((a, b) => a.position - b.position);
  const best = finishers[0];
  const name = (car?: GoalCar) => car ? car.name.split(' ').slice(-1)[0] : 'nobody';
  switch (goalToCheck.kind) {
    case 'win': return { met: best?.position === 1, summary: best ? `Best car P${best.position} (${name(best)}).` : 'No car finished.' };
    case 'podium': return { met: !!best && best.position <= 3, summary: best ? `Best car P${best.position} (${name(best)}).` : 'No car finished.' };
    case 'top-six': return { met: !!best && best.position <= 6, summary: best ? `Best car P${best.position} (${name(best)}).` : 'No car finished.' };
    case 'score-points': return { met: !!best && best.position <= 10, summary: best ? `Best car P${best.position} (${name(best)}).` : 'No car finished.' };
    case 'both-points': return { met: finishers.length >= 2 && finishers.every(car => car.position <= 10), summary: own.map(car => `${name(car)} ${running(car) ? 'P' + car.position : 'DNF'}`).join(', ') + '.' };
    case 'both-top-eight': return { met: finishers.length >= 2 && finishers.every(car => car.position <= 8), summary: own.map(car => `${name(car)} ${running(car) ? 'P' + car.position : 'DNF'}`).join(', ') + '.' };
    case 'both-finish': return { met: own.length >= 2 && own.every(running), summary: own.every(running) ? 'Both cars running to the flag.' : `${own.filter(car => !running(car)).map(name).join(' and ')} retired.` };
    case 'gain-places': {
      const gained = own.filter(running).reduce((sum, car) => sum + ((car.grid ?? car.position) - car.position), 0);
      return { met: gained >= 5, summary: `${gained >= 0 ? '+' : ''}${gained} places from the grid.` };
    }
    case 'beat-rival': {
      const rivalBest = cars.filter(car => car.team === rival && running(car)).sort((a, b) => a.position - b.position)[0];
      const met = !!best && (!rivalBest || best.position < rivalBest.position);
      return { met, summary: `${name(best)} ${best ? 'P' + best.position : 'out'} vs ${rival}'s best ${rivalBest ? 'P' + rivalBest.position : 'out'}.` };
    }
  }
}

/** Points-free head-to-head: who had the better best-placed car in each race. */
type H2hResult = { team: string; position: number; status: string; fantasy?: boolean };

/** Your cars may be archived separately in fantasyResults; both lists are read. */
export function headToHead(races: { results: H2hResult[]; fantasyResults?: H2hResult[] }[], rival: string): HeadToHead {
  let wins = 0, losses = 0, streak = 0;
  let streakOwner: HeadToHead['streakOwner'] = 'none';
  let lastWinner: HeadToHead['lastWinner'] = 'none';
  for (const race of races) {
    const all = [...race.results, ...(race.fantasyResults ?? []).map(result => ({ ...result, fantasy: true }))];
    const bestOf = (list: H2hResult[]) => Math.min(99, ...list.map(result => running({ name: '', team: result.team, position: result.position, status: result.status, fantasy: !!result.fantasy }) ? result.position : 99));
    const mine = bestOf(all.filter(result => result.fantasy));
    const theirs = bestOf(all.filter(result => result.team === rival && !result.fantasy));
    if (mine === theirs) continue;
    const winner = mine < theirs ? 'you' : 'rival';
    if (winner === 'you') wins++; else losses++;
    streak = winner === streakOwner ? streak + 1 : 1;
    streakOwner = winner;
    lastWinner = winner;
  }
  return { wins, losses, streak, streakOwner, lastWinner };
}

/** What the rival team principal says to the press, for the inbox. */
export function rivalPrincipalQuote(rival: string, moment: 'season-start' | 'rival-streak' | 'you-strike-back' | 'you-dominate', key: string): string {
  const lines: Record<typeof moment, string[]> = {
    'season-start': [`"We know exactly who we are racing this year. We are not here to finish behind them."`, `"Every point against them counts double for us. It is going to be a good fight."`],
    'rival-streak': [`"Right now we simply have the better car and the better team. The results speak for themselves."`, `"They keep promising progress. We keep finishing ahead. I will let the stopwatch talk."`],
    'you-strike-back': [`"Fair play, they did a better job today. Enjoy it, because it will not happen often."`, `"One result. We will be back in front next weekend, I can promise you that."`],
    'you-dominate': [`"I will not pretend otherwise: they have the upper hand at the moment. We are working day and night."`, `"Credit where it is due. They have built something strong. We need to respond."`],
  };
  const options = lines[moment];
  return `${rival} team principal: ${options[hash(`${rival}-${moment}-${key}`) % options.length]}`;
}
