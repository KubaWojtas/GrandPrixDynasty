/** What the board can ask of a season, from hard to easy. `last` is the last place that still meets the goal. */
export const BOARD_GOALS = {
  title: { last: 1, label: 'Win the constructors’ championship', text: 'the championship' },
  top3: { last: 3, label: 'Top 3', text: 'a place in the top three' },
  top6: { last: 6, label: 'Top 6', text: 'a place in the top six' },
  top8: { last: 8, label: 'Top 8', text: 'a place in the top eight' },
  top10: { last: 10, label: 'Top 10', text: 'a place in the top ten' }
} as const;
export type BoardGoal = keyof typeof BOARD_GOALS;

const ORDER = Object.keys(BOARD_GOALS) as BoardGoal[];

export const isBoardGoal = (goal: unknown): goal is BoardGoal => ORDER.includes(goal as BoardGoal);
export const asHardAs = (goal: BoardGoal, other: BoardGoal): boolean => ORDER.indexOf(goal) <= ORDER.indexOf(other);

/** The goal that fits a team expected in this place. */
export const goalForPlace = (place: number): BoardGoal => ORDER.find(goal => place < BOARD_GOALS[goal].last + 0.75) ?? 'top10';

/** The goal for a new season, from the place of the new car and last season's result. Success raises it at once; a bad year lowers it one step. */
export function nextGoal(before: BoardGoal, carPlace: number, lastPlace: number | null): BoardGoal {
  const fitting = goalForPlace(lastPlace === null ? carPlace : (carPlace + lastPlace) / 2);
  return ORDER[Math.min(ORDER.indexOf(fitting), ORDER.indexOf(before) + 1)];
}

/** Missed goals in a row a board accepts. The last of them brings a final warning, and one more costs you the job. */
export const missesAllowed = (board: string, ownTeam: boolean): number => 2 + (board === 'patient' ? 1 : 0) + (ownTeam ? 1 : 0);
