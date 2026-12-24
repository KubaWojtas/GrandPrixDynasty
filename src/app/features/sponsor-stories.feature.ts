import { Component } from '@angular/core';
import * as rules from '../domain/storylines';
import type { LetterPart, RunningStory, StoryOption, StoryPromise } from '../domain/storylines';
import { addDays } from '../domain/agent-talks';
import { costText, placeText } from '../domain/owner-money-text';
import { brandOf, PAUSE_RACES, RESULT_RACES, SPONSOR_HOME, SPONSOR_PROMISES, SPONSOR_STORIES, sponsorOutcomeLetter, type SponsorFacts, type SponsorOutcome } from '../domain/sponsor-stories';
import type { AppComponent } from '../app.component';
import type { Result, SponsorDeal } from '../app.models';

const SCANDALS = ['accounts', 'pollution', 'data'];
const clamp = (value: number) => Math.max(0, Math.min(100, value));
const roundTo = (value: number, step: number) => Math.round(value / step) * step;
const bestFinish = (results: Result[] = []) => Math.min(99, ...results.filter(result => result.status !== 'DNF' && result.position > 0).map(result => result.position));
type Start = Pick<RunningStory, 'person' | 'cause' | 'about' | 'other'> & { amount?: number };

/** The four sponsor stories in the game. In a story `person` is the partner, `about` the driver or the race, `other` the place they want to see and `amount` the bonus. */
@Component({ template: '' })
export class SponsorStoriesFeature {
  // ---- When a story fits ------------------------------------------------------------------------------------

  sponsorDealOf(this: AppComponent, name: string): SponsorDeal | undefined { return this.sponsorContracts.find(deal => deal.name === name); }

  startSponsorStory(this: AppComponent, kind: string): boolean {
    const start = this.sponsorStoryStarts(kind).find(item => rules.canStart(this.storylines, { kind, person: item.person, year: this.seasonYear }));
    if (!start) return false;
    const story = this.openStory({ kind, year: this.seasonYear, amount: 0, ...start }), facts = this.sponsorStoryFacts(story), script = SPONSOR_STORIES[kind];
    this.sendSponsorMail(story, script.opening(story.cause, facts), script.options(story.cause, facts));
    return true;
  }

  /** The best finish of the team in the last five races, on average. */
  sponsorExpectedPlace(this: AppComponent): number {
    const best = this.completedRaces.slice(-5).map(race => Math.min(20, bestFinish(race.fantasyResults)));
    return Math.max(1, Math.min(15, Math.round(best.reduce((sum, place) => sum + place, 0) / Math.max(1, best.length))));
  }

  /** Every partner with a reason for this story now, the strongest reason first. */
  sponsorStoryStarts(this: AppComponent, kind: string): Start[] {
    if (this.seasonComplete || this.careerDismissed || this.completedRaces.length < 4 || this.racesLeftThisSeason() < 6) return [];
    const deals = this.sponsorContracts.filter(deal => deal.remainingRaces >= 5 && this.sponsorSatisfaction(deal) > 0 && !this.sponsorDynamicEvents.some(event => event.brand === deal.name && event.status === 'pending')
      && !this.openSponsorAgreements().some(promise => promise.person === deal.name)).sort((a, b) => b.basePayment - a.basePayment);
    const place = this.sponsorExpectedPlace();
    if (kind === 'sponsor-results') return deals.filter(deal => (deal.consecutiveMisses ?? 0) >= 3 || this.sponsorSatisfaction(deal) < 35).sort((a, b) => this.sponsorSatisfaction(a) - this.sponsorSatisfaction(b))
      .map(deal => ({ person: deal.name, cause: (deal.consecutiveMisses ?? 0) >= 3 ? 'misses' : 'cold', other: `${Math.max(1, Math.round(place * 0.75))}` }));
    if (kind === 'sponsor-scandal') return deals.map(deal => ({ person: deal.name, cause: SCANDALS[this.hash(`${this.careerSaveId}|${this.seasonYear}|${deal.name}|scandal`) % 3] }));
    if (kind === 'sponsor-driver') {
      const wish = this.sponsorDriverWish();
      return wish ? deals.map(deal => ({ person: deal.name, ...wish, amount: roundTo(Math.max(1_500_000, Math.min(5_000_000, deal.basePayment * 4)), 100_000) })) : [];
    }
    const now = this.completedRaces.length;
    return deals.flatMap(deal => {
      const races = this.calendar.slice(now + 3, now + Math.min(8, deal.remainingRaces)), home = races.find(race => race.country === SPONSOR_HOME[brandOf(deal.name)]);
      const race = home ?? races[this.storyDice(`${this.careerSaveId}|${this.seasonYear}|${deal.name}|guests`, Math.max(1, races.length))];
      return race ? [{ person: deal.name, cause: home ? 'home' : 'guests', about: race.name, other: `${place}`, amount: Math.max(500_000, roundTo(deal.basePayment * 2, 100_000)) }] : [];
    }).sort((a, b) => Number(b.cause === 'home') - Number(a.cause === 'home'));
  }

