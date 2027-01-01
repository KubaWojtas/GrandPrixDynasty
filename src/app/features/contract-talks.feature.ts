import { Component } from '@angular/core';
import * as contractNegotiation from '../domain/contract-negotiation';
import * as pricing from '../domain/pricing';
import type { ContractTerms } from '../domain/contract-negotiation';
import * as managerRules from '../domain/manager';
import type { AppComponent } from '../app.component';
import type { NegotiationFlow, SponsorDeal, StaffRole, TeamStaff, TeamStaffOffer } from '../app.models';

/**
 * Contract talks for driver renewals, staff contracts and sponsor deals, shown in the negotiation modal.
 * The player names an amount per year and a length; the driver's agent or the staff member accepts, counters with
 * a figure ("I want €1.2m") or, after too many low offers, walks away. Sponsor talks run the other way: the
 * player asks for a guaranteed amount and the sponsor counters downward ("we can do €4.8m"). The rules live in
 * domain/contract-negotiation.ts; this feature holds the state and applies the outcome.
 */
@Component({ template: '' })
export class ContractTalksFeature {
  /** Key for the cooldown after someone walks away: they will not talk again until the next round. */
  contractTalkKey(this: AppComponent, flow: Pick<NegotiationFlow, 'kind' | 'target'>): string {
    return `${flow.kind}|${flow.target}`;
  }

  contractTalkOnCooldown(this: AppComponent, flow: Pick<NegotiationFlow, 'kind' | 'target'>): boolean {
    return this.contractTalkCooldowns[this.contractTalkKey(flow)] === `${this.seasonYear}-${this.nextRound}`;
  }

  /** Opens salary talks: the opening offer is 90% of their demand at the length the player starts with. */
  openContractTalk(this: AppComponent, flow: NegotiationFlow, terms: { demand: number; floor: number; preferredYears: number; patience: number; maxYears: number; openingYears: number }): void {
    const blocked = flow.kind === 'sponsor' ? '' : this.agentTalkBlock(flow.target);
    if (blocked) { this.showTalkToast(blocked); return; }
    if (this.contractTalkOnCooldown(flow)) {
      this.toast = `${flow.target} ended the last talks and will not discuss terms again until after the next race weekend.`;
      setTimeout(() => this.toast = '', 3500);
      return;
    }
    const years = Math.max(1, Math.min(terms.maxYears, Math.round(terms.openingYears)));
    this.contractTalk = {
      demand: terms.demand, floor: terms.floor, preferredYears: terms.preferredYears, maxYears: terms.maxYears,
      concession: 0, patience: terms.patience, finalWarning: false,
      offerSalary: contractNegotiation.roundSalary(terms.demand * 0.9), offerYears: years, offers: 0,
    };
    this.negotiationFlow = flow;
  }

  /** What they ask for right now at a given length. A driver's ask follows the role, bonus and promises on offer. */
  contractAskFor(this: AppComponent, years: number): number {
    const talk = this.contractTalk, flow = this.negotiationFlow;
    if (!talk) return 0;
    if (flow?.kind === 'sponsor') return contractNegotiation.currentBid(talk.demand, talk.floor, talk.concession, years, talk.preferredYears);
    let demand = talk.demand, floor = talk.floor;
    if (flow?.kind === 'driver-contract' && flow.phase === 'opening') {
      demand = this.driverRenewalDemandFor(flow.target);
      floor = this.driverRenewalFloor(flow.target, demand);
    }
    return contractNegotiation.currentAsk(demand, floor, talk.concession, years, talk.preferredYears);
  }

  contractYearOptions(this: AppComponent): number[] {
    return Array.from({ length: this.contractTalk?.maxYears ?? 5 }, (_, i) => i + 1);
  }

  /** The offer in millions, for the salary input. */
  contractOfferMillions(this: AppComponent): number {
    return Math.round((this.contractTalk?.offerSalary ?? 0) / 10_000) / 100;
  }

