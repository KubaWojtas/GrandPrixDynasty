/** The evening before qualifying: every Grand Prix has its own place, with one small choice. Pure functions: no Angular, no component state. */
export type EveningKind = 'fans' | 'sponsors' | 'drivers' | 'crew';
export type EveningScene = 'harbour' | 'city' | 'grandstand' | 'forest' | 'desert' | 'coast';
/** Flags hang as banners with three bands, across (`h`) or upright (`v`), or as pennants in these colours. */
export type EveningLook = { scene: EveningScene; sky: string; land: string; colors: readonly [string, string, string]; bands?: 'h' | 'v' };
/** Three of the four kinds, each in the words of this place. `crewCost`: who is let down when you stay in the garage. */
export type EveningPlace = { title: string; text: string; look: EveningLook; choices: readonly [EveningKind, string][]; crewCost: 'fans' | 'sponsors' };
/** `race` is the season and round. `settled`: qualifying has started, so the choice has counted. */
export type EveningChoice = { race: string; choice: EveningKind | ''; settled: boolean };

/** Points for the fans, every sponsor's satisfaction and both drivers' morale; seconds for a stop and for a qualifying lap. */
export const EVENING = { fans: 2, sponsors: 2, morale: 2, stop: 0.1, lap: 0.02, fansLost: 1, sponsorsLost: 2 };

const NIGHT = '#101a2b', DUSK = '#2b2038', WARM = '#3a2530';
const RED = '#e5404a', WHITE = '#f4f5f7', GREEN = '#3fae7a', BLUE = '#3f6fd1', GOLD = '#f5c451', ORANGE = '#f08a3c', BLACK = '#20242d', PINK = '#ef7fb0', TEAL = '#45b8b8', MAROON = '#8c2f4b';
const look = (scene: EveningScene, sky: string, land: string, colors: EveningLook['colors'], bands?: 'h' | 'v'): EveningLook => ({ scene, sky, land, colors, bands });

