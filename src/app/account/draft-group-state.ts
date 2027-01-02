import { groupCards, groupProblem, type DraftGroup } from '../domain/draft-groups';
import { browserStorage, writeGroupCards } from '../domain/draft-memory';
import type { DraftDriverRole } from '../domain/draft-picks';
import type { GroupStore } from './firebase-groups';

/** Your draft groups. There is one for the whole page. Firebase only comes along once you play with friends. */
export class DraftGroupState {
  groups: DraftGroup[] = [];
  /** Your groups are known, so an empty list means that there are none. */
  loaded = false;
  busy = false;
  problem = '';
  /** How many milliseconds the clock of the server is ahead of this device. Only `measured` once a turn began while you watched. */
  private ahead = 0;
  private measured = false;
  private store: Promise<GroupStore> | null = null;
  private refreshing: Promise<boolean> | null = null;

  connect = async (): Promise<GroupStore> => (await import('./firebase-groups')).firebaseGroups();
  private connected(): Promise<GroupStore> { return this.store ??= this.connect().catch(error => { this.store = null; throw error; }); }

  /** One thing at a time. Returns what it made, or null when it did not work; then `problem` says why. */
  private async run<T>(work: (store: GroupStore) => Promise<T>): Promise<T | null> {
    if (this.busy) return null;
    this.busy = true; this.problem = '';
    try { return await work(await this.connected()); }
    catch (error) { this.problem = groupProblem(error); return null; }
    finally { this.busy = false; }
  }
  private know(groups: DraftGroup[]): void { this.groups = groups; this.remember(); }
  private remember(): void { writeGroupCards(browserStorage, groupCards(this.groups)); }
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

  /** Follows a group until the returned function is called. `show` gets the group now and after every change. */
  watch(group: DraftGroup, show: (group: DraftGroup) => void): () => void {
    let stop = (): void => {}, ended = false, turn: number | null = null;
    const failed = (error: unknown): void => { if (!ended) this.problem = groupProblem(error); };
    void this.connected().then(store => store.watch(group, now => {
      if (ended) return;
      // A turn that began while you watched began just now. What was there before only tells something when this device is behind.
      const ahead = now.at - Date.now(), began = turn !== null && turn !== now.at;
      this.ahead = began && !this.measured ? ahead : Math.max(this.ahead, ahead);
      this.measured ||= began;
      turn = now.at;
      show(this.put(now));
    }, failed)).then(end => { if (ended) end(); else stop = end; }).catch(failed);
    return () => { ended = true; stop(); };
  }
  /** Milliseconds since the turn began. */
  since({ at }: DraftGroup): number { return Date.now() + this.ahead - at; }

  async start(group: DraftGroup): Promise<boolean> { return !!await this.run(async store => { await store.start(group); return true; }); }
  async pick(group: DraftGroup, card: number): Promise<boolean> { return !!await this.run(async store => { await store.pick(group, card); return true; }); }
  async bench(group: DraftGroup, role: DraftDriverRole): Promise<boolean> { return !!await this.run(async store => { await store.bench(group, role); return true; }); }
  /** Takes the whole group to a round of the season. */
  async race(group: DraftGroup, round: number): Promise<boolean> { return !!await this.run(async store => { await store.race(group, round); return true; }); }
  /** Picks for someone whose time is up. Everyone who watches tries it, so it is fine when someone else was first. */
  async pickFor(group: DraftGroup, card: number): Promise<void> { await this.connected().then(store => store.pick(group, card)).catch(() => {}); }
  async leave(group: DraftGroup): Promise<boolean> {
    return !!await this.run(async store => { await store.leave(group); this.know(this.groups.filter(other => other.code !== group.code || other.me !== group.me)); return true; });
  }
}
export const draftGroups = new DraftGroupState();
