import { Component } from '@angular/core';
import * as rules from '../domain/storylines';
import { STAFF_KEYS, workTogether } from '../domain/staff-roles';
import type { RunningStory, StoryPromise } from '../domain/storylines';
import { brokenStaffPromise, HELP_COST, REST_RACES, STAFF_PROMISES, STAFF_STORIES, TRIAL_RACES, type StaffFacts, type StaffPromiseType } from '../domain/staff-stories';
import type { AppComponent } from '../app.component';
import type { StaffProtege, StaffRole } from '../app.models';

const ROLES = STAFF_KEYS;
/** Below this somebody does not tell you about their own problems. */
const LOW_TRUST = 45;
const COLLAPSE = -6, RESTED = 2;
const clamp = (value: number) => Math.max(0, Math.min(100, value));
type Start = Pick<RunningStory, 'person' | 'cause' | 'about' | 'other'> & { amount?: number };

/** The four staff stories in the game: when each one fits, stand-ins, and promises to staff. In a story `about` is the role and `other` a name: the rival, the other person or the boss. */
@Component({ template: '' })
export class StaffStoriesFeature {
  // ---- When a story fits ------------------------------------------------------------------------------------

  startStaffStory(this: AppComponent, kind: string, starts = this.staffStoryStarts(kind)): boolean {
    const start = starts.find(item => rules.canStart(this.storylines, { kind, person: item.person, year: this.seasonYear }));
    if (!start) return false;
    const story = this.openStory({ kind, year: this.seasonYear, amount: 0, ...start }), facts = this.staffStoryFacts(story);
    if (kind === 'staff-offer') this.staffCareerMoveHistory.push(`${this.seasonYear}:${story.about}`);
    const mail = this.sendStoryMail(story, STAFF_STORIES[kind].opening(story.cause, facts), STAFF_STORIES[kind].options(story.cause, facts));
    if (facts.colleague) { mail.sender = facts.colleague; story.thread[0].text = `(Written by ${facts.colleague}) ${mail.body}`; }
    return true;
  }

  /** An offer that the game has just made becomes a story when it fits. */
  startStaffOffer(this: AppComponent, role: StaffRole, amount: number, cause: 'trust' | 'money'): boolean {
    return this.racesLeftThisSeason() >= 6 && this.staffOfferPossible(role) && this.startStaffStory('staff-offer', [{ person: this.staffRoster[role]!.name, about: role, other: this.staffRival(role), cause, amount }]);
  }

  /** Nobody has signed to replace this person, and you have no open promise to keep first. */
  staffOfferPossible(this: AppComponent, role: StaffRole): boolean { return !this.staffArrivalFor(role) && !this.openStaffPromises(this.staffRoster[role]!.name).length; }

  /** The job of the other person in a clash. */
  staffClashRole(this: AppComponent, story: Pick<RunningStory, 'kind' | 'about' | 'other'>): StaffRole | undefined {
    return story.kind === 'staff-clash' ? ROLES.find(role => role !== story.about && this.staffRoster[role]?.name === story.other) : undefined;
  }

  staffRival(this: AppComponent, role: StaffRole): string {
    const teams = this.constructors.map(team => team.name).filter(name => name !== this.selectedCareerConstructorName), after = this.teamsAfterYou(teams, 'staff');
    // When everybody likes you, somebody without a deal still asks.
    const rivals = after.length ? after : teams.filter(team => !this.rivalPrincipals.deals.some(deal => deal.team === team && deal.kind === 'staff'));
    return rivals[this.storyDice(`${this.careerSaveId}|${this.seasonYear}|${role}|staff rival`, rivals.length)];
  }

  /** Something else is going on with this job: a story or an offer. */
  staffRoleBusy(this: AppComponent, role: StaffRole): boolean {
    return this.staffCareerMoves.some(move => move.role === role) || this.storylines.running.some(story => story.kind in STAFF_STORIES && (story.about === role || this.staffClashRole(story) === role));
  }

