import { Component } from '@angular/core';
import { agreementLetter, OWNER_STORIES, PLAN_PLACES, PLAN_SEASONS, type AgreementOutcome, type OwnerFacts } from '../domain/owner-stories';
import { costText, placeText } from '../domain/owner-money-text';
import * as rules from '../domain/storylines';
import type { OwnerAgreement, RunningStory } from '../domain/storylines';
import type { AppComponent } from '../app.component';
import type { CareerMarketDriver, StaffRole } from '../app.models';

type BuildingKey = 'simulator' | 'windTunnel' | 'pitCrew';
const OWNER = 'Office of the Owner';
const BUILDINGS: Record<BuildingKey, string> = { simulator: 'simulator', windTunnel: 'wind tunnel', pitCrew: 'pit crew centre' };
const OBJECTIVE_PLACE = { top10: 10, top6: 6, top3: 3, title: 1 } as const;
/** Below this the board calls a hearing, so an owner story never pushes confidence under it. */
const SAFE_CONFIDENCE = 36;
const TIGHT_BUDGET = 8_000_000;
const CUT_SHARE = 0.1, SMALLEST_CUT = 1_000_000, LARGEST_CUT = 8_000_000;
/** An owner who decided to stay does not talk about a sale for this many seasons. */
const STAY_SEASONS = 3;
const clamp = (value: number) => Math.max(0, Math.min(100, value));
const roundTo100k = (value: number) => Math.round(value / 100_000) * 100_000;

/** The five owner stories in the game: when each one fits, what its endings change, and the agreements that follow. */
@Component({ template: '' })
export class OwnerStoriesFeature {
  // ---- When a story fits ------------------------------------------------------------------------------------

  startOwnerStory(this: AppComponent, kind: string): boolean {
    const wish = { kind, person: OWNER, year: this.seasonYear };
    const reason = rules.canStart(this.storylines, { ...wish, repeats: true }) ? this.ownerStoryReason(kind) : null;
    if (!reason) return false;
    const story = this.openStory({ ...wish, amount: 0, ...reason });
    const facts = this.ownerStoryFacts(story);
    this.sendStoryMail(story, OWNER_STORIES[kind].opening(story.cause, facts), OWNER_STORIES[kind].options(story.cause, facts));
    return true;
  }

  /** A title with this team last season. */
  wonLastSeason(this: AppComponent): boolean {
    const last = this.careerSeasonHistory.find(season => season.year === this.seasonYear - 1 && season.year >= this.managerEmployerStartYear);
    return !!last && (last.finalPosition === 1 || last.driverStandings?.[0]?.team === this.selectedCareerConstructorName);
  }

  /** Why this story can start now, or null. */
  ownerStoryReason(this: AppComponent, kind: string): (Pick<RunningStory, 'cause' | 'other' | 'about'> & { amount?: number }) | null {
    // An open offer to buy the team comes first.
    if (this.teamOfferOpen() || this.takeoverRunning()) return null;
    if (this.seasonComplete || this.careerDismissed || this.racesLeftThisSeason() < 6) return null;
    if (kind === 'owner-plan') {
      return this.wonLastSeason() && !this.ownerAgreement('plan') ? { cause: 'title', about: this.ownerBuilding() } : null;
    }
    if (this.completedRaces.length < 4) return null;
    const position = this.finalFantasyStanding?.position ?? 99, objective = OBJECTIVE_PLACE[this.boardSeasonGoal];
    if (kind === 'owner-money') {
      // An owner who is short of money, or who just took some, does not offer any.
      const cut = this.storylines.past.some(story => story.kind === 'owner-cut' && story.year === this.seasonYear);
      if (this.ownerAgreement('target') || position === 99 || position === 1 || cut || this.ownerBadYear()) return null;
      if (this.careerBudget < TIGHT_BUDGET) return { cause: 'tight', amount: 6_000_000, about: String(position - 1) };
      return position > objective && position - objective <= 2 ? { cause: 'short', amount: 4_000_000, about: String(objective) } : null;
    }
    if (kind === 'owner-sale') {
      if (this.ownershipSaleStatus === 'completed' || this.ownerStays()) return null;
      this.updateOwnershipSuccessionRisk();
      return this.ownershipTenureYears >= 4 && this.ownershipSuccessionRisk >= 50 ? { cause: 'years' } : null;
    }
    // A partner may already have asked for somebody in that seat.
    if (kind === 'owner-driver') return this.openSponsorAgreements().some(item => item.type === 'sponsor-driver') || this.storylines.running.some(story => story.kind === 'sponsor-driver' || story.kind === 'rare-star') ? null : this.ownerDriverWish();
    if (kind === 'owner-cut') {
      const amount = roundTo100k(Math.min(LARGEST_CUT, this.ownerFreeMoney() * CUT_SHARE));
      const cause = position - objective >= 3 ? 'results' : this.ownerBadYear() ? 'business' : '';
      return cause && amount >= SMALLEST_CUT ? { cause, amount } : null;
    }
    return null;
  }

