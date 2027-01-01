import { BUILDING_KEYS, buildingInfo, type BuildingKey } from '../domain/buildings';
import { Component } from '@angular/core';
import * as rules from '../domain/storylines';
import type { LetterPart, RunningStory, StoryOption } from '../domain/storylines';
import { TEAM_ENGINE_SUPPLIER } from '../domain/circuit-profiles';
import { buysItsEngine } from '../domain/car-design';
import { endsWithSeason } from '../domain/contract-expiry';
import { ENGINE_COSTS, engineWord, otherEngines, RARE_ODDS, RARE_REST_SEASONS, RARE_STORIES, starBonus, STAR_LOYAL_SEASONS, STAR_YEARS, TAKEOVER_MONEY, type RareFacts } from '../domain/rare-stories';
import type { AppComponent } from '../app.component';
import type { CareerMail } from '../app.models';

/** Two names each, because the first may own the team already. */
const BUYERS: Record<string, string[]> = { title: ['Goldcrest Sports Group', 'Silverline Racing Partners'], broke: ['Second Lap Capital', 'Fresh Start Investments'] };
const CATEGORY: Record<string, CareerMail['category']> = { 'rare-fire': 'board', 'rare-engine': 'technical', 'rare-takeover': 'board', 'rare-star': 'drivers' };
const NEARLY_BROKE = 5_000_000;
const roundTo = (value: number, step: number) => Math.round(value / step) * step;
type Start = Pick<RunningStory, 'person' | 'cause' | 'about' | 'other'> & { amount?: number };

/**
 * The four rare events in the game. In a story `about` is the building or the engine supplier, `other` the driver whose
 * seat the star would take, and `amount` the price of the lost level or the salary he asks.
 */
@Component({ template: '' })
export class RareStoriesFeature {
  // ---- When an event happens --------------------------------------------------------------------------------

  /** This season has room for this event: the dice of the year, and long enough after the last time. */
  rareStoryDue(this: AppComponent, kind: string): boolean {
    const all = [...this.storylines.running, ...this.storylines.past].filter(story => story.kind in RARE_STORIES);
    return this.storyDice(`${this.careerSaveId}|${this.seasonYear}|${kind}`, RARE_ODDS[kind]) === 0 && !all.some(story => story.year === this.seasonYear || story.kind === kind && this.seasonYear - story.year <= RARE_REST_SEASONS);
  }

  startRareStory(this: AppComponent, kind: string): boolean {
    const start = this.rareStoryStart(kind);
    if (!start || !rules.canStart(this.storylines, { kind, person: start.person, year: this.seasonYear, repeats: true })) return false;
    const story = this.openStory({ kind, year: this.seasonYear, amount: 0, ...start });
    if (kind === 'rare-fire') this.facilities[story.about as BuildingKey]--;
    const facts = this.rareStoryFacts(story), script = RARE_STORIES[kind];
    this.sendRareMail(story, script.opening(story.cause, facts), script.options(story.cause, facts));
    return true;
  }

