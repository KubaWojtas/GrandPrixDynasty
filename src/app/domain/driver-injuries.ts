/** The injuries and illnesses of every driver in this career, newest first. Pure functions: no Angular, no component state. */
import type { DriverHealthStatus, DriverInjuryRecord } from '../app.models';

/** About fifty seasons of injuries. */
export const MAX_INJURY_RECORDS = 300;

/** Rivals only have an absence of two or three races; what is behind it follows from its length and a seed. */
export function rivalInjury(duration: number, seed: number): Pick<DriverHealthStatus, 'condition' | 'severity'> {
  return { condition: seed % 100 < 72 ? 'injury' : 'illness', severity: duration >= 3 ? 'major' : 'moderate' };
}

const BODY_PARTS = ['neck', 'back', 'wrist', 'shoulder', 'rib', 'ankle', 'knee', 'hand'];
const ILLNESSES = ['flu', 'stomach bug', 'viral infection', 'chest infection'];
/** An injury counts as recent in its own season and the two after it. */
const RECENT_SEASONS = 2;
const recentInjuries = (records: readonly DriverInjuryRecord[], driver: string, year: number) =>
  records.filter(record => record.driver === driver && record.condition === 'injury' && record.detail && year - record.year <= RECENT_SEASONS);

/** What is wrong. A body part that was hurt recently is the weak spot: more than half of the new injuries hit it again. */
export function injuryDetail(records: readonly DriverInjuryRecord[], driver: string, year: number, condition: DriverInjuryRecord['condition'], seed: number): string {
  if (condition === 'illness') return ILLNESSES[seed % ILLNESSES.length];
  const weak = recentInjuries(records, driver, year)[0];
  return weak && (seed >>> 8) % 100 < 60 ? weak.detail : BODY_PARTS[seed % BODY_PARTS.length];
}

/** A driver who was hurt recently is twice as likely to get hurt again. */
export const injuryRisk = (records: readonly DriverInjuryRecord[], driver: string, year: number): number => recentInjuries(records, driver, year).length ? 2 : 1;

/** The body part that keeps coming back: hurt at least twice within three seasons. */
export function recurringInjury(records: readonly DriverInjuryRecord[], driver: string, year: number): { detail: string; count: number } | null {
  const counts = new Map<string, number>();
  for (const { detail } of recentInjuries(records, driver, year)) counts.set(detail, (counts.get(detail) ?? 0) + 1);
  const [worst] = [...counts].sort((a, b) => b[1] - a[1]);
  return worst && worst[1] >= 2 ? { detail: worst[0], count: worst[1] } : null;
}

/** What a recurring injury does to a driver's market value. Teams see the risk, so the driver has to ask for less. */
export const RECURRING_INJURY = { salaryShift: -0.08, signingScore: -6, renewalChance: -15, bidChance: -25 };

export const injuryName = (record: Pick<DriverInjuryRecord, 'condition' | 'severity' | 'detail'>): string =>
  `${record.severity} ${!record.detail ? record.condition : record.condition === 'injury' ? `${record.detail} injury` : record.detail}`;

/** A driver who is still recovering and does not appear in the results has missed this race. */
export function countMissedRace(records: readonly DriverInjuryRecord[], raced: ReadonlySet<string>, recovering: (name: string) => boolean): DriverInjuryRecord[] {
  const seen = new Set<string>();
  return records.map(record => {
    // Only the newest record of a driver can still be running.
    if (seen.has(record.driver)) return record;
    seen.add(record.driver);
    return recovering(record.driver) && !raced.has(record.driver) ? { ...record, missed: record.missed + 1 } : record;
  });
}

export function injuryOutcome(record: DriverInjuryRecord, recovering: boolean): string {
  const missed = record.missed === 0 ? '' : `${record.missed} race${record.missed === 1 ? '' : 's'} missed`;
  if (recovering) return missed ? `Still recovering, ${missed} so far` : 'Still recovering';
  return missed || 'No races missed';
}

/** Reads the list from a save; anything that is not a real record is left out. */
export function restoredInjuries(value: unknown): DriverInjuryRecord[] {
  const text = (item: unknown) => typeof item === 'string' ? item.slice(0, 100) : '';
  return (Array.isArray(value) ? value : []).filter(item => item && typeof item.driver === 'string' && item.driver && Number.isFinite(item.year) && Number.isFinite(item.round)
    && ['injury', 'illness'].includes(item.condition) && ['minor', 'moderate', 'major'].includes(item.severity)).slice(0, MAX_INJURY_RECORDS).map(item => ({
    driver: text(item.driver), team: text(item.team), year: Math.floor(item.year), round: Math.max(1, Math.floor(item.round)), race: text(item.race), date: /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : '',
    condition: item.condition, severity: item.severity, detail: text(item.detail), missed: Math.max(0, Math.min(30, Math.floor(Number(item.missed) || 0))),
  }));
}