  setContractOfferMillions(this: AppComponent, value: number | string): void {
    const millions = Number(value);
    if (!this.contractTalk || !Number.isFinite(millions) || millions <= 0) return;
    this.contractTalk.offerSalary = contractNegotiation.roundSalary(Math.min(60, millions) * 1_000_000);
  }

  adjustContractOffer(this: AppComponent, steps: number): void {
    const talk = this.contractTalk;
    if (!talk) return;
    talk.offerSalary = contractNegotiation.roundSalary(talk.offerSalary + steps * contractNegotiation.salaryStep(talk.offerSalary));
  }

  setContractOfferYears(this: AppComponent, years: number | string): void {
    const value = Number(years);
    if (!this.contractTalk || !Number.isInteger(value)) return;
    this.contractTalk.offerYears = Math.max(1, Math.min(this.contractTalk.maxYears, value));
    if (this.negotiationFlow?.kind === 'driver-contract') this.marketNegotiationYears = this.contractTalk.offerYears;
  }

  /** Upfront cost of signing: a 10% signing bonus, plus the exit fee of the person replaced when hiring staff. */
  contractTalkSigningCost(this: AppComponent, flow: NegotiationFlow, salary: number): number {
    if (flow.kind === 'sponsor') return 0;
    if (flow.kind === 'staff-contract' && flow.staffHireId) {
      const candidate = this.staffOffers.find(offer => offer.id === flow.staffHireId);
      return candidate ? this.staffTotalHiringCost({ ...candidate, annualSalary: salary }, pricing.staffFee(salary)) : pricing.staffFee(salary);
    }
    return pricing.staffFee(salary);
  }

  /** How many more offers they will hear, in words. */
  contractPatienceLabel(this: AppComponent): string {
    const talk = this.contractTalk;
    if (!talk) return '';
    if (talk.finalWarning) return 'Final offer on the table: a lower bid ends the talks';
    return talk.patience >= 3 ? 'Patient · willing to keep talking' : talk.patience === 2 ? 'Listening, but expects progress' : 'Losing patience';
  }

  /** The opening line, naming their price and preferred length. */
  contractOpeningLine(this: AppComponent, flow: NegotiationFlow): string {
    const talk = this.contractTalk;
    if (!talk) return '';
    const ask = this.formatContractSalary(this.contractAskFor(talk.preferredYears));
    const years = `${talk.preferredYears} year${talk.preferredYears === 1 ? '' : 's'}`;
    if (flow.kind === 'sponsor') {
      const deal = this.sponsorTalkDeal(flow);
      return `“We can offer ${ask} per race guaranteed over ${deal?.termRaces ?? 0} races${deal?.performanceBonus ? `, plus a ${this.formatContractSalary(deal.performanceBonus)} bonus each time the ${deal.target} target is met` : ''}. What did you have in mind?”`;
    }
    if (flow.kind === 'driver-contract') return `“My client is looking for ${ask} a year over ${years}. Other lengths are possible, but they will cost a little more.”`;
    return flow.staffHireId
      ? `“I'm interested in the role. I'm looking for ${ask} a year on a ${years} deal.”`
      : `“I'd like to stay. To sign again I'm looking for ${ask} a year over ${years}.”`;
  }

  formatContractSalary(this: AppComponent, salary: number): string {
    return salary >= 1_000_000 ? `€${(salary / 1_000_000).toFixed(salary % 100_000 === 0 ? 1 : 2)}m` : `€${Math.round(salary / 1000)}k`;
  }

