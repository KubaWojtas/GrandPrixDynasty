import type { FirebaseApp } from 'firebase/app';
import { connectFirestoreEmulator, doc, getFirestore, onSnapshot, type DocumentData } from 'firebase/firestore';
import { AccountProblem } from '../domain/account-save';

const onEmulator = new WeakSet<FirebaseApp>();

/** Follows a draft group as the same player, and hands over what is in it now and after every change. Returns what ends it. */
export function watchGroup(app: FirebaseApp, emulators: boolean, code: string, next: (data: DocumentData | undefined) => void, failed: (error: unknown) => void): () => void {
  const db = getFirestore(app);
  if (emulators && !onEmulator.has(app)) { connectFirestoreEmulator(db, '127.0.0.1', 8085); onEmulator.add(app); }
  return onSnapshot(doc(db, 'groups', code), group => {
    // Without a connection it answers from an empty memory. That does not mean that the group is gone.
    if (!group.exists() && group.metadata.fromCache) failed(new AccountProblem('The group could not be reached. It comes back by itself when you are online again.'));
    else next(group.data());
  }, failed);
}