  /** Your best driver without a contract for next season, or a clearly better driver on the market. */
  sponsorDriverWish(this: AppComponent): { cause: string; about: string } | null {
    if (this.openSponsorAgreements().some(promise => promise.type === 'sponsor-driver')) return null;
    // The owner already talks about a driver.
    if (this.storylines.running.some(story => story.kind === 'owner-driver' || story.kind === 'rare-star') || this.storylines.agreements.some(agreed => agreed.type === 'sign' || agreed.type === 'talk')) return null;
    const wish = this.ownerDriverWish();
    if (wish?.cause === 'name' && this.storyDice(`${this.careerSaveId}|${this.seasonYear}|sponsor driver`, 2)) return { cause: 'sign', about: wish.about };
    const open = this.storyDrivers().filter(asset => this.storySeatOpen(this.driverName(asset))).sort((a, b) => b.rating - a.rating)[0];
    return open ? { cause: 'stay', about: this.driverName(open) } : null;
  }

  sponsorStoryFits(this: AppComponent, story: RunningStory): boolean {
    if (this.seasonComplete || !this.sponsorDealOf(story.person)) return false;
    if (story.kind === 'sponsor-race') return this.calendar.findIndex(race => race.name === story.about) >= this.completedRaces.length;
    if (story.kind !== 'sponsor-driver' || story.waitingFor === 'them') return true;
    // Your own talk with him, or his signature, is no reason to withdraw the offer.
    if (story.cause === 'stay') return this.storyDrivers().some(asset => this.driverName(asset) === story.about && (this.storySeatOpen(story.about ?? '') || this.contractState(asset).racesRemaining > this.racesLeftThisSeason()));
    if (this.sponsorDriverTalks(story.about ?? '')) return true;
    const driver = this.careerDriverMarket.find(item => item.name === story.about), seat = this.storyDrivers().findIndex(asset => this.storySeatOpen(this.driverName(asset), true));
    return !!driver && seat >= 0 && this.ownerWishPossible(driver, seat);
  }

  /** You are talking to him, or he has already agreed to come. */
  sponsorDriverTalks(this: AppComponent, name: string): boolean { return !!this.pendingTalkFor(name) || this.preContractAgreements.some(item => item.driverName === name && item.status === 'pending'); }

