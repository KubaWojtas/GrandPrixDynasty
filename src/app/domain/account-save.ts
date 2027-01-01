import { PASSWORD_LENGTH, type AccountCareer } from './account-careers';

/** The account behind the sign-in, the form a career travels to it in, and what can go wrong. Loaded together with Firebase. */

export type AccountUser = { id: string; email: string; /** Signs in with Google, so there is no password to ask for. */ google: boolean };
/** The sign-in and the storage behind it. The game only knows this, not Firebase. */
export interface CareerAccount {
  /** Who is signed in, once that is known. */
  user(): Promise<AccountUser | null>;
  signInWithGoogle(): Promise<AccountUser>;
  signIn(email: string, password: string): Promise<AccountUser>;
  create(email: string, password: string): Promise<AccountUser>;
  sendReset(email: string): Promise<void>;
  signOut(): Promise<void>;
  list(): Promise<AccountCareer[]>;
  read(id: string): Promise<{ career: AccountCareer; data: Uint8Array } | null>;
  /** Saves over revision `expected` (0 when it is not there yet) and returns the new one. Fails with `career/conflict` when another device was first. */
  save(career: Omit<AccountCareer, 'revision'>, data: Uint8Array, expected: number): Promise<number>;
  remove(id: string): Promise<void>;
  /** Deletes the careers and the account. Asks Google again, or needs the password. */
  deleteAccount(password: string): Promise<void>;
}

/** A Firestore document holds 1 MiB. Some of that is for the other fields. */
export const ACCOUNT_SAVE_LIMIT = 1_000_000;
/** A problem with a text that can be shown as it is. */
export class AccountProblem extends Error {}

const through = async (data: BlobPart, stream: GenericTransformStream): Promise<ArrayBuffer> => new Response(new Blob([data]).stream().pipeThrough(stream as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer();
export async function packCareer(save: string): Promise<Uint8Array> {
  const data = new Uint8Array(await through(save, new CompressionStream('gzip')));
  if (data.length > ACCOUNT_SAVE_LIMIT) throw new AccountProblem('This career is too large for your account. It stays in this browser; export a backup to keep a copy.');
  return data;
}
export async function unpackCareer(data: Uint8Array): Promise<string> { return new TextDecoder().decode(await through(data as BlobPart, new DecompressionStream('gzip'))); }

const PROBLEMS: Readonly<Record<string, string>> = {
  'auth/invalid-credential': 'That email address and password do not match.',
  'auth/wrong-password': 'That email address and password do not match.',
  'auth/user-not-found': 'That email address and password do not match.',
  'auth/invalid-email': 'That is not a complete email address.',
  'auth/missing-password': 'Enter your password.',
  'auth/email-already-in-use': 'There is an account with this email address already. Sign in instead.',
  'auth/account-exists-with-different-credential': 'You made this account with a password. Sign in with your email address.',
  'auth/weak-password': `Use a password of at least ${PASSWORD_LENGTH} characters.`,
  'auth/password-does-not-meet-requirements': `Use a password of at least ${PASSWORD_LENGTH} characters.`,
  'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/user-disabled': 'This account is closed.',
  'auth/user-mismatch': 'That is a different Google account.',
  'auth/network-request-failed': 'Your account could not be reached. Check your connection and try again.',
  unavailable: 'Your account could not be reached. Check your connection and try again.',
  'permission-denied': 'Your account did not accept this. Sign out, sign in and try again.',
  'resource-exhausted': 'The accounts are busy today. Your career is safe in this browser; try again tomorrow.',
  'career/gone': 'That career is no longer in your account.',
  'career/conflict': 'This career was just saved on another device. Look at both versions before you choose.',
};
/** What went wrong, in words for the player. Empty when the player closed the Google window. */
export function problemText(error: unknown): string {
  if (error instanceof AccountProblem) return error.message;
  const code = String((error as { code?: unknown } | null)?.code ?? '');
  // A part of the game that did not arrive.
  if (/dynamically imported module|Importing a module script/.test(String((error as Error | null)?.message))) return PROBLEMS['unavailable'];
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return '';
  return PROBLEMS[code] ?? PROBLEMS[code.replace('firestore/', '')] ?? 'That did not work. Your careers in this browser are not changed. Try again later.';
}