/** By the key of the circuit profile. */
export const EVENING_PLACES: Readonly<Record<string, EveningPlace>> = {
  australia: { title: 'Lights around the lake', text: 'The paddock in Melbourne sits in a city park. After practice the whole town comes for a walk.', look: look('city', DUSK, '#26344f', [GREEN, GOLD, GREEN]), crewCost: 'fans',
    choices: [['fans', 'Join the walk in the park'], ['drivers', 'Give your drivers a free evening'], ['crew', 'Keep everybody in the garage']] },
  china: { title: 'Gifts at the gate', text: 'Fans in Shanghai wait outside with presents they made themselves, one for everybody in the team.', look: look('grandstand', NIGHT, '#22304a', [RED, GOLD, RED]), crewCost: 'fans',
    choices: [['fans', 'Collect them with the whole team'], ['sponsors', 'Show your partners the city'], ['crew', 'Train pit stops instead']] },
  japan: { title: 'The hats of Suzuka', text: 'The grandstand stays full long after practice. Many fans wear a race car they built on their own hat.', look: look('grandstand', DUSK, '#1f3a34', [WHITE, RED, WHITE]), crewCost: 'fans',
    choices: [['fans', 'Judge the best hat'], ['drivers', 'Let your drivers sign and laugh along'], ['crew', 'Thank them and close the doors']] },
  miami: { title: 'A party by the water', text: 'Music, a warm sea and a long list of guests. Your partners hope you will come.', look: look('coast', DUSK, '#21374a', [PINK, TEAL, PINK]), crewCost: 'sponsors',
    choices: [['sponsors', 'Be their guest'], ['drivers', 'Take your drivers to the beach'], ['crew', 'Skip the party and train']] },
  canada: { title: 'Summer night in Montreal', text: 'The streets in town are closed for race week, and everybody is outside.', look: look('city', DUSK, '#24334d', [RED, WHITE, RED], 'v'), crewCost: 'sponsors',
    choices: [['fans', 'Put your show car in the street'], ['sponsors', 'Have dinner with your partners'], ['crew', 'Stay on the island and train']] },
  monaco: { title: 'Night on the harbour', text: 'The whole paddock is on the water tonight. A sponsor invites you to a yacht.', look: look('harbour', NIGHT, '#22304f', [RED, WHITE, RED]), crewCost: 'sponsors',
    choices: [['sponsors', 'Go with both drivers'], ['drivers', 'Let your drivers pick the evening'], ['crew', 'Stay in the garage']] },
  barcelona: { title: 'A long table on the beach', text: 'Your partners have booked dinner by the sea, half an hour from the circuit.', look: look('coast', WARM, '#2a3550', [RED, GOLD, RED], 'h'), crewCost: 'sponsors',
    choices: [['sponsors', 'Take your drivers along'], ['fans', 'Visit the fans at the circuit first'], ['crew', 'Eat in the garage and train']] },
  austria: { title: 'Music in the mountains', text: 'A brass band plays between the tents, and the hills are full of fans.', look: look('forest', DUSK, '#1c3a30', [RED, WHITE, RED], 'h'), crewCost: 'fans',
    choices: [['fans', 'Walk up the hill to them'], ['drivers', 'Give your drivers an evening outside'], ['crew', 'Work with the doors closed']] },
  silverstone: { title: 'Called on stage', text: 'Thousands of fans stand in front of the stage at Silverstone. They are calling for your team.', look: look('grandstand', DUSK, '#21394a', [BLUE, WHITE, RED]), crewCost: 'fans',
    choices: [['fans', 'Go up with the whole team'], ['sponsors', 'Watch from the lounge with your partners'], ['crew', 'Use the quiet evening to train']] },
  spa: { title: 'Fires on the campsite', text: 'Smoke hangs between the trees around Spa. The campsites are full, whatever the weather does.', look: look('forest', NIGHT, '#16332a', [BLACK, GOLD, RED], 'v'), crewCost: 'fans',
    choices: [['fans', 'Visit the campsite'], ['drivers', 'Let your drivers sit by the fire'], ['crew', 'Stay dry and train']] },
  hungary: { title: 'A boat on the Danube', text: 'Budapest lights up in the evening, and one of the boats is waiting for your team.', look: look('harbour', WARM, '#33304f', [RED, WHITE, GREEN], 'h'), crewCost: 'sponsors',
    choices: [['sponsors', 'Invite your partners on board'], ['drivers', 'Make it an evening for your drivers'], ['crew', 'Send the boat away and train']] },
  dutch: { title: 'The beach turns orange', text: 'The circuit lies behind the dunes of Zandvoort. The party has already moved to the beach.', look: look('coast', DUSK, '#4a3a33', [ORANGE, WHITE, ORANGE]), crewCost: 'fans',
    choices: [['fans', 'Join the orange crowd'], ['sponsors', 'Rent a beach house for your partners'], ['crew', 'Stay behind the dunes and train']] },
  monza: { title: 'The tifosi at the gate', text: 'Thousands of fans walk to the paddock after practice. They would love to see your team.', look: look('grandstand', NIGHT, '#1a3a31', [GREEN, WHITE, RED], 'v'), crewCost: 'fans',
    choices: [['fans', 'Open the garage to them'], ['drivers', 'Send your drivers to the fence'], ['crew', 'Keep the doors closed']] },
  madrid: { title: 'Dinner at eleven', text: 'Nobody in Madrid eats early. The city is only waking up when the garage goes quiet.', look: look('city', WARM, '#3a3048', [RED, GOLD, RED], 'h'), crewCost: 'sponsors',
    choices: [['sponsors', 'Book a table for your partners'], ['drivers', 'Take your drivers into town'], ['crew', 'Call it a night and train']] },
  baku: { title: 'Tea behind the old walls', text: 'The track runs past the old city. Behind the walls it is calm, and the tea is ready.', look: look('city', WARM, '#4a3b3a', [BLUE, RED, GREEN], 'h'), crewCost: 'sponsors',
    choices: [['drivers', 'Sit down with your drivers'], ['sponsors', 'Show your partners the old city'], ['crew', 'Train in the pit lane']] },
  sepang: { title: 'The night market', text: 'It is still warm after dark, and the food stalls are open until late.', look: look('city', NIGHT, '#1f3a3a', [BLUE, GOLD, RED]), crewCost: 'fans',
    choices: [['fans', 'Meet the fans at the stalls'], ['drivers', 'Let your drivers choose the food'], ['crew', 'Train in the cool of the night']] },
  singapore: { title: 'The city that stays up', text: 'The race is at night, so the team lives by European time. At midnight your day is only half over.', look: look('city', NIGHT, '#223252', [RED, WHITE, RED]), crewCost: 'sponsors',
    choices: [['sponsors', 'Meet your partners on a roof terrace'], ['fans', 'Walk along the bay with the fans'], ['crew', 'Use the night to train']] },
  austin: { title: 'Campfire and guitars', text: 'Fans have parked their campers around the circuit. Somebody starts to play.', look: look('forest', WARM, '#3a3a2c', [RED, WHITE, BLUE]), crewCost: 'fans',
    choices: [['fans', 'Bring your team to the campfire'], ['sponsors', 'Hold a barbecue for your partners'], ['crew', 'Train until the music stops']] },
  mexico: { title: 'The stadium sings', text: 'The track runs through an old baseball stadium. Tonight the stands are singing without any cars.', look: look('grandstand', DUSK, '#3a2a48', [GREEN, WHITE, RED]), crewCost: 'fans',
    choices: [['fans', 'Walk into the stadium'], ['drivers', 'Let your drivers take a bow'], ['crew', 'Listen from the garage and train']] },
  brazil: { title: 'Drums at Interlagos', text: 'The drums start before the sun is down, and they do not plan to stop.', look: look('grandstand', WARM, '#1f3d33', [GREEN, GOLD, BLUE]), crewCost: 'fans',
    choices: [['fans', 'Dance along at the fence'], ['sponsors', 'Show your partners the best seats'], ['crew', 'Train to the rhythm']] },
  'las-vegas': { title: 'The Strip at night', text: 'Every hotel has a show, and every show has a seat for somebody from Formula 1.', look: look('city', NIGHT, '#3a2450', [GOLD, PINK, TEAL]), crewCost: 'sponsors',
    choices: [['sponsors', 'Take your partners to a show'], ['drivers', 'Give your drivers the best seats'], ['crew', 'Ignore the lights and train']] },
  qatar: { title: 'Dinner in the dunes', text: 'Carpets, lanterns and a very quiet desert. Your partners have set a table between the dunes.', look: look('desert', NIGHT, '#6b4a3a', [MAROON, WHITE, MAROON]), crewCost: 'sponsors',
    choices: [['sponsors', 'Join them for dinner'], ['drivers', 'Let your drivers enjoy the silence'], ['crew', 'Train under the floodlights']] },
  'abu-dhabi': { title: 'Last evening at the marina', text: 'The boats are lit next to the track. The long year is almost over.', look: look('harbour', DUSK, '#2c3350', [GREEN, WHITE, RED]), crewCost: 'sponsors',
    choices: [['sponsors', 'Thank your partners on board'], ['drivers', 'Look back with your drivers'], ['crew', 'Work as if it were the first race']] },
  bahrain: { title: 'Tents in the desert', text: 'Past the last floodlight the desert begins. Families are camping there, and they wave you over.', look: look('desert', DUSK, '#6a4b3c', [RED, WHITE, RED]), crewCost: 'fans',
    choices: [['fans', 'Visit the tents'], ['sponsors', 'Have coffee with your partners'], ['crew', 'Stay under the floodlights and train']] },
  saudi: { title: 'Along the Red Sea', text: 'A warm wind blows over the boulevard in Jeddah, right next to the fastest street track of the year.', look: look('coast', NIGHT, '#26394a', [GREEN, WHITE, GREEN]), crewCost: 'sponsors',
    choices: [['sponsors', 'Walk the boulevard with your partners'], ['drivers', 'Let your drivers sit by the sea'], ['crew', 'Stay in the pit lane and train']] },
  portimao: { title: 'Fish on the beach', text: 'The Algarve smells of grilled fish and the sea. The fans have kept a place at the table.', look: look('coast', WARM, '#4a4038', [GREEN, RED, GREEN]), crewCost: 'fans',
    choices: [['fans', 'Sit down with the fans'], ['drivers', 'Take your drivers to the beach'], ['crew', 'Stay up in the hills and train']] },
  istanbul: { title: 'A ferry on the Bosphorus', text: 'One side of the water is Europe and the other is Asia. The evening ferry crosses between them.', look: look('harbour', WARM, '#3a3048', [RED, WHITE, RED]), crewCost: 'sponsors',
    choices: [['sponsors', 'Take your partners across'], ['fans', 'Meet the fans on the quay'], ['crew', 'Stay at the circuit and train']] },
};