  /** The budget without the money for parts in the queue. */
  ownerFreeMoney(this: AppComponent): number { return Math.max(0, this.careerBudget - this.queuedDevelopmentCommitment); }

  ownerBadYear(this: AppComponent): boolean { return this.storyDice(`${this.careerSaveId}|${this.seasonYear}|owner business`, 4) === 0; }

  /** A driver on the market who is clearly better than the one whose contract ends, or almost as good for much less. */
  ownerDriverWish(this: AppComponent): { cause: string; about: string; other: string } | null {
    const seat = this.storyDrivers().findIndex(asset => this.storySeatOpen(this.driverName(asset), true)), driver = this.storyDrivers()[seat];
    if (!driver) return null;
    const name = this.driverName(driver), salary = this.contractState(driver).annualSalary;
    const market = this.careerDriverMarket.filter(item => this.ownerWishPossible(item, seat));
    const best = (list: CareerMarketDriver[]) => list.sort((a, b) => b.rating - a.rating)[0];
    const star = best(market.filter(item => item.rating >= driver.rating + 2));
    if (star) return { cause: 'name', about: star.name, other: name };
    const cheap = best(market.filter(item => item.rating >= driver.rating - 3 && item.annualSalary <= salary * 0.7));
    return cheap ? { cause: 'cheap', about: cheap.name, other: name } : null;
  }

  /** He can come next season, and he wants to. */
  ownerWishPossible(this: AppComponent, driver: CareerMarketDriver, seat: number): boolean {
    return (driver.currentTeam === 'Free Agent' || driver.racesRemaining <= this.racesLeftThisSeason()) && !this.driverAlreadyOnMyTeam(driver)
      && !this.driverCareerProfile(driver.name).retired && !this.agentTalkBlock(driver.name) && !this.marketDriverRefusal(driver, seat);
  }

  /** The question still makes sense. */
  ownerStoryFits(this: AppComponent, story: RunningStory): boolean {
    if (this.seasonComplete) return false;
    if (story.kind === 'owner-money') return story.waitingFor === 'them' || (this.finalFantasyStanding?.position ?? 99) > Number(story.about);
    if (story.kind !== 'owner-driver' || story.waitingFor === 'them') return true;
    const seat = this.storyDrivers().findIndex(asset => this.driverName(asset) === story.other), driver = this.careerDriverMarket.find(item => item.name === story.about);
    // Your own offer to him, or his signature, is no reason to withdraw the question.
    if (this.sponsorDriverTalks(story.about ?? '')) return true;
    return !!driver && this.storySeatOpen(story.other ?? '', true) && this.ownerWishPossible(driver, seat);
  }

  // ---- What the stories know --------------------------------------------------------------------------------

  ownerSoftens(this: AppComponent, story: RunningStory): boolean { return this.hash(`story|${this.careerSaveId}|${story.id}|softens`) % 100 < 30 + this.boardConfidence / 2; }

  /** The building the owner would pay for: this one when it is still free, or else the lowest one. */
  ownerBuilding(this: AppComponent, preferred = ''): string {
    const free = (Object.keys(BUILDINGS) as BuildingKey[]).filter(key => this.facilities[key] < 3 && !this.facilityConstruction[key] && this.facilityProposals[key]?.status !== 'pending' && this.burnedBuilding() !== key);
    return free.find(key => key === preferred) ?? free.sort((a, b) => this.facilities[a] - this.facilities[b])[0] ?? '';
  }

