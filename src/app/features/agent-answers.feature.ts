import { Component } from '@angular/core';
import * as talks from '../domain/agent-talks';
import { roundSalary } from '../domain/contract-negotiation';
import { retirementOf } from '../domain/retirement';
import type { PendingTalk, WaitResult } from '../domain/agent-talks';
import type { AppComponent } from '../app.component';
import type { CareerMarketDriver, MarketCompetingOffer } from '../app.models';

const clone = <T>(value: T): T => (value === undefined ? value : JSON.parse(JSON.stringify(value)));

/**
 * The day an agent answers: ready to sign, a counter-offer, or the end of the talks, and what you can do with that
 * answer. Sending offers and waiting for them is in agent-talks.feature.ts.
 */
@Component({ template: '' })
export class AgentAnswersFeature {
  resolveTalkMail(this: AppComponent, talk: PendingTalk, result: string): void {
    const mail = this.careerMail.find(item => item.id === talk.mailId);
    if (mail?.action && !mail.action.resolved) { mail.action.resolved = true; mail.action.result = result; }
  }

  agentAnswers(this: AppComponent, talk: PendingTalk): void {
    if (talk.kind === 'market') this.marketAgentAnswers(talk);
    else this.contractAgentAnswers(talk);
  }

  /** His wins, podiums and accidents since the wait began. A car that breaks down is not his fault and does not count. */
  resultsWhileWaiting(this: AppComponent, talk: PendingTalk): WaitResult[] {
    if (talk.racesAtSend === undefined) return [];
    // Fewer races than when the wait began: a new season has started.
    const races = this.completedRaces.slice(this.completedRaces.length < talk.racesAtSend ? 0 : talk.racesAtSend);
    return races.flatMap((race): WaitResult[] => {
      const result = [...(race.results ?? []), ...(race.fantasyResults ?? [])].find(item => item.name === talk.target);
      if (!result) return [];
      if (result.status !== 'DNF') return result.position === 1 ? [{ race: race.name, kind: 'win' }] : result.position === 2 || result.position === 3 ? [{ race: race.name, kind: 'podium' }] : [];
      const cause = retirementOf(talk.target, race.raceEvents ?? [])?.cause;
      return !cause || /(failure|trouble)$/.test(cause) ? [] : [{ race: race.name, kind: cause === 'Crash' ? 'crash' : 'collision' }];
    });
  }

  /** What his results while you waited add to the price in the talk that is open now. */
  talkForm(this: AppComponent, name: string): number {
    if (this.marketNegotiationDriver?.name === name) return this.marketNegotiationTalk?.form ?? 0;
    return this.negotiationFlow?.kind === 'driver-contract' && this.negotiationFlow.target === name ? this.contractTalk?.form ?? 0 : 0;
  }

  /** After the week you asked for, his results in that week move the agreed salary: he comes back with a new figure. Returns the line for the mail. */
  formAfterWaitWeek(this: AppComponent, talk: PendingTalk): string {
    const results = talk.kind === 'market' || talk.kind === 'renewal' ? this.resultsWhileWaiting(talk) : [];
    if (!results.length) return '';
    talk.snapshot = this.withSavedTalk(talk.snapshot, () => {
      const open = talk.kind === 'market' ? this.marketNegotiationTalk : this.contractTalk;
      if (!open) return;
      const before = open.form ?? 0;
      open.form = talks.limitForm(before + talks.formShift(results));
      const move = (salary: number) => roundSalary(salary * (1 + open.form!) / (1 + before));
      if (talk.kind === 'market') {
        const salary = move(this.marketNegotiationOfferAnnual);
        if (open.form === before || salary === this.marketNegotiationOfferAnnual) return;
        this.marketNegotiationCounterAnnual = salary;
        this.marketNegotiationTalk!.counterYears = this.marketNegotiationYears;
        this.marketNegotiationStep = 'counter';
        talk.status = 'counter';
      } else {
        const contract = this.contractTalk!, agreed = contract.agreed;
        if (!agreed) return;
        const salary = Math.max(move(agreed.salary), Math.min(agreed.salary, roundSalary(this.driverNoCutSalary(talk.target), true)));
        if (open.form === before || salary === agreed.salary) return;
        contract.counter = { salary, years: agreed.years, final: false };
        contract.agreed = undefined;
        contract.tone = 'close';
        talk.status = 'counter';
      }
    });
    return talks.formLine(results);
  }