export const noEvening = (): EveningChoice => ({ race: '', choice: '', settled: false });
/** From the save. */
export function restoreEvening(raw: unknown): EveningChoice {
  const data = raw as Partial<EveningChoice> | null | undefined;
  if (!data || typeof data.race !== 'string' || !data.race) return noEvening();
  return { race: data.race, choice: ['fans', 'sponsors', 'drivers', 'crew'].includes(data.choice as string) ? data.choice! : '', settled: data.settled === true };
}

/** `fans` is what the gain is worth at today's score. */
export function eveningDetail(kind: EveningKind, i: { fans: number; crewCost: 'fans' | 'sponsors' }): string {
  const lap = `Your drivers are ${EVENING.lap} s a lap slower in qualifying.`;
  if (kind === 'fans') return `Fans +${i.fans}. Your crew has less time to train: pit stops ${EVENING.stop} s slower on Sunday.`;
  if (kind === 'sponsors') return `Satisfaction of every sponsor +${EVENING.sponsors}. ${lap}`;
  if (kind === 'drivers') return `Morale +${EVENING.morale} for both. ${lap}`;
  return `Pit stops ${EVENING.stop} s faster on Sunday. ${i.crewCost === 'fans' ? `The fans are disappointed: fans −${EVENING.fansLost}.` : `Your sponsors missed you: satisfaction −${EVENING.sponsorsLost}.`}`;
}
/** Seconds on every stop of yours. */
export const stopSeconds = (choice: string): number => choice === 'fans' ? EVENING.stop : choice === 'crew' ? -EVENING.stop : 0;
/** Seconds a lap for both your cars in qualifying. */
export const qualifyingSeconds = (choice: string): number => choice === 'sponsors' || choice === 'drivers' ? EVENING.lap : 0;