  ownerStoryFacts(this: AppComponent, story: RunningStory): OwnerFacts {
    const position = this.finalFantasyStanding?.position ?? 0, target = Number(story.about) || 0;
    return {
      position, target,
      // The last place is no target.
      easyTarget: target && target + 1 < this.championshipStandings.length ? target + 1 : 0,
      amount: story.amount, easyAmount: roundTo100k(story.amount * 0.6), softens: this.ownerSoftens(story),
      confidence: this.boardConfidence, onCourse: position <= OBJECTIVE_PLACE[this.boardSeasonGoal], years: this.ownershipTenureYears,
      buyer: this.ownerBuyer(story), driver: story.kind === 'owner-driver' ? story.about ?? '' : '', seatDriver: story.other ?? '',
      building: story.kind === 'owner-plan' ? BUILDINGS[this.ownerBuilding(story.about) as BuildingKey] ?? '' : '',
      canSave: this.costCapLeft >= story.amount, payable: Math.min(story.amount, this.ownerFreeMoney()),
    };
  }

  /** Your help brings a buyer who gives the team time. */
  ownerBuyer(this: AppComponent, story: RunningStory): string { return story.answers[0] === 'help' || this.ownershipSuccessionRisk < 65 ? 'Northstar Racing Partners' : 'Apex Motorsport Capital'; }

  // ---- What an ending changes -------------------------------------------------------------------------------

  endOwnerStory(this: AppComponent, story: RunningStory): string {
    const script = OWNER_STORIES[story.kind], facts = this.ownerStoryFacts(story);
    const ending = script.ending(story.cause, story.answers, facts, this.storyRoll(story));
    const mail = this.sendStoryMail(story, script.letter(story.cause, ending, facts));
    this.closeStory(story, ending);
    this.applyOwnerStory(story, ending, facts);
    return mail.id;
  }

  applyOwnerStory(this: AppComponent, story: RunningStory, ending: string, facts: OwnerFacts): void {
    const agree = (type: OwnerAgreement['type'], more: Partial<OwnerAgreement>) => this.storylines.agreements.push({ type, year: this.seasonYear, untilYear: this.seasonYear, position: 0, amount: 0, met: 0, person: '', ...more });
    const asked = this.sponsorDriverTalks(facts.driver) ? 1 : 0;
    switch (`${story.kind} ${ending}`) {
      case 'owner-money deal': case 'owner-money easy-deal': {
        const amount = ending === 'deal' ? facts.amount : facts.easyAmount;
        this.recordFinance('Extra money from the owner', amount, 'income');
        agree('target', { position: ending === 'deal' ? facts.target : facts.easyTarget, amount });
        break;
      }
      case 'owner-sale stays': this.ownerMood(2, -10); break;
      case 'owner-sale offer': this.receiveOwnershipOffer(facts.buyer); break;
      case 'owner-driver sign': agree('sign', { person: facts.driver, met: asked }); break;
      case 'owner-driver talk': agree('talk', { person: facts.driver, met: asked }); break;
      case 'owner-driver convinced': this.ownerMood(1, 0); break;
      case 'owner-driver doubt': this.ownerMood(-3, 3); break;
      case 'owner-cut cut':
        this.recordFinance('Money taken out by the owner', facts.payable, 'expense');
        this.ownerMood(story.answers[0] === 'fight' ? -3 : story.answers[0] === 'accept' ? 1 : 0, -3);
        break;
      case 'owner-cut off': this.ownerMood(1, 3); break;
      case 'owner-plan building': case 'owner-plan staff': {
        const key = this.ownerBuilding(story.about) as BuildingKey;
        if (ending === 'building') this.facilityConstruction[key] = { targetLevel: this.facilities[key] + 1, daysRemaining: this.facilityConstructionDays(key), startedOn: this.careerCalendarDateIso };
        else for (const role of Object.keys(this.staffRoster) as StaffRole[]) {
          const relation = this.staffRelationship(role);
          if (relation) Object.assign(relation, { trust: clamp(relation.trust + 8), confidence: clamp(relation.confidence + 8), friction: clamp(relation.friction - 8) });
        }
        agree('plan', { position: 3, untilYear: this.seasonYear + PLAN_SEASONS - 1 });
      }
    }
  }