  sponsorStoryFacts(this: AppComponent, story: RunningStory): SponsorFacts {
    const deal = this.sponsorDealOf(story.person)!, place = Number(story.other) || 0;
    const word = this.storylines.promises.filter(item => SPONSOR_PROMISES.includes(item.type) && brandOf(item.person) === brandOf(story.person));
    const lastYear = (status: StoryPromise['status']) => Math.max(0, ...word.filter(item => item.status === status).map(item => item.year));
    return {
      name: story.person, satisfaction: this.sponsorSatisfaction(deal), payment: deal.basePayment, place, hardPlace: Math.max(1, Math.round(place * 0.6)), canEase: deal.target !== 'points',
      amount: story.amount, more: roundTo(story.amount * 1.5, 100_000), stake: Math.ceil(story.amount / 200_000) * 100_000,
      raises: this.hash(`story|${this.careerSaveId}|${story.id}|raises`) % 100 < 60,
      driver: story.kind === 'sponsor-driver' ? story.about ?? '' : '', race: story.kind === 'sponsor-race' ? story.about ?? '' : '', brokenYear: lastYear('broken'), keptYear: lastYear('kept'),
    };
  }

  // ---- The mails --------------------------------------------------------------------------------------------

  sendSponsorMail(this: AppComponent, story: RunningStory, parts: LetterPart[], options?: StoryOption[]): string {
    const mail = this.sendStoryMail(story, parts, options);
    if (story.kind === 'sponsor-scandal') mail.sender = 'Commercial director';
    return mail.id;
  }

  /** Why this answer is not possible now, or ''. */
  sponsorAnswerProblem(this: AppComponent, story: RunningStory, key: string): string {
    return key === 'pause' && this.careerBudget < this.sponsorDealOf(story.person)!.basePayment * 2 ? 'The budget is too low for this. Choose another answer.' : '';
  }

  applySponsorAnswer(this: AppComponent, story: RunningStory, key: string): void {
    if (key !== 'pause') return;
    // Remembered for when the contract ends before the logo is back: the price of a race, and the race after which it returns.
    story.amount = this.sponsorDealOf(story.person)!.basePayment;
    story.about = `${this.storylines.races + PAUSE_RACES}`;
    this.recordFinance(`${story.person} · money back while the logo is off`, story.amount * PAUSE_RACES, 'expense');
  }

  /** The day after the last race without the logo. */
  sponsorPauseEnd(this: AppComponent): string { return addDays(this.calendarDateIsoForRound(this.nextRound + PAUSE_RACES - 1) || this.careerCalendarDateIso, 1); }

  /** The contract ended while the logo was off: they return the money for the races that are left. */
  refundSponsorStory(this: AppComponent, story: RunningStory): void {
    if (story.kind !== 'sponsor-scandal' || story.answers.join() !== 'pause') return;
    const left = Math.max(0, Number(story.about) - this.storylines.races);
    if (left) this.recordFinance(`${story.person} · money for ${left} race${left === 1 ? '' : 's'} returned`, story.amount * left, 'income');
  }

  sponsorStoryReply(this: AppComponent, story: RunningStory): void {
    const script = SPONSOR_STORIES[story.kind], facts = this.sponsorStoryFacts(story), reply = script.reply?.(story.cause, story.answers, facts);
    if (reply) { this.sendSponsorMail(story, reply.letter, reply.options); return; }
    const ending = script.ending(story.cause, story.answers, facts, this.storyRoll(story));
    this.agentReplyMailId = this.sendSponsorMail(story, script.letter(story.cause, ending, facts));
    this.agentReplyArrived = true;
    this.closeStory(story, ending);
    this.applySponsorStory(story, ending, facts);
  }

  // ---- What an ending changes -------------------------------------------------------------------------------