  /** The market driver's answer, against the world as it is today. */
  marketAgentAnswers(this: AppComponent, talk: PendingTalk): void {
    const target = this.careerDriverMarket.find(driver => driver.name === talk.target);
    if (!target || target.currentTeam !== talk.team || this.driverAlreadyOnMyTeam(target) || this.driverCareerProfile(target.name).retired) {
      this.dropTalk(talk);
      this.talkMail(null, `${talk.target}: no longer available`, `${talk.target} is no longer on the market${target && target.currentTeam !== talk.team ? `: he is now with ${target.currentTeam}` : ''}. Your offer has lapsed.`);
      return;
    }
    const offers = (talk.snapshot['marketNegotiationCompetingOffers'] as MarketCompetingOffer[] | undefined) ?? [];
    // He waited to see what the bigger team would do. If its package beats yours, he signs there.
    if (talk.waitingFor) {
      const bid = offers.find(offer => offer.team === talk.waitingFor);
      let rivalWins = false;
      this.withSavedTalk(talk.snapshot, () => { rivalWins = !!bid && this.marketCompetingOfferScore(bid) >= this.marketUserPackageScore() + 4; });
      if (bid && rivalWins) { this.driverSignsWithRival(talk, target, bid.team, bid.years); return; }
    }
    const snapshot = clone(talk.snapshot);
    // An answer-by date means he cannot wait for the rival: their bid has not come yet.
    if (talk.answerBy !== 'none') snapshot['marketNegotiationCompetingOffers'] = offers.filter(offer => offer.source !== 'rival-bid');
    const results = this.resultsWhileWaiting(talk), form = talks.formLine(results);
    let walked = false, step: string | null = null, message = '';
    const after = this.withSavedTalk(snapshot, () => {
      const agentTalk = this.ensureMarketNegotiationTalk(target);
      if (results.length) agentTalk.form = talks.limitForm((agentTalk.form ?? 0) + talks.formShift(results));
      if (talk.pushed) agentTalk.patience = Math.max(1, agentTalk.patience - 1);
      const offered = this.marketNegotiationOfferAnnual;
      const premium = talks.rushPremium(talk.answerBy, target.rating >= 85);
      if (premium) this.marketNegotiationOfferAnnual = Math.round(offered / (1 + premium));
      this.submitMarketNegotiationOffer();
      walked = this.marketNegotiationStep === null;
      if (!walked) this.marketNegotiationOfferAnnual = offered;
      step = this.marketNegotiationStep;
      message = this.marketNegotiationMessage.replace(/ ?Confirm the full package or revise it\.?/, '').replace(/ ?Confirm the transfer[^.]*\./, '');
    });
    this.toast = '';
    if (walked) {
      this.dropTalk(talk);
      this.talkMail(null, `${talk.target}: talks ended`, `${talk.target}'s agent has ended the talks after repeated low offers. You can try again after the next race weekend.`);
      return;
    }
    talk.snapshot = after;
    talk.status = step === 'ready' ? 'ready' : 'counter';
    talk.replyIso = talks.addDays(this.careerCalendarDateIso, talks.OFFER_OPEN_DAYS);
    const wish = this.driverWishText(talk.target);
    const rumour = talk.rumour ? ` ${this.agentRumourLine(talk)}` : '';
    if (talk.status === 'ready') {
      this.talkMail(talk, `${talk.target} is ready to sign`, `${talk.target}'s agent says he is ready to sign for ${this.selectedCareerConstructorName}. ${message} ${form}${rumour} ${wish} Accept to sign him, decline, or ask him to wait a week. The offer stays open for a week.`.replace(/\s+/g, ' ').trim());
    } else {
      this.talkMail(talk, `${talk.target}: a counter-offer`, `${message} ${form}${rumour} ${wish} Accept the counter-offer, make a new offer, or decline. It stays open for a week.`.replace(/\s+/g, ' ').trim());
    }
  }

