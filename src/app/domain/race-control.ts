/**
 * Race control: red and yellow flags, investigations and time penalties. Pure functions.
 * The race log is the only record: every investigation and penalty is read back from its line in the log.
 */
export type Offence = 'unsafe-release' | 'off-track' | 'jump-start' | 'pit-speed';
export type Investigation = { name: string; offence: Offence; detail: string; lap: number; verdictLap: number };
export type Penalty = { name: string; reason: string; seconds: number; lap: number; servedLap: number };

const OFFENCES: Record<Offence, string> = { 'unsafe-release': 'an unsafe release', 'off-track': 'passing off the track', 'jump-start': 'a jump start', 'pit-speed': 'speeding in the pit lane' };
export const PENALTY_SECONDS = 5;
/** Chance that an investigation ends in a penalty. */
const GUILTY: Record<Offence, number> = { 'unsafe-release': 0.6, 'off-track': 2 / 3, 'jump-start': 1, 'pit-speed': 1 };
export function guiltyChance(offence: Offence): number { return GUILTY[offence]; }

export function investigationEvent(name: string, offence: Offence, lap: number, verdictLap: number, detail = ''): string {
  return `INVESTIGATION: ${name} is under investigation on lap ${lap} for ${OFFENCES[offence]}${detail && ` ${detail}`}. The verdict comes on lap ${verdictLap}.`;
}
export function penaltyEvent(name: string, offence: Offence, lap: number): string { return `PENALTY: ${name} receives a ${PENALTY_SECONDS}-second time penalty for ${OFFENCES[offence]} on lap ${lap}.`; }
export function noActionEvent(name: string, offence: Offence, lap: number): string { return `NO ACTION: ${name} gets no penalty for ${OFFENCES[offence]} on lap ${lap}.`; }
export function servedEvent(name: string, seconds: number, lap: number): string { return `PENALTY SERVED: ${name} serves ${seconds} seconds at the stop on lap ${lap}.`; }
export function placeBackEvent(name: string, other: string, lap: number): string { return `PLACE GIVEN BACK: ${name} lets ${other} through again on lap ${lap} after a pass off the track.`; }
export function redFlagEvent(lap: number, name: string): string { return `RED FLAG: the race is stopped on lap ${lap} after a crash by ${name}.`; }
export function restartEvent(lap: number): string { return `RESTART: standing start on lap ${lap}.`; }

/** Investigations without a verdict so far. */
export function openInvestigations(events: readonly string[], lap: number): Investigation[] {
  const found = [...new Set(events)].flatMap((event): Investigation[] => {
    const match = /^INVESTIGATION: (.+?) is under investigation on lap (\d+) for (.+)\. The verdict comes on lap (\d+)\.$/.exec(event);
    const offence = match && (Object.keys(OFFENCES) as Offence[]).find(key => match[3].startsWith(OFFENCES[key]));
    return match && offence ? [{ name: match[1], offence, detail: match[3].slice(OFFENCES[offence].length).trim(), lap: Number(match[2]), verdictLap: Number(match[4]) }] : [];
  });
  return found.filter(item => item.lap <= lap && !events.includes(penaltyEvent(item.name, item.offence, item.verdictLap)) && !events.includes(noActionEvent(item.name, item.offence, item.verdictLap)));
}
/** Every time penalty in the log, with the lap on which it was served, or 0. */
export function timePenalties(events: readonly string[]): Penalty[] {
  const log = [...new Set(events)];
  const served = log.flatMap(event => { const match = /^PENALTY SERVED: (.+?) serves (\d+) seconds at the stop on lap (\d+)/.exec(event); return match ? [{ name: match[1], lap: Number(match[3]) }] : []; });
  return log.flatMap(event => {
    const match = /^PENALTY: (.+?) receives a (\d+)-second time penalty(?: for (.+))? on lap (\d+)/.exec(event);
    // A stop clears everything that was open by then.
    return match ? [{ name: match[1], reason: match[3] ?? '', seconds: Number(match[2]), lap: Number(match[4]), servedLap: served.find(item => item.name === match[1] && item.lap >= Number(match[4]))?.lap ?? 0 }] : [];
  });
}
/** The lap on which the race was last stopped, or 0. */
export function redFlagLap(events: readonly string[]): number { return Math.max(0, ...events.map(event => Number(/^RED FLAG: the race is stopped on lap (\d+)/.exec(event)?.[1] ?? 0))); }

/** Seconds between two cars on the grid of a restart. */
export const GRID_GAP = 0.35;
/** Seconds a car wins (minus) or loses at a standing restart: softer tyres grip at once, and some drivers start better. */
export function restartSeconds(tyre: string, startsSkill: number, random: () => number): number {
  return (tyre === 'Soft' ? -0.45 : tyre === 'Hard' ? 0.3 : 0) + (80 - startsSkill) * 0.012 + (random() - 0.5) * 0.8;
}
/** Is a pass between two cars forbidden, because one of the cars that ran wide (`incidents`, race times) is close by? */
export function underYellow(incidents: readonly number[], ahead: number, behind: number): boolean {
  return incidents.some(time => Math.abs(time - ahead) < 3 || Math.abs(time - behind) < 3);
}

/** A driver with less composure breaks the rules more easily: 0.5 to 2, and 1 for an average driver. */
export const careless = (composure: number) => Math.max(0.5, Math.min(2, 1 + (82 - composure) * 0.04));
export function jumpStartChance(composure: number): number { return 0.004 * careless(composure); }
export function pitSpeedChance(composure: number): number { return 0.005 * careless(composure); }
export function offTrackPassChance(composure: number): number { return 0.03 * careless(composure); }
/** Per stop with another car in the pit lane; a better crew (0 to 3) looks better. */
export function unsafeReleaseChance(crewLevel: number): number { return 0.05 - 0.011 * Math.max(0, Math.min(3, crewLevel)); }
/** Chance that a crash stops the race. Street circuits, with a higher `safetyCarFactor`, have less room to clear the car. */
export function redFlagChance(safetyCarFactor: number): number { return Math.min(0.6, 0.34 * safetyCarFactor); }