  /** Their reply to the last offer, for the response phase. */
  contractReplyLine(this: AppComponent, flow: NegotiationFlow): string {
    const talk = this.contractTalk;
    if (!talk?.tone) return '';
    if (flow.kind === 'sponsor') return this.sponsorReplyLine();
    const who = flow.kind === 'driver-contract' ? 'my client' : 'I';
    const counter = talk.counter;
    const counterText = counter ? `${this.formatContractSalary(counter.salary)} a year for ${counter.years} year${counter.years === 1 ? '' : 's'}` : '';
    switch (talk.tone) {
      case 'accepted': return `“That works. We have a deal at ${this.formatContractSalary(talk.agreed!.salary)} a year for ${talk.agreed!.years} year${talk.agreed!.years === 1 ? '' : 's'}.”`;
      case 'close': return counter!.final ? `“We are close. ${counterText} — that is my final position.”` : `“We are close. Make it ${counterText} and ${who === 'I' ? 'I will' : 'we will'} sign.”`;
      case 'gap': return counter!.final ? `“There is still a gap. ${counterText} is the final figure; anything lower and we are done.”` : `“That is short of what ${who === 'I' ? 'I am' : 'my client is'} worth. We could do ${counterText}.”`;
      case 'lowball': return `“That offer is not serious. ${counterText} is the figure. Come back with something realistic.”`;
      case 'walked-away': return `“We are too far apart. ${who === 'I' ? 'I am' : 'We are'} ending the talks for now.”`;
    }
  }

  /** One-line headline for their reply. */
  contractToneHeadline(this: AppComponent): string {
    const tone = this.contractTalk?.tone;
    return tone === 'accepted' ? 'Offer accepted' : tone === 'close' ? 'Counter-offer · nearly there' : tone === 'gap' ? 'Counter-offer · still a gap' : tone === 'lowball' ? 'Offer dismissed' : tone === 'walked-away' ? 'Talks ended' : 'They are considering your offer.';
  }

  /** Puts an offer to them and records their reply. */
  submitContractOffer(this: AppComponent): void {
    const flow = this.negotiationFlow, talk = this.contractTalk;
    if (!flow || !talk || flow.phase !== 'opening' || flow.kind === 'driver-talk') return;
    const offer: ContractTerms = { salary: talk.offerSalary, years: talk.offerYears };
    const cost = this.contractTalkSigningCost(flow, offer.salary);
    if (this.careerBudget < cost) {
      this.toast = `Signing at this salary needs €${cost.toLocaleString('en-GB')} upfront; the budget is too low.`;
      setTimeout(() => this.toast = '', 3500);
      return;
    }
    // The non-salary terms of a driver renewal (role, bonus, promises) can change between offers.
    if (flow.kind === 'driver-contract') {
      this.marketNegotiationYears = talk.offerYears;
      talk.demand = this.driverRenewalDemandFor(flow.target);
      talk.floor = this.driverRenewalFloor(flow.target, talk.demand);
    }
    const position = { preferredYears: talk.preferredYears, concession: talk.concession, patience: talk.patience, finalWarning: talk.finalWarning };
    const reply = flow.kind === 'sponsor'
      ? contractNegotiation.replyToAsk({ ask: offer, opening: talk.demand, ceiling: talk.floor, ...position })
      : contractNegotiation.replyToOffer({ offer, demand: talk.demand, floor: talk.floor, ...position });
    talk.offers++;
    talk.tone = reply.tone;
    talk.patience = reply.patience;
    talk.concession = reply.concession;
    talk.counter = reply.counter;
    talk.finalWarning = !!reply.counter?.final;
    talk.agreed = reply.tone === 'accepted' ? offer : undefined;
    flow.phase = 'response';
    if (reply.tone === 'walked-away') this.contractTalkEnded(flow);
  }

  /** Accepts their counter-offer and signs. */
  acceptContractCounter(this: AppComponent): void {
    const talk = this.contractTalk;
    if (!talk?.counter || talk.tone === 'walked-away') return;
    talk.agreed = { salary: talk.counter.salary, years: talk.counter.years };
    this.signContractTalk();
  }

  /** Back to the offer form, starting halfway between the last offer and their counter. */
  reviseContractOffer(this: AppComponent): void {
    const flow = this.negotiationFlow, talk = this.contractTalk;
    if (!flow || !talk || talk.tone === 'walked-away' || talk.tone === 'accepted') return;
    if (talk.counter) {
      talk.offerYears = talk.counter.years;
      talk.offerSalary = contractNegotiation.roundSalary((talk.offerSalary + talk.counter.salary) / 2);
    }
    flow.phase = 'opening';
  }

