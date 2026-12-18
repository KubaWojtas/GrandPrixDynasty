/** From this many races before the end of the season, the game asks what should happen to expiring drivers. */
export const CONTRACT_WARNING_RACES = 3;

/** A contract that runs out with the season: it covers no race beyond the ones still to come this year. */
export function endsWithSeason(racesRemaining: number, racesLeftThisSeason: number): boolean {
  return racesRemaining <= racesLeftThisSeason;
}

/** 'ask' in the closing races, 'must-decide' before the last one: talks close when the season ends. */
export function contractDecisionStage(racesLeftThisSeason: number): 'none' | 'ask' | 'must-decide' {
  if (racesLeftThisSeason < 1 || racesLeftThisSeason > CONTRACT_WARNING_RACES) return 'none';
  return racesLeftThisSeason === 1 ? 'must-decide' : 'ask';
}