  /** Everybody who has a reason for this story now, the strongest reason first. */
  staffStoryStarts(this: AppComponent, kind: string): Start[] {
    if (this.seasonComplete || this.careerDismissed || this.completedRaces.length < 4 || this.racesLeftThisSeason() < 6) return [];
    const free = ROLES.filter(role => this.staffRoster[role] && !this.staffRoleBusy(role) && !this.staffArrivalFor(role)), person = (role: StaffRole) => this.staffRoster[role]!.name;
    const relation = (role: StaffRole) => this.staffRelationship(role)!, years = (role: StaffRole) => this.staffLongTermState(role)?.yearsAtTeam ?? 0;
    if (kind === 'staff-offer') return free.filter(role => years(role) >= 2 && this.staffOfferPossible(role) && !this.staffCareerMoveHistory.includes(`${this.seasonYear}:${role}`))
      .sort((a, b) => relation(a).trust - relation(b).trust || this.staffRoster[b]!.rating - this.staffRoster[a]!.rating)
      .map(role => ({ person: person(role), about: role, other: this.staffRival(role), cause: relation(role).trust < 55 ? 'trust' : this.storyDice(`${this.careerSaveId}|${this.seasonYear}|${role}|offer`, 2) ? 'money' : 'job', amount: Math.round(this.staffRoster[role]!.annualSalary * 1.15 / 100_000) * 100_000 }));
    if (kind === 'staff-clash') {
      if (this.pendingDepartmentDispute) return [];
      return free.flatMap(role => free.filter(other => workTogether(role, other)).map(other => ({ role, other, pair: this.staffPairRelationship(role, other)! })))
        .filter(item => item.pair && item.pair.cooperation < 50)
        .sort((a, b) => a.pair.cooperation - b.pair.cooperation || relation(b.role).trust - relation(a.role).trust)
        .map(({ role, other, pair }) => ({ person: person(role), about: role, other: person(other), cause: pair.friction >= 50 ? 'respect' : 'ideas' }));
    }
    if (kind === 'staff-talent') return this.staffProteges.filter(young => free.includes(young.role)).sort((a, b) => b.rating - a.rating).flatMap(young => {
      const cause = young.rating >= this.staffRoster[young.role]!.rating - 7 ? 'ready' : this.seasonYear - Math.max((young.trainingYear ?? 0) + 1, young.since ?? this.managerEmployerStartYear) >= 2 ? 'waiting' : '';
      return cause ? [{ person: young.name, about: young.role, other: person(young.role), cause }] : [];
    });
    // A hard season: the objective was missed, or the team fell three places or more.
    const place = (year: number) => this.careerSeasonHistory.find(season => season.year === year && year >= this.managerEmployerStartYear)?.finalPosition ?? 0;
    const last = place(this.seasonYear - 1), before = place(this.seasonYear - 2);
    const hard = this.boardPoorSeasons > 0 || (before > 0 && last - before >= 3);
    return free.filter(role => years(role) >= 1 && (hard || relation(role).friction >= 50)).sort((a, b) => relation(b).friction - relation(a).friction)
      .map(role => ({ person: person(role), about: role, cause: relation(role).friction >= 50 ? 'friction' : 'season' }));
  }

  /** Whoever tells it still works here, and so does the person it is about. */
  staffStoryFits(this: AppComponent, story: RunningStory): boolean {
    const role = story.about as StaffRole, boss = this.staffRoster[role];
    if (story.kind === 'staff-talent') return ['promote', 'keep'].includes(story.answers.at(-1) ?? '') ? boss?.name === story.person
      : !!boss && this.staffProteges.some(young => young.role === role && young.name === story.person) && boss.name === story.other;
    return boss?.name === story.person && (story.kind !== 'staff-clash' || !!this.staffClashRole(story));
  }

