/** Why a car is out of the race, read from the race log ("<name> retires on lap N <cause>."). */
export type Retirement = { lap: number; cause: string; explanation: string };

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function retirementOf(name: string, events: readonly string[], upToLap = Infinity): Retirement | null {
  const pattern = new RegExp(`^${escape(name)} retires on lap (\\d+) (.+?)\\.?$`);
  for (const event of events) {
    const match = pattern.exec(event);
    if (!match) continue;
    const lap = Number(match[1]);
    if (lap > upToLap) continue;
    return { lap, ...describe(match[2]) };
  }
  return null;
}

function describe(detail: string): { cause: string; explanation: string } {
  const failure = /^with an? (.+) failure$/.exec(detail);
  if (failure) return { cause: `${capitalise(failure[1])} failure`, explanation: 'A technical fault stopped the car. Reliability upgrades and fresher parts lower the risk.' };
  if (/^after a driver incident$/.test(detail)) return { cause: 'Crash', explanation: 'The driver made a mistake and could not continue. Composure and a calmer race pace lower the risk.' };
  const suspension = /^with broken suspension\s*(.*)$/.exec(detail);
  if (suspension) return { cause: 'Broken suspension', explanation: `Contact damage broke the suspension${suspension[1] ? ` ${suspension[1]}` : ''}.` };
  const saved = /^to save the (.+)$/.exec(detail);
  if (saved) return { cause: `${capitalise(saved[1])} trouble`, explanation: `The team stopped the car to save the ${saved[1]}.` };
  return { cause: capitalise(detail.replace(/^(with|after) (an? )?/, '')), explanation: '' };
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