  /** A rival team agreed terms while you waited. His current team extends his contract; another team signs him for next season. */
  driverSignsWithRival(this: AppComponent, talk: PendingTalk, target: CareerMarketDriver, team: string, years: number): void {
    this.dropTalk(talk);
    this.resolveTalkMail(talk, `${target.name} signed with ${team}.`);
    if (team === target.currentTeam) {
      const extra = this.seasonRaceCount * Math.max(1, years);
      target.racesRemaining += extra;
      const contract = this.driverContracts[target.name];
      if (contract) { contract.racesRemaining += extra; contract.contractEndYear = (contract.contractEndYear ?? this.seasonYear) + Math.max(1, years); }
    } else {
      this.agentTalks.rivalDeals = [...this.agentTalks.rivalDeals.filter(deal => deal.driver !== target.name), { driver: target.name, team, year: this.seasonYear + 1 }];
    }
    const story = team === target.currentTeam ? `${target.name} has signed a new contract with ${team}.` : `${target.name} has agreed to join ${team} next season.`;
    this.driverMarketNews = [`${story} ${this.selectedCareerConstructorName} were also in talks.`, ...this.driverMarketNews].slice(0, 12);
    this.recordAgentOutcome(target.name, `Chose ${team} while ${this.selectedCareerConstructorName} waited for an answer.`, 'rival-interest');
    this.talkMail(null, `${target.name} chose ${team}`, `${story} While you waited for an answer, ${team} made their move and he took it.`);
  }

  /** Puts a rival's deal into effect for the new season: the driver takes the place of their weakest driver. */
  applyRivalDriverDeals(this: AppComponent, year: number): void {
    // Your own drivers stay until the new year: the rollover frees their seats and calls this again.
    const waiting = (deal: { driver: string; year: number }) => deal.year > this.seasonYear && this.teamDriverNames(this.selectedCareerConstructorName).includes(deal.driver);
    const due = this.agentTalks.rivalDeals.filter(deal => deal.year === year && !waiting(deal));
    this.agentTalks.rivalDeals = this.agentTalks.rivalDeals.filter(deal => deal.year > year || waiting(deal));
    for (const deal of due) {
      const team = this.constructors.find(item => item.name === deal.team);
      const incoming = this.careerDriverMarket.find(driver => driver.name === deal.driver);
      if (!team || !incoming || team.name === this.selectedCareerConstructorName || this.driverAlreadyOnMyTeam(incoming) || this.driverCareerProfile(incoming.name).retired || team.drivers.some(driver => driver.name === incoming.name)) continue;
      const seat = team.drivers.reduce((low, driver, index) => (driver.rating < team.drivers[low].rating ? index : low), 0);
      const outgoing = team.drivers[seat];
      const oldTeam = this.constructors.find(item => item.name === incoming.currentTeam && item.name !== this.selectedCareerConstructorName);
      const drivers = [...team.drivers];
      drivers[seat] = { name: incoming.name, rating: incoming.rating, team: team.name };
      team.drivers = drivers as typeof team.drivers;
      const outgoingMarket = this.careerDriverMarket.find(driver => driver.name === outgoing.name);
      if (outgoingMarket) { outgoingMarket.currentTeam = 'Free Agent'; outgoingMarket.racesRemaining = 0; }
      let swapped = false;
      if (oldTeam) {
        // His old team signs the best free driver: the driver he replaced does not get his seat as a free promotion.
        this.fillVacatedSeat(oldTeam, incoming.name, year, outgoing.name);
        if (oldTeam.drivers.some(driver => driver.name === incoming.name)) {
          // Nobody free: then the two drivers swap, so every team keeps two drivers.
          oldTeam.drivers = oldTeam.drivers.map(driver => driver.name === incoming.name ? { name: outgoing.name, rating: outgoing.rating, team: oldTeam.name } : driver) as typeof oldTeam.drivers;
          if (outgoingMarket) { outgoingMarket.currentTeam = oldTeam.name; outgoingMarket.racesRemaining = this.seasonRaceCount; }
          swapped = true;
        }
      }
      const years = this.rivalContractYears(team, incoming.name, `deal-${year}`);
      incoming.currentTeam = team.name;
      incoming.racesRemaining = this.seasonRaceCount * years;
      this.driverContracts[incoming.name] = { driverName: incoming.name, annualSalary: incoming.annualSalary, racesRemaining: this.seasonRaceCount * years, originalTermRaces: this.seasonRaceCount * years, renewals: 0, termYears: years, contractEndYear: year + years - 1 };
      this.driverMarketNews = [`${incoming.name} joins ${team.name} for ${year}, as agreed last season. ${outgoing.name} ${swapped && oldTeam ? `moves to ${oldTeam.name}` : 'leaves the team'}.`, ...this.driverMarketNews].slice(0, 12);
    }
  }