  ownerMood(this: AppComponent, confidence: number, pressure: number): void {
    this.boardConfidence = confidence < 0 ? Math.min(this.boardConfidence, Math.max(SAFE_CONFIDENCE, this.boardConfidence + confidence)) : clamp(this.boardConfidence + confidence);
    this.investorPressure = clamp(this.investorPressure + pressure);
  }

  /** You save on the car: it counts from your answer on, so you cannot spend it first. */
  lowerCarLimit(this: AppComponent, amount: number): void { this.storylines.effects.push({ type: 'car-limit', amount: amount / 1_000_000, untilRace: this.storylines.races + this.racesLeftThisSeason(), year: this.seasonYear }); }

  /** What the owner takes off the spending limit for the car this season. */
  carLimitCut(this: AppComponent): number { return this.storylines.effects.filter(effect => effect.type === 'car-limit' && effect.year === this.seasonYear).reduce((sum, effect) => sum + effect.amount * 1_000_000, 0); }
  carLimitNote(this: AppComponent): string { const cut = this.carLimitCut(); return cut ? `You agreed with the owner to spend ${costText(cut)} less on the car this season.` : ''; }

  // ---- The sale ---------------------------------------------------------------------------------------------

  /** The owner said there will be no sale for a while. */
  ownerStays(this: AppComponent): boolean { return this.storylines.past.some(story => (story.kind === 'owner-sale' && story.ending === 'stays' || story.kind === 'rare-takeover' && story.ending === 'blocked') && story.year >= this.ownershipStartYear && this.seasonYear - story.year <= STAY_SEASONS); }

  /** Every day an open offer has a chance to be decided, so the owner needs a few weeks. The more they want to sell, the likelier it is. */
  decideOwnershipSale(this: AppComponent): void {
    if (this.ownershipSaleStatus !== 'pending' || this.careerDismissed || this.investorOfferStatus === 'pending') return;
    const seed = `${this.careerSaveId}|${this.careerCalendarDateIso}|ownership sale`;
    if (this.storyDice(seed, 14)) return;
    this.ownershipSaleYear = this.seasonYear;
    this.resolveOwnershipSale(this.hash(`${seed}|answer`) % 100 < Math.max(40, this.ownershipSuccessionRisk) ? 'accept' : 'reject');
  }

  /** An investor offer can only be answered in its own season, and after that it is over. */
  lapseInvestorOffer(this: AppComponent): void {
    if (this.investorOfferStatus !== 'pending' || this.investorOfferYear === this.seasonYear) return;
    this.investorOfferStatus = 'none';
    this.investorGovernanceOutcome = `The offer from ${this.investorName} has lapsed. The team keeps its owner.`;
    this.addCareerMail('management', this.investorName, 'Our offer has lapsed', 'We did not hear from you last season, so we have withdrawn our offer for the team.');
  }

  // ---- Agreements -------------------------------------------------------------------------------------------

  ownerAgreement(this: AppComponent, type: OwnerAgreement['type']): OwnerAgreement | undefined { return this.storylines.agreements.find(item => item.type === type); }

  sendAgreementMail(this: AppComponent, outcome: AgreementOutcome, agreed: OwnerAgreement, paid = 0): void {
    const now = { position: this.finalFantasyStanding?.position ?? 0, paid, left: agreed.untilYear - this.seasonYear };
    const letter = this.storyText({ id: `agreement|${outcome}|${this.seasonYear}`, person: OWNER }, agreementLetter(outcome, agreed, now));
    this.addCareerMail('management', OWNER, letter.subject, letter.body);
  }

