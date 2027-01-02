import { deleteUser, signInAnonymously } from 'firebase/auth';
import { arrayRemove, arrayUnion, collection, deleteField, doc, getDocs, query, runTransaction, serverTimestamp, setDoc, updateDoc, where, type DocumentData, type Firestore } from 'firebase/firestore/lite';
import { AccountProblem } from '../domain/account-save';
import { GROUP_SIZE, newCode, type DraftGroup, type GroupDraft } from '../domain/draft-groups';
import { DRAFT_VERSION } from '../domain/draft-memory';
import type { DraftDriverRole } from '../domain/draft-picks';
import { connect, gameConfig, type Session } from './firebase-connect';
import { useEmulators } from './firebase-config';

/**
 * Draft groups in Firestore. `groups/{code}` holds everything: the players, the draft that is going on and the ones before it.
 * The security rules guard the turns and the time, and let nobody take a pick back.
 */
const place = (db: Firestore, code: string) => doc(db, 'groups', code);
/** Where groups from before the live draft kept what someone picked. */
const resultPlace = (db: Firestore, code: string, round: number, id: string) => doc(db, 'groups', code, 'rounds', `${round}`, 'results', id);
const asGroup = (code: string, me: string, data: DocumentData): DraftGroup => ({ code, me, name: data['name'], order: data['order'], players: data['players'], past: data['past'] ?? [], draft: data['draft'] ?? null, at: data['at']?.toMillis() ?? 0 });
const gone = () => new AccountProblem('This group does not exist any more.');

async function groupsOf(db: Firestore, me: string): Promise<DraftGroup[]> {
  return (await getDocs(query(collection(db, 'groups'), where('order', 'array-contains', me)))).docs.map(group => asGroup(group.id, me, group.data()));
}
/** Takes the player out of the group. Their team stays in the drafts, without the name. The last one takes the group along. */
async function leaveGroup(db: Firestore, { code, me }: DraftGroup): Promise<void> {
  await runTransaction(db, async change => {
    const data = (await change.get(place(db, code))).data();
    if (!data?.['players'][me]) return;
    for (let round = 1; round <= (data['seeds']?.length ?? 0); round++) change.delete(resultPlace(db, code, round, me));
    if (data['order'].length === 1) change.delete(place(db, code));
    else change.update(place(db, code), { order: arrayRemove(me), [`players.${me}`]: deleteField() });
  });
}
export async function leaveAllGroups(db: Firestore, me: string): Promise<void> { for (const group of await groupsOf(db, me)) await leaveGroup(db, group); }

function drawLots(ids: string[]): string[] {
  const lots = crypto.getRandomValues(new Uint32Array(ids.length));
  return ids.map((id, index) => ({ id, lot: lots[index] })).sort((a, b) => a.lot - b.lot).map(({ id }) => id);
}

export type GroupStore = ReturnType<typeof firebaseGroups>;
export function firebaseGroups(config = gameConfig(), emulators = useEmulators()) {
  const account = connect('account', config, emulators), guest = connect('guest', config, emulators);
  const ready = () => Promise.all([account.auth.authStateReady(), guest.auth.authStateReady()]);
  const sessionOf = ({ me }: DraftGroup): Session => {
    const session = [account, guest].find(({ auth }) => auth.currentUser?.uid === me);
    if (!session) throw new AccountProblem('You are signed out of the account you play this group with. Sign in again.');
    return session;
  };
  const dbOf = (group: DraftGroup): Firestore => sessionOf(group).db;
  /** Your account when you are signed in, and otherwise a guest, who only exists from the first group on. */
  const someone = async (): Promise<Session & { me: string }> => {
    await ready();
    const session = account.auth.currentUser ? account : guest;
    return { ...session, me: (session.auth.currentUser ?? (await signInAnonymously(guest.auth)).user).uid };
  };

  return {
    /** Your groups: those of your account and those of this browser. */
    async list(): Promise<DraftGroup[]> {
      await ready();
      return (await Promise.all([account, guest].map(({ auth, db }) => auth.currentUser ? groupsOf(db, auth.currentUser.uid) : []))).flat();
    },
    async create(name: string, playerName: string): Promise<DraftGroup> {
      const { db, me } = await someone(), code = newCode();
      const data = { name, order: [me], players: { [me]: { name: playerName } }, past: [], draft: null };
      await setDoc(place(db, code), { ...data, created: serverTimestamp(), at: serverTimestamp() });
      return asGroup(code, me, data);
    },
    async join(code: string, playerName: string): Promise<DraftGroup> {
      const { db, me } = await someone();
      return runTransaction(db, async change => {
        const data = (await change.get(place(db, code))).data();
        if (!data) throw new AccountProblem('There is no group with this code. Check it with your friend.');
        const group = asGroup(code, me, data);
        if (group.players[me]) return group;
        if (group.order.length >= GROUP_SIZE) throw new AccountProblem(`This group is full: it has ${GROUP_SIZE} players.`);
        if (Object.values(group.players).some(other => other.name.toLowerCase() === playerName.toLowerCase())) throw new AccountProblem('Someone in this group has that name already. Choose another one.');
        const added = { name: playerName };
        change.update(place(db, code), { order: arrayUnion(me), [`players.${me}`]: added });
        return { ...group, order: [...group.order, me], players: { ...group.players, [me]: added } };
      });
    },
    /** Follows a group. The part of Firebase that can do this is large, so it only comes along here. Returns what ends it. */
    async watch(group: DraftGroup, next: (group: DraftGroup) => void, failed: (error: unknown) => void): Promise<() => void> {
      await ready();
      const { auth } = sessionOf(group), { code, me } = group;
      return (await import('./firebase-live')).watchGroup(auth.app, emulators, code, data => { if (data?.['players'][me]) next(asGroup(code, me, data)); else failed(gone()); }, failed);
    },
    /** Starts a draft with everyone in the group, in an order drawn by lot. */
    async start(group: DraftGroup): Promise<void> {
      const draft: GroupDraft = { seed: crypto.randomUUID(), seats: drawLots(group.order), picks: [], version: DRAFT_VERSION };
      await updateDoc(place(dbOf(group), group.code), { draft, past: group.draft ? [...group.past, group.draft] : group.past, at: serverTimestamp() });
    },
    /** The rules only take it as the next pick after the ones you know of. */
    async pick(group: DraftGroup, card: number): Promise<void> {
      await updateDoc(place(dbOf(group), group.code), { 'draft.picks': [...group.draft!.picks, card], at: serverTimestamp() });
    },
    /** Which of your three drivers is the reserve. The rules take it until the season starts. */
    async bench(group: DraftGroup, role: DraftDriverRole): Promise<void> { await updateDoc(place(dbOf(group), group.code), { [`draft.bench.${group.me}`]: role }); },
    /** Takes everyone in the group to this round of the season. The rules only let the first player do it. */
    async race(group: DraftGroup, round: number): Promise<void> { await updateDoc(place(dbOf(group), group.code), { 'draft.round': round }); },
    /** A guest without groups is removed as well. */
    async leave(group: DraftGroup): Promise<void> {
      await leaveGroup(dbOf(group), group);
      const user = guest.auth.currentUser;
      if (user && user.uid === group.me && !(await groupsOf(guest.db, user.uid)).length) await deleteUser(user).catch(() => guest.auth.signOut());
    },
  };
}