  /** Signs the agreed terms. */
  signContractTalk(this: AppComponent): void {
    const flow = this.negotiationFlow, terms = this.contractTalk?.agreed;
    if (!flow || !terms) return;
    const cost = this.contractTalkSigningCost(flow, terms.salary);
    if (this.careerBudget < cost) {
      this.toast = `Signing needs €${cost.toLocaleString('en-GB')} upfront; the budget is too low.`;
      setTimeout(() => this.toast = '', 3500);
      return;
    }
    if (flow.kind === 'driver-contract') this.finishContractNegotiation(terms);
    else if (flow.kind === 'staff-contract') this.completeStaffContract(flow, terms);
    else if (flow.kind === 'sponsor') this.completeSponsorTalk(flow, terms);
  }

  /** They walked away: relationship cost, and no talks until the next round. */
  contractTalkEnded(this: AppComponent, flow: NegotiationFlow): void {
    this.contractTalkCooldowns = { ...this.contractTalkCooldowns, [this.contractTalkKey(flow)]: `${this.seasonYear}-${this.nextRound}` };
    if (flow.kind === 'driver-contract') {
      const relation = this.driverRelation(flow.target);
      relation.loyalty = Math.max(0, relation.loyalty - 3);
      this.treatAgent(flow.target, 'talks-ended');
      this.recordAgentOutcome(flow.target, 'Ended renewal talks after repeated low salary offers.', 'rejected');
      this.driverRelationsNews = [`${flow.target}'s agent ended contract talks after repeated low offers. Trust has been dented.`, ...this.driverRelationsNews].slice(0, 12);
      this.addCareerMail('management', 'Driver management', `${flow.target}: talks ended`, 'The agent walked away from the renewal talks. The current contract is unchanged; talks can resume after the next race weekend.');
    } else if (flow.kind === 'sponsor') {
      const deal = this.sponsorTalkDeal(flow);
      if (deal) this.recordSponsorNegotiation(deal, flow, 'rejected', this.contractTalk?.offerSalary ?? 0, deal.performanceBonus, `${deal.name} ended talks after repeated high demands.`);
      this.sponsorNews = [`${flow.target} ended talks after repeated high demands. ${flow.isRenewal ? 'The current deal is unchanged.' : 'The original offer is unchanged.'}`, ...this.sponsorNews].slice(0, 10);
    } else if (flow.kind === 'staff-contract' && flow.staffRole) {
      const longTerm = flow.staffHireId ? null : this.staffLongTermState(flow.staffRole);
      if (longTerm) longTerm.loyalty = Math.max(0, longTerm.loyalty - 5);
      this.staffNews = [`${flow.target} ended contract talks after repeated low offers.`, ...this.staffNews].slice(0, 10);
    }
    this.save();
  }

  /** The player leaves the table; nothing changes. */
  walkAwayFromContractTalk(this: AppComponent): void {
    this.closeNegotiation();
  }

  /** Trust in the team for renewal talks: current loyalty, nudged by the long-term trust history. */
  driverRenewalLoyalty(this: AppComponent, name: string): number {
    const history = this.driverTrustHistory(name);
    return Math.max(0, Math.min(100, this.driverRelation(name).loyalty + Math.round((history.score-50)*0.12)));
  }