  /** The answer on a driver renewal or a staff contract. */
  contractAgentAnswers(this: AppComponent, talk: PendingTalk): void {
    const flow = talk.snapshot['negotiationFlow'] as AppComponent['negotiationFlow'];
    if (!flow || !this.contractTalkStillPossible(talk)) {
      this.dropTalk(talk);
      this.talkMail(null, `${talk.target}: offer lapsed`, `${talk.target} is no longer available, so your offer has lapsed.`);
      return;
    }
    // A good staff member on the market can be taken by a rival while you wait.
    if (talk.kind === 'staff' && flow.staffHireId) {
      const candidate = this.staffOffers.find(offer => offer.id === flow.staffHireId);
      const rival = this.rivalPaddockCards.filter(team => team.name !== this.selectedCareerConstructorName)[this.hash(`${talk.id}|staff-rival`) % Math.max(1, this.rivalPaddockCards.length - 1)];
      if (candidate && rival && candidate.rating >= 80 && this.hash(`${this.careerSaveId}|${talk.id}|staff-snipe`) % 100 < (talk.pushed ? 10 : 20)) {
        this.staffOffers = this.staffOffers.filter(offer => offer.id !== candidate.id);
        this.dropTalk(talk);
        this.staffNews = [`${candidate.name} joined ${rival.name} while ${this.selectedCareerConstructorName} waited for an answer.`, ...this.staffNews].slice(0, 10);
        this.talkMail(null, `${candidate.name} joined ${rival.name}`, `While you waited for an answer, ${rival.name} offered ${candidate.name} a job and ${candidate.name} took it.`);
        return;
      }
    }
    const results = talk.kind === 'renewal' ? this.resultsWhileWaiting(talk) : [], form = results.length ? ` ${talks.formLine(results)}` : '';
    let tone = '', reply = '';
    const after = this.withSavedTalk(talk.snapshot, () => {
      if (talk.pushed && this.contractTalk) this.contractTalk.patience = Math.max(1, this.contractTalk.patience - 1);
      if (results.length && this.contractTalk) this.contractTalk.form = talks.limitForm((this.contractTalk.form ?? 0) + talks.formShift(results));
      this.submitContractOffer();
      tone = this.contractTalk?.tone ?? '';
      if (this.negotiationFlow) reply = this.contractReplyLine(this.negotiationFlow);
    });
    if (tone === 'walked-away' || !tone) {
      this.dropTalk(talk);
      if (talk.kind === 'staff') this.talkMail(null, `${talk.target}: talks ended`, `${reply || `${talk.target} ended the talks.`} You can talk again after the next race weekend.`);
      return;
    }
    talk.snapshot = after;
    talk.status = tone === 'accepted' ? 'ready' : 'counter';
    talk.replyIso = talks.addDays(this.careerCalendarDateIso, talks.OFFER_OPEN_DAYS);
    const who = talk.kind === 'staff' ? talk.target : `${talk.target}'s agent`;
    if (talk.status === 'ready') this.talkMail(talk, `${talk.target} is ready to sign`, `${who} answered: ${reply}${form} Accept to sign, decline, or ask for a week to think. The offer stays open for a week.`);
    else this.talkMail(talk, `${talk.target}: a counter-offer`, `${who} answered: ${reply}${form} Accept the counter-offer, make a new offer, or decline. It stays open for a week.`);
  }

  contractTalkStillPossible(this: AppComponent, talk: PendingTalk): boolean {
    const flow = talk.snapshot['negotiationFlow'] as AppComponent['negotiationFlow'];
    if (!flow) return false;
    if (talk.kind === 'renewal') return this.fantasyDriverAssets.some(asset => (asset.displayName || asset.name) === talk.target);
    if (flow.staffHireId) return this.staffOffers.some(offer => offer.id === flow.staffHireId);
    return !!flow.staffRole && this.staffRoster[flow.staffRole]?.name === talk.target;
  }

