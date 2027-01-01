import { groupCards, groupProblem, playedRound, roundNow, type DraftGroup, type GroupResult, type GroupRound } from '../domain/draft-groups';
import { browserStorage, writeGroupCards } from '../domain/draft-memory';
import type { GroupStore } from './firebase-groups';

/** Your draft groups. There is one for the whole page. Firebase only comes along once you play with friends. */
export class DraftGroupState {
  groups: DraftGroup[] = [];
  /** Your groups are known, so an empty list means that there are none. */
  loaded = false;
  busy = false;
  problem = '';
  /** What is known of the rounds of the group that is open. */
  rounds: Record<number, GroupRound> = {};
  private store: Promise<GroupStore> | null = null;
  private last: Promise<unknown> = Promise.resolve();
  private refreshing: Promise<boolean> | null = null;

  connect = async (): Promise<GroupStore> => (await import('./firebase-groups')).firebaseGroups();

  /** One thing at a time. Returns what it made, or null when it did not work; then `problem` says why. */
  private run<T>(work: (store: GroupStore) => Promise<T>): Promise<T | null> { return this.busy ? Promise.resolve(null) : this.last = this.work(work); }
  private async work<T>(work: (store: GroupStore) => Promise<T>): Promise<T | null> {
    if (this.busy) return null;
    this.busy = true; this.problem = '';
    try { return await work(await (this.store ??= this.connect().catch(error => { this.store = null; throw error; }))); }
    catch (error) { this.problem = groupProblem(error); return null; }
    finally { this.busy = false; }
  }
  private know(groups: DraftGroup[]): void { this.groups = groups; writeGroupCards(browserStorage, groupCards(groups)); }
  private put(group: DraftGroup): DraftGroup {
    const same = (other: DraftGroup): boolean => other.code === group.code && other.me === group.me;
    this.know(this.groups.some(same) ? this.groups.map(other => same(other) ? group : other) : [...this.groups, group]);
    return group;
  }

  /** The home screen and the page of your groups can ask at the same moment: they get the same answer. */
  refresh(): Promise<boolean> {
    return this.refreshing ??= this.run(async store => { this.know(await store.list()); return this.loaded = true; }).then(done => { this.refreshing = null; return !!done; });
  }
  create(name: string, player: string): Promise<DraftGroup | null> { return this.run(async store => this.put(await store.create(name, player))); }
  join(code: string, player: string): Promise<DraftGroup | null> { return this.run(async store => this.put(await store.join(code, player))); }

  /** Reads the group and its rounds again, after a move that is still on its way. Earlier rounds that everyone finished do not change any more. */
  async open(known: DraftGroup): Promise<DraftGroup | null> { while (this.busy) await this.last; return this.run(store => this.read(store, known)); }
  private async read(store: GroupStore, known: DraftGroup): Promise<DraftGroup> {
    const group = await store.read(known), whole = (round: number): boolean => round < roundNow(group) && !!this.rounds[round]?.open
      && group.order.every(id => group.players[id].from > round || this.rounds[round].results[id]?.done);
    const rounds = await Promise.all(group.seeds.map(async (_, index) => [index + 1, whole(index + 1) ? this.rounds[index + 1] : await store.round(group, index + 1)] as const));
    this.rounds = Object.fromEntries(rounds);
    return this.put(group);
  }
  async play(group: DraftGroup, round: number, result: GroupResult): Promise<boolean> { return !!await this.run(async store => { await store.play(group, round, result); return true; }); }
  newRound(group: DraftGroup): Promise<DraftGroup | null> {
    // Someone who pressed on another device just now has started it already.
    return this.run(async store => { const now = await store.read(group); if (roundNow(now) === roundNow(group)) await store.newRound(now); return this.read(store, now); });
  }
  async leave(group: DraftGroup): Promise<boolean> {
    return !!await this.run(async store => { await store.leave(group); this.know(this.groups.filter(other => other.code !== group.code || other.me !== group.me)); return true; });
  }
  played(group: DraftGroup, round: number): boolean { return playedRound(group, round, this.rounds); }
}
export const draftGroups = new DraftGroupState();
