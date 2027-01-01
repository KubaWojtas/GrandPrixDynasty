import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, getAuth, GoogleAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Bytes, collection, connectFirestoreEmulator, doc, getDocs, getFirestore, runTransaction, serverTimestamp, writeBatch, type DocumentData } from 'firebase/firestore/lite';
import type { AccountCareer } from '../domain/account-careers';
import type { AccountUser, CareerAccount } from '../domain/account-save';
import { firebaseConfig, useEmulators } from './firebase-config';

/**
 * Accounts with Firebase. Loaded only for players who sign in, so nobody else waits for it.
 * `users/{uid}/careers/{id}` holds what a card shows, `users/{uid}/saves/{id}` the compressed career.
 */
export function firebaseAccount(config = useEmulators() ? { apiKey: 'demo', projectId: 'demo-grand-prix-dynasty', authDomain: 'demo-grand-prix-dynasty.firebaseapp.com' } : firebaseConfig!, emulators = useEmulators()): CareerAccount {
  const app = initializeApp(config), auth = getAuth(app), db = getFirestore(app);
  if (emulators) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8085); }

  const asUser = (user: User): AccountUser => ({ id: user.uid, email: user.email ?? '', google: !user.providerData.some(provider => provider.providerId === 'password') });
  const me = (): User => { if (!auth.currentUser) throw Object.assign(new Error('Signed out.'), { code: 'permission-denied' }); return auth.currentUser; };
  const cards = () => collection(db, 'users', me().uid, 'careers');
  const places = (id: string) => ({ card: doc(db, 'users', me().uid, 'careers', id), save: doc(db, 'users', me().uid, 'saves', id) });
  const asCareer = (id: string, data: DocumentData): AccountCareer => ({ id, name: data['name'], playedAt: data['playedAt'], summary: data['summary'] ?? null, revision: data['revision'] });

  return {
    async user() { await auth.authStateReady(); return auth.currentUser && asUser(auth.currentUser); },
    async signInWithGoogle() { return asUser((await signInWithPopup(auth, new GoogleAuthProvider())).user); },
    async signIn(email, password) { return asUser((await signInWithEmailAndPassword(auth, email, password)).user); },
    async create(email, password) { return asUser((await createUserWithEmailAndPassword(auth, email, password)).user); },
    sendReset: email => sendPasswordResetEmail(auth, email),
    signOut: () => signOut(auth),
    async list() { return (await getDocs(cards())).docs.map(card => asCareer(card.id, card.data())); },
    async read(id) {
      const { card, save } = places(id);
      // Both in one look, so a card never comes with the career of another revision.
      return runTransaction(db, async look => {
        const info = (await look.get(card)).data(), data = (await look.get(save)).data();
        return info && data ? { career: asCareer(id, info), data: (data['data'] as Bytes).toUint8Array() } : null;
      });
    },
    async save({ id, name, playedAt, summary }, data, expected) {
      const { card, save } = places(id);
      return runTransaction(db, async change => {
        const revision = (await change.get(card)).data()?.['revision'] ?? 0;
        if (revision !== expected) throw Object.assign(new Error('Another device was first.'), { code: 'career/conflict' });
        // Firestore refuses undefined, which the trip through JSON drops.
        change.set(card, { name, playedAt, summary: JSON.parse(JSON.stringify(summary)), revision: revision + 1, savedAt: serverTimestamp() });
        change.set(save, { data: Bytes.fromUint8Array(data), revision: revision + 1 });
        return revision + 1;
      });
    },
    async remove(id) { const { card, save } = places(id); await writeBatch(db).delete(card).delete(save).commit(); },
    async deleteAccount(password) {
      const user = me();
      // First the proof that it is you: otherwise the careers could be gone and the account still there.
      if (asUser(user).google) await reauthenticateWithPopup(user, new GoogleAuthProvider());
      else await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email ?? '', password));
      for (const card of (await getDocs(cards())).docs) await this.remove(card.id);
      await deleteUser(user);
    },
  };
}