  /** After the week you asked for: a rival may have signed him; otherwise the offer is back in your inbox. */
  agentAfterWaitWeek(this: AppComponent, talk: PendingTalk): void {
    if (talk.kind === 'market') {
      const target = this.careerDriverMarket.find(driver => driver.name === talk.target);
      const offers = (talk.snapshot['marketNegotiationCompetingOffers'] as MarketCompetingOffer[] | undefined) ?? [];
      const bid = offers.find(offer => offer.source === 'rival-bid');
      const chance = talks.waitWeekRivalChance({ rivalBid: !!bid, realRumour: !!talk.rumour?.real, star: (target?.rating ?? 0) >= 85 });
      if (target && (bid || talk.rumour?.real) && this.hash(`${this.careerSaveId}|${talk.id}|wait-week`) % 100 < chance) {
        this.driverSignsWithRival(talk, target, bid?.team ?? talk.rumour!.team, bid?.years ?? 2);
        return;
      }
      if (!target || target.currentTeam !== talk.team) { this.dropTalk(talk); this.talkMail(null, `${talk.target}: no longer available`, `${talk.target} did not wait any longer. Your offer has lapsed.`); return; }
    } else if (!this.contractTalkStillPossible(talk)) {
      this.dropTalk(talk);
      this.talkMail(null, `${talk.target}: offer lapsed`, `${talk.target} is no longer available, so the offer has lapsed.`);
      return;
    }
    talk.status = 'ready';
    talk.replyIso = talks.addDays(this.careerCalendarDateIso, 3);
    const form = this.formAfterWaitWeek(talk);
    if (talk.status as string === 'counter') {
      this.talkMail(talk, `${talk.target} has a new price`, `${talk.target} waited a week, as you asked. ${form} He now wants ${this.agentReplyTerms(talk)}. Accept, make a new offer, or decline. The offer lapses in 3 days.`);
      return;
    }
    this.talkMail(talk, `${talk.target} wants your answer`, `${talk.target} waited a week, as you asked.${form ? ` ${form}` : ''} He wants your answer now: accept or decline. The offer lapses in 3 days.`);
  }

  agentOfferLapses(this: AppComponent, talk: PendingTalk): void {
    this.dropTalk(talk);
    this.resolveTalkMail(talk, 'No answer was given, so the offer lapsed.');
    if (talk.kind !== 'staff') { this.driverAgentProfile(talk.target).lastOutcome = `${this.selectedCareerConstructorName} let the offer lapse.`; this.treatAgent(talk.target, 'lapsed'); }
    this.talkMail(null, `${talk.target}: the offer lapsed`, `You did not answer ${talk.target} in time, so the offer has lapsed.`);
  }

  // ---- Your answer, from the mail --------------------------------------------------------------------------

  talkForMail(this: AppComponent, mailId: string): PendingTalk | undefined {
    const mail = this.careerMail.find(item => item.id === mailId);
    return mail?.action?.kind === 'agent-reply' ? this.agentTalks.pending.find(talk => talk.id === mail.action!.targetId) : undefined;
  }

  /** Terms in the answer, for the buttons: "€4.5m a year for 3 years". */
  agentReplyTerms(this: AppComponent, talk: PendingTalk): string {
    const s = talk.snapshot;
    if (talk.kind === 'market') {
      const counter = talk.status === 'counter';
      const salary = Number(counter ? s['marketNegotiationCounterAnnual'] : s['marketNegotiationOfferAnnual']) || 0;
      const years = Number(counter ? (s['marketNegotiationTalk'] as { counterYears?: number } | null)?.counterYears || s['marketNegotiationYears'] : s['marketNegotiationYears']) || 1;
      return `${this.formatContractSalary(salary)} a year for ${years} year${years === 1 ? '' : 's'}`;
    }
    const contract = s['contractTalk'] as AppComponent['contractTalk'];
    const terms = talk.status === 'counter' ? contract?.counter : contract?.agreed;
    return terms ? `${this.formatContractSalary(terms.salary)} a year for ${terms.years} year${terms.years === 1 ? '' : 's'}` : '';
  }