  staffStoryFacts(this: AppComponent, story: Pick<RunningStory, 'kind' | 'person' | 'about' | 'other' | 'amount' | 'answers'>): StaffFacts {
    const role = story.about as StaffRole, boss = this.staffRoster[role], relation = this.staffRelationship(role);
    const young = this.staffProteges.find(item => item.role === role), talent = story.kind === 'staff-talent';
    const second = this.staffClashRole(story);
    const word = this.storylines.promises.filter(item => item.person === story.person);
    const lastYear = (status: StoryPromise['status']) => Math.max(0, ...word.filter(item => item.status === status).map(item => item.year));
    const broken = word.filter(item => item.status === 'broken').length;
    const colleague = ROLES.filter(item => item !== role).map(item => this.staffRoster[item]?.name).find(Boolean) ?? '';
    return {
      name: story.person, job: this.staffRoleLabel(role).toLowerCase(), rating: talent ? young?.rating ?? 0 : boss?.rating ?? 0,
      boss: boss?.name ?? '', bossRating: boss?.rating ?? 0,
      other: second ? this.staffRoster[second]?.name ?? '' : '', otherJob: second ? this.staffRoleLabel(second).toLowerCase() : '',
      rival: story.other ?? '', salary: story.amount, bonus: Math.round(story.amount * 0.1 * (1 + broken) / 50_000) * 50_000,
      trust: relation?.trust ?? 60, otherTrust: (second && this.staffRelationship(second)?.trust) || 0, friction: relation?.friction ?? 20,
      broken, brokenYear: lastYear('broken'), keptYear: lastYear('kept'),
      assistant: young?.name ?? '', canTrain: (talent ? young : boss)?.trainingYear !== this.seasonYear && (!talent || !!young && young.rating < young.potential),
      canTrial: this.racesLeftThisSeason() >= TRIAL_RACES + 5, canRest: !!young && this.racesLeftThisSeason() >= REST_RACES + 3,
      promoteCost: young ? this.staffPromotionCost(young) : 0,
      colleague: story.kind === 'staff-burnout' && !story.answers.length && (relation?.trust ?? 60) < LOW_TRUST ? colleague : '',
    };
  }

  staffPromotionCost(this: AppComponent, young: StaffProtege): number { return this.staffProtegeSigningCost(young) + Math.round((this.staffRoster[young.role]?.annualSalary ?? 0) * 0.1); }

  // ---- Your answer ------------------------------------------------------------------------------------------

  /** Why this answer is not possible now, or ''. */
  staffAnswerProblem(this: AppComponent, story: RunningStory, key: string): string {
    const facts = this.staffStoryFacts(story), young = this.staffProteges.find(item => item.role === story.about);
    const cost = key === 'match' ? facts.bonus : key === 'help' ? HELP_COST : ['promote', 'keep'].includes(key) ? facts.promoteCost : 0;
    if (this.careerBudget < cost) return 'The budget is too low for this. Choose another answer.';
    if (['promote', 'keep', 'trial', 'rest'].includes(key) && (!this.canManageTeamOrders || !young)) return 'A job can only change hands between race weekends.';
    return '';
  }

  /** What changes at once. */
  applyStaffAnswer(this: AppComponent, story: RunningStory, key: string): void {
    const role = story.about as StaffRole, facts = this.staffStoryFacts(story), young = this.staffProteges.find(item => item.role === role);
    if (key === 'match') this.recordFinance(`Staff retention bonus · ${story.person}`, facts.bonus, 'expense');
    if (key === 'help') this.recordFinance(`Extra help for ${story.person}`, HELP_COST, 'expense');
    if (!young) return;
    if (key === 'promote' || key === 'keep') this.promoteStaffProtege(young.id);
    if (key === 'trial') this.staffMood(role, -6, 0, 6);
    if (key === 'trial' || key === 'rest') this.storylines.effects.push({ type: 'stand-in', amount: 0, untilRace: this.storylines.races + (key === 'trial' ? TRIAL_RACES : REST_RACES), year: this.seasonYear, area: role, person: young.id, text: key === 'trial' ? 'a trial' : `${story.person} takes a rest` });
  }

  /** You paid, but it came to nothing because the person has left or the job is settled. */
  refundStaffStory(this: AppComponent, story: RunningStory): void {
    const key = story.waitingFor === 'them' ? story.answers.at(-1) : '';
    if (key === 'match' || key === 'help') this.recordFinance(`${key === 'match' ? 'Staff retention bonus' : 'Extra help'} cancelled · ${story.person}`, key === 'help' ? HELP_COST : this.staffStoryFacts(story).bonus, 'income');
  }

