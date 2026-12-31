/**
 * Live race commentary: turns the simulator's technical race events into short, varied
 * broadcast-style lines, and gives each of your drivers a recognisable radio voice.
 * Pure functions: the same event always produces the same line, so the feed is stable between renders.
 */

export type CommentaryTone = 'overtake' | 'battle' | 'incident' | 'retirement' | 'pit' | 'flag' | 'weather' | 'penalty' | 'radio' | 'position' | 'lead' | 'info';
export type CommentaryLine = { id: string; lap: number; tone: CommentaryTone; text: string; own: boolean; speaker?: string };
export type DriverPersona = 'calm' | 'fiery' | 'analytical' | 'upbeat';
export type RadioMoment = 'gain' | 'loss' | 'pit' | 'damage' | 'retire' | 'points' | 'lead' | 'safety-car' | 'win' | 'podium' | 'no-points';

/** Small stable string hash for picking a variant. */
export function commentaryHash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

function pick<T>(options: T[], key: string): T { return options[commentaryHash(key) % options.length]; }

const lastName = (name: string) => name.trim().split(/\s+/).slice(-1)[0] ?? name;

type Rule = { pattern: RegExp; tone: CommentaryTone; lines: ((m: RegExpMatchArray) => string)[]; skip?: boolean };

const RULES: Rule[] = [
  { pattern: /^(.+?) (?:completes an aggressive overtake on|overtakes) (.+?) on lap \d+/i, tone: 'overtake', lines: [
    m => `${m[1]} dives down the inside of ${lastName(m[2])} — and makes it stick!`,
    m => `Brilliant from ${lastName(m[1])}, around the outside of ${m[2]}!`,
    m => `${m[1]} gets the tow on the straight and sweeps past ${lastName(m[2])}.`,
    m => `${m[2]} can't hold off ${lastName(m[1])} any longer. Position lost.`,
    m => `Late on the brakes, ${lastName(m[1])} is through on ${lastName(m[2])}!`,
  ] },
  { pattern: /^(.+?) (?:attacks|tries to pass) (.+?) on lap \d+(?:, but| ; |; but|, but the defender)/i, tone: 'battle', lines: [
    m => `${lastName(m[1])} has a look at ${lastName(m[2])}, but the door is shut.`,
    m => `${m[2]} defends the inside line and keeps ${lastName(m[1])} behind.`,
    m => `Wheel to wheel! ${lastName(m[1])} and ${lastName(m[2])}, but no way through yet.`,
  ] },
  { pattern: /^(.+?) attacks (.+?) on lap \d+; tyre and pace advantage/i, tone: 'battle', lines: [
    m => `${lastName(m[1])} is all over the back of ${lastName(m[2])} on fresher tyres.`,
    m => `${m[1]} is closing fast on ${lastName(m[2])} — this could be a move soon.`,
  ] },
  { pattern: /^(.+?) defends against pressure from (.+?) on lap \d+/i, tone: 'battle', lines: [
    m => `${lastName(m[1])} is under real pressure from ${lastName(m[2])}.`,
    m => `${m[2]} filling the mirrors of ${lastName(m[1])}.`,
  ] },
  { pattern: /^(.+?) locks up on lap \d+/i, tone: 'incident', lines: [
    m => `Big lock-up for ${m[1]}! Smoke pouring off the front-left.`,
    m => `${lastName(m[1])} runs wide after a lock-up — that will cost time.`,
    m => `Flat-spot alert: ${m[1]} misjudges the braking into the hairpin.`,
  ] },
  { pattern: /^(.+?) retires on lap \d+ with an? (.+?) failure/i, tone: 'retirement', lines: [
    m => `Oh no — ${m[1]} is slowing down. A ${m[2]} failure. Race over.`,
    m => `${m[1]} pulls off the track! The team confirms a ${m[2]} failure.`,
    m => `Heartbreak for ${lastName(m[1])}: ${m[2]} failure, and the car is parked.`,
  ] },
  { pattern: /^(.+?) retires on lap \d+ after a driver incident/i, tone: 'retirement', lines: [
    m => `${m[1]} is in the barriers! The driver is OK, but the race is done.`,
    m => `Huge moment — ${lastName(m[1])} loses it and that's the end of the afternoon.`,
  ] },
  { pattern: /^(.+?) suffers a puncture on lap \d+/i, tone: 'incident', lines: [
    m => `Puncture for ${m[1]}! The tyres simply gave up. Limping back to the pits.`,
    m => `${lastName(m[1])} has a delaminating tyre — that was a stint too far.`,
  ] },
  { pattern: /^(?:TEAMMATE )?CONTACT: (.+?) and (.+?) touch on lap/i, tone: 'incident', lines: [
    m => `Contact! ${m[1]} and ${m[2]} bang wheels.`,
    m => `${lastName(m[1])} goes for the gap, ${lastName(m[2])} closes the door, and they touch!`,
  ] },
  { pattern: /^DAMAGE: (.+?) has a puncture on lap/i, tone: 'incident', lines: [
    m => `Puncture for ${m[1]}! It is a long way back to the pits on three wheels.`,
  ] },
  { pattern: /^DAMAGE: (.+?) has (light|clear|heavy) (.+?) damage on lap/i, tone: 'incident', lines: [
    m => m[2] === 'light' ? `A scratch on the ${m[3]} of ${m[1]}. The car still looks healthy.` : `Bits of carbon fibre everywhere: ${m[2]} ${m[3]} damage for ${m[1]}.`,
    m => m[2] === 'heavy' ? `That ${m[3]} is destroyed. How long can ${lastName(m[1])} keep this up?` : `${lastName(m[1])} has damaged the ${m[3]}.`,
  ] },
  { pattern: /^(.+?) retires on lap \d+ with broken suspension/i, tone: 'retirement', lines: [
    m => `The front wheel of ${m[1]} is pointing the wrong way. Race over!`,
    m => `Broken suspension, and ${lastName(m[1])} climbs out of the car.`,
  ] },
  { pattern: /^(.+?) is called in early to replace/i, tone: 'pit', lines: [
    m => `${m[1]} in for a new nose. Quick work from the mechanics.`,
  ] },
  { pattern: /^TEAMMATE HELP: (.+?) lets (.+?) through/i, tone: 'battle', lines: [m => `${lastName(m[1])} moves aside and waves ${lastName(m[2])} through. Good teamwork.`] },
  { pattern: /^TEAMMATE TENSION: (.+?) refuses to give way to (.+?) on/i, tone: 'battle', lines: [m => `${lastName(m[1])} is not giving an inch to ${lastName(m[2])}. They will have words about this!`] },
  { pattern: /^(.+?) pits on lap \d+ for fresh tyres \((\w+)\)/i, tone: 'pit', lines: [
    m => `${m[1]} dives into the pit lane — ${m[2].toLowerCase()}s go on.`,
    m => `Box, box for ${lastName(m[1])}. Out on the ${m[2].toLowerCase()} tyre.`,
    m => `Pit stop for ${m[1]}, switching to ${m[2].toLowerCase()}s.`,
  ] },
  { pattern: /^PIT EXIT: (.+?) is projected to gain track position/i, tone: 'pit', lines: [m => `The undercut is working for ${m[1]}, out in clean air!`] },
  { pattern: /^PIT EXIT: (.+?) (?:is projected to lose track position|rejoins in traffic)/i, tone: 'pit', lines: [m => `${m[1]} comes out in traffic. That's not what the team wanted.`] },
  { pattern: /^PENALTY: (.+?) receives a (\d+)-second time penalty for causing a collision/i, tone: 'penalty', lines: [m => `${m[2]} seconds for ${m[1]}. The stewards blame ${lastName(m[1])} for that collision.`] },
  { pattern: /^PENALTY: (.+?) receives a (\d+)-second time penalty for (an unsafe release|passing off the track|a jump start|speeding in the pit lane)/i, tone: 'penalty', lines: [m => `${m[2]} seconds for ${m[1]}, for ${m[3]}.`] },
  { pattern: /^START: (.+?) stalls on the grid/i, tone: 'incident', lines: [m => `${m[1]} is stuck on the grid! The whole field streams past.`] },
  { pattern: /^START: (.+?) gets away slowly/i, tone: 'incident', lines: [m => `Too much wheelspin for ${m[1]}. That costs places before the first corner.`] },
  { pattern: /^TRAFFIC: (.+?) laps (.+?) on lap \d+ and loses ([\d.]+) s/i, tone: 'battle', lines: [m => `${m[1]} comes up to lap ${m[2]} and loses ${m[3]} seconds in traffic.`] },
  { pattern: /^RIVAL PIT WALL: (.+?) prepare a stop for (.+?) on lap/i, tone: 'pit', lines: [m => `The ${m[1]} crew is in the pit lane. A stop for ${m[2]}, or only a game?`] },
  { pattern: /^BLUFF: (.+?) keep (.+?) out on lap/i, tone: 'pit', lines: [m => `No stop for ${m[2]}. ${m[1]} were bluffing!`] },
  { pattern: /^FAKE STOP: (.+?) fall for it on lap \d+ and call (.+?) in/i, tone: 'pit', lines: [m => `${m[1]} fall for the fake stop and call ${m[2]} in!`] },
  { pattern: /^FAKE STOP: (.+?) do not react/i, tone: 'pit', lines: [m => `A fake stop, but ${m[1]} do not react.`] },
  { pattern: /^COVERED: (.+?) answer your stop on lap \d+ and call (.+?) in/i, tone: 'pit', lines: [m => `${m[1]} answer at once and call ${m[2]} in.`] },
  { pattern: /^SAND: /i, tone: 'weather', lines: [() => 'The wind blows sand across the track. Grip is gone for a few laps.'] },
  { pattern: /^TRAIT: (.+?) on lap \d+\.$/i, tone: 'battle', lines: [m => `${m[1]}.`] },
  { pattern: /^TOW: (.+?) follows (.+?) on the/i, tone: 'battle', lines: [m => `${m[1]} sits in the tow of ${m[2]} on the long straights.`] },
  { pattern: /^PROBLEM: (.+?) has touched the wall/i, tone: 'incident', lines: [m => `${m[1]} brushes the wall! The car drives on, but it does not look straight.`] },
  { pattern: /^PENALTY SERVED: (.+?) serves (\d+) seconds/i, tone: 'penalty', lines: [m => `${m[1]} waits ${m[2]} seconds in the pit box. The penalty is served.`] },
  { pattern: /^INVESTIGATION: (.+?) is under investigation on lap \d+ for (.+)\. The verdict/i, tone: 'penalty', lines: [m => `The stewards are looking at ${m[1]}, for ${m[2]}.`] },
  { pattern: /^NO ACTION: (.+?) gets no penalty for (.+) on lap/i, tone: 'penalty', lines: [m => `No penalty for ${m[1]}. The stewards take no action.`] },
  { pattern: /^PLACE GIVEN BACK: (.+?) lets (.+?) through again/i, tone: 'penalty', lines: [m => `${m[1]} went off the track to pass, and gives the place back to ${lastName(m[2])}.`] },
  { pattern: /^RED FLAG: the race is stopped on lap \d+ after a crash by (.+)\.$/i, tone: 'flag', lines: [m => `Red flag! The race is stopped after the crash of ${m[1]}. Everybody may change tyres.`] },
  { pattern: /^RESTART: standing start/i, tone: 'flag', lines: [() => 'Lights out again! A standing start, and the whole field is together.'] },
  { pattern: /^PENALTY: (.+?) receives a 5-second/i, tone: 'penalty', lines: [m => `Five-second penalty for ${m[1]}: too many track-limit offences.`, m => `The stewards have had enough: five seconds for ${lastName(m[1])}.`] },
  { pattern: /^TRACK LIMITS: (.+?) receives a warning/i, tone: 'penalty', lines: [m => `Black-and-white flag for ${lastName(m[1])}: one more and it's a penalty.`] },
  { pattern: /^VIRTUAL SAFETY CAR deployed/i, tone: 'flag', lines: [() => 'Virtual Safety Car! Everyone has to slow down — a cheap pit stop is on offer.'] },
  { pattern: /^SAFETY CAR deployed/i, tone: 'flag', lines: [() => 'Safety Car! The field bunches up and the strategists go to work.', () => 'The Safety Car is out — every gap has just been wiped away.'] },
  { pattern: /^Track clear on lap \d+/i, tone: 'flag', lines: [() => 'Green flag! Racing resumes — watch the restart.', () => 'And we are green again. Back to full racing speed.'] },
  { pattern: /^Rain starts on lap \d+/i, tone: 'weather', lines: [() => 'Rain! Drops on the visors and the pit crews are getting the intermediates ready.', () => 'Here comes the rain — this race just got a lot more interesting.'] },
  { pattern: /^WIND: strong/i, tone: 'weather', lines: [() => 'It is very windy today. Watch for cars running wide when a gust catches them.'] },
  { pattern: /^Drizzle starts on lap \d+/i, tone: 'weather', lines: [() => 'A little drizzle now. Stay out on slicks or gamble on a stop?', () => 'Light drizzle on the visors. The slicks still work, just about.'] },
  { pattern: /^Heavy rain starts on lap \d+/i, tone: 'weather', lines: [() => 'It is pouring now! There is standing water, and only the full wets cope.'] },
  { pattern: /^The rain eases on lap \d+/i, tone: 'weather', lines: [() => 'The rain is easing off. The track gets a little better every lap.'] },
  { pattern: /^The rain stops on lap \d+/i, tone: 'weather', lines: [() => 'The rain has stopped. Now it is a guessing game: who goes back to slicks first?'] },
  { pattern: /^WEATHER: The engineer expects (.+?) \(.+\)\.$/i, tone: 'weather', lines: [m => `The teams expect ${m[1]}, but nobody knows for certain.`] },
  { pattern: /^TYRE CRITICAL: (.+?) has only (\d+)%/i, tone: 'incident', lines: [m => `${m[1]} is on tyres with ${m[2]}% left. This is on a knife edge.`] },
  { pattern: /^LATE-RACE PRESSURE: (.+?) reports fading grip/i, tone: 'battle', lines: [m => `${lastName(m[1])} is struggling for grip as the laps run down.`] },
  { pattern: /^TEAMMATES RUNNING CLOSE: (.+?) and (.+?) are fighting/i, tone: 'battle', lines: [m => `Team-mate battle! ${lastName(m[1])} and ${lastName(m[2])} are inches apart.`] },
  { pattern: /^PROBLEM: (.+?) (has a slow puncture|has an engine that is too hot|has brakes that are too hot|is losing gears|has battery trouble) on lap \d+\.(.*)$/i, tone: 'incident', lines: [
    m => `Trouble! ${m[1]} ${m[2]}.${m[3]}`,
    m => `${m[1]} ${m[2]}!${m[3]}`,
  ] },
  { pattern: /^BURST TYRE: (.+?)'s damaged tyre/i, tone: 'incident', lines: [m => `The tyre of ${m[1]} lets go! It is a slow lap back to the pits on three wheels.`] },
  { pattern: /^SLOW STOP: (.+?) loses ([\d.]+) s in the pits on lap \d+ because of (.+)\.$/i, tone: 'pit', lines: [
    m => `Problems in the pit lane: ${m[3]} costs ${m[1]} ${m[2]} seconds.`,
    m => `${lastName(m[1])} is still standing there! It is ${m[3]}, and ${m[2]} seconds are gone.`,
  ] },
  { pattern: /^RADIO: (.+?) (asks for an early stop|wants to stay out longer|asks to be let past a teammate) on lap \d+\. (.+)$/i, tone: 'battle', lines: [m => `Radio from ${m[1]}, who ${m[2]}. ${m[3]}`] },
  { pattern: /^(.+?) retires on lap \d+ to save the (.+?)\.$/i, tone: 'retirement', lines: [m => `${m[1]} rolls into the garage. The team stops the car to save the ${m[2]}.`] },
  { pattern: /^STRATEGY: (.+?) stays out/i, tone: 'pit', lines: [m => `${m[1]} stays out. The team is gambling on track position.`] },
];

/** A broadcast line for a simulator event, or null for internal notes that would not be commentated. */
export function commentaryForEvent(event: string, lap: number, ownDrivers: string[]): CommentaryLine | null {
  for (const rule of RULES) {
    const match = event.match(rule.pattern);
    if (!match) continue;
    const text = pick(rule.lines, event)(match);
    const own = ownDrivers.some(name => event.includes(name));
    // Pit-exit traffic reads are only interesting for your own cars.
    if (/^PIT EXIT:/i.test(event) && !own) return null;
    return { id: `e-${commentaryHash(event)}-${lap}`, lap, tone: rule.tone, text, own };
  }
  return null;
}

/** A recognisable voice for each driver, stable for the whole career. */
export function driverPersona(name: string): DriverPersona {
  const personas: DriverPersona[] = ['calm', 'fiery', 'analytical', 'upbeat'];
  return personas[commentaryHash(name) % personas.length];
}

const VOICES: Record<string, DriverPersona> = {
  'The Hothead': 'fiery', 'The Ambitious Star': 'fiery', 'The Perfectionist': 'analytical', 'The Veteran': 'calm', 'The Future Champion': 'calm', 'The Team Player': 'upbeat',
};

/** The voice that goes with a personality. */
export function personaFor(personality: string, name: string): DriverPersona { return VOICES[personality] ?? driverPersona(name); }

const RADIO: Record<DriverPersona, Record<RadioMoment, string[]>> = {
  calm: {
    gain: ['Copy, that one is done. Keep feeding me the gaps.', 'Nice and tidy. What is the gap to the next car?'],
    loss: ['That car had better traction. I will get the place back.', 'OK, lost one. No drama, the pace is there.'],
    pit: ['Copy, boxing this lap.', 'Understood. In this lap.'],
    damage: ['I have some damage. Car still drives OK.', 'Something is broken. Tell me if we stop.'],
    retire: ['Car has stopped. Sorry guys.', 'I have lost power. Parking it.'],
    points: ['Good job everyone. Solid points today.', 'Thanks guys, that is a good result for us.'],
    lead: ['Leading. Let us keep it clean.', 'OK, P1. Just tell me the gaps.'],
    'safety-car': ['Safety Car, copy. What are we doing?', 'Understood, delta positive.'],
    win: ['We won. Great work, everyone.', 'P1. That was a perfect race from the team.'],
    podium: ['A podium. Very well done, guys.', 'Good result. The car was strong all day.'],
    'no-points': ['Not our day. We look at it and come back.', 'That was all the car had today. Thanks, guys.'],
  },
  fiery: {
    gain: ['YES! Come on! Who is next?!', 'Get in there! That is how you do it!'],
    loss: ['I got pushed off the track! Unbelievable!', 'What was that?! There was no space left for me!'],
    pit: ['Why now?! OK, OK, boxing.', 'Fine, box. But this better work.'],
    damage: ['The car is broken! Did you see that?!', 'Damage! I am losing everything in the fast corners!'],
    retire: ['No! NO! The car is dead!', 'Every time! The car just stopped!'],
    points: ['Points! We fought for every single one!', 'Yes guys! That is what I am talking about!'],
    lead: ['We are leading this! Push, push!', 'P1! Nobody is getting past now!'],
    'safety-car': ['Safety Car?! I just built that gap!', 'Ah, Safety Car. Tell me we are pitting!'],
    win: ['YES! YES! We won it! Come on!', 'Get in! Nobody could touch us today!'],
    podium: ['Podium! We earned that one!', 'Yes! Get that trophy ready!'],
    'no-points': ['No points. That is not good enough!', 'All that fighting for nothing!'],
  },
  analytical: {
    gain: ['Move complete. Rear tyres feel OK, I can keep this pace.', 'Done. The car ahead was struggling on the exit of turn 3.'],
    loss: ['Lost the position, my rears are overheating in sector two.', 'That car had a better exit. I need more traction out of the slow corners.'],
    pit: ['Box confirmed. Check the front-left, it is graining.', 'Copy. Which compound, and where do we rejoin?'],
    damage: ['I have damage. Can you see in the data what it costs us?', 'The balance has shifted, something on the car is damaged.'],
    retire: ['Lost drive. Shutting the car down per procedure.', 'Pressure warning, car has stopped. Check the data.'],
    points: ['Good execution. The strategy call on the stop was right.', 'Points secured. Let us review the first stint, we lost time there.'],
    lead: ['Leading. Managing the tyres, the gap is under control.', 'P1. I can hold this pace for about ten more laps.'],
    'safety-car': ['Safety Car. If we stop now we lose roughly ten seconds less.', 'Copy Safety Car. Tyre temperatures will drop, warn me before the restart.'],
    win: ['That is the win. Pace and tyre management were exactly on plan.', 'P1. Every part of the plan worked today.'],
    podium: ['Podium confirmed. The balance was right where we wanted it.', 'A podium. The long-run work paid off.'],
    'no-points': ['Outside the points. We were missing pace, let us find out where.', 'No points. I have a list of things for the debrief.'],
  },
  upbeat: {
    gain: ['Woohoo! That was fun!', 'Let\'s go! Great car today guys!'],
    loss: ['Ah, lost that one. No worries, plenty of laps left!', 'Lost one, but we are having a race here!'],
    pit: ['Boxing! Fast stop please, guys!', 'In we come! Let\'s make it a quick one!'],
    damage: ['Oops, little kiss. Still racing!', 'Bit of damage, but the car still feels good!'],
    retire: ['Ah man, the car stopped. Sorry guys, we go again next time.', 'That is a shame. We were having a good race.'],
    points: ['Points! Amazing job guys, thank you!', 'Brilliant! Love you guys!'],
    lead: ['We are leading! Is this real?!', 'P1! Best day ever, keep it coming!'],
    'safety-car': ['Safety Car, time for a coffee! What is the plan?', 'Safety Car! Let\'s use it well!'],
    win: ['We won! We actually won! I love you guys!', 'P1! What a day! Party tonight!'],
    podium: ['Podium! Champagne time!', 'We are on the podium! Amazing, guys!'],
    'no-points': ['No points, but we keep smiling. Next one is ours!', 'Not today, guys. Thanks for the effort, we go again!'],
  },
};

/** What your driver says on the radio at a given moment, in their own voice. */
export function radioLine(driver: string, moment: RadioMoment, key: string, persona: DriverPersona = driverPersona(driver)): string {
  return pick(RADIO[persona][moment], `${driver}-${moment}-${key}`);
}

export function personaLabel(persona: DriverPersona): string {
  return persona === 'calm' ? 'Ice cool' : persona === 'fiery' ? 'Fiery' : persona === 'analytical' ? 'Technical' : 'Upbeat';
}