  applySponsorStory(this: AppComponent, story: RunningStory, ending: string, facts: SponsorFacts): void {
    const deal = this.sponsorDealOf(story.person)!, happy = (change: number) => { deal.satisfaction = clamp(this.sponsorSatisfaction(deal) + change); };
    // They start counting again, so a few more misses do not make them leave at once.
    const again = (change: number, least: number) => { deal.consecutiveMisses = 0; deal.satisfaction = Math.max(least, clamp(this.sponsorSatisfaction(deal) + change)); };
    const agree = (type: StoryPromise['type'], text: string, more: Partial<StoryPromise>) => this.storylines.promises.push({ person: story.person, type, text, year: this.seasonYear, dueRace: 0, amount: 0, status: 'open', ...more });
    switch (`${story.kind} ${ending}`) {
      case 'sponsor-results promised':
        // They wait, so a few more misses do not make them leave before the time is up.
        deal.satisfaction = Math.max(80, this.sponsorSatisfaction(deal));
        agree('sponsor-result', `Finish ${placeText(facts.place)}`, { place: facts.place, dueRace: this.storylines.races + RESULT_RACES });
        break;
      case 'sponsor-results cheaper': deal.basePayment = roundTo(deal.basePayment * 0.8, 10_000); again(30, 60); break;
      case 'sponsor-results eased': deal.target = deal.target === 'podium' ? 'top5' : 'points'; deal.performanceBonus = roundTo(deal.performanceBonus * 0.6, 10_000); again(20, 60); break;
      case 'sponsor-results stays': again(-5, 50); break;
      case 'sponsor-results leaves':
        // They break the contract against your will.
        if (['firm', 'silence'].includes(story.answers[1])) this.recordFinance(`${story.person} · broken contract`, deal.basePayment * 2, 'income');
        this.sponsorLeaves(story.person);
        break;
      case 'sponsor-driver agreed': case 'sponsor-driver raised':
        happy(5);
        agree('sponsor-driver', `${facts.driver} drives for you next season`, { area: facts.driver, amount: ending === 'raised' ? facts.more : facts.amount, ...(story.cause === 'stay' ? { own: true } : {}), ...(this.sponsorDriverTalks(facts.driver) ? { met: true } : {}) });
        break;
      case 'sponsor-driver declined': happy(-5); break;
      case 'sponsor-driver ignored': happy(-12); break;
      case 'sponsor-scandal over': deal.basePayment = roundTo(deal.basePayment * 1.1, 10_000); happy(20); break;
      case 'sponsor-scandal damage': this.sponsorReputation = clamp(this.sponsorReputation - 12); this.teamReputation = clamp(this.teamReputation - 3); break;
      case 'sponsor-scandal returned': this.sponsorReputation = clamp(this.sponsorReputation + 2); break;
      case 'sponsor-scandal ended': this.sponsorReputation = clamp(this.sponsorReputation + 5); this.sponsorLeaves(story.person); break;
      case 'sponsor-race agreed': case 'sponsor-race raised': {
        const raised = ending === 'raised', place = raised ? facts.hardPlace : facts.place;
        agree('sponsor-race', `Finish ${placeText(place)} at the ${facts.race} Grand Prix`, { area: facts.race, place, amount: raised ? facts.amount * 2 : facts.amount, ...(raised ? { stake: facts.stake } : {}) });
        break;
      }
      case 'sponsor-race no-deal': happy(story.answers[0] === 'silence' ? -5 : -2);
    }
  }

  /** The contract ends without a fee. */
  sponsorLeaves(this: AppComponent, name: string): void {
    const deal = this.sponsorDealOf(name);
    if (!deal) return;
    this.sponsorContracts = this.sponsorContracts.filter(item => item !== deal);
    if (this.titleSponsorId === deal.id) this.titleSponsorId = '';
    this.sponsorNews = [`${name} is no longer a partner of the team.`, ...this.sponsorNews].slice(0, 10);
    this.refreshSponsorOffers();
  }

  // ---- Agreements -------------------------------------------------------------------------------------------

  openSponsorAgreements(this: AppComponent): StoryPromise[] { return this.storylines.promises.filter(item => item.status === 'open' && SPONSOR_PROMISES.includes(item.type)); }

  /** They are unhappy or wait for a promised result, so they do not talk about a new contract. */
  sponsorMayLeave(this: AppComponent, name: string): boolean {
    return this.storylines.running.some(story => story.kind === 'sponsor-results' && story.person === name) || this.openSponsorAgreements().some(item => item.type === 'sponsor-result' && item.person === name);
  }