  /** A new contract also settles an offer from a rival. */
  settleStaffOffer(this: AppComponent, name: string): void {
    const story = this.storylines.running.find(item => item.kind === 'staff-offer' && item.person === name);
    if (story) { this.refundStaffStory(story); this.closeStory(story, 'matched'); }
  }

  staffMood(this: AppComponent, role: StaffRole, trust: number, confidence: number, friction: number): void {
    const relation = this.staffRelationship(role);
    if (relation) Object.assign(relation, { trust: clamp(relation.trust + trust), confidence: clamp(relation.confidence + confidence), friction: clamp(relation.friction + friction) });
  }

  // ---- What an ending changes -------------------------------------------------------------------------------

  /** The next mail of a staff story, or its last one. */
  staffStoryReply(this: AppComponent, story: RunningStory): void {
    // The report comes after the trial, and the thanks after the rest.
    if (this.staffStandIn(story.about as StaffRole)) return;
    const script = STAFF_STORIES[story.kind], facts = this.staffStoryFacts(story), reply = script.reply?.(story.cause, story.answers, facts);
    if (reply) { this.sendStoryMail(story, reply.letter, reply.options); return; }
    const ending = script.ending(story.cause, story.answers, facts, this.storyRoll(story));
    this.agentReplyMailId = this.sendStoryMail(story, script.letter(story.cause, ending, facts)).id;
    this.agentReplyArrived = true;
    this.closeStory(story, ending);
    this.applyStaffStory(story, ending);
  }

  applyStaffStory(this: AppComponent, story: RunningStory, ending: string): void {
    const role = story.about as StaffRole, staff = this.staffRoster[role]!, young = this.staffProteges.find(item => item.role === role);
    const rating = (amount: number, text: string) => this.storylines.effects.push({ type: 'staff-rating', amount, untilRace: this.storylines.races + this.racesLeftThisSeason(), year: this.seasonYear, area: role, person: staff.id, text });
    const promise = (type: StaffPromiseType, trainedYear?: number) => {
      this.addStoryPromise(story.person, type, STAFF_PROMISES[type], 0);
      // The training was already given while the mail was on its way.
      if (type === 'training' && trainedYear === this.seasonYear) this.keepStaffPromise(story.person, type);
    };
    switch (`${story.kind} ${ending}`) {
      case 'staff-offer matched':
        staff.annualSalary = Math.max(staff.annualSalary, story.amount);
        staff.racesRemaining = Math.max(staff.racesRemaining, this.seasonRaceCount);
        staff.renewals += 1;
        this.staffMood(role, 6, 4, -6);
        break;
      case 'staff-offer promised': promise(story.answers.at(-1) === 'promise-training' ? 'training' : 'say', staff.trainingYear); break;
      case 'staff-offer loyal': this.staffMood(role, -4, 0, 0); break;
      case 'staff-offer leaves': this.staffLeaves(role, story.other ?? 'Rival team'); break;
      case 'staff-clash peace': case 'staff-clash cold': case 'staff-clash backed': case 'staff-clash betrayed': {
        const other = this.staffClashRole(story)!, pair = this.staffPairRelationship(role, other)!;
        const change = { peace: [30, -30], cold: [-10, 10], backed: [5, 5], betrayed: [5, 5] }[ending as 'peace' | 'cold' | 'backed' | 'betrayed'];
        // From 60 on two people work better together after every race, so peace lasts.
        pair.cooperation = Math.max(ending === 'peace' ? 60 : 0, clamp(pair.cooperation + change[0])); pair.friction = clamp(pair.friction + change[1]);
        if (ending === 'peace') { this.staffMood(role, 3, 0, -3); this.staffMood(other, 3, 0, -3); }
        else if (ending === 'cold') { this.staffMood(role, -4, 0, 4); this.staffMood(other, -4, 0, 4); }
        else { this.staffMood(ending === 'backed' ? role : other, 6, 3, -4); this.staffMood(ending === 'backed' ? other : role, -10, -4, 10); }
        break;
      }
      case 'staff-talent learning': promise('training', young?.trainingYear); break;
      case 'staff-talent back': if (young) { young.experienceYears += 1; young.rating = Math.min(young.potential, young.rating + 1); } break;
      case 'staff-talent gone': if (young) this.staffAssistantLeaves(young); break;
      case 'staff-burnout rested': this.staffMood(role, 10, 3, -20); rating(RESTED, `${story.person} came back stronger after a rest`); break;
      case 'staff-burnout helped': this.staffMood(role, 5, 2, -12); break;
      case 'staff-burnout holds': this.staffMood(role, -8, 0, 5); break;
      case 'staff-burnout collapse': this.staffMood(role, -10, 0, 5); rating(COLLAPSE, `${story.person} is worn out`);
    }
  }