  /** A driver agent's current renewal demand, from the terms set in the modal. */
  driverRenewalDemandFor(this: AppComponent, name: string): number {
    const contract = this.contractStateByName(name);
    const driver = this.fantasyDriverAssets.find(item => (item.displayName || item.name) === name);
    const agent = this.driverAgentProfile(name);
    const personality = this.driverNegotiationPersonality(name);
    // A larger performance bonus lowers the fixed salary they need, a little.
    const bonusOffset = this.marketNegotiationBonusPct * 0.002;
    const demand = contractNegotiation.driverRenewalDemand({
      currentSalary: contract.annualSalary,
      ratingSalary: pricing.salaryForRating(driver?.rating ?? 75),
      leverage: this.driverAgentStyle(name).leverage,
      demandMultiplier: agent.demandMultiplier,
      rivalInterest: agent.rivalInterest,
      loyalty: this.driverRenewalLoyalty(name),
      morale: this.driverMoraleValue(name),
      salaryAdjustment: personality.salaryAdjustment - bonusOffset + this.teammateSalaryShift(name, this.ownSeatOf(name)) + this.injurySalaryShift(name),
      packageAdjustment: personality.packageAdjustment,
    }) * managerRules.driverAsk(this.managerStat('negotiating')) * (1 + this.talkForm(name)) * this.agentPriceFactor(name);
    return Math.max(contractNegotiation.roundSalary(demand), contractNegotiation.roundSalary(this.driverNoCutSalary(name), true));
  }

  /** The salary below which a driver will not sign: their current pay, unless their market value has fallen below it. */
  driverNoCutSalary(this: AppComponent, name: string): number {
    const driver = this.fantasyDriverAssets.find(item => (item.displayName || item.name) === name);
    return Math.min(this.contractStateByName(name).annualSalary, pricing.salaryForRating(driver?.rating ?? 75));
  }

  /**
   * A driver's floor as a share of their demand. They take no pay cut while their market value is at least their
   * current salary, even when generous terms (a long deal, number-one status) bring the demand down.
   */
  driverRenewalFloor(this: AppComponent, name: string, demand: number): number {
    const noCutSalary = this.driverNoCutSalary(name);
    const leverage = Math.max(0, Math.min(1, this.driverAgentStyle(name).leverage / 12));
    return Math.min(0.97, Math.max(contractNegotiation.floorRatio(this.driverRenewalLoyalty(name), leverage), noCutSalary / Math.max(1, demand)));
  }

  /** Opens salary talks with a driver whose contract is up for renewal. */
  openDriverRenewalTalk(this: AppComponent, flow: NegotiationFlow): void {
    const name = flow.target, relation = this.driverRelation(name), loyalty = this.driverRenewalLoyalty(name);
    const style = this.driverAgentStyle(name);
    const trait = this.ensureHiddenDriverProfile(name).hiddenTrait;
    const preferredYears = contractNegotiation.preferredDriverYears(relation.ambition, trait);
    this.marketNegotiationYears = preferredYears;
    const demand = this.driverRenewalDemandFor(name);
    this.openContractTalk(flow, {
      demand,
      floor: this.driverRenewalFloor(name, demand),
      preferredYears,
      patience: this.agentPatience(name, contractNegotiation.startingPatience(loyalty, style.patience)),
      maxYears: 5,
      openingYears: preferredYears,
    });
  }

  /** Opens salary talks with a staff member: a renewal, or a hire from the staff market. */
  openStaffContractTalk(this: AppComponent, person: TeamStaff | TeamStaffOffer, hire: boolean, openingYears?: number): void {
    const loyalty = hire ? 50 : this.staffLongTermState(person.role)?.loyalty ?? 60;
    const preferredYears = contractNegotiation.preferredStaffYears(person.rating);
    this.openContractTalk({ kind: 'staff-contract', phase: 'opening', target: person.name, staffRole: person.role, staffHireId: hire ? person.id : undefined }, {
      demand: contractNegotiation.staffContractDemand({ salary: person.annualSalary, rating: person.rating, loyalty, renewal: !hire }),
      floor: contractNegotiation.floorRatio(loyalty, hire ? 0.4 : 0.2),
      preferredYears,
      patience: contractNegotiation.startingPatience(loyalty),
      maxYears: 4,
      openingYears: openingYears ?? preferredYears,
    });
  }