  /** After the last race: was the place reached, and how does the plan stand? */
  settleOwnerTargets(this: AppComponent): void {
    const position = this.finalFantasyStanding?.position ?? 99, open: OwnerAgreement[] = [];
    for (const agreed of this.storylines.agreements) {
      const reached = position <= agreed.position;
      if (agreed.type === 'target') {
        const paid = reached ? 0 : Math.min(this.careerBudget, Math.round(agreed.amount / 2));
        if (paid) this.recordFinance('Paid back to the owner', paid, 'expense');
        this.ownerMood(reached ? 5 : -5, reached ? -5 : 5);
        this.sendAgreementMail(reached ? 'target-kept' : 'target-broken', agreed, paid);
      } else if (agreed.type === 'plan') {
        if (reached) agreed.met++;
        if (this.seasonYear < agreed.untilYear) { this.sendAgreementMail('plan-status', agreed); open.push(agreed); continue; }
        const kept = agreed.met >= PLAN_PLACES;
        this.ownerMood(kept ? 8 : -6, kept ? -8 : 8);
        this.sendAgreementMail(kept ? 'plan-kept' : 'plan-broken', agreed);
      } else open.push(agreed);
    }
    this.storylines.agreements = open;
  }

  /** The new season starts: does the driver you promised something about drive for you, or did you talk to him? */
  settleOwnerWishes(this: AppComponent): void {
    const isWish = (agreed: OwnerAgreement) => agreed.type === 'sign' || agreed.type === 'talk';
    for (const agreed of this.storylines.agreements.filter(isWish)) {
      const here = this.fantasyDriverAssets.some(asset => this.driverName(asset) === agreed.person);
      const driver = this.careerDriverMarket.find(item => item.name === agreed.person);
      const refuses = !!driver && [0, 1].every(seat => this.marketDriverRefusal(driver, seat));
      // He filled an empty seat without your help: the wish came true, but there is nothing to thank you for.
      if (here && !agreed.met) continue;
      if (here || (agreed.type === 'talk' && agreed.met)) { this.ownerMood(agreed.type === 'sign' ? 6 : 3, -4); this.sendAgreementMail('wish-kept', agreed); }
      else if (agreed.met || refuses) this.sendAgreementMail('wish-tried', agreed);
      else if (this.driverCareerProfile(agreed.person).retired) this.sendAgreementMail('wish-gone', agreed);
      else { this.ownerMood(-6, 5); this.sendAgreementMail('wish-broken', agreed); }
    }
    this.storylines.agreements = this.storylines.agreements.filter(agreed => !isWish(agreed));
  }

  /** You asked him, whatever he said: the owner and a partner who wanted him know that you tried. */
  ownerTalkedTo(this: AppComponent, name: string): void {
    for (const agreed of this.storylines.agreements) if (agreed.person === name) agreed.met = 1;
    for (const promise of this.openSponsorAgreements()) if (promise.type === 'sponsor-driver' && promise.area === name) promise.met = true;
  }

  /** The team has a new owner. */
  dropOwnerAgreements(this: AppComponent): void {
    this.storylines.effects = this.storylines.effects.filter(effect => effect.type !== 'car-limit');
    const [agreed] = this.storylines.agreements;
    if (!agreed) return;
    this.storylines.agreements = [];
    this.sendAgreementMail('new-owner', agreed);
  }

  /** For the Board page: what you agreed and how it stands. */
  ownerAgreementLines(this: AppComponent): { text: string; state: string }[] {
    const position = this.finalFantasyStanding?.position;
    return this.storylines.agreements.map(agreed => {
      if (agreed.type === 'target') return { text: `Finish ${placeText(agreed.position)} in ${agreed.year}, or pay back ${costText(agreed.amount / 2)}`, state: position ? `P${position} now` : 'Open' };
      if (agreed.type === 'plan') return { text: `Two top three finishes from ${agreed.year} to ${agreed.untilYear}`, state: `${agreed.met} of ${PLAN_PLACES}` };
      const signed = this.preContractAgreements.some(item => item.status === 'pending' && item.driverName === agreed.person) || this.fantasyDriverAssets.some(asset => this.driverName(asset) === agreed.person);
      return agreed.type === 'sign' ? { text: `Sign ${agreed.person} for next season`, state: signed ? 'Signed' : 'Not signed yet' } : { text: `Talk to ${agreed.person} before next season`, state: signed || agreed.met ? 'Done' : 'Not done yet' };
    });
  }
}