  /** Signs: the agreed offer, or their counter-offer. */
  acceptAgentReply(this: AppComponent, mailId: string): void {
    const talk = this.talkForMail(mailId);
    if (!talk || (talk.status !== 'ready' && talk.status !== 'counter')) return;
    if (talk.kind === 'market' && !this.offseasonActive && !this.seasonComplete && !this.canManageTeamOrders) { this.showTalkToast('Drivers cannot sign during a race weekend. Accept after the race.'); return; }
    let outcome: 'signed' | 'rejected' | 'blocked' = 'blocked', message = '';
    const counter = talk.status === 'counter';
    let signed = { annual: 0, years: 0 };
    this.withSavedTalk(talk.snapshot, () => {
      if (talk.kind === 'market') {
        if (counter) this.acceptMarketCounteroffer();
        const years = this.marketNegotiationYears;
        signed = { annual: this.marketNegotiationOfferAnnual, years };
        const target = this.marketNegotiationDriver;
        const preContract = !!target && this.isPreContractTarget(target);
        this.completeMarketNegotiation();
        if (!this.marketNegotiationDriverId) {
          outcome = 'signed';
          if (this.talkTeammatePromise && this.canPromiseIdolTeammate(talk.target)) {
            const startYear = this.seasonYear + (preContract ? 1 : 0);
            this.agentTalks.promises = [...this.agentTalks.promises.filter(item => item.driver !== talk.target), { driver: talk.target, idol: this.idolName(talk.target), startYear, untilYear: startYear + years - 1 }];
          }
        } else if (this.marketNegotiationStep === 'rejected') { outcome = 'rejected'; message = this.marketNegotiationMessage; }
      } else {
        if (counter) this.acceptContractCounter(); else this.signContractTalk();
        if (!this.negotiationFlow) outcome = 'signed';
      }
    });
    if (outcome === 'blocked') { this.showTalkToast(this.toast || 'This deal cannot be completed right now: check the budget and the free seat.'); return; }
    if (talk.kind === 'market' && outcome === 'signed') this.afterMarketSigning(talk, signed);
    if (talk.kind !== 'staff' && outcome === 'signed') this.treatAgent(talk.target, 'signed');
    if (talk.kind === 'match') {
      const relation = this.driverRelation(talk.target);
      relation.loyalty = Math.min(100, relation.loyalty + 6);
      this.driverMarketNews = [`${talk.target} stays with ${this.selectedCareerConstructorName}: the team matched ${talk.team}'s offer.`, ...this.driverMarketNews].slice(0, 12);
    }
    this.dropTalk(talk);
    this.resolveTalkMail(talk, outcome === 'signed' ? `Signed: ${this.agentReplyTerms(talk)}.` : message);
    this.save();
  }

  declineAgentReply(this: AppComponent, mailId: string): void {
    const talk = this.talkForMail(mailId);
    if (!talk) return;
    if (talk.kind === 'match') { this.driverLeavesForRival(talk); this.save(); return; }
    this.dropTalk(talk);
    this.resolveTalkMail(talk, 'You declined.');
    if (talk.kind !== 'staff') { this.driverAgentProfile(talk.target).lastOutcome = `${this.selectedCareerConstructorName} declined the deal.`; this.treatAgent(talk.target, 'declined'); }
    this.save();
  }

  /** Asks him to wait a week. It costs patience, and a rival can strike in that week. Only once. */
  askAgentToWait(this: AppComponent, mailId: string): void {
    const talk = this.talkForMail(mailId);
    if (!talk || talk.status !== 'ready' || talk.waitedWeek) return;
    talk.waitedWeek = true;
    talk.status = 'waiting-week';
    talk.racesAtSend = this.completedRaces.length;
    talk.replyIso = talks.addDays(this.careerCalendarDateIso, 7);
    const agentTalk = talk.snapshot['marketNegotiationTalk'] as { patience: number } | null | undefined;
    if (agentTalk) agentTalk.patience = Math.max(1, agentTalk.patience - 1);
    const contract = talk.snapshot['contractTalk'] as { patience: number } | null | undefined;
    if (contract) contract.patience = Math.max(1, contract.patience - 1);
    if (talk.kind !== 'staff') { this.driverAgentProfile(talk.target).lastOutcome = `${this.selectedCareerConstructorName} asked for a week to decide.`; this.treatAgent(talk.target, 'asked-to-wait'); }
    this.resolveTalkMail(talk, 'You asked for a week to decide. He is not happy about it, and other teams may move in.');
    this.save();
  }

  /** Back to the table with their counter-offer: opens the talk again with the figures from the answer. */
  reviseAgentReply(this: AppComponent, mailId: string): void {
    const talk = this.talkForMail(mailId);
    if (!talk || talk.status !== 'counter') return;
    this.dropTalk(talk);
    this.resolveTalkMail(talk, 'You went back to the table with a new offer.');
    this.applyTalkState(talk.snapshot);
    if (talk.kind === 'market') {
      this.reviseMarketOffer();
      this.navigateDock('team', 'market');
      this.activeTab = 'market';
      setTimeout(() => document.querySelector('.market-negotiation-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } else this.reviseContractOffer();
    this.save();
  }
}