  /** Hire button on a staff market candidate: opens talks instead of hiring at the listed salary. */
  negotiateStaffHire(this: AppComponent, candidate: TeamStaffOffer): void {
    if (!this.canHireStaff(candidate)) {
      this.hireStaff(candidate);
      return;
    }
    this.openStaffContractTalk(candidate, true);
  }

  /** Applies agreed staff terms: a new hire, or a renewal of the current holder of the role. */
  completeStaffContract(this: AppComponent, flow: NegotiationFlow, terms: ContractTerms): void {
    const role = flow.staffRole as StaffRole;
    if (flow.staffHireId) {
      const candidate = this.staffOffers.find(offer => offer.id === flow.staffHireId);
      if (!candidate) { this.closeNegotiation(); return; }
      this.hireStaff({ ...candidate, annualSalary: terms.salary }, pricing.staffFee(terms.salary));
      const longTerm = this.staffLongTermContracts[role];
      if (longTerm && this.staffRoster[role]?.id === candidate.id) {
        longTerm.yearsRemaining = terms.years;
        longTerm.history = [`Joined on a ${terms.years}-year agreement at €${terms.salary.toLocaleString('en-GB')} a year.`];
      }
      this.closeNegotiation();
      this.save();
      return;
    }
    const staff = this.staffRoster[role];
    if (!staff) { this.closeNegotiation(); return; }
    const fee = pricing.staffFee(terms.salary);
    const generosity = contractNegotiation.generosity(terms, this.contractTalk?.demand ?? terms.salary, this.contractTalk?.preferredYears ?? terms.years);
    this.recordFinance(`Staff contract renewal · ${staff.name}`, fee, 'expense');
    this.settleStaffOffer(staff.name);
    staff.annualSalary = terms.salary;
    staff.racesRemaining = this.seasonRaceCount;
    staff.renewals += 1;
    const longTerm = this.staffLongTermState(role);
    if (longTerm) {
      longTerm.yearsRemaining = terms.years;
      longTerm.renewalRequested = false;
      longTerm.loyalty = Math.min(100, longTerm.loyalty + (generosity >= 0 ? 10 : generosity >= -0.05 ? 6 : 3));
      longTerm.history = [`Renewed for ${terms.years} year(s) at €${terms.salary.toLocaleString('en-GB')} a year.`, ...longTerm.history].slice(0, 5);
    }
    const message = `${staff.name} signed a ${terms.years}-year deal at €${terms.salary.toLocaleString('en-GB')} a year.`;
    this.staffNews = [message, ...this.staffNews].slice(0, 10);
    this.careerCalendarNews.unshift({ date: this.careerCalendarDateIso, title: `${staff.name} signs new contract`, detail: message, kind: 'event' });
    this.closeNegotiation();
    this.save();
    this.toast = message;
    setTimeout(() => this.toast = '', 3500);
  }

  /** The sponsor deal under discussion: a market offer, or a current partner for a renewal. */
  sponsorTalkDeal(this: AppComponent, flow: NegotiationFlow): SponsorDeal | undefined {
    return flow.isRenewal ? this.sponsorContracts.find(item => item.name === flow.target) : this.sponsorOffers.find(item => item.name === flow.target);
  }

  /** Races in the sponsor deal under discussion: the length the sponsor offered, or the current deal's term. */
  sponsorTalkRaces(this: AppComponent): number {
    const flow = this.negotiationFlow;
    return flow?.kind === 'sponsor' ? this.sponsorTalkDeal(flow)?.termRaces ?? 0 : 0;
  }