  staffLeaves(this: AppComponent, role: StaffRole, destination: string): void {
    this.archiveStaffCareer(role, this.staffRoster[role]!, destination);
    this.staffRoster[role] = undefined;
    delete this.staffRelationships[role];
    delete this.staffLongTermContracts[role];
    this.refreshStaffOffers();
  }

  /** Somebody new starts to learn the job, and never the same person again. */
  staffAssistantLeaves(this: AppComponent, young: StaffProtege): void {
    this.staffProteges = this.staffProteges.filter(item => item !== young);
    this.ensureStaffProteges(young.role, young.name);
  }

  // ---- Stand-ins and ratings --------------------------------------------------------------------------------

  /** The assistant who does this job for now, or null. */
  staffStandIn(this: AppComponent, role: StaffRole): StaffProtege | null {
    const effect = this.storylines.effects.length ? this.activeStoryEffects().find(item => item.type === 'stand-in' && item.area === role) : undefined;
    return effect && this.staffRoster[role] ? this.staffProteges.find(item => item.id === effect.person) ?? null : null;
  }

  staffStoryRating(this: AppComponent, role: StaffRole): number {
    return this.storylines.effects.length ? this.activeStoryEffects().reduce((sum, item) => sum + (item.type === 'staff-rating' && item.area === role && item.person === this.staffRoster[role]?.id ? item.amount : 0), 0) : 0;
  }

  /** For the Staff page: who does the job for now, and why a rating is different. */
  staffStoryNotes(this: AppComponent, role: StaffRole): string[] {
    const young = this.staffStandIn(role);
    return this.activeStoryEffects().filter(item => item.area === role).flatMap(item => {
      const left = item.untilRace - this.storylines.races;
      if (item.type === 'stand-in' && young) return [`${young.name} (${young.rating}) does this job for ${left} more race${left === 1 ? '' : 's'}: ${item.text}.`];
      return item.type === 'staff-rating' && item.person === this.staffRoster[role]?.id ? [`Rating ${Math.abs(item.amount)} ${item.amount < 0 ? 'lower' : 'higher'} for the rest of the season: ${item.text}.`] : [];
    });
  }

  // ---- Promises to staff ------------------------------------------------------------------------------------

  openStaffPromises(this: AppComponent, name: string): StoryPromise[] { return this.storyPromisesFor(name).filter(item => item.status === 'open' && item.type in STAFF_PROMISES); }

  keepStaffPromise(this: AppComponent, name: string, type: StaffPromiseType): void {
    for (const promise of this.openStaffPromises(name)) if (promise.type === type) this.settleStaffPromise(promise, true);
  }

  settleStaffPromise(this: AppComponent, promise: StoryPromise, kept: boolean): void {
    promise.status = kept ? 'kept' : 'broken';
    const role = ROLES.find(item => this.staffRoster[item]?.name === promise.person), young = this.staffProteges.find(item => item.name === promise.person);
    if (role) {
      this.staffMood(role, kept ? 6 : -12, kept ? 3 : -5, kept ? -3 : 8);
      const contract = this.staffLongTermState(role);
      if (contract) contract.loyalty = clamp(contract.loyalty + (kept ? 5 : -8));
    }
    if (kept) return;
    const letter = this.storyText({ id: `${promise.person}|${this.storylines.races}`, person: promise.person }, brokenStaffPromise(promise.type as StaffPromiseType));
    this.addCareerMail('staff', promise.person, letter.subject, young ? `${letter.body}\n\nI am going to another team.` : letter.body);
    if (young) this.staffAssistantLeaves(young);
  }
}
