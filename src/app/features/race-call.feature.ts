import * as raceEngineer from '../domain/race-engineer';
import * as raceTrouble from '../domain/race-trouble';
import { isRainTyre } from '../domain/tyre-life';
import { styleOf } from '../domain/driver-mindset';
import type { Race, RaceDecision, RaceLapSnapshot } from '../app.models';
import type { AppComponent } from '../app.component';
import type { RainChoice } from './race-weather.feature';
import * as raceControl from '../domain/race-control';
import { stable } from './dock.feature';
import { looksReal, type RivalAnswer } from '../domain/rival-pit-wall';

type Car = RaceLapSnapshot['entries'][number];
type Tone = 'good' | 'warn' | 'bad' | '';
type CallOption = { choice: string; title: string; text: string; rows: { label: string; value: string; tone: Tone }[]; button: string; pick: boolean };
/** A question during the race: who says what, the facts, and what each answer costs and risks. */
export type RaceCall = { kicker: string; title: string; sub: string; from: string; headline: string; detail: string; facts: { value: string; label: string; tone: Tone }[]; options: CallOption[] };

const surname = (name: string) => name.split(' ').slice(-1)[0];
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const laps = (count: number) => `${count} lap${count === 1 ? '' : 's'}`;
const costs = (value: string) => ({ label: 'Costs', value, tone: '' as Tone });
const risk = (value: string, tone: Tone = '') => ({ label: 'Risk', value, tone });
const PLEAS: Record<raceTrouble.RadioWish, [calm: string, fiery: string]> = {
  early: ['These tyres are gone. Let me come in, please.', 'I have no grip at all! Box me now!'],
  longer: ['The tyres still feel good. Leave me out for a few more laps.', 'Do not box me! These tyres are fine!'],
  swap: ['I am quicker than him. Can you let me past?', 'He is holding me up! Tell him to move over!'],
};

