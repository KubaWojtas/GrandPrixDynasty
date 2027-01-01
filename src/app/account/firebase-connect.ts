import { getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore/lite';
import { firebaseConfig, useEmulators } from './firebase-config';

export const gameConfig = (): FirebaseOptions => useEmulators() ? { apiKey: 'demo', projectId: 'demo-grand-prix-dynasty', authDomain: 'demo-grand-prix-dynasty.firebaseapp.com' } : firebaseConfig;
/** Someone who can be signed in: the account, or the guest who plays with friends without one. They do not know of each other, so signing in or out of an account leaves the guest alone. */
export type Session = { auth: Auth; db: Firestore };

export function connect(who: 'account' | 'guest', config = gameConfig(), emulators = useEmulators()): Session {
  const name = who === 'account' ? '[DEFAULT]' : who, known = getApps().find(app => app.name === name);
  const app = known ?? initializeApp(config, name), auth = getAuth(app), db = getFirestore(app);
  if (!known && emulators) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8085); }
  return { auth, db };
}