  /** The reason for this event now, or null. */
  rareStoryStart(this: AppComponent, kind: string): Start | null {
    if (this.seasonComplete || this.careerDismissed || this.pendingManagerTakeover || this.completedRaces.length < 3 || this.racesLeftThisSeason() < 6) return null;
    const dice = (sides: number) => this.storyDice(`${this.careerSaveId}|${this.seasonYear}|${kind}|which`, sides);
    if (kind === 'rare-fire') {
      const open = BUILDING_KEYS.filter(key => this.facilities[key] > 0 && !this.facilityConstruction[key] && this.facilityProposals[key]?.status !== 'pending');
      if (!open.length) return null;
      const about = open[dice(open.length)], level = this.facilities[about];
      // The price of the level that is lost.
      this.facilities[about] = level - 1;
      const amount = this.facilityCost(about);
      this.facilities[about] = level;
      return { person: 'Head of the factory', cause: 'fire', about, amount };
    }
    if (kind === 'rare-engine') {
      const team = this.selectedCareerConstructorName, supplier = this.engineSupplierOf(team);
      // Not when another engine is already on its way.
      return buysItsEngine(team, supplier) && this.engineSupplierOf(team, this.seasonYear + 1) === supplier ? { person: supplier, cause: dice(2) ? 'focus' : 'costs', about: supplier } : null;
    }
    if (kind === 'rare-takeover') {
      if (this.teamOfferOpen() || this.teamSoldThisSeason() || this.ownerStays() || this.storylines.running.some(story => story.kind.startsWith('owner-'))) return null;
      const cause = this.careerBudget < NEARLY_BROKE ? 'broke' : this.wonLastSeason() ? 'title' : '';
      return cause ? { person: BUYERS[cause].find(name => name !== this.investorName)!, cause } : null;
    }
    // The owner or a partner already asked for a driver in that seat.
    if (this.storylines.running.some(story => ['owner-driver', 'sponsor-driver'].includes(story.kind)) || this.ownerAgreement('sign') || this.openSponsorAgreements().some(item => item.type === 'sponsor-driver')) return null;
    const cause = this.wonLastSeason() ? 'title' : this.seasonYear - this.managerEmployerStartYear >= STAR_LOYAL_SEASONS ? 'loyal' : '';
    const seat = cause ? this.storyDrivers().filter(asset => this.storySeatOpen(this.driverName(asset), true) && !this.contractBusinessOpen(this.driverName(asset)) && !this.storylines.running.some(story => story.person === this.driverName(asset))).sort((a, b) => a.rating - b.rating)[0] : undefined;
    if (!seat) return null;
    const mate = this.storyDrivers().find(asset => asset !== seat), former = this.formerDrivers();
    const best = Math.max(...this.storyDrivers().map(asset => asset.rating));
    const star = this.careerDriverMarket.filter(driver => driver.rating >= best && driver.rating >= seat.rating + 3 && this.starFree(driver.name) && !former.includes(driver.name) && !(mate && this.driverBond(driver.name, this.driverName(mate))?.level === 'hostile')).sort((a, b) => b.rating - a.rating)[0];
    return star ? { person: star.name, cause, other: this.driverName(seat), amount: roundTo(this.marketSalary(star.rating) * 0.7, 100_000) } : null;
  }

  /** Somebody asks for your support to buy the team. */
  takeoverRunning(this: AppComponent): boolean { return this.storylines.running.some(story => story.kind === 'rare-takeover'); }
  /** The building that burned, as long as you have not decided what to do. */
  burnedBuilding(this: AppComponent): string { return this.storylines.running.find(story => story.kind === 'rare-fire')?.about ?? ''; }
  teamSoldThisSeason(this: AppComponent): boolean { return this.ownershipSaleStatus === 'completed' && this.ownershipSaleYear === this.seasonYear || this.investorOfferStatus === 'accepted' && this.investorOfferYear === this.seasonYear; }
  /** An offer for the team is already on the table. */
  teamOfferOpen(this: AppComponent): boolean { return this.investorOfferStatus === 'pending' || this.ownershipSaleStatus === 'pending'; }

  /** His contract ends with this season, and nobody else has him yet. */
  starFree(this: AppComponent, name: string): boolean {
    const driver = this.careerDriverMarket.find(item => item.name === name);
    return !!driver && !['Retired', 'Free Agent'].includes(driver.currentTeam) && endsWithSeason(driver.racesRemaining, this.racesLeftThisSeason()) && !this.driverAlreadyOnMyTeam(driver) && !this.dealAgainst(driver.currentTeam, 'driver')
      && !this.driverCareerProfile(name).retired && !this.agentTalkBlock(name) && !this.marketLicenceBlock(driver);
  }

  rareStoryFits(this: AppComponent, story: RunningStory): boolean {
    if (this.seasonComplete) return false;
    if (story.kind === 'rare-takeover') return !this.teamOfferOpen();
    return story.kind !== 'rare-star' || story.answers[story.answers.length - 1] === 'sign' || this.starFree(story.person) && this.storySeatOpen(story.other ?? '', true);
  }

