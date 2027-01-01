import type { FirebaseOptions } from 'firebase/app';
import { hasLocalBackend } from '../local-backend';

/**
 * The web app in the Firebase project. These values are public by design: the security rules protect the careers.
 * Null while the project has no web app; accounts then only work on a developer's own computer, with the emulators.
 */
export const firebaseConfig: FirebaseOptions | null = null;
/** The address for questions about privacy. It must be filled in before accounts go online. */
export const PRIVACY_CONTACT = '';

const onThisComputer = (): boolean => hasLocalBackend(globalThis.location?.hostname ?? '');
/** On a developer's own computer the game uses the emulators, never the accounts of real players. */
export const useEmulators = onThisComputer;
export const accountsAvailable = (): boolean => !!firebaseConfig || onThisComputer();
