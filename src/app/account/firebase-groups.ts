import { deleteUser, signInAnonymously } from 'firebase/auth';
import { arrayRemove, arrayUnion, collection, deleteField, doc, getDoc, getDocs, query, runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch, type DocumentData, type Firestore } from 'firebase/firestore/lite';
import { AccountProblem } from '../domain/account-save';
import { GROUP_SIZE, newCode, OTHER_CARDS, roundNow, SEASON_DONE, type DraftGroup, type GroupResult, type GroupRound } from '../domain/draft-groups';
import { connect, gameConfig, type Session } from './firebase-connect';
import { useEmulators } from './firebase-config';

/**
 * Draft groups in Firestore. `groups/{code}` holds the players and how far they are, `groups/{code}/rounds/{round}/results/{player}` what they picked.
 * The security rules hide those results until your own season is done, and let nobody take a move back.
 */
const place = (db: Firestore, code: string) => doc(db, 'groups', code);
const resultPlace = (db: Firestore, code: string, round: number, id: string) => doc(db, 'groups', code, 'rounds', `${round}`, 'results', id);
const asGroup = (code: string, me: string, data: DocumentData): DraftGroup => ({ code, me, name: data['name'], order: data['order'], players: data['players'], seeds: data['seeds'] });
const asResult = (data: DocumentData): GroupResult => ({ moves: data['moves'], done: data['done'], team: data['team'] });
const gone = () => new AccountProblem('This group does not exist any more.');

async function groupsOf(db: Firestore, me: string): Promise<DraftGroup[]> {
  return (await getDocs(query(collection(db, 'groups'), where('order', 'array-contains', me)))).docs.map(group => asGroup(group.id, me, group.data()));
}
/** Takes the player and everything they picked out of the group. The last one takes the group along. */
async function leaveGroup(db: Firestore, { code, me }: DraftGroup): Promise<void> {
  await runTransaction(db, async change => {
    const data = (await change.get(place(db, code))).data();
    if (!data?.['players'][me]) return;
    const group = asGroup(code, me, data);
    for (let round = group.players[me].from; round <= roundNow(group); round++) change.delete(resultPlace(db, code, round, me));
    if (group.order.length === 1) change.delete(place(db, code));
    else change.update(place(db, code), { order: arrayRemove(me), [`players.${me}`]: deleteField() });
  });
}
export async function leaveAllGroups(db: Firestore, me: string): Promise<void> { for (const group of await groupsOf(db, me)) await leaveGroup(db, group); }

export type GroupStore = ReturnType<typeof firebaseGroups>;
export function firebaseGroups(config = gameConfig(), emulators = useEmulators()) {
  const account = connect('account', config, emulators), guest = connect('guest', config, emulators);
  const ready = () => Promise.all([account.auth.authStateReady(), guest.auth.authStateReady()]);
  const dbOf = ({ me }: DraftGroup): Firestore => {
    const session = [account, guest].find(({ auth }) => auth.currentUser?.uid === me);
    if (!session) throw new AccountProblem('You are signed out of the account you play this group with. Sign in again.');
    return session.db;
  };
  /** Your account when you are signed in, and otherwise a guest, who only exists from the first group on. */
  const someone = async (): Promise<Session & { me: string }> => {
    await ready();
    const session = account.auth.currentUser ? account : guest;
    return { ...session, me: (session.auth.currentUser ?? (await signInAnonymously(guest.auth)).user).uid };
  };
  const player = (name: string, round: number) => ({ name, from: round, at: round, picked: 0 });
  const read = async (group: DraftGroup): Promise<DraftGroup> => {
    const data = (await getDoc(place(dbOf(group), group.code))).data();
    if (!data?.['players'][group.me]) throw gone();
    return asGroup(group.code, group.me, data);
  };

  return {
    /** Your groups: those of your account and those of this browser. */
    async list(): Promise<DraftGroup[]> {
      await ready();
      return (await Promise.all([account, guest].map(({ auth, db }) => auth.currentUser ? groupsOf(db, auth.currentUser.uid) : []))).flat();
    },
    read,
    async create(name: string, playerName: string): Promise<DraftGroup> {
      const { db, me } = await someone(), code = newCode();
      const data = { name, order: [me], players: { [me]: player(playerName, 1) }, seeds: [crypto.randomUUID()] };
      await setDoc(place(db, code), { ...data, created: serverTimestamp() });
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
        const added = player(playerName, roundNow(group));
        change.update(place(db, code), { order: arrayUnion(me), [`players.${me}`]: added });
        return { ...group, order: [...group.order, me], players: { ...group.players, [me]: added } };
      });
    },
    /** What happened in a round: of everyone when you are done or joined later, and otherwise only your own part. */
    async round(group: DraftGroup, round: number): Promise<GroupRound> {
      const db = dbOf(group), { me, code } = group, own = (await getDoc(resultPlace(db, code, round, me))).data();
      if (!own?.['done'] && round >= group.players[me].from) return { open: false, results: own ? { [me]: asResult(own) } : {} };
      const all = await getDocs(collection(db, 'groups', code, 'rounds', `${round}`, 'results'));
      return { open: true, results: Object.fromEntries(all.docs.map(result => [result.id, asResult(result.data())])) };
    },
    /** Saves your part of a round after one more move, or when your season has run. */
    async play(group: DraftGroup, round: number, result: GroupResult): Promise<void> {
      const db = dbOf(group), { me, code } = group;
      await runTransaction(db, async change => {
        const now = (await change.get(place(db, code))).data();
        if (!now?.['players'][me]) throw gone();
        change.set(resultPlace(db, code, round, me), { moves: result.moves, done: result.done, team: result.team });
        // How far you are is only kept for the round that is being played now, and a new one can start while you draft.
        if (round === now['seeds'].length) change.update(place(db, code), { [`players.${me}.at`]: round, [`players.${me}.picked`]: result.done ? SEASON_DONE : result.moves.filter(move => move !== OTHER_CARDS).length });
      });
    },
    async newRound(group: DraftGroup): Promise<void> { await updateDoc(place(dbOf(group), group.code), { seeds: [...group.seeds, crypto.randomUUID()] }); },
    /** A guest without groups is removed as well. */
    async leave(group: DraftGroup): Promise<void> {
      await leaveGroup(dbOf(group), group);
      const user = guest.auth.currentUser;
      if (user && user.uid === group.me && !(await groupsOf(guest.db, user.uid)).length) await deleteUser(user).catch(() => guest.auth.signOut());
    },
  };
}