  /**
   * Opens talks with a sponsor. Talks are about the guaranteed payment per race; the length is fixed to the races
   * the sponsor offered (or the current deal's term, for a renewal).
   */
  openSponsorTalk(this: AppComponent, deal: SponsorDeal, renewal: boolean): void {
    const personality = this.sponsorPersonality(deal);
    const dynamics = this.sponsorNegotiationDynamics(deal.name);
    this.sponsorShowcaseOffered = false;
    this.openContractTalk({ kind: 'sponsor', phase: 'opening', target: deal.name, isRenewal: renewal || undefined }, {
      demand: deal.basePayment,
      floor: contractNegotiation.sponsorCeilingRatio({ fit: this.sponsorBrandFit(deal), satisfaction: this.sponsorSatisfaction(deal), relationship: this.sponsorRelationshipScore(deal.name), biddingHeat: this.commercialBiddingHeat, relationshipWeight: personality.relationshipWeight }),
      preferredYears: 1,
      patience: contractNegotiation.startingPatience(dynamics.trust, (dynamics.patience - 50) / 4),
      maxYears: 1,
      openingYears: 1,
    });
    // The player starts by asking 10% above the opening offer.
    if (this.contractTalk) this.contractTalk.offerSalary = contractNegotiation.roundSalary(deal.basePayment * 1.1);
  }

  /** Promising a yearly sponsor showcase (€250K a season) lets the sponsor pay 3% more and stretch 6% further. */
  toggleSponsorShowcase(this: AppComponent): void {
    const talk = this.contractTalk;
    if (!talk || this.negotiationFlow?.kind !== 'sponsor' || this.negotiationFlow.phase !== 'opening') return;
    this.sponsorShowcaseOffered = !this.sponsorShowcaseOffered;
    const sign = this.sponsorShowcaseOffered ? 1 : -1;
    talk.demand = Math.round(talk.demand * (this.sponsorShowcaseOffered ? 1.03 : 1 / 1.03));
    talk.floor = Math.max(1, talk.floor + sign * 0.06);
  }

  sponsorReplyLine(this: AppComponent): string {
    const talk = this.contractTalk;
    if (!talk?.tone) return '';
    const counter = talk.counter;
    const figure = counter ? `${this.formatContractSalary(counter.salary)} per race` : '';
    switch (talk.tone) {
      case 'accepted': return `“Agreed: ${this.formatContractSalary(talk.agreed!.salary)} per race guaranteed over ${this.sponsorTalkRaces()} races.”`;
      case 'close': return counter!.final ? `“We are close. ${figure} is as far as we can go.”` : `“We are close. We can do ${figure}.”`;
      case 'gap': return counter!.final ? `“That is beyond our budget. ${figure} is our final offer; ask for more and we will look elsewhere.”` : `“That is beyond our budget. We could stretch to ${figure}.”`;
      case 'lowball': return `“That figure is unrealistic. Our offer stands at ${figure}.”`;
      case 'walked-away': return '“We are too far apart. We will take our budget elsewhere for now.”';
    }
  }

  /** Applies the agreed sponsor terms through the existing sponsor contract rules, then signs a new partner. */
  completeSponsorTalk(this: AppComponent, flow: NegotiationFlow, terms: ContractTerms): void {
    const deal = this.sponsorTalkDeal(flow);
    if (!deal) { this.closeNegotiation(); return; }
    const perRace = Math.round(terms.salary);
    this.pendingSponsorTerms = { baseFactor: perRace / Math.max(1, deal.basePayment), bonusFactor: 1, label: 'Custom financial proposal', visibilityRequirement: this.sponsorShowcaseOffered ? 'showcase' : undefined };
    this.sponsorCommitmentYears = Math.max(1, Math.ceil(deal.termRaces / Math.max(1, this.seasonRaceCount)));
    this.sponsorCounterofferActive = false;
    this.sponsorBidRejected = false;
    this.pendingSponsorCounteroffer = null;
    this.finishSponsorNegotiation(true);
    this.contractTalk = null;
    this.sponsorShowcaseOffered = false;
    if (!flow.isRenewal) {
      const offer = this.sponsorOffers.find(item => item.id === deal.id);
      if (offer && this.canSignSponsor(offer)) this.signSponsor(offer);
      else this.toast = `${deal.name}: terms agreed, but there is no free sponsor slot. Sign them from the sponsor market when a slot opens.`;
    }
  }
}
