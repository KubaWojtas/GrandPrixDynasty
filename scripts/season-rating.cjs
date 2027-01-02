/** How good a driver was in one season, in rating points. Used by build-draft-catalogue.cjs. */
const MOST = 7, EXPECTED = 8, ENOUGH = 12;
const limit = (value, most) => Math.max(-most, Math.min(most, value));
/** A score of won and lost duels as a difference in rating points. */
const seen = ([won, lost]) => 5 * Math.log((won + 1.5) / (lost + 1.5));

/**
 * `level` is what the driver usually is. Every duel is against one team-mate: his level, and how often the driver was ahead on
 * the grid and in races both finished. `points` and `top` are his points and those of the best driver of the season.
 */
function seasonRating({ level, duels, points, top }) {
  const size = ({ grid, race }) => grid[0] + grid[1] + race[0] + race[1], count = duels.reduce((sum, duel) => sum + size(duel), 0);
  const better = duels.reduce((sum, duel) => sum + size(duel) * ((seen(duel.grid) + seen(duel.race)) / 2 - limit(level - duel.level, EXPECTED)), 0) / (count || 1);
  const change = limit(better / 2 * Math.min(1, count / ENOUGH) + 2 * points / top - 0.5, MOST);
  return Math.max(68, Math.min(99, Math.round(level + change)));
}
module.exports = { seasonRating };
