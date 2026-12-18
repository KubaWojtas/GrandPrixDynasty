import { driverPersona, radioLine, type DriverPersona, type RadioMoment } from './race-commentary';

export type PodiumResult = { name: string; team: string; position: number; points: number; status: string; fantasy: boolean };
export type PodiumStory = { tone: 'win' | 'podium' | 'points' | 'quiet'; headline: string; detail: string; speaker: string; quote: string };

const finished = (result: PodiumResult): boolean => result.position > 0 && !/retired|dnf|disqualified/i.test(result.status ?? '');

/** What the race meant for the player's own cars: the line above the podium and the best-placed driver's radio message. */
export function podiumStory(raceName: string, results: PodiumResult[], voiceOf: (name: string) => DriverPersona = driverPersona): PodiumStory | null {
  const own = results.filter(result => result.fantasy).sort((a, b) => Number(finished(b)) - Number(finished(a)) || a.position - b.position);
  if (!own.length) return null;
  const classified = own.filter(finished);
  const [best, second] = classified;
  const places = own.map(result => `${result.name} ${finished(result) ? `P${result.position}` : 'did not finish'}`).join(' · ');
  const tell = (tone: PodiumStory['tone'], headline: string, moment: RadioMoment): PodiumStory => {
    const speaker = (best ?? own[0]).name;
    return { tone, headline, detail: places, speaker, quote: radioLine(speaker, moment, raceName, voiceOf(speaker)) };
  };
  if (!best) return tell('quiet', own.length > 1 ? 'Neither car reached the finish' : 'Your car did not reach the finish', 'retire');
  if (best.position === 1) return tell('win', second?.position === 2 ? `One-two for ${best.team}!` : `${best.name} wins the race!`, 'win');
  if (best.position <= 3) return tell('podium', second && second.position <= 3 ? `Double podium for ${best.team}!` : `${best.name} is on the podium!`, 'podium');
  if (best.points > 0) return tell('points', second && second.points > 0 ? 'Both cars in the points' : `${best.name} brings home points`, 'points');
  return tell('quiet', 'No points this time', 'no-points');
}