  rareStoryFacts(this: AppComponent, story: RunningStory): RareFacts {
    const dice = (what: string) => this.hash(`story|${this.careerSaveId}|${story.id}|${what}`) % 100;
    const fire = story.kind === 'rare-fire', engines = story.kind === 'rare-engine' ? otherEngines(story.about!) : [], strong = engines[0] ?? '', cheap = engines[engines.length - 1] ?? '';
    const days = fire ? this.facilityConstructionDays(story.about as BuildingKey) : 0;
    return {
      building: fire ? buildingInfo(story.about as BuildingKey).inText : '', rebuild: roundTo(story.amount * 0.5, 10_000), fast: story.amount, insurance: roundTo(story.amount * 0.4, 10_000), days, fastDays: Math.ceil(days / 2), ownerPays: dice('owner pays') < this.boardConfidence * 0.7,
      supplier: story.about ?? '', strong, cheap, strongWord: strong ? engineWord(story.about!, strong) : '', cheapWord: cheap ? engineWord(story.about!, cheap) : '', keeps: dice('keeps') < 45, nextYear: this.seasonYear + 1,
      buyer: story.person, confidence: this.boardConfidence,
      name: story.person, seatDriver: story.other ?? '', salary: story.amount, lowSalary: roundTo(story.amount * 0.8, 100_000), lowers: dice('lowers') < 45,
    };
  }

  // ---- The mails --------------------------------------------------------------------------------------------

  sendRareMail(this: AppComponent, story: RunningStory, parts: LetterPart[], options?: StoryOption[]): string {
    const mail = this.sendStoryMail(story, parts, options);
    mail.category = CATEGORY[story.kind];
    return mail.id;
  }

  /** What an answer costs now, or what the star gets for signing. */
  rareAnswerCost(this: AppComponent, story: RunningStory, key: string): number {
    const facts = this.rareStoryFacts(story);
    if (story.kind === 'rare-fire') return key === 'rebuild' ? facts.rebuild : key === 'fast' ? facts.fast : 0;
    if (story.kind === 'rare-engine') return ENGINE_COSTS[key as keyof typeof ENGINE_COSTS] ?? 0;
    return key === 'sign' ? starBonus(this.starSalary(story)) : 0;
  }
  starSalary(this: AppComponent, story: RunningStory): number { const facts = this.rareStoryFacts(story); return story.answers.length && facts.lowers ? facts.lowSalary : facts.salary; }

  /** Why this answer is not possible now, or ''. */
  rareAnswerProblem(this: AppComponent, story: RunningStory, key: string): string { return this.careerBudget < this.rareAnswerCost(story, key) ? 'The budget is too low for this.' : ''; }

  /** You pay with your answer, so the money cannot be spent twice. */
  payRareAnswer(this: AppComponent, story: RunningStory, key: string): void {
    if (key === 'sign') { this.signStar(story); return; }
    const cost = this.rareAnswerCost(story, key), facts = this.rareStoryFacts(story);
    if (cost) this.recordFinance(story.kind === 'rare-fire' ? `New ${facts.building} after the fire` : `Engine deal with ${key === 'stay' ? facts.supplier : key === 'strong' ? facts.strong : facts.cheap}`, cost, 'expense');
  }
  /** The supplier does not stay, so your money comes back. */
  returnRefusedMoney(this: AppComponent, story: RunningStory): void { if (story.answers[story.answers.length - 1] === 'stay') this.recordFinance(`Money back from ${story.about}`, ENGINE_COSTS.stay, 'income'); }

  rareStoryReply(this: AppComponent, story: RunningStory): void {
    const script = RARE_STORIES[story.kind], facts = this.rareStoryFacts(story), reply = script.reply?.(story.cause, story.answers, facts);
    if (reply) { this.returnRefusedMoney(story); this.sendRareMail(story, reply.letter, reply.options); return; }
    this.endRareStory(story, script.ending(story.cause, story.answers, facts, this.storyRoll(story)));
    this.agentReplyArrived = true;
  }

  /** The season ended first. A burned building and next year's engine cannot wait, so silence decides. */
  rareStoryOutOfTime(this: AppComponent, story: RunningStory): boolean {
    if (!this.seasonComplete || !['rare-fire', 'rare-engine'].includes(story.kind)) return false;
    const script = RARE_STORIES[story.kind], facts = this.rareStoryFacts(story), refused = story.waitingFor === 'them' && !!script.reply?.(story.cause, story.answers, facts);
    if (refused) this.returnRefusedMoney(story);
    if (refused || story.waitingFor === 'you') story.answers.push('silence');
    this.endRareStory(story, script.ending(story.cause, story.answers, facts, 0));
    return true;
  }

  endRareStory(this: AppComponent, story: RunningStory, ending: string): void {
    const facts = this.rareStoryFacts(story);
    this.agentReplyMailId = this.sendRareMail(story, RARE_STORIES[story.kind].letter(story.cause, ending, facts));
    this.closeStory(story, ending);
    this.applyRareStory(story, ending, facts);
  }