/**
 * The question pop-up of the live race, the same for every kind of question, and the notice of a slow stop.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class RaceCallFeature {
  raceCall(this: AppComponent): RaceCall | null {
    const decision = this.pendingRaceDecision, race = this.pendingRace, snapshot = race?.liveSnapshots?.[(decision?.lap ?? 0) - 1];
    if (!decision || !race || !snapshot) return null;
    const own = snapshot.entries.filter(entry => entry.fantasy && entry.status !== 'DNF').sort((a, b) => a.position - b.position);
    const car = own.find(entry => entry.name === decision.driverName);
    const call = decision.kind === 'trouble' && car?.trouble ? this.troubleCall(race, car, decision.lap)
      : decision.kind === 'radio' && car ? this.radioCall(race, car, decision.lap)
      : decision.kind === 'red-flag' ? this.redFlagCall(race, own, decision)
      : decision.kind === 'place' && car ? this.placeCall(race, car, decision)
      : decision.kind === 'rival' && car ? this.rivalStopCall(race, car, decision)
      : { from: 'Your engineer', headline: decision.description, detail: '', options: this.plainCallOptions(decision, race, own) };
    if (decision.kind === 'safety-car') { call.headline = this.neutralisedPitCall('safety-car'); call.detail = `A stop is cheaper now, but the field closes up behind the Safety Car.${this.weatherWarning(race, decision.lap)}`; }
    if (decision.kind === 'vsc') { call.headline = this.neutralisedPitCall('vsc'); call.detail = `A stop is cheaper now. The gaps on track stay as they are.${this.weatherWarning(race, decision.lap)}`; }
    return stable(this, 'race-call', {
      kicker: `Your call · Lap ${decision.lap} of ${race.totalLaps}`, title: decision.title, sub: decision.kind === 'red-flag' ? 'The race is stopped. Every car may change tyres without losing time.' : 'The race is paused while you decide.', ...call,
      facts: [...(car ? [car] : own).map(entry => ({ value: `P${entry.position}`, label: surname(entry.name), tone: '' as Tone })), ...(car ? this.callFacts(race, car, decision) : []), { value: laps((race.totalLaps ?? 0) - decision.lap), label: 'To the flag', tone: '' as Tone }],
    });
  }
  /** The one or two numbers that matter most for a question about this car. */
  callFacts(this: AppComponent, race: Race, car: Car, decision: RaceDecision): RaceCall['facts'] {
    const facts: RaceCall['facts'] = [], entries = race.liveSnapshots?.[decision.lap - 1]?.entries ?? [], behind = entries.find(entry => entry.position === car.position + 1 && entry.status !== 'DNF');
    const kind = decision.kind === 'trouble' ? car.trouble?.kind : decision.kind, stopIn = this.troubleSituation(race, car, decision.lap).stopIn;
    if ((kind === 'puncture' || kind === 'rival' || kind === 'radio' || kind === 'strategy' || kind === 'damage') && Number.isFinite(stopIn)) facts.push({ value: laps(stopIn), label: 'To his stop', tone: '' });
    if (kind === 'radio' || kind === 'strategy' || kind === 'rival') facts.push({ value: `${Math.round(car.tyreConditionPercent ?? 100)}%`, label: 'Tyre left', tone: (car.tyreConditionPercent ?? 100) < 45 ? 'warn' : '' });
    if (kind === 'rival') { const real = looksReal(entries.find(entry => entry.name === decision.event && !entry.fantasy)?.tyreConditionPercent ?? 100); facts.push({ value: real ? 'Likely' : 'Possible', label: 'Real stop', tone: '' }, { value: real ? 'Possible' : 'Likely', label: 'Bluff', tone: '' }); }
    else if (kind === 'engine' || kind === 'gearbox') { const wear = Math.round((kind === 'engine' ? car.engineWearPercent : car.gearboxWearPercent) ?? 0); facts.push({ value: `${wear}%`, label: kind === 'engine' ? 'Engine wear' : 'Gearbox wear', tone: wear >= 60 ? 'warn' : '' }); }
    else if (behind?.elapsedSeconds != null && car.elapsedSeconds != null) { const gap = behind.elapsedSeconds - car.elapsedSeconds; facts.push({ value: `${gap.toFixed(1)} s`, label: 'Car behind', tone: gap < 2 ? 'warn' : '' }); }
    return facts;
  }
  /** Where a stop on this lap would put a car. */
  placeAfterStop(this: AppComponent, race: Race, car: Car, lap: number, seconds: number): number {
    const after = (car.elapsedSeconds ?? 0) + seconds;
    return 1 + (race.liveSnapshots?.[lap - 1]?.entries ?? []).filter(other => other !== car && other.status !== 'DNF' && (other.elapsedSeconds ?? Infinity) < after).length;
  }
  troubleCall(this: AppComponent, race: Race, car: Car, lap: number) {
    const kind = car.trouble!.kind, i = this.troubleSituation(race, car, lap), best = raceTrouble.engineerAnswer(kind, i), short = surname(car.name);
    const planned = Number.isFinite(i.stopIn), until = planned ? `lap ${lap + i.stopIn}` : 'the flag';
    const ahead = race.liveSnapshots?.[lap - 1]?.entries.find(entry => entry.position === car.position - 1 && entry.status !== 'DNF');
    const following = ahead && (car.elapsedSeconds ?? 0) - (ahead.elapsedSeconds ?? 0) < 1.5 ? surname(ahead.name) : '';
    const hotDay = (race.forecastUsed?.[2]?.temperature ?? 25) >= 30, part = kind === 'battery' ? 'engine' : 'gearbox', hot = kind === 'brakes' ? 'brakes' : 'engine';
    const words: Partial<Record<raceTrouble.TroubleAnswer, [title: string, text: string, button: string]>> = kind === 'puncture' ? {
      pit: ['Pit now', planned ? `New tyres now instead of on lap ${lap + i.stopIn}.` : 'New tyres straight away. It is an extra stop.', `Pit ${short}`],
      nurse: ['Nurse the car', `He takes care of the tyre until ${until}.`, `Nurse it to ${until}`],
      push: ['Keep pushing', 'He holds his place for as long as he can.', 'Keep pushing'],
    } : kind === 'wall' ? {
      easy: ['Take it easy', 'He keeps off the kerbs while the engineer watches the car.', 'Take it easy'],
      push: ['Drive on', 'He keeps his pace and hopes the suspension holds.', 'Drive on'],
      pit: ['Check it in the pits', 'The crew repairs the car and fits new tyres.', `Pit ${short}`],
    } : kind === 'engine' || kind === 'brakes' ? {
      cool: ['Cool it down', `He saves the ${hot} for a few laps, then races on.`, `Cool the ${hot}`],
      gap: ['Drop back', following ? `He leaves a gap to ${following} to get cool air.` : 'He lifts off early to get more cool air.', 'Drop back a little'],
      push: ['Keep pushing', following ? 'He stays close and tries to pass.' : 'He keeps his pace.', 'Keep pushing'],
    } : {
      gentle: [kind === 'battery' ? 'Save the battery' : 'Shift gently', kind === 'battery' ? 'Less electric power until the flag.' : 'Slower gear changes until the flag.', 'Bring it home'],
      push: ['Drive normally', 'He keeps most of his speed and hopes it holds.', 'Drive normally'],
      stop: ['Stop the car', `He retires, and the ${part} is saved for the next race.`, 'Retire the car'],
    };
    const headline: Record<raceTrouble.TroubleAnswer, string> = { easy: 'Take it easy for a few laps. That is cheaper than a stop.', pit: kind === 'wall' ? 'Pit now and let the crew check the car. His stop is close anyway.' : planned ? 'Pit now. This tyre may not last to his planned stop.' : 'Pit now. This tyre may not last to the flag.', nurse: `Nurse it. ${planned ? 'His stop is close.' : 'It is not far to the flag.'}`,
      cool: 'Let it cool. A few slower laps are cheaper than a car that stops.', gap: 'Drop back a little. It costs hardly any time.', gentle: 'Take it easy and bring the car home.',
      push: 'Carry on. Slowing down for this long costs too much.', stop: 'Stop the car.' };
    const breaks = kind === 'puncture' ? `If the tyre fails, he loses about ${raceTrouble.BURST_SECONDS} s more and has to stop.` : `If the car breaks down, his race is over${kind === 'brakes' || kind === 'wall' ? '' : ` and he needs a new ${part === 'gearbox' && kind === 'gearbox' ? 'gearbox' : 'engine'}`}.`;
    const why = kind === 'wall' ? 'He brushed the wall, and the car pulls to one side.' : kind === 'puncture' ? 'One of his tyres is losing air.' : kind === 'gearbox' ? 'A gear jumps out. It will not get better during the race.' : kind === 'battery' ? 'The battery does not charge as it should.' : `${following ? `He is close behind ${following}${hotDay ? ' on a hot day' : ''}, and gets little cool air` : hotDay ? 'It is a hot day' : 'The temperature keeps rising'}.`;
    const options = raceTrouble.answersFor(kind).map((answer): CallOption => {
      const [title, text, button] = words[answer]!, terms = raceTrouble.termsOf(kind, answer), length = Math.min(terms.laps ?? Infinity, i.lapsLeft), odds = Math.round(1 / (terms.risk || 1));
      const cost = answer === 'pit' ? `${i.stopCost.toFixed(0)} s, back in P${this.placeAfterStop(race, car, lap, i.stopCost)}` : answer === 'stop' ? 'His race is over' : terms.perLap ? `${terms.perLap.toFixed(1)} s a lap${terms.laps ? ` for ${laps(length)}` : ''}` : terms.once ? `About ${terms.once} s, once` : 'Nothing now';
      const chance = !terms.risk ? 'None' : `${terms.risk > 0.5 ? '2 in 3' : `1 in ${odds}`} that ${kind === 'puncture' ? 'it fails' : 'he breaks down'}`;
      return { choice: answer, title, text, rows: [costs(cost), risk(chance, terms.risk >= 0.25 && answer !== 'nurse' ? 'bad' : terms.risk > 0.05 ? 'warn' : 'good')], button, pick: answer === best };
    });
    return { from: 'Your engineer', headline: headline[best], detail: `${why} ${breaks}`, options };
  }
  radioCall(this: AppComponent, race: Race, car: Car, lap: number) {
    const wish = car.radioWish ?? 'early', { stopIn, lapsLeft } = this.troubleSituation(race, car, lap), tyre = Math.round(car.tyreConditionPercent ?? 100), short = surname(car.name);
    const mate = race.liveSnapshots?.[lap - 1]?.entries.find(entry => entry.fantasy && entry !== car && entry.status !== 'DNF'), other = surname(mate?.name ?? 'his teammate');
    // Worn tyres are the only reason for the engineer to give in; a clearly quicker car should not be stuck behind its teammate.
    const best: raceTrouble.RadioAnswer = wish === 'swap' ? 'agree' : wish === 'early' && tyre < 40 ? 'halfway' : 'refuse';
    const mood = (answer: raceTrouble.RadioAnswer) => { const change = raceTrouble.RADIO_MOOD[answer]; return { label: 'His mood', value: change ? `${change > 0 ? '+' : '−'}${Math.abs(change)}` : 'No change', tone: (change > 0 ? 'good' : change < 0 ? 'warn' : '') as Tone }; };
    const planned = Number.isFinite(stopIn), option = (choice: raceTrouble.RadioAnswer, title: string, text: string, cost: string, button: string): CallOption => ({ choice, title, text, rows: [costs(cost), mood(choice)], button, pick: choice === best });
    const later = (extra: number) => laps(Math.max(0, Math.min(extra, lapsLeft - 2 - stopIn)));
    const options = wish === 'swap' ? [
      option('agree', 'Let him past', `${other} moves aside. He will not like it: his mood drops by 2.`, 'Nothing for the team', 'Swap the cars'),
      option('refuse', 'Hold position', 'They stay in this order until the flag.', `${short} stays stuck`, 'Hold position'),
      option('halfway', 'Let them race', 'He may pass if he can. They could touch.', 'A little time for both', 'Let them race'),
    ] : wish === 'early' ? [
      option('refuse', 'Stay on the plan', 'You trust the numbers. He will not be happy.', 'Nothing now', 'Stay out'),
      option('agree', 'Let him pit', 'He gets his tyres and feels heard.', planned ? `Stop ${laps(stopIn)} early` : 'An extra stop', `Pit ${short}`),
      option('halfway', 'Meet him halfway', 'Three more laps, then he comes in.', planned ? `Stop ${laps(Math.max(0, stopIn - 3))} early` : 'An extra stop', 'Pit in three laps'),
    ] : [
      option('refuse', 'Stay on the plan', `He comes in on lap ${lap + stopIn}, as planned.`, 'Nothing', 'Keep the plan'),
      option('agree', 'Leave him out', 'Four more laps. The tyres will be very worn by then.', `Stop ${later(4)} late`, 'Leave him out'),
      option('halfway', 'Two more laps', 'A little longer, then he comes in.', `Stop ${later(2)} late`, 'Two more laps'),
    ];
    const advice = wish === 'swap' ? `His tyres are ${Math.max(1, tyre - Math.round(mate?.tyreConditionPercent ?? tyre))}% better than those of ${other}. Your engineer would let him past.`
      : best === 'halfway' ? `He has ${tyre}% left, and it is getting hard. Your engineer would bring the stop forward a little.` : `He has ${tyre}% left. Your engineer would keep to the plan.`;
    return { from: 'Team radio', headline: `“${PLEAS[wish][styleOf(this.driverMind(car.name)).attack > 1.1 ? 1 : 0]}”`, detail: advice, options };
  }
  redFlagCall(this: AppComponent, race: Race, own: Car[], decision: RaceDecision) {
    const lap = decision.lap, of = (choice: string) => this.redFlagTyres(race, own, lap, choice), engineer = of('engineer').map(item => item.tyre), same = engineer.every(tyre => tyre === engineer[0]), pair = own.length > 1;
    const alternatives = this.redFlagAlternatives(engineer), wet = engineer.some(isRainTyre), first = surname(own[0]?.name ?? ''), last = surname(own[own.length - 1]?.name ?? '');
    const kinds: Record<string, string> = { Soft: 'Soft tyres', Medium: 'Medium tyres', Hard: 'Hard tyres', Intermediate: 'Intermediates', Wet: 'Full wets' };
    const option = (choice: string, title: string, text: string, button: string): CallOption => {
      const cars = of(choice), again = cars.filter(item => this.stopsAgainOn(race, item.car, lap, item.tyre)), soft = cars.filter(item => item.tyre === 'Soft'), hard = cars.filter(item => item.tyre === 'Hard');
      const some = (list: typeof cars, word: string) => list.length === cars.length ? word : `${word} for ${surname(list[0].car.name)}`;
      const life = wet ? { label: 'Made for', value: cars.every(item => item.tyre === 'Wet') ? 'Heavy rain' : cars.every(item => item.tyre === 'Intermediate') ? 'A wet track' : 'Both', tone: '' as Tone }
        : { label: 'Tyre life', value: again.length ? some(again, 'One more stop') : 'Lasts to the flag', tone: (again.length === cars.length ? 'bad' : again.length ? 'warn' : 'good') as Tone };
      return { choice, title, text, button, pick: choice === 'engineer', rows: [life, { label: 'Off the line', value: soft.length ? some(soft, 'Quicker') : hard.length ? some(hard, 'Slower') : 'Normal', tone: soft.length ? 'good' : hard.length ? 'warn' : '' }] };
    };
    const both = pair ? 'both cars' : first, each = own.map((car, at) => `${surname(car.name)} on ${engineer[at].toLowerCase()}`).join(', ');
    const options = [option('engineer', same ? kinds[engineer[0]] : 'One of each', same ? `A fresh set for ${both}.` : `${each}.`, same ? `Fit ${kinds[engineer[0]].toLowerCase()}` : 'Follow the engineer'),
      ...alternatives.slice(0, pair && same ? 1 : 2).map(tyre => option(tyre, kinds[tyre], `A fresh set for ${both}.`, `Fit ${kinds[tyre].toLowerCase()}`)),
      ...(pair && same && alternatives.length ? [option('split', 'Split the cars', `${first} on ${alternatives[0].toLowerCase()}, ${last} on ${engineer[1].toLowerCase()}.`, 'Split the cars')] : [])];
    const stops = of('engineer').some(item => this.stopsAgainOn(race, item.car, lap, item.tyre));
    return { from: 'Your engineer', headline: `${same ? `${kinds[engineer[0]]} for ${both}` : sentence(each)}. ${wet ? 'They suit the track best.' : stops ? 'The best plan, with one more stop.' : 'They last to the flag.'}`, detail: decision.description, options };
  }
  placeCall(this: AppComponent, race: Race, car: Car, decision: RaceDecision) {
    const entries = race.liveSnapshots?.[decision.lap - 1]?.entries ?? [], passed = entries.find(entry => entry.name === decision.event), other = surname(decision.event), seconds = raceControl.PENALTY_SECONDS;
    // With nobody else within reach, a penalty costs no more than the place he would give back.
    const next = entries.filter(entry => entry.status !== 'DNF' && entry.position > (passed?.position ?? car.position)).sort((a, b) => a.position - b.position)[0];
    const alone = !next || (next.elapsedSeconds ?? Infinity) - (car.elapsedSeconds ?? 0) > seconds + 1.5;
    const chance = risk(`2 in 3 on a ${seconds} s penalty`, 'bad');
    return { from: 'Your engineer', headline: alone ? 'Keep it. Behind him there is a big gap, so a penalty costs one place at most.' : `Give it back. ${seconds} seconds would cost more than one place.`,
      detail: `He passed ${other} with four wheels off the track. The stewards have seen it.`, options: [
        { choice: 'give', title: 'Give it back', text: `He lets ${other} through and can try again.`, rows: [costs(`1 place, about ${(passed ? this.placeBackSeconds(car, passed) : 1).toFixed(1)} s`), risk('None', 'good')], button: 'Give the place back', pick: !alone },
        { choice: 'keep', title: 'Keep the place', text: 'He drives on. The stewards decide in a few laps.', rows: [costs('Nothing now'), chance], button: 'Keep the place', pick: alone },
        { choice: 'gap', title: 'Build a gap', text: `He pushes to be ${seconds} seconds clear in case.`, rows: [costs('Extra tyre wear'), chance], button: 'Push for a gap', pick: false }] };
  }
  /** The answers to the questions about the Safety Car, the weather, damage, the undercut and team orders. */
  plainCallOptions(this: AppComponent, decision: RaceDecision, race: Race, own: Car[]): CallOption[] {
    const { situation, subject } = this.engineerSituation(decision, race), option = (choice: string, title: string, text: string, button: string, pick: boolean, rows: CallOption['rows'] = []): CallOption => ({ choice, title, text, button, pick, rows });
    switch (decision.kind) {
      case 'safety-car': case 'vsc': {
        const kind = decision.kind, best = raceEngineer.neutralisationCall(situation), flag = kind === 'vsc' ? 'VIRTUAL SAFETY CAR' : 'SAFETY CAR', two = own.length > 1;
        const rows = own.length ? [costs(`${this.pitStopSeconds(own[0], flag).toFixed(0)} s instead of ${this.pitStopSeconds(own[0], '').toFixed(0)} s`)] : [], [first, last] = [surname(own[0]?.name ?? 'your car'), surname(own[own.length - 1]?.name ?? 'your car')];
        const single = two ? [option('pit-leader', `Pit ${first} only`, `Fresh tyres for ${first}. ${last} stays out.`, `Pit ${first}`, best === 'pit-leader', rows), option('pit-trailer', `Pit ${last} only`, `Fresh tyres for ${last}. ${first} keeps his place.`, `Pit ${last}`, best === 'pit-trailer', rows)] : [];
        return [option('pit', two ? 'Pit both cars' : `Pit ${first}`, two ? 'Good when both need tyres.' : 'Fresh tyres at a lower price.', two ? 'Pit both cars' : `Pit ${first}`, best === 'pit' || (!two && best !== 'stay'), rows), ...single,
          option('stay', 'Stay out', two ? 'Both keep their tyres and their places.' : 'He keeps his tyres and his place.', 'Stay out', best === 'stay', [costs('Nothing now')])];
      }
      case 'rain': return this.rainDecisionOptions().map((item, at) => option(item.choice, item.title, item.text, item.choice === 'stay-slicks' ? 'Stay out' : item.choice === 'split' ? 'Split the cars' : 'Pit now', at === 0));
      case 'damage': {
        const best = raceEngineer.damageCall({ ...situation, damage: subject?.damage }), gain = this.wingRepairGain(decision.driverName);
        return [option('repair', 'Fit a new wing', `The car is quick again: about ${gain.toFixed(1)} s a lap.`, 'Pit for a new wing', best === 'repair', subject ? [costs(`${this.pitStopSeconds(subject, '').toFixed(0)} s, back in P${this.placeAfterStop(race, subject, decision.lap, this.pitStopSeconds(subject, ''))}`)] : []),
          option('limp', 'Stay out', 'He keeps his place for now.', 'Stay out', best === 'limp', [costs(`${gain.toFixed(1)} s a lap`)])];
      }
      case 'strategy': {
        const best = raceEngineer.undercutCall(situation);
        return [option('undercut', 'Try the undercut', 'Fresh tyres now, to get past the car ahead when it stops.', 'Pit now', best === 'undercut', subject ? [costs(`${this.pitStopSeconds(subject, '').toFixed(0)} s, back in P${this.placeAfterStop(race, subject, decision.lap, this.pitStopSeconds(subject, ''))}`), risk('Traffic after the stop', 'warn')] : []),
          option('stay', 'Stay out', 'He keeps his place and the plan.', 'Stay out', best === 'stay', [costs('Nothing now'), risk('None', 'good')]),
          option('overcut', 'Try the overcut', 'He pushes on these tyres and stops later.', 'Push on', false, [costs('Extra tyre wear'), risk('Worn tyres', 'warn')])];
      }
      default: {
        const unhappy = !!this.driverContractPolitics && ['conflict', 'transfer-demand'].includes(this.driverContractPolitics.phase);
        return [option('hold', 'Hold position', 'They stay in this order.', 'Hold position', true, [risk('None', 'good')]), option('race', 'Let them race', 'Both can fight for the place.', 'Let them race', false, [risk('1 in 10 that they touch', 'warn')]),
          option('help', 'Help the leader', 'The driver behind gives him room.', 'Help the leader', false, [costs('About 1 s for the car behind')]),
          ...(unhappy ? [option('ignore', 'Let him ignore orders', `${surname(this.driverContractPolitics!.affectedDriver)} goes his own way. The garage gets tenser.`, 'Look the other way', false, [risk('1 in 4 that they touch', 'bad')])] : [])];
      }
    }
  }
  /** Your answer to the open question. */
  answerRaceCall(this: AppComponent, choice: string): void {
    const decision = this.pendingRaceDecision, race = this.pendingRace, snapshot = race?.liveSnapshots?.[(decision?.lap ?? 0) - 1];
    if (!decision || !race) return;
    if (decision.kind === 'strategy') return this.resolveEngineerStrategy(choice as 'undercut' | 'stay' | 'overcut');
    if (!['trouble', 'radio', 'red-flag', 'place', 'rival'].includes(decision.kind)) return this.applyRaceDecision(choice as Parameters<AppComponent['applyRaceDecision']>[0] | RainChoice);
    const car = snapshot?.entries.find(entry => entry.fantasy && entry.name === decision.driverName);
    if (snapshot && decision.kind === 'red-flag') this.applyRedFlagAnswer(snapshot, race, choice);
    else if (snapshot && car && decision.kind === 'place') this.applyPlaceAnswer(snapshot, race, car, choice);
    else if (snapshot && car && decision.kind === 'rival') this.applyRivalAnswer(snapshot, race, car, decision.event, choice as RivalAnswer);
    else if (snapshot && car && decision.kind === 'trouble') this.applyTroubleAnswer(snapshot, race, car, choice as raceTrouble.TroubleAnswer);
    else if (snapshot && car) this.applyRadioAnswer(snapshot, race, car, choice as raceTrouble.RadioAnswer);
    if (snapshot) this.reorderLiveLap(snapshot);
    this.handledRaceDecisionKeys = [...this.handledRaceDecisionKeys, `${decision.kind}:${decision.lap}`];
    this.pendingRaceDecision = null;
    this.save();
    this.resumeRacePlayback();
  }
}