  /** After a race: was the agreed place reached? */
  settleSponsorAgreements(this: AppComponent): void {
    // A finished race has a longer name than the one on the calendar.
    const race = this.calendar[this.completedRaces.length - 1]?.name, best = bestFinish(this.completedRaces.at(-1)?.fantasyResults);
    for (const promise of this.openSponsorAgreements()) {
      const kept = best <= (promise.place ?? 0);
      // This one also counts when the contract has ended, so nobody can walk away from a bet.
      if (promise.type === 'sponsor-race' && promise.area === race) this.settleSponsorAgreement(promise, kept ? 'race-kept' : 'race-lost');
      if (promise.type === 'sponsor-result' && (kept || this.storylines.races >= promise.dueRace && this.sponsorDealOf(promise.person))) this.settleSponsorAgreement(promise, kept ? 'result-kept' : 'result-broken');
    }
  }

  /** The new season starts: does the driver they wanted drive for you? */
  settleSponsorDrivers(this: AppComponent): void {
    for (const promise of this.openSponsorAgreements().filter(item => item.type === 'sponsor-driver')) {
      const name = promise.area ?? '', driver = this.careerDriverMarket.find(item => item.name === name);
      const chose = this.storylines.past.some(story => story.person === name && story.year === promise.year && (story.kind === 'no-renewal' ? ['good', 'angry'] : story.kind === 'veteran' ? ['last'] : []).includes(story.ending));
      // Your own driver never refused to come. A new one may, and then it is enough that you tried.
      const refused = !promise.own && (!!promise.met || !!driver && [0, 1].every(seat => this.marketDriverRefusal(driver, seat)));
      const ownChoice = chose || refused || this.driverCareerProfile(name).retired;
      this.settleSponsorAgreement(promise, this.fantasyDriverAssets.some(asset => this.driverName(asset) === name) ? 'driver-kept' : ownChoice ? 'driver-gone' : 'driver-broken');
    }
  }

  settleSponsorAgreement(this: AppComponent, promise: StoryPromise, outcome: SponsorOutcome): void {
    const letter = this.storyText({ id: `${promise.person}|${outcome}|${this.storylines.races}`, person: promise.person }, sponsorOutcomeLetter(outcome, { place: promise.place ?? 0, amount: promise.amount, stake: promise.stake ?? 0, subject: promise.area ?? '' }));
    this.addCareerMail('commercial', promise.person, letter.subject, letter.body);
    const deal = this.sponsorDealOf(promise.person), happy = (change: number) => { if (deal) deal.satisfaction = clamp(this.sponsorSatisfaction(deal) + change); };
    // His own choice or a missed bonus is no broken word, so there is nothing to remember.
    if (outcome === 'driver-gone' || outcome === 'race-lost') this.storylines.promises = this.storylines.promises.filter(item => item !== promise);
    else promise.status = outcome.endsWith('kept') ? 'kept' : 'broken';
    if (outcome === 'driver-kept' || outcome === 'race-kept') this.recordFinance(`${promise.person} · agreed bonus`, promise.amount, 'income');
    if (outcome === 'race-lost' && promise.stake) this.recordFinance(`${promise.person} · lost bet`, promise.stake, 'expense');
    if (outcome.endsWith('kept')) happy(15);
    if (outcome === 'driver-broken') { happy(-20); this.sponsorReputation = clamp(this.sponsorReputation - 5); }
    if (outcome === 'result-broken') this.sponsorLeaves(promise.person);
  }

  /** For the Sponsors page: what is agreed and how it stands. */
  sponsorAgreementLines(this: AppComponent): { who: string; text: string; state: string }[] {
    return this.openSponsorAgreements().map(item => {
      const left = Math.max(0, item.dueRace - this.storylines.races);
      return { who: item.person, text: item.text, state: item.type === 'sponsor-result' ? `${left} race${left === 1 ? '' : 's'} left` : `${costText(item.amount)}${item.stake ? `, or pay ${costText(item.stake)}` : ''}` };
    });
  }
}