  // ---- What an ending changes -------------------------------------------------------------------------------

  applyRareStory(this: AppComponent, story: RunningStory, ending: string, facts: RareFacts): void {
    switch (`${story.kind} ${ending}`) {
      case 'rare-fire fast': this.rebuildAfterFire(story.about as BuildingKey, facts.fastDays); break;
      case 'rare-fire rebuilt': case 'rare-fire owner': this.rebuildAfterFire(story.about as BuildingKey, facts.days); break;
      case 'rare-fire insured': this.recordFinance('Insurance money after the fire', facts.insurance, 'income'); break;
      case 'rare-engine strong': case 'rare-engine cheap': case 'rare-engine late': {
        const supplier = ending === 'strong' ? facts.strong : facts.cheap;
        if (ending === 'late') this.recordFinance(`Engine deal with ${supplier}`, ENGINE_COSTS.late, 'expense');
        this.storylines.engines[this.selectedCareerConstructorName] = { supplier, before: facts.supplier, from: facts.nextYear };
        break;
      }
      case 'rare-takeover sold': this.sellTeamTo(facts.buyer); break;
      case 'rare-takeover rich': this.sellTeamTo(facts.buyer); this.recordFinance(`Money from ${facts.buyer}`, TAKEOVER_MONEY, 'income'); break;
      case 'rare-takeover against': this.sellTeamTo(facts.buyer); this.ownerMood(-12, 10); break;
      case 'rare-takeover blocked': this.ownerMood(5, 0);
    }
  }

  rebuildAfterFire(this: AppComponent, key: BuildingKey, days: number): void { this.facilityConstruction[key] = { targetLevel: this.facilities[key] + 1, daysRemaining: days, startedOn: this.careerCalendarDateIso }; }

  /** The owner has decided at once, so no offer stays on the table. */
  sellTeamTo(this: AppComponent, buyer: string): void {
    this.ownershipBuyerName = buyer;
    this.ownershipSaleOffer = this.ownershipOfferValue();
    this.ownershipSaleStatus = 'pending';
    this.ownershipSaleYear = this.seasonYear;
    this.resolveOwnershipSale('accept');
  }

  /** He signs with your answer, so nobody can take him or the seat while his mail is on its way. */
  signStar(this: AppComponent, story: RunningStory): void {
    const annualSalary = this.starSalary(story), driver = this.careerDriverMarket.find(item => item.name === story.person)!, seat = this.storyDrivers().findIndex(asset => this.driverName(asset) === story.other) as 0 | 1, signingBonus = starBonus(annualSalary);
    this.preContractAgreements = [...this.preContractAgreements.filter(item => item.driverId !== driver.id), {
      id: `precontract-${this.seasonYear}-${driver.id}-${seat}`, driverId: driver.id, driverName: driver.name, sourceTeam: driver.currentTeam, seat, annualSalary, years: STAR_YEARS, role: 'equal', bonusPct: 0, target: 'podium', exitClause: 'none',
      signingBonus, agreedYear: this.seasonYear, effectiveYear: this.seasonYear + 1, status: 'pending', bonusPaid: true, result: `${driver.name} agreed to join ${this.selectedCareerConstructorName} from ${this.seasonYear + 1}.`,
    }];
    this.recordFinance(`Pre-contract signing bonus · ${driver.name}`, signingBonus, 'expense');
    this.tookFromRival(driver.currentTeam, 'driver', driver.name);
    this.ownerTalkedTo(driver.name);
  }

  // ---- The engine -------------------------------------------------------------------------------------------

  /** Who builds the engine of this team in this season. */
  engineSupplierOf(this: AppComponent, team: string, year = this.seasonYear): string {
    const deal = this.storylines.engines[team];
    return deal ? year >= deal.from ? deal.supplier : deal.before : this.firstEngineSupplierOf(team);
  }
  /** The engine a team started the career with. */
  firstEngineSupplierOf(this: AppComponent, team: string): string { return this.ownTeam?.name === team ? this.ownTeam.engine : TEAM_ENGINE_SUPPLIER[team] ?? ''; }

  /** For the race week page: the engine of next season, when it is another one. */
  nextEngineNote(this: AppComponent): string {
    const deal = this.storylines.engines[this.selectedCareerConstructorName];
    return deal && deal.from > this.seasonYear ? ` From ${deal.from} you race with ${deal.supplier}.` : '';
  }
}
