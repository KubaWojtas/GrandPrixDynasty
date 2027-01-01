import type { FirebaseOptions } from 'firebase/app';
import { hasLocalBackend } from '../local-backend';

/**
 * The web app in the Firebase project. These values are public by design: the security rules protect the careers.
 * Without a measurement id, so nobody is tracked.
 */
export const firebaseConfig: FirebaseOptions = {
  apiKey: 'AIzaSyC0L-mWBKT38WJhM29zYilHsjdlRf5RcBI', authDomain: 'grandprixdynasty.firebaseapp.com',
  projectId: 'grandprixdynasty', appId: '1:539052310232:web:48c99a088998fd1996a1ad',
};
/** The public address for questions about privacy. While it is empty, accounts are hidden on the public site. */
export const PRIVACY_CONTACT = 'infograndprixdynasty@gmail.com';

const onThisComputer = (): boolean => hasLocalBackend(globalThis.location?.hostname ?? '');
/** On a developer's own computer the game uses the emulators, never the accounts of real players. */
export const useEmulators = onThisComputer;
export const accountsAvailable = (): boolean => !!PRIVACY_CONTACT || onThisComputer();
